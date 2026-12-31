import { prisma } from "@/lib/db";
import { fail, json, workerOk } from "@/lib/http";
import { applyComplete } from "@/lib/worker-results";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!workerOk(request)) return fail("Worker token rejected.", 401);
  const { id } = await context.params;
  const job = await prisma.job.findUnique({ where: { id } });
  if (!job) return fail("Job not found.", 404);
  if (job.status === "cancelled") return json({ ok: true, cancel: true });
  if (job.status !== "running") return fail("That job is no longer running.", 409);
  const body = await request.json().catch(() => ({}));
  try {
    await applyComplete(job, (body.result || {}) as Record<string, unknown>);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save the job result";
    return fail(message, 500);
  }
  return json({ ok: true });
}
