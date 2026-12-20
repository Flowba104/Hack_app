import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db';
import { addExampleWords, saveWord } from './words';

beforeEach(() => db.words.clear());

describe('words', () => {
  it('trims, rejects duplicates ignoring case, and lets a word keep its own name', async () => {
    expect(await saveWord({ term: ' Apple ', meaning: ' 사과 ', example: '' })).toBeNull();
    expect(await saveWord({ term: 'apple', meaning: '사과', example: '' })).toContain('이미');
    expect(await saveWord({ term: ' ', meaning: '사과', example: '' })).not.toBeNull();

    const word = (await db.words.toArray())[0];
    await db.words.update(word.id, { box: 3, dueAt: 123 });
    expect(await saveWord({ term: 'APPLE', meaning: '능금', example: 'x' }, word.id)).toBeNull();
    expect(await db.words.toArray()).toMatchObject([
      { term: 'APPLE', meaning: '능금', box: 3, dueAt: 123 },
    ]);
  });

  it('adds 20 example words only once, even when called twice at once', async () => {
    await Promise.all([addExampleWords(), addExampleWords()]);
    const words = await db.words.toArray();
    expect(words).toHaveLength(20);
    expect(new Set(words.map((w) => w.term.toLowerCase())).size).toBe(20);
  });
});
