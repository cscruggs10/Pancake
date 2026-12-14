import { redirect } from "next/navigation";
import { prisma } from "./db";
import { getSession } from "./session";

export async function currentUser() {
  const session = await getSession();
  if (!session) return null;
  return prisma.user.findUnique({ where: { id: session.uid } });
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireApiUser() {
  const user = await currentUser();
  if (!user) return null;
  return user;
}
