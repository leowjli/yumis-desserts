export interface Flavor {
  name: string;
  description: string;
  photoUrl: string;
  photoAlt: string;
}

export interface Host {
  name: string;
  url: string;
  logoUrl?: string;
}

export interface PopUp {
  start: Temporal.ZonedDateTime;
  end: Temporal.ZonedDateTime;
  placeName: string;
  placeAddress: string;
  mapUrl: string;
  host?: Host;
  announcementUrl: string;
  preorderOpening: Temporal.ZonedDateTime;
  preorderCutoff: Temporal.ZonedDateTime;
  description: string;
  menu: Flavor[];
}

export const timeZone = "America/Los_Angeles";

export function nextPopUp(popUps: PopUp[], now: Temporal.Instant): PopUp | undefined {
  return popUps
    .filter(({ end }) => Temporal.Instant.compare(end.toInstant(), now) > 0)
    .sort((a, b) => Temporal.ZonedDateTime.compare(a.start, b.start))[0];
}

/** "Saturday, January 10" */
export function day({ start }: PopUp): string {
  return start.toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

/** "11:00 AM – 3:00 PM PT" */
export function hours({ start, end }: PopUp): string {
  const format = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone });
  return `${format.formatRange(start.epochMilliseconds, end.epochMilliseconds)} PT`;
}

/** "Mon, Jan 5, 10:00 AM PT" */
export function moment(time: Temporal.ZonedDateTime): string {
  const formatted = time.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return `${formatted} PT`;
}
