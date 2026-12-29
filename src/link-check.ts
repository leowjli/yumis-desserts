import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { parse, type DefaultTreeAdapterTypes } from "parse5";

export function linkCheck(): AstroIntegration {
  return {
    name: "link-check",
    hooks: { "astro:build:done": ({ dir }) => checkLinks(fileURLToPath(dir)) },
  };
}

/** Fails when a page in the build folder links to a page or file that is not in it. */
export async function checkLinks(folder: string): Promise<void> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)));
  const pages = new Map<string, string>();
  for (const file of files.filter(isPage)) {
    pages.set(file, await readFile(join(folder, file), "utf8"));
  }
  const broken = findBrokenLinks(files, pages);
  if (broken.length > 0) {
    throw new Error(
      [
        "The site was not published, because these links point to pages that don't exist:",
        ...broken.map(({ href, page }) => `  "${href}" on ${page === "/" ? "the home page" : page}`),
        "If you typed the link in Sanity, open that text there, fix the link, then publish. If you didn't, contact the maintainer.",
      ].join("\n"),
    );
  }
}

export interface BrokenLink {
  href: string;
  /** The path of the page the link is on, such as "/faq". */
  page: string;
}

/**
 * Finds links to pages and files that were not built.
 *
 * @param files every built file, relative to the build folder. Letter case counts, as it does on Cloudflare.
 * @param pages the HTML of each built page, keyed by its name in `files`
 */
export function findBrokenLinks(files: string[], pages: ReadonlyMap<string, string>): BrokenLink[] {
  const served = new Set(files.flatMap(servedPaths));
  return [...pages].flatMap(([file, html]) => {
    const page = pagePath(file);
    return [...new Set(linkTargets(parse(html)))]
      .filter((href) => {
        const url = URL.parse(href, site + page);
        return url?.origin === site && !served.has(url.pathname);
      })
      .map((href) => ({ href, page }));
  });
}

/** Stands in for the site's address, so that every link resolves the way a browser would. */
const site = "https://site.invalid";

const isPage = (file: string) => file.endsWith(".html");

/** Cloudflare serves faq.html at /faq and a/index.html at /a/. */
function pagePath(file: string): string {
  return `/${file}`.replace(/(?<=\/)index\.html$|\.html$/, "");
}

/** Every path that reaches the file. Cloudflare redirects /faq.html and /faq/ to /faq. */
function servedPaths(file: string): string[] {
  const bare = pagePath(file).replace(/\/$/, "");
  const paths = isPage(file) ? [`/${file}`, bare, `${bare}/`] : [`/${file}`];
  return paths.map((path) => new URL(path, site).pathname);
}

function linkTargets(node: DefaultTreeAdapterTypes.Node): string[] {
  const href = "attrs" in node && node.tagName === "a" && node.attrs.find(({ name }) => name === "href");
  const children = "childNodes" in node ? node.childNodes.flatMap(linkTargets) : [];
  return href ? [href.value, ...children] : children;
}
