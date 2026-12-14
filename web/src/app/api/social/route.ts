import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { type ProviderId, PROVIDERS } from "@/lib/constants";
import { fail, json } from "@/lib/http";
import { connectProvider, providerList } from "@/lib/posting";
import { seal } from "@/lib/token";

export async function GET() {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const accounts = await prisma.socialAccount.findMany({ where: { userId: user.id } });
  return json({
    providers: providerList().map((provider) => {
      const account = accounts.find((row) => row.provider === provider.id);
      return {
        ...provider,
        status: account?.status || "disconnected",
        displayName: account?.displayName || null,
      };
    }),
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const body = await request.json().catch(() => null);
  const provider = String(body?.provider || "") as ProviderId;
  if (!PROVIDERS.some((item) => item.id === provider)) return fail("Unknown social.");
  const state = await seal({ uid: user.id, fid: user.familyId, exp: Date.now() + 15 * 60 * 1000 });
  return json(connectProvider(provider, state));
}
