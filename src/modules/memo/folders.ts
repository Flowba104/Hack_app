import { db, type Memo, type Rule } from '../../db';
import { extractTags } from './tags';

/** Applies the first matching rule, in creation order. A folder picked by hand is never changed. */
export function classify<T extends Pick<Memo, 'tags' | 'folderId' | 'folderSource'>>(memo: T, rules: Rule[]): T {
  if (memo.folderSource === 'manual') return memo;
  const tags = new Set(memo.tags.map((tag) => tag.toLowerCase()));
  const match = rules.find((rule) => tags.has(rule.tag.toLowerCase()));
  if (match) {
    memo.folderId = match.folderId;
    memo.folderSource = 'auto';
  } else {
    delete memo.folderId;
    delete memo.folderSource;
  }
  return memo;
}

async function reclassifyAll() {
  const rules = await db.rules.toArray();
  await db.memos.toCollection().modify((memo) => {
    classify(memo, rules);
  });
}

/** Picking a folder by hand (undefined is Inbox). updatedAt stays as it is. */
export function setFolderManually(memoId: number, folderId: number | undefined) {
  return db.memos.where(':id').equals(memoId).modify((memo) => {
    memo.folderSource = 'manual';
    if (folderId === undefined) delete memo.folderId;
    else memo.folderId = folderId;
  });
}

/** Adds a folder, or renames it when id is given. Returns an error message, or null on success. */
export async function saveFolder(input: string, id?: number): Promise<string | null> {
  const name = input.trim();
  if (!name) return '폴더 이름을 입력하세요.';
  const lower = name.toLowerCase();
  return db.transaction('rw', db.folders, async () => {
    const taken =
      lower === 'inbox' ||
      lower === '전체' ||
      (await db.folders.toArray()).some((folder) => folder.id !== id && folder.name.toLowerCase() === lower);
    if (taken) return `"${name}"은(는) 이미 있는 폴더 이름입니다.`;
    if (id === undefined) await db.folders.add({ name });
    else if (!(await db.folders.update(id, { name }))) return '이미 삭제된 폴더입니다.';
    return null;
  });
}

export function deleteFolder(id: number) {
  return db.transaction('rw', db.folders, db.rules, db.memos, async () => {
    await db.folders.delete(id);
    await db.rules.filter((rule) => rule.folderId === id).delete();
    const rules = await db.rules.toArray();
    await db.memos
      .toCollection()
      .filter((memo) => memo.folderId === id)
      .modify((memo) => {
        delete memo.folderId;
        classify(memo, rules);
      });
  });
}

export async function addRule(input: string, folderId: number): Promise<string | null> {
  const tag = input.trim().replace(/^#/, '');
  if (extractTags(`#${tag}`)[0] !== tag) return '태그로 쓸 수 없는 값입니다. 한글, 영문, 숫자, _ - / 만 됩니다.';
  return db.transaction('rw', db.folders, db.rules, db.memos, async () => {
    if (!(await db.folders.get(folderId))) return '폴더를 선택하세요.';
    const rules = await db.rules.toArray();
    if (rules.some((rule) => rule.tag.toLowerCase() === tag.toLowerCase())) return `#${tag} 규칙이 이미 있습니다.`;
    await db.rules.add({ tag, folderId });
    await reclassifyAll();
    return null;
  });
}

export function deleteRule(id: number) {
  return db.transaction('rw', db.rules, db.memos, async () => {
    await db.rules.delete(id);
    await reclassifyAll();
  });
}
