import { getContainerRenderer } from "@astrojs/react/container-renderer";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { loadRenderers } from "astro:container";
import { afterEach, describe, expect, it, vi } from "vitest";
import PolicyPage, { getStaticPaths } from "../src/pages/[policy].astro";
import FaqPage from "../src/pages/faq.astro";
import HomePage from "../src/pages/index.astro";

const container = await AstroContainer.create({
  renderers: await loadRenderers([getContainerRenderer()]),
});

afterEach(() => vi.unstubAllGlobals());

async function renderSite(documents: Record<string, unknown> = {}) {
  const result = { popUps: [], siteSettings: null, ...documents };
  vi.stubGlobal("fetch", async () => Response.json({ result }));
  const pages: Record<string, string> = {
    "/": await container.renderToString(HomePage),
    "/faq": await container.renderToString(FaqPage),
  };
  for (const { params, props } of await getStaticPaths()) {
    pages[`/${params.policy}`] = await container.renderToString(PolicyPage, { params, props });
  }
  return pages;
}

function text(words: string, href?: string) {
  return {
    body: [
      {
        _type: "block",
        markDefs: href ? [{ _type: "link", _key: "link", href }] : [],
        children: [{ _type: "span", text: words, marks: href ? ["link"] : [] }],
      },
    ],
  };
}

describe("text pages", () => {
  it("say they are coming soon before anything is published, and the home page leaves out About", async () => {
    const pages = await renderSite();
    expect(pages["/faq"]).toContain("Our FAQ is coming soon.");
    expect(pages["/terms"]).toContain("Our Terms page is coming soon.");
    expect(pages["/privacy"]).toContain("Our Privacy Policy page is coming soon.");
    expect(pages["/refunds"]).toContain("Our Refund Policy page is coming soon.");
    expect(pages["/"]).not.toContain("About");
  });

  it("show the published text", async () => {
    const pages = await renderSite({
      about: text("We bake Salt bread."),
      faq: { questions: [{ question: "Do you ship?", answer: text("No, pick up only.").body }] },
      refundPolicy: text("Refunds until the cutoff."),
    });
    expect(pages["/"]).toMatch(/About<\/h2>.*<p>We bake Salt bread\.<\/p>/s);
    expect(pages["/faq"]).toMatch(/Do you ship\?<\/h2>.*<p>No, pick up only\.<\/p>/s);
    expect(pages["/refunds"]).toContain("<p>Refunds until the cutoff.</p>");
    expect(pages["/refunds"]).not.toContain("coming soon");
  });

  it("show HTML typed into Sanity as plain text", async () => {
    const { "/terms": terms } = await renderSite({ terms: text('<img src="x" onerror="alert(1)">') });
    expect(terms).toContain("&lt;img src=");
    expect(terms).not.toContain("<img");
  });

  it("turn a link in the text into a link on the page", async () => {
    const { "/terms": terms } = await renderSite({ terms: text("our refunds", "/refunds") });
    expect(terms).toContain('<p><a href="/refunds">our refunds</a></p>');
  });
});

describe("every page", () => {
  // The main landmark is how a screen reader user skips what repeats on each page (WCAG 2.4.1).
  it("has one main landmark", async () => {
    for (const html of Object.values(await renderSite())) {
      expect(html.match(/<main[\s>]/g)).toHaveLength(1);
    }
  });

  it("starts the headings of text under an h2 one level down", async () => {
    const headed = {
      body: ["h2", "h3"].map((style) => ({
        _type: "block",
        style,
        children: [{ _type: "span", text: style === "h2" ? "Heading" : "Small heading" }],
      })),
    };
    const pages = await renderSite({
      about: headed,
      faq: { questions: [{ question: "Do you ship?", answer: headed.body }] },
      terms: headed,
    });
    for (const path of ["/", "/faq"]) {
      expect(pages[path]).toMatch(/<h3>Heading<\/h3><h4>Small heading<\/h4>/);
    }
    expect(pages["/terms"]).toMatch(/<h2>Heading<\/h2><h3>Small heading<\/h3>/);
  });
});

describe("the footer", () => {
  const instagramUrl = "https://www.instagram.com/yumisdesserts/";
  const pageLinks = ["/faq", "/terms", "/privacy", "/refunds"].map((path) => `href="${path}"`);

  function footers(pages: Record<string, string>) {
    return Object.values(pages).map((html) => html.slice(html.indexOf("<footer")));
  }

  it("links to Instagram, the contact email, the FAQ and every policy on every page", async () => {
    const siteSettings = { instagramUrl, contactEmail: "hello@example.com" };
    for (const footer of footers(await renderSite({ siteSettings }))) {
      for (const link of [`href="${instagramUrl}"`, 'href="mailto:hello@example.com"', ...pageLinks]) {
        expect(footer).toContain(link);
      }
    }
  });

  it("leaves out the email link while there is no contact email", async () => {
    for (const footer of footers(await renderSite({ siteSettings: { instagramUrl, contactEmail: null } }))) {
      expect(footer).toContain(`href="${instagramUrl}"`);
      expect(footer).not.toContain("mailto:");
    }
  });
});
