const tagPattern = /(?:^|\s)#([가-힣A-Za-z0-9_/-]+)/g;

export function extractTags(body: string): string[] {
  const tags = new Set<string>();
  for (const match of body.matchAll(tagPattern)) {
    const tag = match[1];
    if (!/^\d+$/.test(tag)) tags.add(tag);
  }
  return [...tags];
}
