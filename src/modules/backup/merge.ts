import { db, type Folder, type Memo, type Rule, type Word } from '../../db';
import type { Tables } from './backup';

// Same comparison as saveFolder, addRule and saveWord.
const key = (text: string) => text.trim().toLowerCase();

/** Adds what the file has and this device does not. Takes tables checked by parseBackup. */
export function mergeBackup(tables: Tables) {
  return db.transaction('rw', db.tables, async () => {
    const result = { addedMemos: 0, updatedMemos: 0, addedWords: 0 };

    const localFolders = new Map((await db.folders.toArray()).map((folder) => [key(folder.name), folder.id]));
    const folderIds = new Map<number, number>(); // id in the file -> id on this device
    for (const { id, ...folder } of (tables.folders ?? []) as Folder[]) {
      let localId = localFolders.get(key(folder.name));
      if (localId === undefined) {
        localId = await db.folders.add(folder);
        localFolders.set(key(folder.name), localId);
      }
      folderIds.set(id, localId);
    }

    const tags = new Set((await db.rules.toArray()).map((rule) => key(rule.tag)));
    for (const { id: _, ...rule } of (tables.rules ?? []) as Rule[]) {
      const folderId = folderIds.get(rule.folderId);
      if (folderId === undefined || tags.has(key(rule.tag))) continue;
      await db.rules.add({ ...rule, folderId });
      tags.add(key(rule.tag));
    }

    // createdAt identifies a memo (MemoPage looks it up the same way).
    // Not Map.groupBy: older phone browsers lack it.
    const group = (memos: Memo[]) => {
      const groups = new Map<number, Memo[]>();
      for (const memo of memos) groups.set(memo.createdAt, [...(groups.get(memo.createdAt) ?? []), memo]);
      return groups;
    };
    const local = group(await db.memos.toArray());
    for (const [createdAt, incoming] of group(tables.memos as Memo[])) {
      const mine = local.get(createdAt) ?? [];
      const toLocal = ({ id: _, folderId, ...memo }: Memo): Omit<Memo, 'id'> => {
        const mapped = folderId === undefined ? undefined : folderIds.get(folderId);
        return mapped === undefined ? memo : { ...memo, folderId: mapped };
      };

      if (mine.length === 1 && incoming.length === 1) {
        if (incoming[0].updatedAt > mine[0].updatedAt) {
          await db.memos.put({ ...toLocal(incoming[0]), id: mine[0].id });
          result.updatedMemos++;
        }
        continue;
      }

      // None here yet, or several share this time: overwrite nothing, keep every different body.
      const bodies = new Set(mine.map((memo) => memo.body));
      for (const memo of [...incoming].sort((a, b) => b.updatedAt - a.updatedAt)) {
        if (bodies.has(memo.body)) continue;
        bodies.add(memo.body);
        await db.memos.add(toLocal(memo));
        result.addedMemos++;
      }
    }

    const terms = new Set((await db.words.toArray()).map((word) => key(word.term)));
    for (const { id: _, ...word } of tables.words as Word[]) {
      if (terms.has(key(word.term))) continue;
      await db.words.add(word);
      terms.add(key(word.term));
      result.addedWords++;
    }
    return result;
  });
}
