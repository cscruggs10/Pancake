import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <div className="app-shell">
      <header className="nav">
        <a className="wordmark" href="/app">Pancake</a>
        <form action="/api/auth/logout" method="post">
          <button className="btn btn-ghost" type="submit">Log out</button>
        </form>
      </header>
      {children}
      <nav className="tabbar">
        <a href="/app">Players</a>
        <a href="/app/family">Family</a>
        <a href="/app/socials">Socials</a>
      </nav>
    </div>
  );
}
