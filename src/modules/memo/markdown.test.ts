import { describe, expect, it } from 'vitest';
import { fileName, memoPaths, toMarkdown } from './markdown';

const name = (body: string) => fileName({ id: 4, body });

describe('markdown export', () => {
  it('writes quoted frontmatter and keeps the body as typed', () => {
    const body = '---\n"a": b\r\n#태그  \n';
    expect(toMarkdown({ id: 4, body, tags: ['태그', 'no'], createdAt: 0, updatedAt: 1000 })).toBe(
      '---\nid: 4\ncreated: "1970-01-01T00:00:00.000Z"\nupdated: "1970-01-01T00:00:01.000Z"\ntags: ["태그","no"]\n---\n' +
        body,
    );
  });

  it.each([
    ['\n\n# 제목\n본문', '제목.md'],
    ['a<b>c:d"e/f\\g|h?i*j', 'a b c d e f g h i j.md'],
    ['끝에 점...  ', '끝에 점.md'],
    ['..hidden', 'hidden.md'],
    ['CON', '_CON.md'],
    ['com1.txt', '_com1.txt.md'],
    ['console', 'console.md'],
    ['  \n ', 'memo-4.md'],
    ['???', 'memo-4.md'],
  ])('names %j as %s', (body, expected) => {
    expect(name(body)).toBe(expected);
  });

  it('cuts long names by bytes without splitting characters', () => {
    expect(name('가'.repeat(300))).toBe(`${'가'.repeat(66)}.md`);
    expect(name('😀'.repeat(300))).toBe(`${'😀'.repeat(50)}.md`);
  });
});

describe('memoPaths', () => {
  const memo = (id: number, body: string, folderId?: number) => ({
    id, body, folderId, tags: [], createdAt: 0, updatedAt: 0,
  });
  const paths = (...args: Parameters<typeof memoPaths>) => memoPaths(...args).map((entry) => entry.path);

  it('puts memos in cleaned folders, or Inbox without a known folder', () => {
    const folders = [{ id: 1, name: '업무/회의' }, { id: 2, name: 'CON' }, { id: 3, name: '..' }];
    expect(paths([memo(1, '한글 메모', 1), memo(2, 'b', 2), memo(3, 'c', 3), memo(4, 'd'), memo(5, 'e', 99)], folders))
      .toEqual(['업무 회의/한글 메모.md', '_CON/b.md', 'folder-3/c.md', 'Inbox/d.md', 'Inbox/e.md']);
  });

  it('never repeats a path, ignoring case, even when a suffixed name is taken too', () => {
    expect(paths([memo(3, 'a'), memo(1, 'a (3)'), memo(2, 'A'), memo(4, 'a (3) 2')], [])).toEqual([
      'Inbox/a (3).md', 'Inbox/A.md', 'Inbox/a (3) 2.md', 'Inbox/a (3) 2 (4).md',
    ]);
  });

  it('separates folders with the same cleaned name, including a real Inbox', () => {
    const folders = [{ id: 1, name: 'inbox' }, { id: 2, name: 'Work' }, { id: 3, name: 'work.' }];
    expect(paths([memo(1, 'a', 1), memo(2, 'a', 2), memo(3, 'a', 3), memo(4, 'a')], folders)).toEqual([
      'inbox (1)/a.md', 'Work/a.md', 'work (3)/a.md', 'Inbox/a.md',
    ]);
  });
});
