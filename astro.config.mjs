import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import { SENTRY_DSN } from "./src/monitoring.ts";

const cloudflareBranch = process.env.WORKERS_CI_BRANCH;
const sentryEnvironment = cloudflareBranch ? (cloudflareBranch === "main" ? "production" : "preview") : null;

const connectSources = ["'self'", "https://cloudflareinsights.com"];
if (SENTRY_DSN) connectSources.push(new URL(SENTRY_DSN).origin);

export default defineConfig({
  integrations: [react()],
  markdown: {
    syntaxHighlight: false,
  },
  vite: {
    define: {
      __SENTRY_ENVIRONMENT__: JSON.stringify(sentryEnvironment),
      __SENTRY_DEBUG__: false,
    },
  },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self'",
        `connect-src ${connectSources.join(" ")}`,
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
