/** True when every word of the query appears in the text. Case and punctuation are ignored. */
export function matchesQuery(query: string, text: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ');
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = norm(text);
  return words.every((w) => hay.includes(w));
}
