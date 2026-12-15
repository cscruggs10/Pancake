import { Readable } from "stream";
import { contentTypeFor, localStat, openLocal, verifyGet } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const key = url.searchParams.get("key") || "";
  const exp = Number(url.searchParams.get("exp") || 0);
  const sig = url.searchParams.get("sig") || "";
  const download = url.searchParams.get("download") || "";
  if (!(await verifyGet(key, exp, sig, download))) return new Response("This link expired. Reload the page.", { status: 403 });
  let info;
  try {
    info = await localStat(key);
  } catch {
    return new Response("File not found", { status: 404 });
  }
  const type = contentTypeFor(key);
  const range = request.headers.get("range");
  const shared: Record<string, string> = {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=60",
  };
  if (download) {
    const named = download === "1" ? url.searchParams.get("name") || "pancake.mp4" : download;
    shared["Content-Disposition"] = `attachment; filename="${named.replace(/"/g, "")}"`;
  }
  if (range) {
    const match = /bytes=(\d+)-(\d*)/.exec(range);
    if (!match) return new Response(null, { status: 416 });
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : info.size - 1;
    if (start > end || end >= info.size) return new Response(null, { status: 416 });
    const stream = openLocal(key, start, end);
    return new Response(Readable.toWeb(stream) as ReadableStream, {
      status: 206,
      headers: {
        ...shared,
        "Content-Length": String(end - start + 1),
        "Content-Range": `bytes ${start}-${end}/${info.size}`,
      },
    });
  }
  const stream = openLocal(key);
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    headers: { ...shared, "Content-Length": String(info.size) },
  });
}
