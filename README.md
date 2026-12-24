# Yumi's Desserts

The website for Yumi's Desserts, a Seattle bakery that sells handmade Salt bread at Pop-ups. It is an Astro site served by Cloudflare. See [`GLOSSARY.md`](GLOSSARY.md) for the words the site uses.

## Work on the site

You need the Node version in `.node-version`.

1. Install the dependencies with `npm install`.
2. Start a local site that reloads as you edit with `npm run dev`.
3. Check types, build into `dist/`, and run the tests with `npm run build`.
4. Serve the built `dist/` the way Cloudflare does, security headers included, with `npm run preview`. Run `npm run build` first.

## How deploys work

Cloudflare Workers Builds is connected to this repository. Cloudflare builds and deploys the site on every push to `main`. Cloudflare also builds each pull request and gives it a preview link. GitHub Actions runs `npm run build` on every pull request.

Cloudflare keeps its own build token inside Cloudflare. No Cloudflare API token is stored in GitHub or in this repository. To run a Wrangler command that needs your Cloudflare account, sign in through the browser with `npx wrangler login` first.
