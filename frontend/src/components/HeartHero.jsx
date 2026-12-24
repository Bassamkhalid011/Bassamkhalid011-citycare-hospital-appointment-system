import { useState, useRef, useCallback } from 'react';
import { ZoomIn, ZoomOut, Move, Droplet, Activity, HeartPulse } from 'lucide-react';
import { beatSeconds, has, EMPTY } from '../utils/health';

// Resolves to {} when the file is missing, so the build never breaks on a missing image
const found = import.meta.glob('../assets/heart.png', { eager: true, query: '?url', import: 'default' });
const HEART_URL = Object.values(found)[0] ?? null;

const ZOOM_MIN = 0.8;
const ZOOM_MAX = 1.3;
const TILT_MAX = 20;

const DOTS = [
  { key: 'glucose',  x: 57, y: 44, icon: Droplet,    label: 'Blood Glucose',  sub: 'Level' },
  { key: 'pressure', x: 43, y: 18, icon: Activity,   label: 'Blood Pressure', sub: 'Systolic / diastolic' },
  { key: 'rate',     x: 40, y: 74, icon: HeartPulse, label: 'Heart Rate',     sub: 'Beats per minute' },
];

function dotValue(key, h) {
  if (key === 'glucose') return has(h?.blood_glucose) ? { v: h.blood_glucose, u: 'mg/dL' } : null;
  if (key === 'pressure') return has(h?.systolic_bp) && has(h?.diastolic_bp)
    ? { v: `${h.systolic_bp}/${h.diastolic_bp}`, u: 'mmHg' } : null;
  return has(h?.heart_rate) ? { v: h.heart_rate, u: 'bpm' } : null;
}

/** Inline anatomical-style heart used only if heart.png is unavailable. */
function HeartSvg() {
  return (
    <svg viewBox="0 0 400 420" className="hh-img" role="img" aria-label="Heart illustration">
      <defs>
        <radialGradient id="hhBody" cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#F87171" />
          <stop offset="60%" stopColor="#E5484D" />
          <stop offset="100%" stopColor="#B91C1C" />
        </radialGradient>
        <linearGradient id="hhVessel" x1="0" x2="1">
          <stop offset="0%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#DC2626" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="#DC2626" strokeWidth="6" strokeLinecap="round">
        <path d="M120 170 C80 150 60 120 30 110 M80 150 C60 170 40 175 20 190 M95 160 C70 130 70 100 55 80" />
        <path d="M290 160 C330 140 350 110 380 105 M320 150 C345 165 365 170 385 185 M300 150 C320 120 330 95 350 75" />
      </g>
      <path d="M170 130 C165 80 160 50 175 20 L205 20 C200 55 200 90 205 130 Z" fill="url(#hhVessel)" />
      <path d="M205 135 C215 70 260 40 300 60 C315 70 312 90 300 95 C270 85 245 100 240 140 Z" fill="url(#hhVessel)" />
      <path d="M140 140 C130 100 120 70 125 40 L150 40 C148 75 155 105 165 135 Z" fill="#C0392B" />
      <path d="M200 400 C130 350 70 300 70 220 C70 160 115 125 160 135 C180 140 195 150 205 165
               C215 145 240 130 270 132 C320 135 345 175 340 230 C335 300 270 350 200 400 Z"
            fill="url(#hhBody)" />
      <g fill="none" stroke="#FCA5A5" strokeWidth="2.5" opacity=".7" strokeLinecap="round">
        <path d="M205 170 C200 230 190 290 195 360" />
        <path d="M205 190 C240 220 260 260 270 300 M200 240 C170 260 140 270 120 265" />
      </g>
    </svg>
  );
}

