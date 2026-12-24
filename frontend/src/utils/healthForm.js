import { todayYMD } from './health';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const NUMERIC = {
  weight_kg:      { label: 'Weight',         unit: 'kg',    min: 1,  max: 400, step: 0.1 },
  height_cm:      { label: 'Height',         unit: 'cm',    min: 30, max: 250, step: 0.1 },
  systolic_bp:    { label: 'Systolic BP',    unit: 'mmHg',  min: 50, max: 260, step: 1 },
  diastolic_bp:   { label: 'Diastolic BP',   unit: 'mmHg',  min: 30, max: 180, step: 1 },
  heart_rate:     { label: 'Heart rate',     unit: 'bpm',   min: 25, max: 250, step: 1 },
  blood_glucose:  { label: 'Blood glucose',  unit: 'mg/dL', min: 20, max: 800, step: 1 },
  spo2:           { label: 'SpO2',           unit: '%',     min: 50, max: 100, step: 1 },
  temperature_c:  { label: 'Temperature',    unit: '°C',    min: 30, max: 45,  step: 0.1 },
  heart_function: { label: 'Heart function', unit: '%',     min: 0,  max: 100, step: 1 },
};

const TEXT_FIELDS = ['date_of_birth', 'gender', 'blood_group', 'allergies', 'current_medications',
  'medical_conditions', 'emergency_contact_name', 'emergency_contact_phone'];

export const ALL_FIELDS = [...Object.keys(NUMERIC), ...TEXT_FIELDS];

/** Needed before a patient can book; the rest (SpO2, glucose, history…) stay optional. */
export const REQUIRED_FIELDS = {
  date_of_birth: 'Date of birth',
  gender: 'Gender',
  blood_group: 'Blood group',
  weight_kg: 'Weight',
  height_cm: 'Height',
  systolic_bp: 'Systolic BP',
  diastolic_bp: 'Diastolic BP',
  heart_rate: 'Heart rate',
  emergency_contact_name: 'Emergency contact name',
  emergency_contact_phone: 'Emergency contact phone',
};

/** Names of required fields that are still empty. */
export function missingRequired(form) {
  return Object.entries(REQUIRED_FIELDS)
    .filter(([k]) => !(form[k] ?? '').toString().trim())
    .map(([, label]) => label);
}

/** Saved record → editable string values. */
export function toForm(record) {
  const f = {};
  ALL_FIELDS.forEach(k => {
    const v = record?.[k];
    f[k] = v === null || v === undefined ? '' : String(v);
  });
  return f;
}

/** Only the fields that differ from the saved record, typed for the API (blank → null). */
export function changedFields(form, record) {
  const original = toForm(record);
  const out = {};
  ALL_FIELDS.forEach(k => {
    const v = (form[k] ?? '').trim();
    if (v === original[k].trim()) return;
    if (v === '') out[k] = null;
    else if (NUMERIC[k]) out[k] = Number(v);
    else out[k] = v;
  });
  return out;
}

/** Same rules as the backend so mistakes show before saving; returns a message or null. */
export function validateHealth(form) {
  for (const [k, r] of Object.entries(NUMERIC)) {
    const v = (form[k] ?? '').trim();
    if (v === '') continue;
    const n = Number(v);
    if (Number.isNaN(n)) return `${r.label} must be a number.`;
    if (n < r.min || n > r.max) return `${r.label} must be between ${r.min} and ${r.max} ${r.unit}.`;
  }
  const sys = form.systolic_bp?.trim(), dia = form.diastolic_bp?.trim();
  if (sys && dia && Number(dia) >= Number(sys)) return 'Diastolic BP must be lower than systolic BP.';
  if (form.date_of_birth && form.date_of_birth > todayYMD()) return 'Date of birth cannot be in the future.';
  const ph = form.emergency_contact_phone?.trim();
  if (ph && !/^\d{10,13}$/.test(ph)) return 'Emergency contact phone must be 10–13 digits.';
  return null;
}
