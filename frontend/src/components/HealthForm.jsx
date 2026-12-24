import { todayYMD } from '../utils/health';
import { NUMERIC, BLOOD_GROUPS, REQUIRED_FIELDS } from '../utils/healthForm';

function Label({ k, text, unit, required }) {
  const star = required && REQUIRED_FIELDS[k];
  return (
    <span className="hf-label">
      {text}{unit && <em> {unit}</em>}{star && <b className="hf-req" aria-hidden="true"> *</b>}
    </span>
  );
}

function Num({ k, form, set, disabled, required, invalid }) {
  const r = NUMERIC[k];
  return (
    <label className={`hf-field${invalid?.includes(k) ? ' hf-invalid' : ''}`}>
      <Label k={k} text={r.label} unit={r.unit} required={required} />
      <input className="form-control" type="number" inputMode="decimal" min={r.min} max={r.max} step={r.step}
        value={form[k]} onChange={e => set(k, e.target.value)} disabled={disabled} placeholder="--"
        required={Boolean(required && REQUIRED_FIELDS[k])} />
    </label>
  );
}

function Txt({ k, label, form, set, disabled, area, required, invalid, ...rest }) {
  return (
    <label className={`hf-field${area ? ' hf-wide' : ''}${invalid?.includes(k) ? ' hf-invalid' : ''}`}>
      <Label k={k} text={label} required={required} />
      {area
        ? <textarea className="form-control" rows={1} maxLength={1000} value={form[k]} onChange={e => set(k, e.target.value)} disabled={disabled} placeholder="--" />
        : <input className="form-control" value={form[k]} onChange={e => set(k, e.target.value)} disabled={disabled}
            required={Boolean(required && REQUIRED_FIELDS[k])} {...rest} />}
    </label>
  );
}

/**
 * Controlled health form grouped into Body, Vitals, Medical history and Emergency contact.
 * required: mark the mandatory fields with *; invalid: field keys to highlight; compact: tighter layout.
 */
export default function HealthForm({ value, onChange, disabled = false, required = false, invalid = [], compact = false }) {
  const form = value;
  const set = (k, v) => onChange({ ...form, [k]: v });
  const p = { form, set, disabled, required, invalid };

  return (
    <div className={`hf${compact ? ' hf-compact' : ''}`}>
      <fieldset className="hf-group">
        <legend>Body</legend>
        <div className="hf-grid">
          <Txt k="date_of_birth" label="Date of birth" type="date" max={todayYMD()} {...p} />
          <label className={`hf-field${invalid.includes('gender') ? ' hf-invalid' : ''}`}>
            <Label k="gender" text="Gender" required={required} />
            <select className="form-control" value={form.gender} onChange={e => set('gender', e.target.value)} disabled={disabled}>
              <option value="">--</option>
              <option>Female</option><option>Male</option><option>Other</option>
            </select>
          </label>
          <label className={`hf-field${invalid.includes('blood_group') ? ' hf-invalid' : ''}`}>
            <Label k="blood_group" text="Blood group" required={required} />
            <select className="form-control" value={form.blood_group} onChange={e => set('blood_group', e.target.value)} disabled={disabled}>
              <option value="">--</option>
              {BLOOD_GROUPS.map(b => <option key={b}>{b}</option>)}
            </select>
          </label>
          <Num k="weight_kg" {...p} />
          <Num k="height_cm" {...p} />
        </div>
      </fieldset>

      <fieldset className="hf-group">
        <legend>Vitals</legend>
        <div className="hf-grid">
          {['systolic_bp', 'diastolic_bp', 'heart_rate', 'blood_glucose', 'spo2', 'temperature_c', 'heart_function']
            .map(k => <Num key={k} k={k} {...p} />)}
        </div>
      </fieldset>

      <fieldset className="hf-group">
        <legend>Medical history</legend>
        <div className="hf-grid hf-grid-3">
          <Txt k="allergies" label="Allergies" area {...p} />
          <Txt k="current_medications" label="Current medications" area {...p} />
          <Txt k="medical_conditions" label="Medical conditions" area {...p} />
        </div>
      </fieldset>

      <fieldset className="hf-group">
        <legend>Emergency contact</legend>
        <div className="hf-grid hf-grid-2">
          <Txt k="emergency_contact_name" label="Name" maxLength={100} {...p} />
          <Txt k="emergency_contact_phone" label="Phone (10–13 digits)" inputMode="tel" maxLength={13} {...p} />
        </div>
      </fieldset>
    </div>
  );
}
