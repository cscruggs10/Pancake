export function PancakeBot({ mood = "idle" }: { mood?: "idle" | "work" | "party" }) {
  return (
    <svg className={`bot bot-${mood}`} viewBox="0 0 180 150" role="img" aria-label="Pancake">
      <ellipse cx="90" cy="138" rx="40" ry="7" fill="#1c1c1c" opacity="0.08" />
      <ellipse cx="90" cy="118" rx="52" ry="16" fill="#e39b16" />
      <ellipse cx="90" cy="104" rx="48" ry="15" fill="#f0b429" />
      <ellipse cx="90" cy="90" rx="44" ry="16" fill="#f6c94a" />
      <rect x="74" y="70" width="28" height="12" rx="3" fill="#fff4c8" transform="rotate(-8 88 76)" />
      <path d="M118 96c8 8 10 22 4 28" fill="none" stroke="#c47b1c" strokeWidth="7" strokeLinecap="round" />
      <circle cx="74" cy="92" r="6" fill="#1c1c1c" />
      <circle cx="102" cy="92" r="6" fill="#1c1c1c" />
      <circle cx="76" cy="90" r="2" fill="#fff" />
      <circle cx="104" cy="90" r="2" fill="#fff" />
      <path d="M78 104q12 10 24 0" fill="none" stroke="#1c1c1c" strokeWidth="3" strokeLinecap="round" />
      <g className="bot-arm">
        <path d="M48 100c-18 8-34 6-46-6" fill="none" stroke="#ff6a3d" strokeWidth="14" strokeLinecap="round" />
        <circle cx="16" cy="86" r="10" fill="#ff7d52" />
      </g>
      <path d="M128 88c12-2 20 6 18 14" fill="none" stroke="#f0b429" strokeWidth="8" strokeLinecap="round" />
    </svg>
  );
}
