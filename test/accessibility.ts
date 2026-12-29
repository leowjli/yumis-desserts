import { globSync, readFileSync } from "node:fs";
import { AxeBuilder } from "@axe-core/playwright";
import { build, preview } from "astro";
import { chromium } from "playwright";

const siteSettings = { instagramUrl: "https://www.instagram.com/yumisdesserts/" };

/** Rich text with each kind of block the Studio allows. */
function richText(words: string) {
  const block = (text: string, extra: object = {}) => ({
    _type: "block",
    style: "normal",
    markDefs: [],
    children: [{ _type: "span", text, marks: [] }],
    ...extra,
  });
  return [
    block("Heading", { style: "h2" }),
    block("Small heading", { style: "h3" }),
    block(words),
    block("A bulleted point", { listItem: "bullet", level: 1 }),
    block("A numbered point", { listItem: "number", level: 1 }),
    // A long address with no spaces, to catch sideways scrolling.
    block("https://www.instagram.com/yumisdesserts/a-very-long-address-with-no-spaces", {
      markDefs: [{ _type: "link", _key: "link", href: "/refunds" }],
      children: [{ _type: "span", text: "https://www.instagram.com/yumisdesserts/a-very-long-address", marks: ["link"] }],
    }),
  ];
}

const states = [
  { name: "coming soon", result: { popUps: [], siteSettings }, homeContains: "Next Pop-up coming soon" },
  {
    name: "Next Pop-up",
    result: {
      popUps: [
        {
          date: "2099-01-10",
          startTime: "11:00",
          endTime: "15:00",
          placeName: "Ballard",
          placeAddress: "5300 Ballard Ave NW, Seattle",
          mapUrl: "https://maps.app.goo.gl/abc123",
          host: {
            name: "Kimchi House",
            url: "https://www.instagram.com/kimchihouse/",
            logo: { url: "https://cdn.sanity.io/images/1r66ed8s/production/logo-1200x900.png" },
          },
          announcementUrl: "https://www.instagram.com/p/abc123/",
          preorderOpening: "2099-01-05T18:00:00Z",
          preorderCutoff: "2099-01-08T07:59:00Z",
          description: "Our January Pop-up.",
          menu: [
            {
              name: "Original",
              description: "Butter and salt.",
              photoAlt: "A golden salt bread with flaky salt on top.",
              photo: { url: "https://cdn.sanity.io/images/1r66ed8s/production/original-1200x900.jpg" },
            },
          ],
        },
      ],
      siteSettings: { ...siteSettings, contactEmail: "hello@example.com" },
      about: { body: richText("About the bakery.") },
      faq: { questions: [{ question: "How do I pick up a Preorder?", answer: richText("At the Pop-up.") }] },
      terms: { body: richText("The terms.") },
      privacyPolicy: { body: richText("The privacy policy.") },
      refundPolicy: { body: richText("The refund policy.") },
      accessibility: { body: richText("The accessibility statement.") },
    },
    homeContains: "Ballard",
  },
];

const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const widths = [1280, 320];
const offOriginImage = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"></svg>';
const realFetch = globalThis.fetch;
const failures: string[] = [];
const checked: string[] = [];

const browser = await chromium.launch();
for (const state of states) {
  globalThis.fetch = (input, init) =>
    new URL(input instanceof Request ? input.url : input).hostname.endsWith(".api.sanity.io")
      ? Promise.resolve(Response.json({ result: state.result }))
      : realFetch(input, init);
  await build({ logLevel: "warn" });
  if (!readFileSync("dist/index.html", "utf8").includes(state.homeContains)) {
    throw new Error(`The "${state.name}" home page lacks "${state.homeContains}", so the fixture was not used.`);
  }
  const server = await preview({ logLevel: "warn" });
  const origin = `http://localhost:${server.port}`;
  const paths = globSync("dist/**/*.html").map((file) => file.slice("dist".length).replace(/index\.html$/, ""));
  for (const path of paths) {
    for (const width of widths) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      await context.route("**/*", (route) => {
        const request = route.request();
        if (request.url().startsWith(`${origin}/`)) return route.continue();
        if (request.resourceType() === "image") return route.fulfill({ contentType: "image/svg+xml", body: offOriginImage });
        return route.abort();
      });
      const page = await context.newPage();
      await page.goto(origin + path);
      const { violations } = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
      const found = violations.map(({ id, tags, nodes }) => ({
        id,
        criteria: tags.flatMap((tag) => tag.match(/^wcag(\d)(\d)(\d+)$/)?.slice(1).join(".") ?? []).join(", "),
        nodes: nodes.map(({ target, html }) => ({ target: target.join(" "), html })),
      }));
      // axe has no rule for 1.4.10 Reflow, so check for sideways scrolling at 320px ourselves.
      if (width === 320) {
        const overflowing = await page.evaluate(() => {
          const { scrollWidth, clientWidth } = document.documentElement;
          if (scrollWidth <= clientWidth) return [];
          const passesEdge = (element: Element | null) => !!element && element.getBoundingClientRect().right > clientWidth;
          const outermost = [...document.body.querySelectorAll("*")].filter(
            (element) => passesEdge(element) && !passesEdge(element.parentElement),
          );
          return (outermost.length ? outermost : [document.documentElement]).map((element) => ({
            target: [element.tagName.toLowerCase(), ...[...element.classList].map((name) => `.${name}`)].join(""),
            html: element.outerHTML,
          }));
        });
        if (overflowing.length) found.push({ id: "reflow", criteria: "1.4.10", nodes: overflowing });
      }
      for (const { id, criteria, nodes } of found) {
        for (const { target, html } of nodes) {
          const snippet = html.replace(/\s+/g, " ").slice(0, 120);
          failures.push(`${path} [${state.name}, ${width}px] ${id} (WCAG ${criteria}): ${target} ${snippet}`);
        }
      }
      await context.close();
    }
  }
  checked.push(`${state.name}: ${paths.join(" ")}`);
  await server.stop();
}
await browser.close();

if (failures.length) {
  console.error(`${failures.length} WCAG 2.2 A or AA failures:\n${failures.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log(`No WCAG 2.2 A or AA failures at ${widths.join("px and ")}px on these pages:\n  ${checked.join("\n  ")}`);
}
