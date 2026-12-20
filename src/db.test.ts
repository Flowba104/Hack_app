import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from './db';

afterEach(async () => {
  await db.memos.clear();
  await db.words.clear();
});

describe('shared database', () => {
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
