/** Scroll choreography for the arena. Progress is 0 at the top of the sticky stage and 1 at the bottom. */
export const scrollProgress = { current: 0 };
export const viewWide = { current: false };

export const BEATS = ["Spin it up.", "The set.", "The spike.", "The pancake."] as const;

export function beatIndex(progress: number) {
  if (progress < 0.18) return 0;
  if (progress < 0.4) return 1;
  if (progress < 0.64) return 2;
  return 3;
}

export type Pose = {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  trail: number;
  handX: number;
  handIn: number;
  flash: number;
  spinRate: number;
};

export function poseAt(progress: number, wide: boolean): Pose {
  const p = Math.min(1, Math.max(0, progress));
  const x0 = wide ? 0.35 : 0;
  const radius = 0.7;

  if (p < 0.18) {
    const u = p / 0.18;
    return {
      x: x0,
      y: 1.22 + Math.sin(u * Math.PI) * 0.06,
      z: 0,
      sx: 1,
      sy: 1,
      trail: 0,
      handX: 3.4,
      handIn: 0,
      flash: 0,
      spinRate: 0.85,
    };
  }
  if (p < 0.4) {
    const u = (p - 0.18) / 0.22;
    return {
      x: x0 - u * 0.55,
      y: 1.22 + Math.sin(u * Math.PI) * 1.45,
      z: -u * 0.85,
      sx: 1,
      sy: 1,
      trail: u * 0.35,
      handX: 3.4,
      handIn: 0,
      flash: 0,
      spinRate: 1.5,
    };
  }
  if (p < 0.64) {
    const u = (p - 0.4) / 0.24;
    const drop = u * u;
    return {
      x: (x0 - 0.55) * (1 - u),
      y: 2.55 + (0.55 - 2.55) * drop,
      z: -0.85 + 2.55 * u,
      sx: 1,
      sy: 1,
      trail: 1,
      handX: 3.4 - u * 0.4,
      handIn: u > 0.72 ? (u - 0.72) / 0.28 : 0,
      flash: 0,
      spinRate: 3.4,
    };
  }
  if (p < 0.8) {
    const u = (p - 0.64) / 0.16;
    const handX = 2.6 + (0.1 - 2.6) * Math.min(1, u * 1.15);
    return {
      x: 0.1,
      y: 0.55 + (0.2 - 0.55) * u,
      z: 1.7 + (0.45 - 1.7) * u,
      sx: 1,
      sy: 1,
      trail: 1 - u,
      handX,
      handIn: 1,
      flash: 0,
      spinRate: 2.1,
    };
  }
  const u = (p - 0.8) / 0.2;
  const impact = Math.exp(-((u - 0.06) ** 2) / 0.0025);
  const squash = impact * 0.5;
  const sy = 1 - squash;
  const pop = Math.max(0, u - 0.08) ** 1.15 * 0.7;
  return {
    x: 0.1,
    y: 0.16 + radius * sy * 0.35 + pop,
    z: 0.45,
    sx: 1 + squash * 0.65,
    sy,
    trail: 0,
    handX: 0.1,
    handIn: 1,
    flash: impact,
    spinRate: 1.7,
  };
}
