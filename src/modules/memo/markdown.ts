import type { Memo } from '../../db';

/** Frontmatter followed by the body as typed. JSON strings are valid YAML double-quoted strings. */
export function toMarkdown(memo: Memo) {
  const iso = (time: number) => JSON.stringify(new Date(time).toISOString());
  return [
    '---',
    `id: ${memo.id}`,
    `created: ${iso(memo.createdAt)}`,
    `updated: ${iso(memo.updatedAt)}`,
    `tags: ${JSON.stringify(memo.tags)}`,
    '---',
    memo.body,
  ].join('\n');
}

const MAX_BYTES = 200; // file systems allow 255 bytes; leave room for ".md" and " (1)"

export function fileName(memo: Pick<Memo, 'id' | 'body'>) {
  const line = memo.body.split(/\r?\n/).find((text) => text.trim()) ?? '';
  const cleaned = line
    .trim()
    .replace(/^#+\s+/, '')
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ');

  let name = '';
  let bytes = 0;
  for (const char of cleaned) {
    bytes += new TextEncoder().encode(char).length;
    if (bytes > MAX_BYTES) break;
    name += char;
  }
  name = name.replace(/^[. ]+|[. ]+$/g, '');
  if (!name) name = `memo-${memo.id}`;
  if (/^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]) *(\.|$)/i.test(name)) name = `_${name}`;
  return `${name}.md`;
}
