import { afterEach, describe, expect, it, vi } from 'vitest';
import { describeLastBackup, readLastBackup, recordBackup } from './lastBackup';

afterEach(() => vi.unstubAllGlobals());

describe('describeLastBackup', () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();

  it('counts calendar days', () => {
    expect(describeLastBackup(null)).toBe('마지막 백업: 기록 없음');
    expect(describeLastBackup(at(28, 0), at(28, 23))).toBe('마지막 백업: 오늘');
    expect(describeLastBackup(at(27, 23), at(28, 7))).toBe('마지막 백업: 1일 전');
    expect(describeLastBackup(at(31, 12), new Date(2027, 0, 3, 1).getTime())).toBe('마지막 백업: 3일 전');
  });
});

describe('readLastBackup', () => {
  it('treats a non-number or blocked storage as no record', () => {
    for (const value of [null, '', 'abc', 'Infinity', '1e20']) {
      vi.stubGlobal('localStorage', { getItem: () => value });
      expect(readLastBackup()).toBeNull();
    }
    vi.stubGlobal('localStorage', undefined);
    expect(readLastBackup()).toBeNull();
    expect(() => recordBackup()).not.toThrow();
  });
});
