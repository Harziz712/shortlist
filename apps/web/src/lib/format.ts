import { utcOffset } from "@landoro/core";

export function ago(date: Date | null): string {
  if (!date) return "Date not given";
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (days <= 0) return "Posted today";
  if (days === 1) return "Posted yesterday";
  if (days < 30) return `Posted ${days} days ago`;
  return `Posted ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
}
export const SOURCE_LINKS = { himalayas: "View on Himalayas", greenhouse: "View on Greenhouse", lever: "View on Lever", ashby: "View on Ashby", sample: "Sample listing" } as const;
export const VERDICTS = { yes: "Open to you", unclear: "Check location", no: "Not open to you" } as const;

export function when(date: Date, timeZone: string): string {
  const local = (d: Date) => new Date(d.getTime() + utcOffset(timeZone, d) * 3_600_000);
  const day = (d: Date) => local(d).toISOString().slice(0, 10);
  const time = local(date).toISOString().slice(11, 16);
  if (day(date) === day(new Date())) return `Today ${time}`;
  return `${local(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })} ${time}`;
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
