export interface PopUp {
  start: Temporal.ZonedDateTime;
  end: Temporal.ZonedDateTime;
  placeName: string;
}

export function nextPopUp(popUps: PopUp[], now: Temporal.Instant): PopUp | undefined {
  return popUps
    .filter(({ end }) => Temporal.Instant.compare(end.toInstant(), now) > 0)
    .sort((a, b) => Temporal.ZonedDateTime.compare(a.start, b.start))[0];
}
