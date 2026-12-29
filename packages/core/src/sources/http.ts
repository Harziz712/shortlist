export type FetchLike = typeof fetch;

export async function getJson(url: string, fetcher: FetchLike): Promise<unknown> {
  const res = await fetcher(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  if (res.status === 404) throw new Error("No job board found at that address");
  if (res.status === 429) throw new Error("Asked too often. Try again in an hour");
  if (!res.ok) throw new Error(`The site answered with an error (${res.status})`);
  return res.json();
}

export type Raw = Record<string, unknown>;
export const isRaw = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string => (typeof v === "string" ? v : "");
export const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
export const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export function date(v: unknown): Date | null {
  const d = typeof v === "number" ? new Date(v < 1e11 ? v * 1000 : v) : typeof v === "string" && v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
}
export function money(min: number | null, max: number | null, currency: string, period: string): string | null {
  if (!min && !max) return null;
  const f = (n: number) => n.toLocaleString("en-US");
  const range = min && max && min !== max ? `${f(min)}–${f(max)}` : f((max || min)!);
  return `${currency ? `${currency} ` : ""}${range}${period ? ` ${period}` : ""}`;
}
