import { AppTabs } from "@/components/AppTabs";
import { SupportChat } from "@/components/SupportChat";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <div className="app-shell">
      <header className="nav">
        <a className="wordmark" href="/app">PANCAKE</a>
      </header>
      {children}
      <SupportChat />
      <AppTabs />
    </div>
  );
}
