export function normalizeInitialChar(value: string) {
  const chars = [...value].filter((ch) => !/\s/u.test(ch));
  const ch = chars.at(-1) ?? "";
  if (!ch) return "";
  const upper = ch.toUpperCase();
  return [...upper].length === 1 ? upper : ch;
}

export function takeInitials(value: string, limit: number) {
  return [...value]
    .filter((ch) => !/\s/u.test(ch))
    .map((ch) => {
      const upper = ch.toUpperCase();
      return [...upper].length === 1 ? upper : ch;
    })
    .slice(0, Math.max(0, limit));
}

export function isCompleteInitials(value: string) {
  const chars = [...value];
  return chars.length === 3 && chars.every((ch) => ch && !/\s/u.test(ch));
}

export function isLetterInitials(value: string) {
  return /^[A-Z]{3}$/.test(value);
}
