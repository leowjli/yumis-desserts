import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("the home page contains the id the uptime monitor looks for", () => {
  expect(readFileSync("dist/index.html", "utf8")).toContain('id="next-pop-up"');
});
