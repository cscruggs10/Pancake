import { prisma } from "@/lib/db";
import { sendLoginCode } from "@/lib/auth-email";
import { clientIp, CODE_TTL_MS, EMAIL_GAP_MS, emailCodesEnabled, generateCode, GENERIC_SENT, hashCode, HOUR_MS, MAX_PER_HOUR, rateLimitReason } from "@/lib/auth-codes";
import { fail, json } from "@/lib/http";

function normalizeEmail(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

export async function POST(request: Request) {
  if (!emailCodesEnabled()) return fail("Email codes are turned off.", 410);
  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  const purpose = body?.purpose === "signup" ? "signup" : body?.purpose === "join" ? "join" : "login";
  const inviteCode = purpose === "join" ? String(body?.inviteCode || "").trim().toUpperCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("That email doesn't look right.");
  if (purpose === "join") {
    const invite = inviteCode ? await prisma.invite.findUnique({ where: { code: inviteCode } }) : null;
    if (!invite || invite.expiresAt < new Date()) return fail("That invite link is expired.");
  }

  const ip = clientIp(request);
  const now = new Date();
  const minuteAgo = new Date(now.getTime() - EMAIL_GAP_MS);
  const hourAgo = new Date(now.getTime() - HOUR_MS);
  const [emailLastMinute, emailLastHour, ipLastMinute, ipLastHour] = await Promise.all([
    prisma.loginCode.count({ where: { email, createdAt: { gt: minuteAgo } } }),
    prisma.loginCode.count({ where: { email, createdAt: { gt: hourAgo } } }),
    prisma.loginCode.count({ where: { ip, createdAt: { gt: minuteAgo } } }),
    prisma.loginCode.count({ where: { ip, createdAt: { gt: hourAgo } } }),
  ]);
  const limited = rateLimitReason({ emailLastMinute, emailLastHour, ipLastMinute, ipLastHour });
  if (limited) return fail(limited, 429);

  const existing = await prisma.user.findUnique({ where: { email } });
  const sending = purpose === "login" ? Boolean(existing) : true;
  const code = generateCode();
  const secret = process.env.SESSION_SECRET || "dev-session";
  await prisma.loginCode.create({
    data: {
      email,
      codeHash: hashCode(code, secret),
      purpose: existing ? "login" : purpose,
      inviteCode: inviteCode || null,
      expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      ip,
    },
  });
  if (!sending) return json({ ok: true, message: GENERIC_SENT });
  const sent = await sendLoginCode(email, code);
  return json({ ok: true, message: GENERIC_SENT, ...(sent.devCode ? { devCode: sent.devCode } : {}) });
}
