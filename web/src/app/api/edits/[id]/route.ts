import { activityKind, activityPlatform } from "@/lib/activity";
import { requireApiUser } from "@/lib/auth";
import { recordEditActivity } from "@/lib/clip-activity";
import { ownEdit, removeEdit, toEdit } from "@/lib/edits";
import { fail, json } from "@/lib/http";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const edit = await ownEdit(user.familyId, id);
  if (!edit) return fail("Edit not found.", 404);
  return json({ edit: await toEdit(edit) });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const ok = await removeEdit(user, id);
  if (!ok) return fail("Edit not found.", 404);
  return json({ ok: true });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const action = String(body?.action || "");
  if (action === "activity") {
    const kind = activityKind(body.kind);
    if (!kind || kind === "posted") return fail("Unknown activity.");
    const activity = await recordEditActivity(user, id, kind);
    if (!activity) return fail("Edit not found.", 404);
    return json({ activity });
  }
  if (action === "posted") {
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
      const activity = await recordEditActivity(user, id, "posted", platform);
      if (activity) activities.push(activity);
    }
    if (!activities.length) return fail("Edit not found.", 404);
    return json({ activities });
  }
  return fail("Unknown action.");
}
