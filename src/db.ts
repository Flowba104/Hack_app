import Dexie, { type EntityTable } from 'dexie';

export interface Memo {
  id: number;
  body: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  folderId?: number; // missing or unknown: Inbox
  folderSource?: 'auto' | 'manual';
}

export interface Folder {
  id: number;
  name: string;
}

export interface Rule {
  id: number;
  tag: string;
  folderId: number;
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
  folders!: EntityTable<Folder, 'id'>;
  rules!: EntityTable<Rule, 'id'>;

  constructor() {
    super('hack-app');
    this.version(1).stores({
      memos: '++id, updatedAt, *tags',
      words: '++id, term, dueAt',
    });
    this.version(2).stores({ folders: '++id', rules: '++id' });
  }
}

export const db = new HackAppDB();
