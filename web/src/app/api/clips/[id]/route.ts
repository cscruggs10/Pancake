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
  savePostSelection,
} from "@/lib/clip-actions";
import { prisma } from "@/lib/db";
import { fail, json } from "@/lib/http";
import { activityKind, activityPlatform } from "@/lib/activity";
import { recordClipActivity } from "@/lib/clip-activity";
import { createClipEdit } from "@/lib/edits";
import { attachClipWork } from "@/lib/clip-work";
import { toClip } from "@/lib/serializers";

async function load(userIdFamily: string, id: string) {
  return prisma.clip.findFirst({
    where: { id, familyId: userIdFamily, deletedAt: null },
    include: { outputs: { orderBy: { createdAt: "asc" } }, posts: true, activities: { where: { editId: null }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "asc" as const } } },
  });
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const clip = await load(user.familyId, id);
  if (!clip) return fail("Clip not found.", 404);
  const [dto] = await attachClipWork([await toClip(clip)]);
  return json({ clip: dto, posts: clip.posts });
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
    const created = await createClipEdit(user, id, {
      startSec: Number(body.startSec),
      endSec: Number(body.endSec),
      aspect: String(body.aspect || "vertical"),
      framing: String(body.framing || "center"),
      title: String(body.title || body.caption || ""),
    });
    if (!created) return fail("Approve the clip before making an edit.", 400);
    if ("error" in created) return fail(created.error, 400);
    return json(created);
  }
  if (action === "posted") {
    const results = await publishClip(user, id);
    if (!results) return fail("Clip not found.", 404);
    const marked = await markPosted(user, id);
    const alreadyPosted = !marked
      ? await prisma.clip.findFirst({ where: { id, familyId: user.familyId, deletedAt: null, reviewStatus: "approved", stage: "posted" } })
      : null;
    if (!marked && !alreadyPosted) return fail("This clip is not ready to post.", 400);
    const requested: string[] = [];
    if (Array.isArray(body.providers)) {
      for (const item of body.providers) {
        const platform = activityPlatform(item);
        if (platform && !requested.includes(platform)) requested.push(platform);
      }
    }
    const platforms: (string | null)[] = requested.length ? requested : [null];
    const activities = [];
    for (const platform of platforms) {
      const activity = await recordClipActivity(user, id, "posted", platform);
      if (activity) activities.push(activity);
    }
    return json({ results, activities });
  }
  if (action === "activity") {
    const kind = activityKind(body.kind);
    if (!kind || kind === "posted") return fail("Unknown activity.");
    const activity = await recordClipActivity(user, id, kind);
    if (!activity) return fail("Clip not found.", 404);
    return json({ activity });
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
