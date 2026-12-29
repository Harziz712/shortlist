import { renderCv } from "@/lib/cv";
import { draftFor, getAccount, getMatch } from "@/lib/store";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const account = await getAccount();
  const row = account && Number.isInteger(id) ? await getMatch(account.userId, id) : null;
  if (!account || !row) return new Response("That job is no longer available.", { status: 404 });
  const pdf = await renderCv(account.profile, draftFor(account, row));
  const clean = (s: string) => s.normalize("NFKD").replace(/[^\w ]+/g, "").trim().replace(/\s+/g, "_").slice(0, 60);
  const name = `${clean(account.profile.name)}_CV_${clean(row.job.company)}.pdf`;
  const mode = new URL(request.url).searchParams.has("download") ? "attachment" : "inline";
  return new Response(new Uint8Array(pdf), {
    headers: { "content-type": "application/pdf", "content-disposition": `${mode}; filename="${name}"`, "cache-control": "private, no-store" },
  });
}
