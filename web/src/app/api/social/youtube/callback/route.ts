import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { youtubeExchange } from "@/lib/posting";
import { verifyToken } from "@/lib/token";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const session = await verifyToken(state);
  const back = new URL("/app/socials", request.url);
  if (!session || !code) {
    back.searchParams.set("error", "YouTube didn't finish connecting.");
    return NextResponse.redirect(back);
  }
  try {
    const tokens = await youtubeExchange(code);
    await prisma.socialAccount.upsert({
      where: { userId_provider: { userId: session.uid, provider: "youtube" } },
      create: {
        userId: session.uid,
        provider: "youtube",
        status: "connected",
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      },
      update: {
        status: "connected",
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token ?? undefined,
        expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      },
    });
    back.searchParams.set("connected", "youtube");
  } catch (error) {
    back.searchParams.set("error", error instanceof Error ? error.message : "YouTube connection failed");
  }
  return NextResponse.redirect(back);
}
