import { fail, json, workerOk } from "@/lib/http";
import { contentTypeFor, signedPut } from "@/lib/storage";

export async function POST(request: Request) {
  if (!workerOk(request)) return fail("Worker token rejected.", 401);
  const body = await request.json().catch(() => null);
  const key = String(body?.key || "");
  const contentType = String(body?.contentType || contentTypeFor(key));
  try {
    const uploadUrl = await signedPut(key, contentType);
    return json({ key, uploadUrl });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not start the upload.", 400);
  }
}
