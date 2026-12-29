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
      "Refund Policy has no text. Open Refund Policy in Sanity, write the text, then publish.",
    );
    expect(() => parse({ about: { body } })).toThrow("About has no text.");
  });

  it.each([
    [null, "FAQ has no questions."],
    [[], "FAQ has no questions."],
    [[{ question: "Do you ship?", answer: text }, { question: " ", answer: text }], "Question 2 in the FAQ is blank."],
    [[{ question: "Do you ship?", answer: blank }], 'The FAQ question "Do you ship?" has no answer.'],
  ])("fail the build when the FAQ is published with %j", (questions, message) => {
    expect(() => parse({ faq: { questions } })).toThrow(message);
  });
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
        "Site settings needs a contact email like name@example.com.",
      );
    },
  );
});
