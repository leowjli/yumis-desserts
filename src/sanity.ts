import type { PopUp } from "./pop-ups";

export interface SiteContent {
  popUps: PopUp[];
  instagramUrl?: string;
}

const query = `{
  "popUps": *[_type == "popUp"]{ date, startTime, endTime, placeName },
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

const popUpFields = {
  date: "Date",
  startTime: "Start time",
  endTime: "End time",
  placeName: "Place name",
};

type Unchecked<T> = { [K in keyof T]?: string | null };

export function parseSiteContent(result: unknown): SiteContent {
  const { popUps, siteSettings } = result as {
    popUps: Unchecked<typeof popUpFields>[];
    siteSettings: { instagramUrl?: string | null } | null;
  };
  if (siteSettings && !siteSettings.instagramUrl?.startsWith("https://")) {
    throw new Error(
      "Site settings needs an Instagram link that starts with https://. Open Site settings in Sanity, fix the Instagram link, then publish.",
    );
  }
  return {
    popUps: popUps.map(parsePopUp),
    instagramUrl: siteSettings?.instagramUrl ?? undefined,
  };
}

function parsePopUp({ date, startTime, endTime, placeName }: Unchecked<typeof popUpFields>): PopUp {
  if (!date || !startTime || !endTime || !placeName) {
    const missing = Object.entries({ date, startTime, endTime, placeName })
      .filter(([, value]) => !value)
      .map(([field]) => popUpFields[field as keyof typeof popUpFields]);
    const name = [placeName ?? "with no place name", date && `on ${date}`].filter(Boolean).join(" ");
    throw new Error(
      `The Pop-up ${name} is missing: ${missing.join(", ")}. Open it in Sanity, fill that in, then publish.`,
    );
  }
  return { start: pacific(date, startTime), end: pacific(date, endTime), placeName };
}

function pacific(date: string, time: string): Temporal.ZonedDateTime {
  return Temporal.PlainDateTime.from(`${date}T${time}`).toZonedDateTime("America/Los_Angeles");
}
