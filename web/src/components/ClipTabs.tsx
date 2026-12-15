import { clipsHref } from "@/lib/game-filter";

export function ClipTabs({ tab, game = null }: { tab: "raw" | "approved" | "edits"; game?: string | null }) {
  return (
    <div className="tabs-inline">
      <a className={tab === "raw" ? "on" : ""} href={clipsHref("raw", game)}>Raw</a>
      <a className={tab === "approved" ? "on" : ""} href={clipsHref("approved", game)}>Approved</a>
      <a className={tab === "edits" ? "on" : ""} href={clipsHref("edits", game)}>Edits</a>
    </div>
  );
}
