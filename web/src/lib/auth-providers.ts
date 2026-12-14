/** Later: Sign in with Apple or Google. Not built yet. */
export const FUTURE_SIGN_IN = ["apple", "google"] as const;

export type FutureProvider = (typeof FUTURE_SIGN_IN)[number];

export function signInWithProvider(_provider: FutureProvider): Promise<never> {
  return Promise.reject(new Error("Apple and Google sign-in are not available yet."));
}
