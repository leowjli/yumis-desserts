import { describe, expect, it } from "vitest";
import { isAllowedLink } from "../src/text-pages";

describe("links typed in Sanity", () => {
  it.each([
    "https://www.instagram.com/yumisdesserts/",
    "mailto:hello@example.com",
    "mailto:hello@example.com?subject=Collab",
    "/refunds",
    "/",
  ])("accepts %s", (href) => {
    expect(isAllowedLink(href)).toBe(true);
  });

  it.each([
    "",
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
  ])("refuses %j", (href) => {
    expect(isAllowedLink(href)).toBe(false);
  });
});
