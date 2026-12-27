import { beforeEach, describe, expect, it } from 'vitest';
import { drafts } from './drafts';
import { takeShare } from './share';

beforeEach(() => {
  drafts.delete('new');
  drafts.delete('new:createdAt');
});

describe('takeShare', () => {
  it('joins the values with line breaks and writes repeated ones once', () => {
    expect(takeShare('?title=%EC%A0%9C%EB%AA%A9&text=https%3A%2F%2Fa.example%2F&url=https%3A%2F%2Fa.example%2F')).toBe(true);
    expect(drafts.get('new')).toBe('제목\nhttps://a.example/');
    expect(Number(drafts.get('new:createdAt'))).toBeGreaterThan(0);
  });

  it('appends to an unsaved draft and keeps its createdAt', () => {
    drafts.set('new', '쓰던 글');
    drafts.set('new:createdAt', '123');
    takeShare('?text=%EA%B3%B5%EC%9C%A0');
    expect(drafts.get('new')).toBe('쓰던 글\n\n공유');
    expect(drafts.get('new:createdAt')).toBe('123');
  });

  it('does nothing without content', () => {
    expect(takeShare('')).toBe(false);
    expect(takeShare('?title=&text=%20&other=1')).toBe(false);
    expect(drafts.get('new')).toBeUndefined();
  });
});
