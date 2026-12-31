import { clipsHref } from "@/lib/game-filter";

export function ClipTabs({ tab, game = null, tournament = null }: { tab: "raw" | "approved" | "edits"; game?: string | null; tournament?: string | null }) {
  return (
    <div className="tabs-inline">
      <a className={tab === "raw" ? "on" : ""} href={clipsHref("raw", game, tournament)}>Raw</a>
      <a className={tab === "approved" ? "on" : ""} href={clipsHref("approved", game, tournament)}>Approved</a>
      <a className={tab === "edits" ? "on" : ""} href={clipsHref("edits", game, tournament)}>Edits</a>
    </div>
  );
}