function TiltDial({ value, onChange }) {
  const ref = useRef(null);
  const W = 360, H = 70, CX = W / 2, R = 420, CY = H - 10 - R;
  // Arc spans ±22° around the bottom of a large circle; handle angle follows tilt
  const SPAN = 22;
  const angleFor = (tilt) => (tilt / TILT_MAX) * SPAN;
  const point = (deg, r = R) => {
    const rad = ((90 - deg) * Math.PI) / 180;
    return [CX + r * Math.cos(rad), CY + r * Math.sin(rad)];
  };

  const ticks = [];
  for (let i = -40; i <= 40; i++) {
    const deg = (i / 40) * SPAN;
    const [x1, y1] = point(deg, R - 6);
    const [x2, y2] = point(deg, R + (i % 5 === 0 ? 14 : 9));
    ticks.push(<line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />);
  }
  const [hx, hy] = point(angleFor(value), R + 4);

  const fromPointer = useCallback((e) => {
    const box = ref.current.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    const ratio = Math.max(-1, Math.min(1, (x - CX) / (W / 2 - 20)));
    onChange(Math.round(ratio * TILT_MAX));
  }, [onChange, CX]);

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    fromPointer(e);
  };
  const onPointerMove = (e) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e);
  };
  const onKeyDown = (e) => {
    const step = e.shiftKey ? 5 : 1;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); onChange(Math.max(-TILT_MAX, value - step)); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onChange(Math.min(TILT_MAX, value + step)); }
    if (e.key === 'Home') { e.preventDefault(); onChange(0); }
  };

  return (
    <svg
      ref={ref}
      className="hh-dial"
      viewBox={`0 0 ${W} ${H}`}
      role="slider"
      tabIndex={0}
      aria-label="Tilt heart"
      aria-valuemin={-TILT_MAX}
      aria-valuemax={TILT_MAX}
      aria-valuenow={value}
      aria-valuetext={`${value} degrees`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
    >
      <g className="hh-ticks">{ticks}</g>
      <circle cx={hx} cy={hy} r="13" className="hh-handle-ring" />
      <circle cx={hx} cy={hy} r="7" className="hh-handle" />
    </svg>
  );
}

/**
 * Big beating heart with value dots, zoom buttons and a tilt dial.
 * Props: health (record or null), onEdit (optional — shows "Add" links for empty values)
 */
export default function HeartHero({ health, onEdit, compact = false, showDots = true }) {
  const [zoom, setZoom] = useState(1);
  const [tilt, setTilt] = useState(0);
  const [active, setActive] = useState('glucose');
  const [imgFailed, setImgFailed] = useState(!HEART_URL);

  const activeDot = showDots ? DOTS.find(d => d.key === active) : null;
  const val = activeDot ? dotValue(activeDot.key, health) : null;
  const zoomBy = (d) => setZoom(z => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round((z + d) * 10) / 10)));
  const ActiveIcon = activeDot?.icon;

  // Glass card sits to the right of its dot, or to the left when the dot is on the right half
  const cardLeft = activeDot && activeDot.x > 55;

  return (
    <div className={`hh${compact ? ' hh-compact' : ''}`} style={{ '--beat': `${beatSeconds(health?.heart_rate)}s` }}>
      {!compact && <div className="hh-zoom">
        <button type="button" className="icon-btn" onClick={() => zoomBy(0.1)} disabled={zoom >= ZOOM_MAX} aria-label="Zoom in"><ZoomIn size={18} /></button>
        <button type="button" className="icon-btn" onClick={() => { setZoom(1); setTilt(0); }} aria-label="Reset view"><Move size={18} /></button>
        <button type="button" className="icon-btn" onClick={() => zoomBy(-0.1)} disabled={zoom <= ZOOM_MIN} aria-label="Zoom out"><ZoomOut size={18} /></button>
      </div>}

      <div className="hh-stage">
        <div className="hh-tilt" style={{ '--tilt': `${tilt}deg`, '--zoom': zoom }}>
          <div className="hh-beat">
            {imgFailed
              ? <HeartSvg />
              : <img src={HEART_URL} alt="Heart illustration" className="hh-img" draggable="false" onError={() => setImgFailed(true)} />}
          </div>
          {showDots && DOTS.map(d => (
            <button
              key={d.key}
              type="button"
              className={`hh-dot${active === d.key ? ' hh-dot-on' : ''}`}
              style={{ left: `${d.x}%`, top: `${d.y}%` }}
              onClick={() => setActive(a => (a === d.key ? null : d.key))}
              aria-label={`Show ${d.label}`}
              aria-pressed={active === d.key}
            />
          ))}
          {activeDot && (
            <div
              className={`hh-glass${cardLeft ? ' hh-glass-left' : ''}`}
              style={{ left: `${activeDot.x}%`, top: `${activeDot.y}%` }}
              role="status"
            >
              <div className="hh-glass-head">
                <span className="hh-glass-icon"><ActiveIcon size={16} /></span>
                <div>
                  <div className="hh-glass-title">{activeDot.label}</div>
                  <div className="hh-glass-sub">{activeDot.sub}</div>
                </div>
              </div>
              <div className="hh-glass-val">
                {val ? <>{val.v}<small>{val.u}</small></> : EMPTY}
              </div>
              {!val && onEdit && (
                <button type="button" className="add-link" onClick={onEdit}>Add</button>
              )}
            </div>
          )}
        </div>
        <div className="hh-floor" />
      </div>

      <TiltDial value={tilt} onChange={setTilt} />
    </div>
  );
}
