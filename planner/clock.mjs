export const clockKey = 'lmu-clock-format';

export function preferredClock() {
  try {
    const saved = localStorage.getItem(clockKey);
    if (saved === '12' || saved === '24') return saved;
  } catch {}
  return new Intl.DateTimeFormat(undefined, {hour:'numeric'}).resolvedOptions().hour12 ? '12' : '24';
}

const formats = new Map();
export function formatScheduleTime(value, options, utc, clock, locale = 'en-CA') {
  const key = JSON.stringify([options, utc, clock, locale]);
  if (!formats.has(key)) {
    formats.set(key, new Intl.DateTimeFormat(locale, {
      ...options,
      ...(options.hour && {hour: clock === '24' ? '2-digit' : 'numeric'}),
      hourCycle: clock === '24' ? 'h23' : 'h12',
      timeZone: utc ? 'UTC' : undefined
    }));
  }
  return formats.get(key).format(new Date(value))
    .replace(/\s([ap])\.?m\.?(?=\s|$)/i, (_, half) => ' ' + half.toUpperCase() + 'M');
}
