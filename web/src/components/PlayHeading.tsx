import { actionLabel } from "@/lib/constants";

export function PlayHeading({
  play,
  as = "b",
}: {
  play: { setNumber: number; scoreFor: number; scoreAgainst: number; actionLabel: string | null };
  as?: "b" | "h1";
}) {
  const Tag = as;
  return (
    <Tag>
      Set {play.setNumber} · <span className="nowrap">{play.scoreFor}-{play.scoreAgainst}</span> · {actionLabel(play.actionLabel)}
    </Tag>
  );
}
