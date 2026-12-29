// What each Sanity document must hold. The Studio runs these rules before publishing and the build runs
// them again on what it reads. The Studio runs in the editor's browser, so use nothing here that needs
// Temporal, and import nothing.

type Fields = Record<string, unknown>;

interface FieldRule {
  label: string;
  optional?: true;
  check?: (value: string, document: Fields) => string | undefined;
}

const instagramHosts = ["instagram.com", "www.instagram.com"];

function httpsLink(value: string): string | undefined {
  if (!URL.canParse(value) || new URL(value).protocol !== "https:") return "must start with https://";
}

function instagramLink(value: string): string | undefined {
  const problem = httpsLink(value);
  if (problem) return problem;
  if (!instagramHosts.includes(new URL(value).hostname)) return "must be a link on instagram.com";
}

function emailAddress(value: string): string | undefined {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "must be an email address like name@example.com";
}

const webAddress = /^https:\/\/[^\s/]\S*$/;
const emailLink = /^mailto:[^\s@]+@[^\s@]+$/;
// A second slash or a backslash would make the browser read the link as another site.
const sitePath = /^\/(?![/\\])\S*$/;

function textLink(value: string): string | undefined {
  if (![webAddress, emailLink, sitePath].some((pattern) => pattern.test(value))) {
    return "must start with https://, mailto: or /, and have no spaces";
  }
}

function textProblem(text: unknown): string | undefined {
  const blocks = text as { style?: string; children?: { text?: string }[] }[];
  // Blocks that are all empty are still blocks, so look for words.
  if (!blocks.some(({ children }) => children?.some(({ text }) => text?.trim()))) return "is missing";
  // Screen reader users move by heading level, so a level must not be skipped.
  const firstHeading = blocks.find(({ style }) => style === "h2" || style === "h3");
  if (firstHeading?.style === "h3") return "has a Small heading before its first Heading";
}

const pacificParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The Pacific clock at an exact moment, as "2026-01-10T11:00", so that it sorts against a Pop-up's date and time. */
function pacificClock(moment: unknown): string | undefined {
  const date = new Date(typeof moment === "string" ? moment : "");
  if (Number.isNaN(date.getTime())) return;
  const part = Object.fromEntries(pacificParts.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}`;
}

function startClock({ date, startTime }: Fields): string | undefined {
  if (date && startTime) return `${date}T${startTime}`;
}

export const contentRules = {
  popUp: {
    date: { label: "Date" },
    startTime: { label: "Start time" },
    endTime: {
      label: "End time",
      check: (endTime, { startTime }) => {
        if (typeof startTime === "string" && endTime <= startTime) return "must be after the Start time";
      },
    },
    placeName: { label: "Place name" },
    placeAddress: { label: "Place address" },
    mapUrl: { label: "Map link", check: httpsLink },
    host: { label: "Host", optional: true },
    announcementUrl: { label: "Announcement link", check: instagramLink },
    preorderOpening: {
      label: "Preorder opening",
      check: (opening) => {
        if (!pacificClock(opening)) return "is not a date and time";
      },
    },
    preorderCutoff: {
      label: "Preorder cutoff",
      check: (cutoff, document) => {
        const clock = pacificClock(cutoff);
        if (!clock) return "is not a date and time";
        if (Date.parse(cutoff) <= Date.parse(String(document.preorderOpening))) {
          return "must be after the Preorder opening";
        }
        const start = startClock(document);
        if (start && clock >= start) return "must be before the Pop-up starts";
      },
    },
    description: { label: "Description" },
    menu: { label: "Menu" },
  },
  flavor: {
    name: { label: "Name" },
    photo: { label: "Photo" },
    photoAlt: { label: "Photo alt text" },
    description: { label: "Description" },
  },
  host: {
    name: { label: "Name" },
    url: { label: "Link", check: instagramLink },
    logo: { label: "Logo", optional: true },
  },
  siteSettings: {
    instagramUrl: { label: "Instagram link", check: instagramLink },
    // Optional so that Site settings published before this field existed still builds. The Studio requires it.
    contactEmail: { label: "Contact email", optional: true, check: emailAddress },
  },
  // About and each text page.
  textPage: {
    body: { label: "Text", check: (_, { body }) => textProblem(body) },
  },
  faq: {
    questions: { label: "Questions" },
  },
  faqEntry: {
    question: { label: "Question" },
    answer: { label: "Answer", check: (_, { answer }) => textProblem(answer) },
  },
  // A link inside rich text.
  link: {
    href: { label: "Link", check: textLink },
  },
} satisfies Record<string, Record<string, FieldRule>>;

export type DocumentType = keyof typeof contentRules;

function isBlank(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  // The Studio keeps an image object behind after its file is removed.
  const image = value as { _type?: string; asset?: unknown };
  return image._type === "image" && !image.asset;
}

/** What is wrong with one field, as a sentence that names it, or nothing. */
export function fieldError(type: DocumentType, field: string, document: Fields): string | undefined {
  const rule = (contentRules[type] as Record<string, FieldRule>)[field]!;
  const value = document[field];
  if (isBlank(value)) return rule.optional ? undefined : `${rule.label} is missing.`;
  const problem = rule.check?.(value as string, document);
  if (problem) return `${rule.label} ${problem}.`;
}

export function documentErrors(type: DocumentType, document: Fields): string[] {
  return Object.keys(contentRules[type]).flatMap((field) => fieldError(type, field, document) ?? []);
}
