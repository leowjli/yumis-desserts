// Documents shaped as the build reads them from Sanity.

type Change = Record<string, unknown>;

export function flavor(change: Change = {}) {
  return {
    name: "Original",
    photo: { url: "https://cdn.sanity.io/images/1r66ed8s/production/original-1200x900.jpg" },
    photoAlt: "A golden salt bread with flaky salt on top.",
    description: "Butter and salt.",
    ...change,
  };
}

export function host(change: Change = {}) {
  return { name: "Kimchi House", url: "https://www.instagram.com/kimchihouse/", logo: null, ...change };
}

/** A Pop-up on Saturday 2026-01-10 from 11 AM to 3 PM Pacific. */
export function popUp(change: Change = {}) {
  return {
    date: "2026-01-10",
    startTime: "11:00",
    endTime: "15:00",
    placeName: "Ballard",
    placeAddress: "5300 Ballard Ave NW, Seattle",
    mapUrl: "https://maps.app.goo.gl/abc123",
    host: host(),
    announcementUrl: "https://www.instagram.com/p/abc123/",
    preorderOpening: "2026-01-05T18:00:00Z",
    preorderCutoff: "2026-01-08T07:59:00Z",
    description: "Our January Pop-up.",
    menu: [flavor()],
    ...change,
  };
}
