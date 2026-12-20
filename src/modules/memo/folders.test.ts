import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db';
import { addRule, classify, deleteFolder, deleteRule, saveFolder, setFolderManually } from './folders';

const add = (tags: string[]) => db.memos.add({ body: '', tags, createdAt: 1, updatedAt: 2 });
const folderId = async (name: string) => {
  expect(await saveFolder(name)).toBeNull();
  return (await db.folders.toArray()).at(-1)!.id;
};

beforeEach(() => Promise.all(db.tables.map((table) => table.clear())));

describe('folders and rules', () => {
  it('uses the first created rule that matches, ignoring case', () => {
    const rules = [
      { id: 1, tag: 'Work', folderId: 10 },
      { id: 2, tag: 'idea', folderId: 20 },
    ];
    expect(classify({ tags: ['idea', 'work'] }, rules)).toMatchObject({ folderId: 10, folderSource: 'auto' });
    expect(classify({ tags: ['x'], folderId: 10, folderSource: 'auto' as const }, rules)).toEqual({ tags: ['x'] });
  });

  it('reapplies rules to old memos without touching hand-picked ones or updatedAt', async () => {
    const work = await folderId(' 일 ');
    const auto = await add(['work']);
    const manual = await add(['work']);
    await setFolderManually(manual, undefined);

    expect(await addRule('#Work', work)).toBeNull();
    expect(await db.memos.get(auto)).toMatchObject({ folderId: work, folderSource: 'auto', updatedAt: 2 });
    expect((await db.memos.get(manual))!.folderId).toBeUndefined();

    await deleteRule((await db.rules.toArray())[0].id);
    expect((await db.memos.get(auto))!.folderId).toBeUndefined();
  });

  it('keeps a reverted memo in Inbox when rules change', async () => {
    const work = await folderId('일');
    const id = await add(['a']);
    await addRule('a', work);
    await setFolderManually(id, undefined); // revert
    await addRule('b', work);
    const memo = (await db.memos.get(id))!;
    expect(memo.folderSource).toBe('manual');
    expect(memo.folderId).toBeUndefined();
  });

  it('rejects bad folder names and tags', async () => {
    const work = await folderId('Work');
    for (const name of [' ', 'work', 'inbox']) expect(await saveFolder(name)).not.toBeNull();
    expect(await saveFolder('WORK', work)).toBeNull();
    for (const tag of ['', '#', '123', 'a b', '##a', 'a#b']) expect(await addRule(tag, work)).not.toBeNull();
    expect(await addRule('a', work)).toBeNull();
    expect(await addRule('A', work)).not.toBeNull();
    expect(await addRule('b', 999)).not.toBeNull();
  });

  it('deletes a folder and its rules but keeps the memos', async () => {
    const work = await folderId('일');
    const auto = await add(['a']);
    const manual = await add([]);
    await setFolderManually(manual, work);
    await addRule('a', work);

    await deleteFolder(work);

    expect(await db.rules.count()).toBe(0);
    const memos = await db.memos.bulkGet([auto, manual]);
    expect(memos.map((memo) => memo!.folderId)).toEqual([undefined, undefined]);
    expect(memos[1]!.folderSource).toBe('manual');
  });
});
