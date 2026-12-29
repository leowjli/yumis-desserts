import { documentErrors } from "./content-rules";
import { timeZone, type Flavor, type Host, type PopUp } from "./pop-ups";

export interface SiteContent {
  popUps: PopUp[];
  instagramUrl?: string;
}

// Field names match the Studio's, so that the same content rules read both.
const query = `{
  "popUps": *[_type == "popUp"]{
    date, startTime, endTime, placeName, placeAddress, mapUrl, announcementUrl,
    preorderOpening, preorderCutoff, description,
    "host": host->{ name, url, "logo": logo.asset->{ url } },
    "menu": menu[]->{ name, description, photoAlt, "photo": photo.asset->{ url } }
  },
  "siteSettings": *[_id == "siteSettings"][0]{ instagramUrl }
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

export function parseSiteContent(result: unknown): SiteContent {
  const { popUps, siteSettings } = result as {
    popUps: Unchecked<PopUpDocument>[];
    siteSettings: { instagramUrl?: string | null } | null;
  };
  const settingsErrors = siteSettings ? documentErrors("siteSettings", siteSettings) : [];
  if (settingsErrors.length) {
    throw new Error(`${settingsErrors.join(" ")} Open Site settings in Sanity, fix that, then publish.`);
  }
  return {
    popUps: popUps.map(parsePopUp),
    instagramUrl: siteSettings?.instagramUrl ?? undefined,
  };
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
