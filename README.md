# Yumi's Desserts

The website for Yumi's Desserts, a Seattle bakery that sells handmade Salt bread at Pop-ups. It is an Astro site served by Cloudflare. See [`GLOSSARY.md`](GLOSSARY.md) for the words the site uses.

## Work on the site

You need the Node version in `.node-version`.

1. Install the dependencies with `npm install`.
2. Start a local site that reloads as you edit with `npm run dev`.
3. Check types, build into `dist/`, and run the tests with `npm run build`.
4. Serve the built `dist/` the way Cloudflare does, security headers included, with `npm run preview`. Run `npm run build` first.
5. Check every page against the WCAG 2.2 A and AA rules with `npm run accessibility`. It builds the site from sample content instead of Sanity, then loads each page in a headless Chromium at 1280 and 320 pixels wide. Any failure names the page, the rule and the element. The first time, install the browser with `npx playwright install --only-shell chromium`.

The build reads the published content from Sanity, so it needs a network connection. If something is missing or wrong, the build stops with a message that says what to fix.

## Text pages and links

About, the FAQ and the policy pages are written in Sanity. `src/text-pages.ts` lists them once, and the page addresses, the footer, the Sanity query and the Studio all follow that list. Until a page is first published, the site says that it is coming soon, and the home page leaves out About.

The build stops if a link on any page points to a page or file on this site that does not exist. The message names the link and the page it is on. The check does not cover links to other sites, or whether the part after `#` exists.

## Work on the Studio

Pop-ups, Flavors, Hosts, the text pages and site settings are edited at https://yumis-desserts.sanity.studio. Its code is in `studio/`, a separate package that the site build does not install. It also uses `src/text-pages.ts`, so deploy the Studio after you change that file.

`src/content-rules.ts` lists the required fields, the time order, and the allowed links. The Studio checks these rules before it publishes, and the build checks them again. When you change them, also deploy the Studio.

1. Go to `studio/` and install its dependencies with `npm install`.
2. Sign in to Sanity through the browser with `npx sanity login`.
3. Start a local Studio with `npm run dev`. It edits the same live content as the hosted one.
4. Publish your changes to the hosted Studio with `npm run deploy`. Merging to `main` does not deploy the Studio.

To install, sign in, deploy, and sign out in one step, run `npm run deploy:studio` from the repository root.

## How deploys work

Cloudflare Workers Builds is connected to this repository. Cloudflare builds and deploys the site on every push to `main`, when something is published in Sanity, and once a day at 10:00 UTC (3am Pacific in summer, 2am in winter). Cloudflare also builds each pull request and gives it a preview link. GitHub Actions runs `npm run build`, builds the Studio and runs `npm run accessibility` on every pull request.

The Worker's code only runs when an address matches no file, which means a 404, and for the daily rebuild. Workers Logs keeps each of those runs, with the address asked for and any error, for 3 days: in Cloudflare, open **Workers & Pages** > **yumis-desserts** > **Observability** > **Logs**. Most 404s are bots trying addresses such as `/wp-login.php`, which is normal.

Cloudflare keeps its own build token inside Cloudflare. No Cloudflare API token is stored in GitHub or in this repository. To run a Wrangler command that needs your Cloudflare account, sign in through the browser with `npx wrangler login` first.

## Set up the rebuilds

The Sanity and daily rebuilds each use their own Cloudflare deploy hook. A deploy hook is a URL that starts a build for anyone who has it, so never put one in this repository. If one leaks, delete it in Cloudflare, create a new one, and put it back in the same place.

In Cloudflare, go to **Workers & Pages** > **yumis-desserts** > **Settings** > **Builds** > **Deploy Hooks** and create two hooks for the `main` branch, named "Sanity publish" and "Daily rebuild".

- **Sanity publish:** put this URL only in a Sanity webhook. In the project's **API** settings at https://www.sanity.io/manage, create a webhook with the dataset `production`, the method POST, and the triggers create, update and delete. Leave drafts off and the filter empty.
- **Daily rebuild:** put this URL only in the Worker secret `DEPLOY_HOOK_URL`. Settings has two lists called "Variables and secrets", and only one of them reaches the Worker:
  - **Use** the **Variables and Secrets** section of **Settings** itself. Click **Add**, choose the type **Secret** (not Text, which the next deploy erases), name it `DEPLOY_HOOK_URL`, paste the URL as its value, and click **Deploy**.
  - **Don't use** the "Variables and secrets" list inside **Settings** > **Builds**, next to Deploy Hooks. Only the build can read that list, so the daily rebuild never sees the URL, and every build step and package can.

  To check, run `npx wrangler secret list`: it should list `DEPLOY_HOOK_URL`. The Worker in `worker/index.ts` calls the hook, and the schedule is in `wrangler.jsonc`. After the next run at 10:00 UTC, the "Daily rebuild" hook shows a "Last triggered" time instead of "Never".
