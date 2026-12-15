export type PreviewSet = { keys: string[]; index: number };

export function readPreviewSet(value: unknown, previewKey: string | null): PreviewSet {
  if (Array.isArray(value)) {
    const keys = value.filter((key): key is string => typeof key === "string" && key.length > 0);
    return { keys: keys.length ? keys : previewKey ? [previewKey] : [], index: 0 };
  }
  if (value && typeof value === "object" && Array.isArray((value as { keys?: unknown }).keys)) {
    const keys = (value as { keys: unknown[] }).keys.filter((key): key is string => typeof key === "string" && key.length > 0);
    const index = Number((value as { index?: unknown }).index);
    const safe = Number.isInteger(index) && index >= 0 && index < keys.length ? index : 0;
    return { keys, index: safe };
  }
  return { keys: previewKey ? [previewKey] : [], index: 0 };
}

export function previewSetFromResult(result: Record<string, unknown>, familyId: string, gameId: string, fallbackKey: string | null): PreviewSet {
  const prefix = `${familyId}/${gameId}/`;
  const raw = Array.isArray(result.previewKeys) ? result.previewKeys : [];
  const keys = raw.filter((key): key is string => typeof key === "string" && key.startsWith(prefix) && !key.includes(".."));
  const index = Number(result.previewIndex);
  const safe = Number.isInteger(index) && index >= 0 && index < keys.length ? index : 0;
  const fallback = fallbackKey && fallbackKey.startsWith(prefix) && !fallbackKey.includes("..") ? fallbackKey : null;
  if (!keys.length) return { keys: fallback ? [fallback] : [], index: 0 };
  return { keys, index: safe };
}
