const INTERVAL_DAYS = [1, 3, 7, 14, 30]; // box 1..5

export function schedule(box: number, knew: boolean, now: number) {
  if (!knew) return { box: 0, dueAt: now };
  const next = Math.min(box + 1, INTERVAL_DAYS.length);
  const date = new Date(now);
  date.setDate(date.getDate() + INTERVAL_DAYS[next - 1]);
  date.setHours(0, 0, 0, 0);
  return { box: next, dueAt: date.getTime() };
}
