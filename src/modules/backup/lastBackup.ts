const KEY = 'hack-app:lastBackupAt';

// localStorage can be blocked; that must never fail a backup.
export function recordBackup(at = Date.now()) {
  try {
    localStorage.setItem(KEY, String(at));
  } catch {}
}

export function readLastBackup(): number | null {
  try {
    const at = Number(localStorage.getItem(KEY) ?? NaN);
    // A number that is not a valid date counts as no record too.
    return Number.isNaN(new Date(at).getTime()) || at <= 0 ? null : at;
  } catch {
    return null;
  }
}

/** Counts calendar days of the device, not elapsed hours. */
export function describeLastBackup(at: number | null, now = Date.now()) {
  if (at === null) return '마지막 백업: 기록 없음';
  const day = (time: number) => {
    const d = new Date(time);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
  };
  const days = day(now) - day(at);
  return `마지막 백업: ${days <= 0 ? '오늘' : `${days}일 전`}`;
}
