import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SENTRY_DSN } from "../src/monitoring";

const pages = globSync("dist/**/*.html");

function cspDirectives(html: string): Map<string, string[]> {
  const metas = [
    ...html.matchAll(/<meta[^>]*http-equiv="content-security-policy"[^>]*>/gi),
  ];
  expect(metas).toHaveLength(1);
  const content = metas[0]![0].match(/content="([^"]*)"/)![1]!;
  return new Map(
    content
      .split(";")
      .map((directive) => directive.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...sources]) => [name!, sources]),
  );
}

function inlineBodies(html: string, tag: "script" | "style"): string[] {
  const pattern = new RegExp(`<${tag}(?![^>]*\\ssrc=)[^>]*>([\\s\\S]*?)</${tag}>`, "gi");
  return [...html.matchAll(pattern)].map((match) => match[1]!);
}

function sha256(body: string): string {
  return `'sha256-${createHash("sha256").update(body).digest("base64")}'`;
}

describe("Content Security Policy meta tag", () => {
  it("is checked on at least one built page", () => {
    expect(pages.length).toBeGreaterThan(0);
  });

  it.each(pages)("%s allows exactly its own inline scripts and styles", (page) => {
    const html = readFileSync(page, "utf8");
    const directives = cspDirectives(html);

    for (const sources of directives.values()) {
      expect(sources).not.toContain("'unsafe-inline'");
    }
    for (const body of inlineBodies(html, "script")) {
      expect(directives.get("script-src")).toContain(sha256(body));
    }
    for (const body of inlineBodies(html, "style")) {
      expect(directives.get("style-src")).toContain(sha256(body));
    }
  });

  it.skipIf(!SENTRY_DSN).each(pages)("%s allows sending errors to Sentry", (page) => {
    const directives = cspDirectives(readFileSync(page, "utf8"));
    expect(directives.get("connect-src")).toContain(new URL(SENTRY_DSN!).origin);
  });
});

describe("_headers", () => {
  const rules = new Map<string, Map<string, string>>();
  let current: Map<string, string> | undefined;
  for (const line of readFileSync("dist/_headers", "utf8").split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (/^\s/.test(line)) {
      const separator = line.indexOf(":");
      current!.set(line.slice(0, separator).trim().toLowerCase(), line.slice(separator + 1).trim());
    } else {
      current = new Map();
      rules.set(line.trim(), current);
    }
  }

  it.each([
    ["content-security-policy", "frame-ancestors 'none'"],
    ["x-frame-options", "DENY"],
    ["strict-transport-security", "max-age=63072000; includeSubDomains"],
    ["x-content-type-options", "nosniff"],
    ["referrer-policy", "strict-origin-when-cross-origin"],
    ["permissions-policy", "camera=(), microphone=(), geolocation=(), payment=()"],
  ])("sets %s on every path", (name, value) => {
    expect(rules.get("/*")?.get(name)).toBe(value);
  });
});
