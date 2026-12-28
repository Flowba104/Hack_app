import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db';
import { exportBackup, parseBackup, restoreBackup } from './backup';

const memo = { id: 7, body: '#일상 메모', tags: ['일상'], createdAt: 1, updatedAt: 2 };
const word = { id: 3, term: 'hello', meaning: '안녕', example: '', box: 5, dueAt: 3, createdAt: 1 };
const file = (over: object = {}, tables: object = {}) =>
  JSON.stringify({
    app: 'hack-app',
    version: db.verno,
    exportedAt: 1,
    tables: { memos: [memo], words: [word], ...tables },
    ...over,
  });

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
  await db.memos.add(memo);
  await db.words.add(word);
});

describe('backup', () => {
  it('restores exactly what it exported, keeping ids', async () => {
    const text = JSON.stringify(await exportBackup());
    await db.memos.clear();
    await db.words.add({ ...word, id: 9 });

    await restoreBackup(parseBackup(text));

    expect(await db.memos.toArray()).toEqual([memo]);
    expect(await db.words.toArray()).toEqual([word]);
  });

  it.each([
    ['not JSON', '{'],
    ['another app', file({ app: 'other' })],
    ['newer version', file({ version: db.verno + 1 })],
    ['zero version', file({ version: 0 })],
    ['unknown table', file({}, { nope: [] })],
    ['missing words', file({ tables: { memos: [] } })],
    ['table not an array', file({}, { memos: {} })],
    ['row not an object', file({}, { memos: [null] })],
    ['bad id', file({}, { memos: [{ ...memo, id: 1.5 }] })],
    ['duplicate id', file({}, { words: [word, word] })],
    ['bad tags', file({}, { memos: [{ ...memo, tags: [1] }] })],
    ['bad folder id', file({}, { memos: [{ ...memo, folderId: '1' }] })],
    ['bad folder source', file({}, { memos: [{ ...memo, folderSource: 'x' }] })],
    ['bad folder', file({}, { folders: [{ id: 1 }] })],
    ['bad rule', file({}, { rules: [{ id: 1, tag: 'a' }] })],
    ['bad box', file({}, { words: [{ ...word, box: 6 }] })],
    ['a time outside the date range', file({}, { memos: [{ ...memo, createdAt: 8640000000000001 }] })],
    ['missing number', file({}, { words: [{ ...word, dueAt: null }] })],
  ])('rejects %s', (_name, text) => {
    expect(() => parseBackup(text)).toThrow(Error);
  });

  it('restores a version 1 file without folders or rules', async () => {
    await db.folders.add({ name: '일' });
    await restoreBackup(parseBackup(file({ version: 1 })));
    expect(await db.memos.toArray()).toEqual([memo]);
    expect(await db.folders.count()).toBe(0);
  });

  it('keeps the old data when writing fails halfway', async () => {
    const fail = () => {
      throw new Error('disk full');
    };
    db.words.hook('creating', fail);
    try {
      await expect(restoreBackup(parseBackup(file({}, { memos: [] })))).rejects.toThrow();
    } finally {
      db.words.hook('creating').unsubscribe(fail);
    }
    expect(await db.memos.toArray()).toEqual([memo]);
    expect(await db.words.toArray()).toEqual([word]);
  });
});
