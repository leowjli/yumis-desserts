interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  DEPLOY_HOOK_URL?: string;
}

export default {
  // Runs only when no file in dist/ matches. ASSETS keeps the _headers rules on the 404.
  fetch: (request: Request, env: Env) => env.ASSETS.fetch(request),

  async scheduled(_controller: unknown, env: Env) {
    if (!env.DEPLOY_HOOK_URL) {
      throw new Error("The daily rebuild did not run: the DEPLOY_HOOK_URL secret is not set. See README.md.");
    }
    const response = await fetch(env.DEPLOY_HOOK_URL, { method: "POST" });
    if (!response.ok) {
      throw new Error(`The daily rebuild did not start: the deploy hook answered HTTP ${response.status}.`);
    }
  },
};
