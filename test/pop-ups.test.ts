import { describe, expect, it } from "vitest";
import { day, hours, moment, nextPopUp } from "../src/pop-ups";
import { parseSiteContent } from "../src/sanity";
import { flavor, host, popUp as completePopUp } from "./fixtures";

function nextPlace(popUps: ReturnType<typeof popUp>[], now: string): string | undefined {
  const content = parseSiteContent({ popUps, siteSettings: null });
  return nextPopUp(content.popUps, Temporal.Instant.from(now))?.placeName;
}

/** A Pop-up from 11 AM to 3 PM Pacific, with Preorders over before it. */
function popUp(date: string, placeName: string) {
  return completePopUp({
    date,
    placeName,
    preorderOpening: "2026-01-01T18:00:00Z",
    preorderCutoff: "2026-01-02T18:00:00Z",
  });
}

describe("the Next Pop-up", () => {
  it("is nothing when there are no Pop-ups", () => {
    expect(nextPlace([], "2026-01-10T12:00-08:00")).toBeUndefined();
  });

  it("is the only upcoming Pop-up", () => {
    expect(nextPlace([popUp("2026-01-17", "Ballard")], "2026-01-10T12:00-08:00")).toBe("Ballard");
  });

  it("is the earlier of two upcoming Pop-ups", () => {
    const popUps = [popUp("2026-01-24", "Fremont"), popUp("2026-01-17", "Ballard")];
    expect(nextPlace(popUps, "2026-01-10T12:00-08:00")).toBe("Ballard");
  });

  it("stays the same during the Pop-up and moves on once it ends", () => {
    const popUps = [popUp("2026-01-10", "Ballard"), popUp("2026-01-17", "Fremont")];
    expect(nextPlace(popUps, "2026-01-10T14:59-08:00")).toBe("Ballard");
    expect(nextPlace(popUps, "2026-01-10T15:00-08:00")).toBe("Fremont");
  });

  it("is nothing when the only Pop-up ended earlier today", () => {
    expect(nextPlace([popUp("2026-01-10", "Ballard")], "2026-01-10T18:00-08:00")).toBeUndefined();
  });

  it("ends at the Pacific clock time on days when the clocks change", () => {
    const spring = [popUp("2026-03-08", "Ballard")];
    expect(nextPlace(spring, "2026-03-08T21:59Z")).toBe("Ballard");
    expect(nextPlace(spring, "2026-03-08T22:00Z")).toBeUndefined();

    const autumn = [popUp("2026-11-01", "Ballard")];
    expect(nextPlace(autumn, "2026-11-01T22:59Z")).toBe("Ballard");
    expect(nextPlace(autumn, "2026-11-01T23:00Z")).toBeUndefined();
  });
});

describe("the Pop-up the site shows", () => {
  function parse(change: Record<string, unknown> = {}) {
    return parseSiteContent({ popUps: [completePopUp(change)], siteSettings: null }).popUps[0]!;
  }

  it("shows every time in Pacific with PT", () => {
    const shown = parse();
    expect(day(shown)).toBe("Saturday, January 10");
    expect(hours(shown)).toMatch(/^11:00\sAM\s–\s3:00\sPM PT$/);
    expect(moment(shown.preorderOpening)).toMatch(/^Mon, Jan 5, 10:00\sAM PT$/);
    expect(moment(shown.preorderCutoff)).toMatch(/^Wed, Jan 7, 11:59\sPM PT$/);
  });

  it("keeps the Menu in the order Sanity gives it", () => {
    const menu = [flavor({ name: "Korean corn cheese" }), flavor({ name: "Original" })];
    expect(parse({ menu }).menu.map(({ name }) => name)).toEqual(["Korean corn cheese", "Original"]);
  });

  it("has a Host only when it is a Collab", () => {
    expect(parse().host?.name).toBe("Kimchi House");
    expect(parse({ host: null }).host).toBeUndefined();
  });

  it("stops the build, naming the Pop-up and everything to fix", () => {
    const change = {
      mapUrl: "http://maps.example.com",
      host: host({ url: "https://example.com" }),
      menu: [flavor({ photo: null })],
    };
    expect(() => parse(change)).toThrow(
      "The Pop-up Ballard on 2026-01-10 can't be shown. Map link must start with https://. " +
        "Host Kimchi House: Link must be a link on instagram.com. Flavor Original: Photo is missing. " +
        "Fix that in Sanity, then publish.",
    );
  });

  it("stops the build when a Flavor on the Menu no longer exists", () => {
    expect(() => parse({ menu: [null] })).toThrow("Name is missing.");
  });

  it("stops the build on an Instagram link to another site", () => {
    const siteSettings = { instagramUrl: "https://example.com" };
    expect(() => parseSiteContent({ popUps: [], siteSettings })).toThrow(
      "Instagram link must be a link on instagram.com.",
    );
  });
});
