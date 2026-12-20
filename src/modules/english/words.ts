import { db } from '../../db';
import { EXAMPLE_WORDS } from './examples';

export type WordInput = { term: string; meaning: string; example: string };

/** Adds a word, or updates it when id is given. Returns an error message, or null on success. */
export async function saveWord(input: WordInput, id?: number): Promise<string | null> {
  const term = input.term.trim();
  const meaning = input.meaning.trim();
  const example = input.example.trim();
  if (!term || !meaning) return '단어와 뜻을 입력하세요.';

  // One transaction, so two quick submits cannot both pass the duplicate check.
  return db.transaction('rw', db.words, async () => {
    const same = await db.words.where('term').equalsIgnoreCase(term).primaryKeys();
    if (same.some((key) => key !== id)) return `"${term}"은(는) 이미 있는 단어입니다.`;
    if (id === undefined) {
      const now = Date.now();
      await db.words.add({ term, meaning, example, box: 0, dueAt: now, createdAt: now });
    } else if (!(await db.words.update(id, { term, meaning, example }))) {
      return '이미 삭제된 단어입니다.';
    }
    return null;
  });
}

export function addExampleWords() {
  return db.transaction('rw', db.words, async () => {
    if (await db.words.count()) return;
    const now = Date.now();
    await db.words.bulkAdd(
      EXAMPLE_WORDS.map(([term, meaning, example]) => ({
        term,
        meaning,
        example,
        box: 0,
        dueAt: now,
        createdAt: now,
      })),
    );
  });
}
