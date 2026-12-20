import { describe, expect, it } from 'vitest';
import { schedule } from './schedule';

const now = new Date(2026, 11, 21, 15, 30).getTime();

describe('schedule', () => {
  it.each([
    [0, 1, new Date(2026, 11, 22)],
    [1, 2, new Date(2026, 11, 24)],
    [2, 3, new Date(2026, 11, 28)],
    [3, 4, new Date(2027, 0, 4)],
    [4, 5, new Date(2027, 0, 20)],
    [5, 5, new Date(2027, 0, 20)],
  ])('known word in box %i moves to box %i at local midnight', (box, next, due) => {
    expect(schedule(box, true, now)).toEqual({ box: next, dueAt: due.getTime() });
  });

  it('resets a missed word to box 0, due now', () => {
    expect(schedule(4, false, now)).toEqual({ box: 0, dueAt: now });
  });

  it('crosses a month end', () => {
    const lateJanuary = new Date(2027, 0, 31, 23, 59).getTime();
    expect(schedule(0, true, lateJanuary).dueAt).toBe(new Date(2027, 1, 1).getTime());
  });
});
