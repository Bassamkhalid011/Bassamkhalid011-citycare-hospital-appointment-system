// Backend weekday convention: 0 = Monday … 6 = Sunday
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** JS Date → backend weekday (JS getDay() is 0 = Sunday). */
export const backendWeekday = (d) => (d.getDay() + 6) % 7;

export const toYMD = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Set of backend weekdays a doctor works, or null if unknown. */
export function workDaySet(availabilities) {
  if (!Array.isArray(availabilities)) return null;
  return new Set(availabilities.map((a) => a.weekday));
}

/** e.g. [{label: 'Mon, Wed, Fri', hours: '09:00–14:00'}] — days grouped by identical hours. */
export function summarizeSchedule(availabilities) {
  if (!availabilities?.length) return [];
  const byHours = new Map();
  [...availabilities]
    .sort((a, b) => a.weekday - b.weekday)
    .forEach((a) => {
      const hours = `${a.start_time.slice(0, 5)}–${a.end_time.slice(0, 5)}`;
      if (!byHours.has(hours)) byHours.set(hours, []);
      byHours.get(hours).push(WEEKDAYS[a.weekday].slice(0, 3));
    });
  return [...byHours].map(([hours, days]) => ({ label: days.join(', '), hours }));
}

/** Editor rows (all 7 days) from saved availability; days without a row are off. */
export function scheduleRows(availabilities, fallbackActive = []) {
  return WEEKDAYS.map((_, i) => {
    const ex = availabilities?.find((r) => r.weekday === i);
    return ex
      ? { weekday: i, active: true, start_time: ex.start_time.slice(0, 5), end_time: ex.end_time.slice(0, 5) }
      : { weekday: i, active: !availabilities?.length && fallbackActive.includes(i), start_time: '09:00', end_time: '17:00' };
  });
}

/** Validate editor rows; returns an error string or null. */
export function validateRows(rows) {
  const active = rows.filter((r) => r.active);
  if (!active.length) return 'Select at least one working day.';
  const bad = active.find((r) => !r.start_time || !r.end_time || r.start_time >= r.end_time);
  return bad ? `${WEEKDAYS[bad.weekday]}: start time must be before end time.` : null;
}

export const rowsToPayload = (rows) =>
  rows.filter((r) => r.active).map(({ weekday, start_time, end_time }) => ({ weekday, start_time, end_time }));
