const LONG = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** `2026-06-30` as "30 June 2026", the same in every time zone. */
export function longDate(iso: string): string {
  return LONG.format(new Date(iso));
}
