import { Baby, Bone, Brain, HeartPulse, Hospital, Stethoscope, Eye, Activity } from 'lucide-react';

export const EMPTY = '--';

export const has = (v) => v !== null && v !== undefined && v !== '';

/** Body Mass Index from kg and cm, one decimal; null if either is missing. */
export function bmi(weightKg, heightCm) {
  if (!has(weightKg) || !has(heightCm) || Number(heightCm) <= 0) return null;
  const m = Number(heightCm) / 100;
  return Math.round((Number(weightKg) / (m * m)) * 10) / 10;
}

/** Seconds per beat for the heart animation; 72 bpm when unknown. */
export function beatSeconds(heartRate) {
  const bpm = has(heartRate) && Number(heartRate) > 0 ? Number(heartRate) : 72;
  return 60 / bpm;
}

export function initials(name = '') {
  return name.split(' ').filter(Boolean).filter(w => !/^dr\.?$/i.test(w))
    .map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
}

export function firstName(name = '') {
  return name.split(' ').filter(w => !/^dr\.?$/i.test(w))[0] ?? '';
}

export function lastName(name = '') {
  const parts = name.split(' ').filter(w => w && !/^dr\.?$/i.test(w));
  return parts[parts.length - 1] ?? '';
}

export const withDr = (name = '') => (/^dr\.?\s/i.test(name) ? name : `Dr. ${name}`);

const DEPT_ICONS = {
  cardiology: HeartPulse,
  neurology: Brain,
  orthopedics: Bone,
  pediatrics: Baby,
  'general medicine': Stethoscope,
  ophthalmology: Eye,
};

export function deptIcon(name = '') {
  return DEPT_ICONS[name.toLowerCase()] ?? (name ? Activity : Hospital);
}

/* ── Dates ── */
export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const WDAYS  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

export function parseYMD(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const todayYMD = () => ymd(new Date());

export function fmtLongDate(s) {
  if (!s) return EMPTY;
  const d = parseYMD(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtShortDate(s) {
  if (!s) return EMPTY;
  const d = parseYMD(s);
  return `${WDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function fmt12(t) {
  if (!t) return EMPTY;
  const [h, m] = t.split(':').map(Number);
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** "08:35 AM – 09:05 AM" from a start time and slot length. */
export function fmtTimeRange(start, minutes) {
  if (!start) return EMPTY;
  if (!minutes) return fmt12(start);
  const [h, m] = start.split(':').map(Number);
  const end = h * 60 + m + Number(minutes);
  const endStr = `${String(Math.floor(end / 60) % 24).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`;
  return `${fmt12(start)} – ${fmt12(endStr)}`;
}

export const ACTIVE = ['pending', 'confirmed'];
export const UPCOMING = ['pending', 'confirmed', 'checked_in'];
