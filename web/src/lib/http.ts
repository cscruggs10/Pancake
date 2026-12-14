import { NextResponse } from "next/server";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function bearerOk(req: Request, token: string) {
  const header = req.headers.get("authorization") || "";
  const expected = `Bearer ${token}`;
  if (!token || header.length !== expected.length) return false;
  let out = 0;
  for (let i = 0; i < header.length; i++) out |= header.charCodeAt(i) ^ expected.charCodeAt(i);
  return out === 0;
}

export function workerOk(req: Request) {
  return bearerOk(req, process.env.WORKER_TOKEN || "");
}

export function agentOk(req: Request) {
  return bearerOk(req, process.env.SUPPORT_AGENT_TOKEN || "");
}
