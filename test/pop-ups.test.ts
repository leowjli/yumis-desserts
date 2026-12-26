import { describe, expect, it } from "vitest";
import { nextPopUp } from "../src/pop-ups";
import { parseSiteContent } from "../src/sanity";

function nextPlace(popUps: ReturnType<typeof popUp>[], now: string): string | undefined {
  const content = parseSiteContent({ popUps, siteSettings: null });
  return nextPopUp(content.popUps, Temporal.Instant.from(now))?.placeName;
}

/** A Pop-up from 11 AM to 3 PM Pacific. */
function popUp(date: string, placeName: string) {
  return { date, startTime: "11:00", endTime: "15:00", placeName };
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
