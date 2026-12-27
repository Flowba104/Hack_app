import type { Folder, Memo } from '../../db';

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

/** A name that Windows, macOS and Linux all accept. Empty results become the fallback. */
function safeName(text: string, fallback: string) {
  const cleaned = text.replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ');

  let name = '';
  let bytes = 0;
  for (const char of cleaned) {
    bytes += new TextEncoder().encode(char).length;
    if (bytes > MAX_BYTES) break;
    name += char;
  }
  name = name.replace(/^[. ]+|[. ]+$/g, '');
  if (!name) name = fallback;
  if (/^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]) *(\.|$)/i.test(name)) name = `_${name}`;
  return name;
}

const memoName = (memo: Pick<Memo, 'id' | 'body'>) => {
  const line = memo.body.split(/\r?\n/).find((text) => text.trim()) ?? '';
  return safeName(line.trim().replace(/^#+\s+/, ''), `memo-${memo.id}`);
};

export function fileName(memo: Pick<Memo, 'id' | 'body'>) {
  return `${memoName(memo)}.md`;
}

/** Returns `name`, or `name (id)` and so on if it is taken, ignoring case. */
function claim(taken: Set<string>, name: string, id: number) {
  const key = (text: string) => text.normalize('NFC').toUpperCase();
  let result = name;
  for (let n = 1; taken.has(key(result)); n++) result = n === 1 ? `${name} (${id})` : `${name} (${id}) ${n}`;
  taken.add(key(result));
  return result;
}

/** One `<folder>/<file>.md` path per memo. Lower ids keep the plain name. */
export function memoPaths(memos: Memo[], folders: Folder[]) {
  const byId = (a: { id: number }, b: { id: number }) => a.id - b.id;
  const takenFolders = new Set<string>();
  const inbox = claim(takenFolders, 'Inbox', 0);
  const folderNames = new Map(
    [...folders].sort(byId).map((f) => [f.id, claim(takenFolders, safeName(f.name, `folder-${f.id}`), f.id)]),
  );
  const takenFiles = new Map<string, Set<string>>();
  return [...memos].sort(byId).map((memo) => {
    const folder = folderNames.get(memo.folderId!) ?? inbox;
    let taken = takenFiles.get(folder);
    if (!taken) takenFiles.set(folder, (taken = new Set()));
    return { memo, path: `${folder}/${claim(taken, memoName(memo), memo.id)}.md` };
  });
}
