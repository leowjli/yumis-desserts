import { describe, expect, it } from "vitest";
import { documentErrors } from "../src/content-rules";
import { flavor, host, popUp } from "./fixtures";

describe("a Pop-up", () => {
  it("is accepted when complete, with or without a Host", () => {
    expect(documentErrors("popUp", popUp())).toEqual([]);
    expect(documentErrors("popUp", popUp({ host: null }))).toEqual([]);
  });

  it.each([
    ["date", "Date"],
    ["startTime", "Start time"],
    ["endTime", "End time"],
    ["placeName", "Place name"],
    ["placeAddress", "Place address"],
    ["mapUrl", "Map link"],
    ["announcementUrl", "Announcement link"],
    ["preorderOpening", "Preorder opening"],
    ["preorderCutoff", "Preorder cutoff"],
    ["description", "Description"],
    ["menu", "Menu"],
  ])("is refused without %s", (field, label) => {
    expect(documentErrors("popUp", popUp({ [field]: undefined }))).toEqual([`${label} is missing.`]);
  });

  it("is refused with blank text or an empty Menu", () => {
    expect(documentErrors("popUp", popUp({ placeName: "  ", menu: [] }))).toEqual([
      "Place name is missing.",
      "Menu is missing.",
    ]);
  });

  // The fixture Pop-up is on 2026-01-10 from 11:00 to 15:00 Pacific, which is 19:00 to 23:00 UTC.
  it.each([
    [
      "the cutoff at the opening",
      { preorderCutoff: "2026-01-05T18:00:00Z" },
      "Preorder cutoff must be after the Preorder opening.",
    ],
    [
      "the cutoff at the start",
      { preorderCutoff: "2026-01-10T19:00:00Z" },
      "Preorder cutoff must be before the Pop-up starts.",
    ],
    ["the end at the start", { endTime: "11:00" }, "End time must be after the Start time."],
  ])("is refused with %s", (_, change, error) => {
    expect(documentErrors("popUp", popUp(change))).toEqual([error]);
  });

  it("accepts a cutoff one minute before the start, in Pacific time", () => {
    expect(documentErrors("popUp", popUp({ preorderCutoff: "2026-01-10T18:59:00Z" }))).toEqual([]);
  });

  it("reads the start as Pacific daylight time in summer", () => {
    const summer = { date: "2026-07-11", preorderOpening: "2026-07-06T17:00:00Z" };
    expect(documentErrors("popUp", popUp({ ...summer, preorderCutoff: "2026-07-11T17:59:00Z" }))).toEqual([]);
    expect(documentErrors("popUp", popUp({ ...summer, preorderCutoff: "2026-07-11T18:00:00Z" }))).toEqual([
      "Preorder cutoff must be before the Pop-up starts.",
    ]);
  });
});

describe("links", () => {
  it.each(["http://maps.example.com/x", "javascript:alert(1)", "maps.example.com", "https//maps.example.com"])(
    "refuses the map link %s",
    (mapUrl) => {
      expect(documentErrors("popUp", popUp({ mapUrl }))).toEqual(["Map link must start with https://."]);
    },
  );

  it.each([
    ["popUp", "announcementUrl", "Announcement link"],
    ["host", "url", "Link"],
    ["siteSettings", "instagramUrl", "Instagram link"],
  ] as const)("takes only https Instagram addresses for %s %s", (type, field, label) => {
    const document = { popUp: popUp(), host: host(), siteSettings: {} }[type];
    const errorsFor = (link: string) => documentErrors(type, { ...document, [field]: link });

    expect(errorsFor("https://instagram.com/yumisdesserts/")).toEqual([]);
    expect(errorsFor("https://www.instagram.com/p/abc/")).toEqual([]);
    expect(errorsFor("http://www.instagram.com/p/abc/")).toEqual([`${label} must start with https://.`]);
    for (const elsewhere of ["https://instagram.com.example.com/", "https://instagram.com@example.com/"]) {
      expect(errorsFor(elsewhere)).toEqual([`${label} must be a link on instagram.com.`]);
    }
  });
});

describe("headings in rich text", () => {
  const block = (style: string) => ({ style, children: [{ text: "Salt bread" }] });
  const errorFor = (...styles: string[]) => documentErrors("textPage", { body: styles.map(block) });

  it("may use a Small heading after a Heading, or a Heading alone", () => {
    expect(errorFor("h2", "normal", "h3")).toEqual([]);
    expect(errorFor("normal", "h2")).toEqual([]);
  });

  it("may not start with a Small heading", () => {
    expect(errorFor("normal", "h3", "h2")).toEqual(["Text has a Small heading before its first Heading."]);
    expect(documentErrors("faqEntry", { question: "Why?", answer: [block("h3")] })).toEqual([
      "Answer has a Small heading before its first Heading.",
    ]);
  });
});

describe("a link typed into rich text", () => {
  it.each([
    "https://www.instagram.com/yumisdesserts/",
    "mailto:hello@example.com",
    "mailto:hello@example.com?subject=Collab",
    "/refunds",
    "/",
  ])("may be %s", (href) => {
    expect(documentErrors("link", { href })).toEqual([]);
  });

  it.each([
    "refunds",
    "http://example.com",
    "https://",
    "https://example.com/two words",
    "//example.com",
    "/\\example.com",
    "javascript:alert(1)",
    " javascript:alert(1)",
    "mailto:",
    "mailto:hello",
  ])("may not be %j", (href) => {
    expect(documentErrors("link", { href })).toEqual(["Link must start with https://, mailto: or /, and have no spaces."]);
  });
});

describe("a Flavor and a Host", () => {
  it("need everything except the Host's logo", () => {
    expect(documentErrors("flavor", flavor())).toEqual([]);
    expect(documentErrors("flavor", {})).toEqual([
      "Name is missing.",
      "Photo is missing.",
      "Photo alt text is missing.",
      "Description is missing.",
    ]);
    expect(documentErrors("host", host({ logo: null }))).toEqual([]);
    expect(documentErrors("host", {})).toEqual(["Name is missing.", "Link is missing."]);
  });

  it("counts a photo whose file was removed as missing", () => {
    expect(documentErrors("flavor", flavor({ photo: { _type: "image" } }))).toEqual(["Photo is missing."]);
  });
});
