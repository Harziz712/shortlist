export function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

/** Hours ahead of UTC right now, e.g. 1 for Lagos or 5.5 for Kolkata. */
export function utcOffset(timeZone: string, at = new Date()): number {
  const part = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "";
  const m = part.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) + Number(m[3] ?? 0) / 60) : 0;
}

/** The person's own calendar day and hour. */
export function localNow(timeZone: string, at = new Date()): { day: string; hour: number; time: string } {
  const local = new Date(at.getTime() + utcOffset(timeZone, at) * 3_600_000).toISOString();
  return { day: local.slice(0, 10), hour: Number(local.slice(11, 13)), time: local.slice(11, 16) };
}

/** When the person's current day began. */
export function localMidnight(timeZone: string, at = new Date()): Date {
  const offset = utcOffset(timeZone, at);
  return new Date(Date.parse(`${localNow(timeZone, at).day}T00:00:00Z`) - offset * 3_600_000);
}
