import { describe, expect, it } from "vitest";
import { parseSiteContent } from "../src/sanity";

const instagramUrl = "https://www.instagram.com/yumisdesserts/";
const text = [{ _type: "block", children: [{ _type: "span", text: "Salt bread" }] }];
const blank = [{ _type: "block", children: [{ _type: "span", text: " " }] }];

function parse(documents: Record<string, unknown>) {
  return parseSiteContent({ popUps: [], siteSettings: null, ...documents });
}

describe("text pages", () => {
  it("have no text before they are first published", () => {
    const content = parse({ about: null, faq: null, terms: null, privacyPolicy: null, refundPolicy: null });
    expect(content.about).toBeUndefined();
    expect(content.faq).toBeUndefined();
    expect(content.policies).toEqual([
      { title: "Terms", path: "/terms" },
      { title: "Privacy Policy", path: "/privacy" },
      { title: "Refund Policy", path: "/refunds" },
    ]);
  });

  it("carry their published text", () => {
    const questions = [{ question: "Do you ship?", answer: text }];
    const content = parse({ about: { body: text }, faq: { questions }, refundPolicy: { body: text } });
    expect(content.about).toEqual(text);
    expect(content.faq).toEqual(questions);
    expect(content.policies.find(({ path }) => path === "/refunds")?.body).toEqual(text);
  });

  it.each([null, [], blank])("fail the build when published with the text %j", (body) => {
    expect(() => parse({ refundPolicy: { body } })).toThrow(
      "Text is missing. Open Refund Policy in Sanity, fix that, then publish.",
    );
    expect(() => parse({ about: { body } })).toThrow("Text is missing. Open About in Sanity");
  });

  it.each([
    [null, "Questions is missing. Open FAQ in Sanity"],
    [[], "Questions is missing."],
    [[{ question: "Do you ship?", answer: text }, { question: " ", answer: text }], "Question 2: Question is missing."],
    [[{ question: "Do you ship?", answer: blank }], "Question 1: Answer is missing."],
  ])("fail the build when the FAQ is published with %j", (questions, message) => {
    expect(() => parse({ faq: { questions } })).toThrow(message);
  });
});

describe("a link in the text", () => {
  const linked = (href: string) => [{ ...text[0], markDefs: [{ _type: "link", _key: "link", href }] }];

  it.each(["javascript:alert(1)", "http://example.com", "//example.com", "refunds"])(
    "fails the build when it is %j",
    (href) => {
      const message = "Link must start with https://, mailto: or /, and have no spaces.";
      expect(() => parse({ terms: { body: linked(href) } })).toThrow(`${message} Open Terms in Sanity`);
      expect(() => parse({ faq: { questions: [{ question: "Why?", answer: linked(href) }] } })).toThrow(
        `Question 1: ${message}`,
      );
    },
  );
});

describe("the contact email", () => {
  it("may be missing", () => {
    expect(parse({ siteSettings: { instagramUrl, contactEmail: null } }).contactEmail).toBeUndefined();
  });

  it("is kept when it is an email address", () => {
    const siteSettings = { instagramUrl, contactEmail: "hello@example.com" };
    expect(parse({ siteSettings }).contactEmail).toBe("hello@example.com");
  });

  it.each(["hello", "hello@example", "hello @example.com", "mailto:a@b.com?bcc=c@d.com"])(
    "fails the build when it is %j",
    (contactEmail) => {
      expect(() => parse({ siteSettings: { instagramUrl, contactEmail } })).toThrow(
        "Contact email must be an email address like name@example.com. Open Site settings in Sanity",
      );
    },
  );
});
