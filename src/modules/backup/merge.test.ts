import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, type Memo } from '../../db';
import { exportBackup, type Tables } from './backup';
import { mergeBackup } from './merge';

const memo = (id: number, createdAt: number, body: string, over: Partial<Memo> = {}): Memo => ({
  id, body, tags: [], createdAt, updatedAt: createdAt, ...over,
});
const word = (id: number, term: string, box = 0) => ({
  id, term, meaning: '뜻', example: '', box, dueAt: 9, createdAt: 1,
});
const tables = (over: Tables = {}): Tables => ({ memos: [], words: [], folders: [], rules: [], ...over });
const bodies = async () => (await db.memos.toArray()).map((m) => m.body).sort();
const snapshot = async () => (await exportBackup()).tables;

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe('mergeBackup', () => {
  it('adds a memo under a new id when the file id is already used', async () => {
    await db.memos.add(memo(1, 100, '지금'));
    expect(await mergeBackup(tables({ memos: [memo(1, 200, '파일')] }))).toEqual({
      addedMemos: 1, updatedMemos: 0, addedWords: 0,
    });
    expect(await bodies()).toEqual(['지금', '파일']);
    expect((await db.memos.get(1))?.body).toBe('지금');
  });

  it('keeps the newer content under the local id, and the local one on a tie', async () => {
    await db.memos.bulkAdd([
      memo(1, 100, 'old', { folderId: 5, folderSource: 'manual' }),
      memo(2, 200, 'newer here', { updatedAt: 900 }),
      memo(3, 300, 'tie here'),
    ]);
    const result = await mergeBackup(
      tables({ memos: [memo(7, 100, 'new', { updatedAt: 500 }), memo(8, 200, 'x'), memo(9, 300, 'tie file')] }),
    );
    expect(result).toEqual({ addedMemos: 0, updatedMemos: 1, addedWords: 0 });
    expect(await db.memos.toArray()).toEqual([
      memo(1, 100, 'new', { updatedAt: 500 }),
      memo(2, 200, 'newer here', { updatedAt: 900 }),
      memo(3, 300, 'tie here'),
    ]);
  });

  it('keeps every different body when a createdAt is shared', async () => {
    await db.memos.bulkAdd([memo(1, 100, 'a'), memo(2, 100, 'b'), memo(3, 200, 'c')]);
    const file = tables({
      memos: [memo(1, 100, 'a', { updatedAt: 999 }), memo(2, 100, 'd'), memo(3, 200, 'e', { updatedAt: 999 }),
        memo(4, 200, 'f'), memo(5, 300, 'g'), memo(6, 300, 'g'), memo(7, 300, 'h')],
    });
    expect((await mergeBackup(file)).addedMemos).toBe(5);
    expect(await bodies()).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    expect(await mergeBackup(file)).toEqual({ addedMemos: 0, updatedMemos: 0, addedWords: 0 });
  });

  it('joins folders by name and maps the folder ids of memos and rules', async () => {
    await db.folders.add({ id: 1, name: 'Work' });
    await db.rules.add({ id: 1, tag: 'Job', folderId: 1 });
    await mergeBackup(
      tables({
        folders: [{ id: 1, name: '일상' }, { id: 2, name: 'work' }],
        rules: [
          { id: 1, tag: 'job', folderId: 1 },
          { id: 2, tag: 'daily', folderId: 1 },
          { id: 3, tag: 'lost', folderId: 99 },
        ],
        memos: [
          memo(1, 100, 'a', { folderId: 2, folderSource: 'manual' }),
          memo(2, 200, 'b', { folderId: 1, folderSource: 'auto', tags: ['job'] }),
          memo(3, 300, 'c', { folderId: 99, folderSource: 'manual' }),
        ],
      }),
    );
    const folders = await db.folders.toArray();
    expect(folders.map((f) => f.name)).toEqual(['Work', '일상']);
    const daily = folders[1].id;
    expect((await db.rules.toArray()).map((r) => [r.tag, r.folderId])).toEqual([['Job', 1], ['daily', daily]]);
    const memos = await db.memos.orderBy('updatedAt').toArray();
    expect(memos.map((m) => [m.folderId, m.folderSource])).toEqual([
      [1, 'manual'], [daily, 'auto'], [undefined, 'manual'],
    ]);
  });

  it('keeps local words and adds new ones with their review record', async () => {
    await db.words.add(word(1, 'Hello', 3));
    const result = await mergeBackup(
      tables({ words: [word(1, 'bye', 4), word(2, 'hello', 5), word(3, 'BYE', 1)] }),
    );
    expect(result.addedWords).toBe(1);
    expect((await db.words.toArray()).map((w) => [w.term, w.box])).toEqual([['Hello', 3], ['bye', 4]]);
  });

  it('changes nothing the second time', async () => {
    await db.memos.add(memo(1, 100, 'old'));
    const file = tables({
      folders: [{ id: 4, name: 'f' }],
      rules: [{ id: 1, tag: 't', folderId: 4 }],
      memos: [memo(2, 100, 'new', { updatedAt: 500, folderId: 4 }), memo(3, 200, 'add')],
      words: [word(1, 'a')],
    });
    await mergeBackup(file);
    const first = await snapshot();
    expect(await mergeBackup(file)).toEqual({ addedMemos: 0, updatedMemos: 0, addedWords: 0 });
    expect(await snapshot()).toEqual(first);
  });

  it('keeps the old data when writing fails halfway', async () => {
    await db.memos.add(memo(1, 100, 'old'));
    const before = await snapshot();
    const fail = () => {
      throw new Error('disk full');
    };
    db.words.hook('creating', fail);
    try {
      await expect(
        mergeBackup(tables({
          folders: [{ id: 1, name: 'f' }],
          memos: [memo(1, 100, 'new', { updatedAt: 500 }), memo(2, 200, 'add')],
          words: [word(1, 'a')],
        })),
      ).rejects.toThrow();
    } finally {
      db.words.hook('creating').unsubscribe(fail);
    }
    expect(await snapshot()).toEqual(before);
  });
});
