import { documentErrors } from "./content-rules";
import { timeZone, type Flavor, type Host, type PopUp } from "./pop-ups";
import { about, accessibilityPage, faqPage, policyPages, type RichText } from "./text-pages";

export interface SiteContent {
  popUps: PopUp[];
  instagramUrl?: string;
  contactEmail?: string;
  about?: RichText;
  faq?: { question: string; answer: RichText }[];
  accessibility?: RichText;
  policies: { title: string; path: string; body?: RichText }[];
}

// Field names match the Studio's, so that the same content rules read both.
const query = `{
  "popUps": *[_type == "popUp"]{
    date, startTime, endTime, placeName, placeAddress, mapUrl, announcementUrl,
    preorderOpening, preorderCutoff, description,
    "host": host->{ name, url, "logo": logo.asset->{ url } },
    "menu": menu[]->{ name, description, photoAlt, "photo": photo.asset->{ url } }
  },
  "siteSettings": *[_id == "siteSettings"][0]{ instagramUrl, contactEmail },
  "${faqPage.id}": *[_id == "${faqPage.id}"][0]{ questions[]{ question, answer } },
  ${[about, ...policyPages, accessibilityPage].map(({ id }) => `"${id}": *[_id == "${id}"][0]{ body }`).join(",\n  ")}
}`;

export async function fetchSiteContent(): Promise<SiteContent> {
  const url = new URL("https://1r66ed8s.api.sanity.io/v2025-02-19/data/query/production");
  url.searchParams.set("perspective", "published");
  url.searchParams.set("query", query);
  const response = await fetch(url).catch((error: unknown) => {
    throw new Error(`Sanity could not be reached. ${retry}`, { cause: error });
  });
  if (!response.ok) {
    throw new Error(`Sanity answered with an error (HTTP ${response.status}). ${retry}`);
  }
  const { result } = (await response.json()) as { result: unknown };
  return parseSiteContent(result);
}

const retry =
  "Wait a few minutes, then publish again in Sanity or retry the build in Cloudflare. If it keeps failing, check https://www.sanity-status.com.";

type Unchecked<T> = { [K in keyof T]?: T[K] | null };

interface Image {
  url: string;
}

interface FlavorDocument {
  name: string;
  description: string;
  photo: Image;
  photoAlt: string;
}

interface HostDocument {
  name: string;
  url: string;
  logo: Image | null;
}

interface PopUpDocument {
  date: string;
  startTime: string;
  endTime: string;
  placeName: string;
  placeAddress: string;
  mapUrl: string;
  host: HostDocument | null;
  announcementUrl: string;
  preorderOpening: string;
  preorderCutoff: string;
  description: string;
  menu: (FlavorDocument | null)[];
}

type UncheckedText = { body?: RichText | null } | null;
type UncheckedFaq = { questions?: { question?: string | null; answer?: RichText | null }[] | null } | null;

export function parseSiteContent(result: unknown): SiteContent {
  const { popUps, siteSettings, faq, ...texts } = result as {
    popUps: Unchecked<PopUpDocument>[];
    siteSettings: { instagramUrl?: string | null; contactEmail?: string | null } | null;
    faq?: UncheckedFaq;
  } & { [id in (typeof about | typeof accessibilityPage | (typeof policyPages)[number])["id"]]?: UncheckedText };
  if (siteSettings) failOn("Site settings", documentErrors("siteSettings", siteSettings));
  return {
    popUps: popUps.map(parsePopUp),
    instagramUrl: siteSettings?.instagramUrl ?? undefined,
    contactEmail: siteSettings?.contactEmail ?? undefined,
    about: parseText(about.title, texts.about),
    faq: parseFaq(faq),
    accessibility: parseText(accessibilityPage.title, texts.accessibility),
    policies: policyPages.map(({ id, title, path }) => ({ title, path, body: parseText(title, texts[id]) })),
  };
}

function failOn(page: string, errors: string[]): void {
  if (errors.length) throw new Error(`${errors.join(" ")} Open ${page} in Sanity, fix that, then publish.`);
}

function linkErrors(text: RichText | null | undefined): string[] {
  const marks = (text ?? []).flatMap(({ markDefs }) => markDefs ?? []);
  return marks.filter(({ _type }) => _type === "link").flatMap((link) => documentErrors("link", link));
}

function parseText(title: string, document: UncheckedText | undefined): RichText | undefined {
  if (!document) return undefined;
  failOn(title, [...documentErrors("textPage", document), ...linkErrors(document.body)]);
  return document.body as RichText;
}

function parseFaq(document: UncheckedFaq | undefined): SiteContent["faq"] {
  if (!document) return undefined;
  const entries = document.questions ?? [];
  failOn(faqPage.title, [
    ...documentErrors("faq", document),
    ...entries.flatMap((entry, index) =>
      [...documentErrors("faqEntry", entry), ...linkErrors(entry.answer)].map(
        (error) => `Question ${index + 1}: ${error}`,
      ),
    ),
  ]);
  return entries as SiteContent["faq"];
}

function popUpErrors(document: Unchecked<PopUpDocument>): string[] {
  const { host, menu } = document;
  return [
    ...documentErrors("popUp", document),
    ...(host ? documentErrors("host", { ...host }).map((error) => `Host ${host.name ?? ""}: ${error}`) : []),
    ...(menu ?? []).flatMap((flavor) =>
      documentErrors("flavor", { ...flavor }).map((error) => `Flavor ${flavor?.name ?? ""}: ${error}`),
    ),
  ];
}

function parsePopUp(document: Unchecked<PopUpDocument>): PopUp {
  const errors = popUpErrors(document);
  if (errors.length) {
    const { placeName, date } = document;
    const name = [placeName ?? "with no place name", date && `on ${date}`].filter(Boolean).join(" ");
    throw new Error(`The Pop-up ${name} can't be shown. ${errors.join(" ")} Fix that in Sanity, then publish.`);
  }
  const popUp = document as PopUpDocument;
  return {
    start: clock(popUp.date, popUp.startTime),
    end: clock(popUp.date, popUp.endTime),
    placeName: popUp.placeName,
    placeAddress: popUp.placeAddress,
    mapUrl: popUp.mapUrl,
    host: popUp.host ? parseHost(popUp.host) : undefined,
    announcementUrl: popUp.announcementUrl,
    preorderOpening: exact(popUp.preorderOpening),
    preorderCutoff: exact(popUp.preorderCutoff),
    description: popUp.description,
    menu: (popUp.menu as FlavorDocument[]).map(parseFlavor),
  };
}

function parseHost({ name, url, logo }: HostDocument): Host {
  return { name, url, logoUrl: logo?.url };
}

function parseFlavor({ name, description, photo, photoAlt }: FlavorDocument): Flavor {
  return { name, description, photoUrl: photo.url, photoAlt };
}

function clock(date: string, time: string): Temporal.ZonedDateTime {
  return Temporal.PlainDateTime.from(`${date}T${time}`).toZonedDateTime(timeZone);
}

function exact(moment: string): Temporal.ZonedDateTime {
  return Temporal.Instant.from(moment).toZonedDateTimeISO(timeZone);
}
