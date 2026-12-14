export const scrollProgress = { current: 0 };
export const viewWide = { current: false };

export function poseAt(progress: number, time: number, wide: boolean) {
  const t = Math.min(1, progress / 0.72);
  const homeX = wide ? 1.55 : 0;
  if (t < 0.2) {
    const u = t / 0.2;
    return {
      x: homeX + Math.sin(time * 0.7) * 0.06,
      y: (wide ? 1.15 : 0.35) + Math.sin(u * Math.PI) * 0.12,
      spin: time * 0.55,
      sx: 1,
      sy: 1,
      dust: 0,
    };
  }
  if (t < 0.48) {
    const u = (t - 0.2) / 0.28;
    return {
      x: homeX - 0.2 + Math.sin(u * Math.PI) * (wide ? 0.15 : 0.9),
      y: 1.35 + Math.sin(u * Math.PI) * 1.55,
      spin: time * 0.9 + u * 4,
      sx: 1,
      sy: 1,
      dust: 0,
    };
  }
  if (t < 0.78) {
    const u = (t - 0.48) / 0.3;
    const drop = u * u;
    return {
      x: homeX + (wide ? 0.15 : 0.55),
      y: 2.7 + (0.28 - 2.7) * drop,
      spin: time * 1.3 + u * 6,
      sx: 1,
      sy: 1,
      dust: u > 0.82 ? (u - 0.82) / 0.18 : 0,
    };
  }
  const u = Math.min(1, (t - 0.78) / 0.22);
  const sy = 1 - 0.62 * Math.sin(u * Math.PI * 0.5);
  return {
    x: homeX + (wide ? 0.15 : 0.55),
    y: 0.62 * sy,
    spin: time * 0.2 + 8,
    sx: 1 + 0.45 * (1 - sy),
    sy,
    dust: 1,
  };
}
