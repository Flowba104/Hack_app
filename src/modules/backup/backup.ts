import { db } from '../../db';

export type Tables = Record<string, object[]>;

export async function exportBackup() {
  const tables: Tables = {};
  // One transaction, so every table is read at the same moment.
  await db.transaction('r', db.tables, async () => {
    for (const table of db.tables) tables[table.name] = await table.toArray();
  });
  return { app: 'hack-app', version: db.verno, exportedAt: Date.now(), tables };
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value: unknown) => typeof value === 'string';
const isId = (value: unknown) => Number.isSafeInteger(value) && (value as number) > 0;

const isTime = (value: unknown) => typeof value === 'number' && !Number.isNaN(new Date(value).getTime());

const FIELDS: Record<string, Record<string, (value: unknown) => boolean>> = {
  memos: {
    body: isString,
    tags: (v) => Array.isArray(v) && v.every(isString),
    createdAt: isTime,
    updatedAt: isTime,
    folderId: (v) => v === undefined || isId(v),
    folderSource: (v) => v === undefined || v === 'auto' || v === 'manual',
  },
  folders: { name: isString },
  rules: { tag: isString, folderId: isId },
  words: {
    term: isString,
    meaning: isString,
    example: isString,
    box: (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 5,
    dueAt: isTime,
    createdAt: isTime,
  },
};

/** Returns the rows for every table of this app, or throws an Error with a message for the user. */
export function parseBackup(text: string): Tables {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('JSON 파일이 아닙니다.');
  }
  if (!isObject(data) || data.app !== 'hack-app') throw new Error('이 앱의 백업 파일이 아닙니다.');
  const { version, tables } = data;
  if (typeof version !== 'number' || !(version > 0)) throw new Error('백업 버전이 잘못되었습니다.');
  if (version > db.verno) throw new Error('더 새 버전의 앱에서 만든 백업입니다. 앱을 업데이트하세요.');
  if (!isObject(tables)) throw new Error('데이터 항목이 없습니다.');

  const known = db.tables.map((table) => table.name);
  const unknown = Object.keys(tables).find((name) => !known.includes(name));
  if (unknown !== undefined) throw new Error(`알 수 없는 테이블이 있습니다: ${unknown}`);
  for (const name of ['memos', 'words']) {
    if (!Object.hasOwn(tables, name)) throw new Error(`${name} 데이터가 없습니다.`);
  }

  // shortcut: rows of an older version are restored as they are; convert them here
  // once a db version changes the shape of existing rows.
  const result: Tables = {};
  for (const name of known) {
    const rows = Object.hasOwn(tables, name) ? tables[name] : [];
    if (!Array.isArray(rows)) throw new Error(`${name} 데이터가 목록이 아닙니다.`);
    const ids = new Set<number>();
    rows.forEach((row, index) => {
      const bad = (reason: string) => new Error(`${name}의 ${index + 1}번째 항목: ${reason}`);
      if (!isObject(row)) throw bad('형식이 잘못되었습니다.');
      const id = row.id as number;
      if (!isId(id)) throw bad('id가 잘못되었습니다.');
      if (ids.has(id)) throw bad('id가 중복됩니다.');
      ids.add(id);
      for (const [field, valid] of Object.entries(FIELDS[name] ?? {})) {
        if (!valid(row[field])) throw bad(`${field} 값이 잘못되었습니다.`);
      }
    });
    result[name] = rows;
  }
  return result;
}

/** Replaces everything. Any failure aborts the transaction and keeps the old data. */
export function restoreBackup(tables: Tables) {
  return db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      await table.clear();
      await table.bulkAdd(tables[table.name] ?? []);
    }
  });
}
