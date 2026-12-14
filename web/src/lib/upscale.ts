const PREMIUM = new Set(["plus", "premium", "hd"]);

/** HD upscale is off unless the deploy turns it on and the family's plan includes it. */
export function upscaleAllowed(plan: string | null | undefined, enabled = process.env.UPSCALE_ENABLED) {
  if (enabled !== "true") return false;
  return PREMIUM.has((plan || "free").toLowerCase());
}
