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

/** Renders every page from the documents Sanity would answer with. */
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
        markDefs: [{ _type: "link", _key: "link", href }],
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

  it("keep safe links and drop script links", async () => {
    const pages = await renderSite({
      terms: text("our refunds", "/refunds"),
      privacyPolicy: text("click me", "javascript:alert(1)"),
    });
    expect(pages["/terms"]).toContain('<p><a href="/refunds">our refunds</a></p>');
    expect(pages["/privacy"]).toContain("<p>click me</p>");
    expect(pages["/privacy"]).not.toContain("javascript:");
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
