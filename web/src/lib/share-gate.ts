/** Shown before every share. The page cannot see which app the phone sheet opens. */
export const SHARE_GATE_COPY =
  "This clip may show other players who are minors. Sending it to an outside AI app or service, such as ChatGPT, Claude, or xAI/Grok, shares the footage with that company. Only share with people and apps you trust.";

/** A share may start only after an explicit tap on this use. Nothing is remembered. */
export function shareAllowed(confirmedThisTime: boolean) {
  return confirmedThisTime === true;
}
