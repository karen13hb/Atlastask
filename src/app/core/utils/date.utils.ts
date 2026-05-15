const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const LONG_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function fmtDate(iso: string, opts: { long?: boolean; year?: boolean } = {}): string {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
  if (isNaN(d.getTime())) return '';
  const months = opts.long ? LONG_MONTHS : SHORT_MONTHS;
  const m = months[d.getMonth()];
  const day = d.getDate();
  const year = d.getFullYear();
  return opts.year !== false ? `${m} ${day}, ${year}` : `${m} ${day}`;
}

export function fmtShort(iso: string): string {
  return fmtDate(iso, { year: false });
}

export function relativeDue(iso: string): string {
  if (!iso) return '';
  const target = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - now.getTime()) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return `In ${diff} days`;
  if (diff < 0 && diff > -7) return `${Math.abs(diff)}d overdue`;
  return fmtShort(iso);
}

export function isOverdue(iso: string, completed = false): boolean {
  if (!iso || completed) return false;
  const target = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return target.getTime() < now.getTime();
}

export function todayIso(): string {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function fmtTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function newId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
