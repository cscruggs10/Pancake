import { requireApiUser } from "@/lib/auth";
import {
  acceptSuggestion,
  cancelClip,
  markPosted,
  markReadyToPost,
  nudgeClip,
  publishClip,
  queueMov,
  queueVertical,
  reviewClip,
  saveEdit,
  savePostSelection,
} from "@/lib/clip-actions";
import { prisma } from "@/lib/db";
import { fail, json } from "@/lib/http";
import { toClip } from "@/lib/serializers";

async function load(userIdFamily: string, id: string) {
  return prisma.clip.findFirst({
    where: { id, familyId: userIdFamily, deletedAt: null },
    include: { outputs: { orderBy: { createdAt: "asc" } }, posts: true },
  });
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const clip = await load(user.familyId, id);
  if (!clip) return fail("Clip not found.", 404);
  return json({ clip: await toClip(clip), posts: clip.posts });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const ok = await cancelClip(user, id);
  if (!ok) return fail("Clip not found.", 404);
  return json({ ok: true });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const action = String(body?.action || "");
  if (action === "nudge") {
    const result = await nudgeClip(user, id, Number(body.startOffset), Number(body.endOffset));
    if (!result) return fail("Clip not found.", 404);
    return json(result);
  }
  if (action === "post-raw") {
    const ok = await markReadyToPost(user, id);
    if (!ok) return fail("Approve the clip before posting.", 400);
    return json({ ok: true });
  }
  if (action === "edit") {
    const aspect = body.aspect === "wide" ? "wide" : "vertical";
    const output = await saveEdit(user, id, {
      aspect,
      scoreStrip: body.scoreStrip !== false,
      framing: String(body.framing || "center"),
      caption: String(body.caption || ""),
    });
    if (!output) return fail("Approve the clip before editing.", 400);
    return json({ outputId: output.id });
  }
  if (action === "posted") {
    const results = await publishClip(user, id);
    const marked = await markPosted(user, id);
    if (!marked) return fail("This clip is not ready to post.", 400);
    return json({ results: results || [] });
  }
  if (action === "review") {
    const decision = body.decision === "rejected" ? "rejected" : "approved";
    const result = await reviewClip(user, id, decision);
    if (!result) return fail("Approve the clip after it finishes rendering.", 400);
    return json({ reviewStatus: result });
  }
  if (action === "accept") {
    const result = await acceptSuggestion(user, id);
    if (!result) return fail("There isn't a suggested score to use.", 400);
    return json({ ok: true });
  }
  if (action === "cancel") {
    const ok = await cancelClip(user, id);
    if (!ok) return fail("Clip not found.", 404);
    return json({ ok: true });
  }
  if (action === "vertical") {
    let output;
    try {
      output = await queueVertical(user, id, Array.isArray(body.keyframes) ? body.keyframes : [], Boolean(body.upscale));
    } catch (error) {
      const status = (error as { status?: number }).status || 400;
      return fail(error instanceof Error ? error.message : "Could not queue that render.", status);
    }
    if (!output) return fail("Approve the raw clip before making a vertical.", 400);
    return json({ outputId: output.id });
  }
  if (action === "mov") {
    const output = await queueMov(user, id, String(body.sourceKey || ""));
    if (!output) return fail("That file isn't ready to export.", 400);
    return json({ outputId: output.id });
  }
  if (action === "posts") {
    const saved = await savePostSelection(user, id, Array.isArray(body.targets) ? body.targets : []);
    if (!saved) return fail("Approve the clip before choosing where it goes.", 400);
    return json({ posts: saved });
  }
  if (action === "publish") {
    const results = await publishClip(user, id);
    if (!results) return fail("Clip not found.", 404);
    return json({ results });
  }
  return fail("Unknown action.");
}
