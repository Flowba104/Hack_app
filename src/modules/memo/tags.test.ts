import { describe, expect, it } from 'vitest';
import { extractTags } from './tags';

describe('extractTags', () => {
  it('extracts valid unique tags at line starts or after whitespace', () => {
    const body = [
      '# 제목은 마크다운 제목',
      '#한글 #English_2 #폴더/하위-1 #123 #123abc',
      'a#붙지않음  #한글',
    ].join('\n');

    expect(extractTags(body)).toEqual(['한글', 'English_2', '폴더/하위-1', '123abc']);
  });
});
