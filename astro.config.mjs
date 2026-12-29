import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import { linkCheck } from "./src/link-check.ts";

export default defineConfig({
  integrations: [react(), linkCheck()],
  build: {
    // Cloudflare serves faq.html at /faq, but redirects /faq to /faq/ for faq/index.html.
    format: "file",
  },
  markdown: {
    syntaxHighlight: false,
  },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' https://cdn.sanity.io",
        "connect-src 'self' https://cloudflareinsights.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: {
        resources: ["'self'", "https://static.cloudflareinsights.com"],
      },
      styleDirective: {
        resources: ["'self'"],
      },
    },
  },
});
