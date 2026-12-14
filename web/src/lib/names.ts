export function firstName(value: unknown) {
  const first = String(value || "").trim().split(/\s+/)[0] || "";
  if (first.length < 1 || first.length > 40) return null;
  return first;
}

export function familyNameFromFirst(first: string) {
  return `${first}'s family`;
}

export function joinHeading(familyName: string) {
  const name = familyName.trim();
  if (!name) return "Join this family";
  if (/'s family$/i.test(name)) return `Join ${name}`;
  if (/family$/i.test(name)) return `Join the ${name}`;
  return `Join the ${name} family`;
}
