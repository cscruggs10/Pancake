import { prisma } from "@/lib/db";
import { joinHeading } from "@/lib/names";
import AuthForm from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const invite = await prisma.invite.findUnique({
    where: { code: code.trim().toUpperCase() },
    include: { family: true },
  });
  if (!invite || invite.expiresAt < new Date()) {
    return (
      <main className="page">
        <a className="wordmark" href="/">Pancake</a>
        <h1>This invite expired</h1>
        <p className="sub">Ask for a new link from your family.</p>
        <a className="btn btn-primary" href="/signup">Sign up</a>
      </main>
    );
  }
  return <AuthForm mode="join" inviteCode={invite.code} joinTitle={joinHeading(invite.family.name)} />;
}
