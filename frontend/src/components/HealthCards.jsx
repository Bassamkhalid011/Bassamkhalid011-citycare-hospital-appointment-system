import { HeartPulse, Droplet, Droplets, ArrowUpRight, Pencil } from 'lucide-react';
import { has, bmi, EMPTY } from '../utils/health';

const ECG = 'M0 40 L30 40 L38 36 L44 40 L60 40 L66 18 L72 58 L78 30 L84 40 L104 40 L112 34 L118 40 L134 40 L140 12 L147 62 L153 26 L159 40 L178 40 L186 35 L192 40 L210 40 L216 22 L222 56 L228 34 L234 40 L260 40';
const BARS = [34, 52, 28, 60, 44, 70, 38, 56, 30, 64, 48, 40, 58, 26, 46];
const DOT_COUNT = 52;

function Empty({ onEdit }) {
  return (
    <span className="hc-empty">
      {EMPTY}
      {onEdit && <button type="button" className="add-link" onClick={onEdit}>Add</button>}
    </span>
  );
}

function CardHead({ icon: Icon, label, value, unit, onEdit }) {
  return (
    <div className="hc-head">
      <span className="hc-icon"><Icon size={18} /></span>
      <div className="hc-head-text">
        <div className="hc-label">{label}</div>
        <div className="hc-value">
          {has(value) ? <>{value}{unit && <span className="hc-unit">{unit}</span>}</> : <Empty onEdit={onEdit} />}
        </div>
      </div>
    </div>
  );
}

function HeartRateCard({ h, onEdit }) {
  return (
    <div className="hc-card">
      <CardHead icon={HeartPulse} label="Heart Rate" value={h?.heart_rate} unit="/Bpm" onEdit={onEdit} />
      <svg className="hc-ecg" viewBox="0 0 260 70" preserveAspectRatio="none" aria-hidden="true">
        <path d={ECG} className="hc-ecg-base" />
        <path d={ECG} className="hc-ecg-run" pathLength="100" />
        <clipPath id="hcEcgClip"><rect x="60" y="0" width="68" height="70" /></clipPath>
        <path d={ECG} className="hc-ecg-blue" clipPath="url(#hcEcgClip)" />
      </svg>
    </div>
  );
}

function BloodPressureCard({ h, onEdit }) {
  const ok = has(h?.systolic_bp) && has(h?.diastolic_bp);
  return (
    <div className="hc-card">
      <CardHead icon={Droplet} label="Blood Pressure" value={ok ? `${h.systolic_bp}/${h.diastolic_bp}` : null} onEdit={onEdit} />
      <div className="hc-bp">
        <div className="hc-bars" aria-hidden="true">
          {BARS.map((b, i) => (
            <span key={i} className={`hc-bar${i === 10 ? ' hc-bar-blue' : ''}`} style={{ height: `${b}%` }} />
          ))}
        </div>
        <div className="hc-bp-box">
          <strong>{ok ? h.systolic_bp : EMPTY}</strong>
          <span>/{ok ? h.diastolic_bp : EMPTY}</span>
        </div>
      </div>
    </div>
  );
}

function GlucoseCard({ h, onEdit }) {
  const g = has(h?.blood_glucose) ? Number(h.blood_glucose) : null;
  // Darker dots fill in proportion to the reading (scale tops out at 300 mg/dL)
  const dark = g === null ? 0 : Math.round(Math.min(g, 300) / 300 * DOT_COUNT);
  return (
    <div className="hc-card">
      <CardHead icon={Droplets} label="Blood Glucose" value={g} unit=" mg/dL" onEdit={onEdit} />
      <div className="hc-dots" aria-hidden="true">
        {Array.from({ length: DOT_COUNT }, (_, i) => (
          <span key={i} className={`hc-dot${i < dark ? ' hc-dot-on' : ''}`} style={{ animationDelay: `${(i % 13) * 60}ms` }} />
        ))}
      </div>
    </div>
  );
}

function HeartFunctionCard({ h, onEdit }) {
  const v = has(h?.heart_function) ? Number(h.heart_function) : null;
  return (
    <div className="hc-card hc-card-fn">
      <div className="hc-fn-head">
        <span className="hc-fn-title">Heart Function</span>
        <ArrowUpRight size={18} className="muted" />
      </div>
      <div className="hc-value hc-fn-val">
        {v !== null ? <>{v}<span className="hc-unit">%</span></> : <Empty onEdit={onEdit} />}
      </div>
      <div className="hc-gauge" aria-hidden="true">
        <span className="hc-gauge-fill" style={{ width: `${v ?? 0}%` }} />
      </div>
      <div className="hc-gauge-scale"><span>0</span><span>100%</span></div>
    </div>
  );
}

function Tile({ label, value, unit, onEdit }) {
  return (
    <div className="hc-tile">
      <span className="hc-tile-label">{label}</span>
      <span className="hc-tile-val">
        {has(value) ? <>{value}{unit && <small>{unit}</small>}</> : <Empty onEdit={onEdit} />}
      </span>
    </div>
  );
}

/**
 * 2x2 health cards + a row of small tiles.
 * Props: health, onEdit (optional), title (optional, e.g. selected patient), loading
 */
export default function HealthCards({ health, onEdit, title, subtitle, loading, actions }) {
  const h = health;
  const b = bmi(h?.weight_kg, h?.height_cm);

  return (
    <div className={`hc${loading ? ' hc-loading' : ''}`}>
      {(title || onEdit || actions) && (
        <div className="hc-top">
          <div className="hc-top-text">
            {title && <div className="hc-title">{title}</div>}
            {subtitle && <div className="hc-subtitle">{subtitle}</div>}
          </div>
          <div className="hc-top-actions">
            {actions}
            {onEdit && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={onEdit}>
                <Pencil size={14} /> Edit
              </button>
            )}
          </div>
        </div>
      )}
      <div className="hc-grid">
        <HeartRateCard h={h} onEdit={onEdit} />
        <BloodPressureCard h={h} onEdit={onEdit} />
        <GlucoseCard h={h} onEdit={onEdit} />
        <HeartFunctionCard h={h} onEdit={onEdit} />
      </div>
      <div className="hc-tiles">
        <Tile label="Weight" value={h?.weight_kg} unit=" kg" onEdit={onEdit} />
        <Tile label="Height" value={h?.height_cm} unit=" cm" onEdit={onEdit} />
        <Tile label="BMI" value={b} onEdit={onEdit} />
        <Tile label="SpO2" value={h?.spo2} unit="%" onEdit={onEdit} />
        <Tile label="Temp" value={h?.temperature_c} unit=" °C" onEdit={onEdit} />
        <Tile label="Blood group" value={h?.blood_group} onEdit={onEdit} />
      </div>
    </div>
  );
}
