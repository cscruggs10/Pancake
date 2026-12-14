import { Readable } from "stream";
import { fail, json } from "@/lib/http";
import { putStream, verifyPut } from "@/lib/storage";

export const runtime = "nodejs";

export async function PUT(request: Request) {
  const url = new URL(request.url);
  const key = url.searchParams.get("key") || "";
  const exp = Number(url.searchParams.get("exp") || 0);
  const sig = url.searchParams.get("sig") || "";
  if (!(await verifyPut(key, exp, sig))) return fail("Upload link expired.", 403);
  if (!request.body) return fail("Empty upload.");
  await putStream(key, Readable.fromWeb(request.body as never));
  return json({ ok: true, key });
}
