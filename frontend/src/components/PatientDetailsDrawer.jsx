import { useState, useEffect } from 'react';
import { X, Phone, Mail, Pencil, TriangleAlert, Pill, ClipboardList, UserRound } from 'lucide-react';
import client from '../api/client';
import { usePatientHealth } from '../hooks/usePatientHealth';
import HealthForm from './HealthForm';
import StatusBadge from './StatusBadge';
import Loader from './Loader';
import { has, bmi, initials, EMPTY, fmtShortDate, withDr } from '../utils/health';
import { toForm, changedFields, validateHealth } from '../utils/healthForm';

function Row({ label, value }) {
  return (
    <div className="dr-row">
      <span>{label}</span>
      <strong>{has(value) ? value : EMPTY}</strong>
    </div>
  );
}

function Body({ patientId, canEdit, reason, onSaved, onClose }) {
  const { health, loading, error, save } = usePatientHealth(patientId);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [history, setHistory] = useState(null);

  useEffect(() => {
    if (!health) return;
    let alive = true;
    client.get('/appointments', { params: { page_size: 100, q: health.patient_phone } })
      .then(({ data }) => { if (alive) setHistory(data.items.filter(a => a.patient.id === health.patient_id)); })
      .catch(() => { if (alive) setHistory([]); });
    return () => { alive = false; };
  }, [health]);

  const startEdit = () => { setForm(toForm(health)); setSaveError(''); setEditing(true); };

  const submit = async () => {
    const problem = validateHealth(form);
    if (problem) { setSaveError(problem); return; }
    const changes = changedFields(form, health);
    if (!Object.keys(changes).length) { setEditing(false); return; }
    setSaving(true);
    setSaveError('');
    try {
      const data = await save(changes);
      setEditing(false);
      onSaved?.(data);
    } catch (e) {
      setSaveError(e.response?.data?.detail ?? 'Could not save health information');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !health) return <div className="dr-body"><Loader rows={6} /></div>;
  if (error) return <div className="dr-body"><div className="login-err">{error}</div></div>;
  if (!health) return null;

  const h = health;
  const b = bmi(h.weight_kg, h.height_cm);

  return (
    <>
      <div className="dr-head">
        <div className="avatar avatar-lg">{initials(h.patient_name)}</div>
        <div className="dr-head-text">
          <h2 className="dr-name">{h.patient_name}</h2>
          <div className="dr-contact">
            <a href={`tel:${h.patient_phone}`}><Phone size={14} /> {h.patient_phone}</a>
            <a href={`mailto:${h.patient_email}`}><Mail size={14} /> {h.patient_email}</a>
          </div>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close details"><X size={18} /></button>
      </div>

      <div className="dr-body">
        {canEdit && !editing && (
          <button type="button" className="btn btn-primary btn-sm dr-edit" onClick={startEdit}>
            <Pencil size={14} /> Edit health information
          </button>
        )}
        {!canEdit && <p className="dr-note">Read-only — only the patient or reception can change these details.</p>}

        {editing ? (
          <div className="dr-section">
            {saveError && <div className="login-err">{saveError}</div>}
            <HealthForm value={form} onChange={setForm} disabled={saving} />
            <div className="dr-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)} disabled={saving}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        ) : (
          <>
            {reason && (
              <section className="dr-section">
                <h3><ClipboardList size={16} /> Reason for visit</h3>
                <p className="dr-text">{reason}</p>
              </section>
            )}

            <section className={`dr-section dr-allergy${has(h.allergies) ? ' dr-allergy-on' : ''}`}>
              <h3><TriangleAlert size={16} /> Allergies</h3>
              <p className="dr-text">{has(h.allergies) ? h.allergies : EMPTY}</p>
            </section>

            <section className="dr-section">
              <h3><UserRound size={16} /> Body</h3>
              <div className="dr-grid">
                <Row label="Date of birth" value={h.date_of_birth} />
                <Row label="Gender" value={h.gender} />
                <Row label="Blood group" value={h.blood_group} />
                <Row label="Weight" value={has(h.weight_kg) ? `${h.weight_kg} kg` : null} />
                <Row label="Height" value={has(h.height_cm) ? `${h.height_cm} cm` : null} />
                <Row label="BMI" value={b} />
              </div>
            </section>

            <section className="dr-section">
              <h3>Vitals</h3>
              <div className="dr-grid">
                <Row label="Blood pressure" value={has(h.systolic_bp) && has(h.diastolic_bp) ? `${h.systolic_bp}/${h.diastolic_bp} mmHg` : null} />
                <Row label="Heart rate" value={has(h.heart_rate) ? `${h.heart_rate} bpm` : null} />
                <Row label="Blood glucose" value={has(h.blood_glucose) ? `${h.blood_glucose} mg/dL` : null} />
                <Row label="SpO2" value={has(h.spo2) ? `${h.spo2}%` : null} />
                <Row label="Temperature" value={has(h.temperature_c) ? `${h.temperature_c} °C` : null} />
                <Row label="Heart function" value={has(h.heart_function) ? `${h.heart_function}%` : null} />
              </div>
            </section>

            <section className="dr-section">
              <h3><Pill size={16} /> Medications &amp; conditions</h3>
              <Row label="Current medications" value={h.current_medications} />
              <Row label="Medical conditions" value={h.medical_conditions} />
            </section>

            <section className="dr-section">
              <h3>Emergency contact</h3>
              <Row label="Name" value={h.emergency_contact_name} />
              <Row label="Phone" value={h.emergency_contact_phone} />
            </section>

            <section className="dr-section">
              <h3>Appointments</h3>
              {history === null ? <Loader rows={2} /> : history.length === 0 ? (
                <p className="dr-text muted">No appointments you can see.</p>
              ) : (
                <div className="dr-history">
                  {history.map(a => (
                    <div key={a.id} className="dr-hist-row">
                      <div>
                        <div className="dr-hist-doc">{withDr(a.doctor?.user?.full_name ?? '')}</div>
                        <div className="dr-hist-meta">
                          {a.doctor?.department?.name} · {fmtShortDate(a.appointment_date)}, {a.start_time?.slice(0, 5)}
                        </div>
                        {a.reason && <div className="dr-hist-meta">“{a.reason}”</div>}
                      </div>
                      <StatusBadge status={a.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {h.updated_at && (
              <p className="dr-updated">
                Last updated {new Date(h.updated_at).toLocaleString()}{h.updated_by_name ? ` by ${h.updated_by_name}` : ''}
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}

/** Right-side drawer with a patient's contact, health record and visible appointment history. */
export default function PatientDetailsDrawer({ patientId, open, onClose, canEdit = false, reason, onSaved }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !patientId) return null;
  return (
    <div className="drawer-bg" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Patient details" onClick={e => e.stopPropagation()}>
        <Body key={patientId} patientId={patientId} canEdit={canEdit} reason={reason} onSaved={onSaved} onClose={onClose} />
      </aside>
    </div>
  );
}
