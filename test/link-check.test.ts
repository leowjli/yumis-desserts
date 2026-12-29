import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import { checkLinks, findBrokenLinks } from "../src/link-check";

const files = ["index.html", "faq.html", "past/index.html", "past/spring.html", "menus/Winter menu.pdf"];

function brokenOn(page: string, html: string) {
  return findBrokenLinks(files, new Map([[page, html]])).map(({ href }) => href);
}

describe("links on a built page", () => {
  it.each([
    "/",
    "/index.html",
    "/faq",
    "/faq/",
    "/faq.html",
    "/faq?from=footer",
    "/faq#refunds",
    "#refunds",
    "",
    "/past",
    "/past/",
    "/menus/Winter menu.pdf",
    "/menus/Winter%20menu.pdf",
    "https://example.com/missing",
    "//example.com/missing",
    "mailto:hello@example.com",
  ])("may be %j", (href) => {
    expect(brokenOn("faq.html", `<a href="${href}">link</a>`)).toEqual([]);
  });

  it.each(["/missing", "/FAQ", "/menus", "/menus/winter%20menu.pdf", "missing", "/faq/missing", "/%zz"])(
    "may not be %j",
    (href) => {
      expect(brokenOn("faq.html", `<a href="${href}">link</a>`)).toEqual([href]);
    },
  );

  it("are resolved from the page they are on", () => {
    const html = '<a href="spring">spring</a> <a href="../faq">FAQ</a> <a href="faq">FAQ</a>';
    expect(brokenOn("past/index.html", html)).toEqual(["faq"]);
    expect(brokenOn("index.html", html)).toEqual(["spring"]);
  });

  it("are read the way a browser reads them", () => {
    const html = `
      <!-- <a href="/in-a-comment">no</a> -->
      <script>const html = '<a href="/in-a-script">no</a>';</script>
      <a href=/unquoted>yes</a>
      <A CLASS="a>b" HREF="/upper-case">yes</A>
      <a href="/salt&amp;butter">yes</a>`;
    expect(brokenOn("index.html", html)).toEqual(["/unquoted", "/upper-case", "/salt&butter"]);
  });
});

describe("the check of a build folder", () => {
  async function build(pages: Record<string, string>) {
    const folder = await mkdtemp(join(tmpdir(), "link-check-"));
    onTestFinished(() => rm(folder, { recursive: true }));
    await mkdir(join(folder, "past"));
    for (const [file, html] of Object.entries(pages)) await writeFile(join(folder, file), html);
    return checkLinks(folder);
  }

  it("passes when every link has a page", async () => {
    await build({ "index.html": '<a href="/past/spring">x</a>', "past/spring.html": '<a href="/">x</a>' });
  });

  it("fails naming each broken link, the page it is on and what to do", async () => {
    const pages = { "index.html": '<a href="/polcies">x</a>', "past/spring.html": '<a href="/past/winter">x</a>' };
    const error = await build(pages).then(
      () => undefined,
      (reason: Error) => reason,
    );
    expect(error?.message).toContain("these links point to pages that don't exist");
    expect(error?.message).toContain('"/polcies" on the home page');
    expect(error?.message).toContain('"/past/winter" on /past/spring');
    expect(error?.message).toContain("fix the link, then publish. If you didn't, contact the maintainer.");
  });
});
