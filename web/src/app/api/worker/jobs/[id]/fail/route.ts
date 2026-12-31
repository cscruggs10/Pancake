import { prisma } from "@/lib/db";
import { fail, json, workerOk } from "@/lib/http";
import { applyFailure } from "@/lib/worker-results";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!workerOk(request)) return fail("Worker token rejected.", 401);
  const { id } = await context.params;
  const job = await prisma.job.findUnique({ where: { id } });
  if (!job) return fail("Job not found.", 404);
  if (job.status !== "running") return json({ ok: true, ignored: true });
  const body = await request.json().catch(() => ({}));
  await applyFailure(job, String(body.error || "Worker failed"));
  return json({ ok: true });
}
