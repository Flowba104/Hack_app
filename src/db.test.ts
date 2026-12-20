import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from './db';

afterEach(async () => {
  await db.memos.clear();
  await db.words.clear();
});

describe('shared database', () => {
  it('keeps version 1 data when upgraded to version 2', async () => {
    await db.delete();
    const old = new Dexie('hack-app');
    old.version(1).stores({ memos: '++id, updatedAt, *tags', words: '++id, term, dueAt' });
    await old.table('memos').add({ id: 5, body: '옛 메모', tags: [], createdAt: 1, updatedAt: 1 });
    await old.table('words').add({ id: 6, term: 'old' });
    old.close();

    await db.open();

    expect(db.verno).toBe(2);
    expect(await db.memos.get(5)).toMatchObject({ body: '옛 메모' });
    expect(await db.words.get(6)).toMatchObject({ term: 'old' });
    expect(await db.folders.count()).toBe(0);
  });

  it('stores and reads memo and word records with generated ids', async () => {
    const memoId = await db.memos.add({
      body: '기록할 메모',
      tags: ['일상'],
      createdAt: 1,
      updatedAt: 2,
    });
    const wordId = await db.words.add({
      term: 'hello',
      meaning: '안녕',
      example: 'Hello there.',
      box: 1,
      dueAt: 3,
      createdAt: 1,
    });

    await expect(db.memos.get(memoId)).resolves.toMatchObject({
      id: memoId,
      body: '기록할 메모',
      tags: ['일상'],
    });
    await expect(db.words.get(wordId)).resolves.toMatchObject({
      id: wordId,
      term: 'hello',
      meaning: '안녕',
    });
  });
});
