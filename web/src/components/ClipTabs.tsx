export function ClipTabs({ tab }: { tab: "raw" | "approved" | "edits" }) {
  return (
    <div className="tabs-inline">
      <a className={tab === "raw" ? "on" : ""} href="/app/clips">Raw</a>
      <a className={tab === "approved" ? "on" : ""} href="/app/clips?tab=approved">Approved</a>
      <a className={tab === "edits" ? "on" : ""} href="/app/clips?tab=edits">Edits</a>
    </div>
  );
}
