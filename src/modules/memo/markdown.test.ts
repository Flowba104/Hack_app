import { describe, expect, it } from 'vitest';
import { fileName, toMarkdown } from './markdown';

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
