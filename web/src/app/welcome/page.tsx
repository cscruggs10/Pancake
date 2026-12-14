import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { NameForm } from "@/components/NameForm";
import { PancakeBot } from "@/components/PancakeBot";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function WelcomePage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.name) redirect("/app");
  const family = await prisma.family.findUnique({ where: { id: user.familyId } });
  const joining = Boolean(family?.name);
  return (
    <main className="page">
      <a className="wordmark" href="/">Pancake</a>
      <PancakeBot mood="idle" />
      <h1>What should we call you?</h1>
      <p className="sub">{joining ? `You're in ${family?.name}. Add your first name.` : "Your first name starts the family. You can rename it in Profile."}</p>
      <NameForm />
    </main>
  );
}
