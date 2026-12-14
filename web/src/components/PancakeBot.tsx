export function PancakeBot({ mood = "idle" }: { mood?: "idle" | "work" | "party" }) {
  return (
    <img
      className={`bot bot-${mood}`}
      src="/characters/pancake-400.webp"
      alt="Pancake"
      width={168}
      height={168}
    />
  );
}
