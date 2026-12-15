import { prisma } from "@/lib/db";
import { fail, json, workerOk } from "@/lib/http";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!workerOk(request)) return fail("Worker token rejected.", 401);
  const { id } = await context.params;
  const job = await prisma.job.findUnique({ where: { id } });
  if (!job || job.status === "cancelled") return json({ cancel: true });
  const body = await request.json().catch(() => ({}));
  const progress = Math.max(0, Math.min(100, Math.round(Number(body.progress) || 0)));
  const message = String(body.message || "").slice(0, 300);
  await prisma.job.update({ where: { id }, data: { progress, message } });
  if (job.outputId) {
    await prisma.output.update({ where: { id: job.outputId }, data: { progress, status: "running" } });
  }
  if (job.type === "render_edit") {
    const editId = (job.payload as { editId?: unknown })?.editId;
    if (typeof editId === "string") {
      await prisma.clipEdit.update({ where: { id: editId }, data: { progress, status: "rendering", error: null } }).catch(() => undefined);
    }
  }
  if (job.gameId && (job.type === "ingest" || job.type === "index_scoreboard")) {
    const status = /retriev/i.test(message) ? "retrieving" : "preparing";
    await prisma.game.update({
      where: { id: job.gameId },
      data: { status, statusDetail: message || null, error: null },
    });
  }
  const fresh = await prisma.job.findUnique({ where: { id } });
  return json({ cancel: fresh?.status === "cancelled" });
}
