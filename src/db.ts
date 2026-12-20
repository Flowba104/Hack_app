import Dexie, { type EntityTable } from 'dexie';

export interface Memo {
  id: number;
  body: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Word {
  id: number;
  term: string;
  meaning: string;
  example: string;
  box: number;
  dueAt: number;
  createdAt: number;
}

class HackAppDB extends Dexie {
  memos!: EntityTable<Memo, 'id'>;
  words!: EntityTable<Word, 'id'>;

  constructor() {
    super('hack-app');
    this.version(1).stores({
      memos: '++id, updatedAt, *tags',
      words: '++id, term, dueAt',
    });
  }
}

export const db = new HackAppDB();
