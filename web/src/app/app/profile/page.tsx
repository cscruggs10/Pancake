import { requireUser } from "@/lib/auth";
import { FamilySettings } from "@/components/FamilySettings";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser();
  const [players, family] = await Promise.all([
    prisma.player.findMany({ where: { familyId: user.familyId }, orderBy: { name: "asc" } }),
    prisma.family.findUnique({ where: { id: user.familyId } }),
  ]);
  return (
    <main className="page">
      <h1>Profile</h1>
      <p className="sub">{user.name}. This family only sees its own players and film.</p>
      <section className="card">
        <h2>Players</h2>
        {players.map((player) => (
          <a className="row-link" key={player.id} href={`/app/players/${player.id}`}>
            <span className="jersey">#{player.jerseyNumber}</span>
            <span><b>{player.name}</b><span className="note" style={{ display: "block" }}>{player.position}</span></span>
          </a>
        ))}
        <a className="btn btn-primary btn-block" href="/app/players/new">Add a player</a>
      </section>
      <FamilySettings familyName={family?.name || ""} />
      <a className="btn btn-ghost btn-block" style={{ marginTop: 8 }} href="/app/help">How to log</a>
      <a className="btn btn-ghost btn-block" style={{ marginTop: 8 }} href="/app/socials">Social accounts</a>
      <form action="/api/auth/logout" method="post" style={{ marginTop: 16 }}>
        <button className="btn btn-danger btn-block" type="submit">Log out</button>
      </form>
    </main>
  );
}
