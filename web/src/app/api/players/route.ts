import { POSITIONS } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { fail, json } from "@/lib/http";
import { toPlayer } from "@/lib/serializers";

function cleanUrl(value: unknown) {
  const text = String(value || "").trim();
  if (!text) return null;
  if (!/^https?:\/\//i.test(text)) throw new Error("Profile links need to start with https://");
  return text.slice(0, 300);
}

export async function GET() {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const players = await prisma.player.findMany({
    where: { familyId: user.familyId },
    include: { _count: { select: { games: true } } },
    orderBy: { createdAt: "desc" },
  });
  return json({ players: players.map(toPlayer) });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const body = await request.json().catch(() => null);
  const name = String(body?.name || "").trim();
  const jerseyNumber = Number(body?.jerseyNumber);
  const uniformColor = String(body?.uniformColor || "").trim();
  const position = String(body?.position || "").trim();
  if (name.length < 1) return fail("Add the player's name.");
  if (!Number.isInteger(jerseyNumber) || jerseyNumber < 0 || jerseyNumber > 99) return fail("Jersey number should be 0–99.");
  if (!uniformColor) return fail("Add the usual uniform color.");
  if (!POSITIONS.includes(position as (typeof POSITIONS)[number])) return fail("Pick a position.");
  try {
    const player = await prisma.player.create({
      data: {
        familyId: user.familyId,
        name,
        jerseyNumber,
        uniformColor,
        position,
        instagramUrl: cleanUrl(body?.instagramUrl),
        tiktokUrl: cleanUrl(body?.tiktokUrl),
        facebookUrl: cleanUrl(body?.facebookUrl),
        xUrl: cleanUrl(body?.xUrl),
        youtubeUrl: cleanUrl(body?.youtubeUrl),
      },
      include: { _count: { select: { games: true } } },
    });
    return json({ player: toPlayer(player) }, 201);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save the player.");
  }
}
