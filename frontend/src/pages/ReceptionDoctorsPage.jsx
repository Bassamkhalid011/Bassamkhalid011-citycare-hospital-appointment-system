import { useState, useEffect, useCallback, useMemo } from 'react';
import Navbar from '../components/Navbar';
import SiteFooter from '../components/SiteFooter';
import Loader from '../components/Loader';
import Toast from '../components/Toast';
import ScheduleEditor from '../components/ScheduleEditor';
import client from '../api/client';
import { scheduleRows, validateRows, rowsToPayload, summarizeSchedule } from '../utils/schedule';

const withDr = (name = '') => (/^dr\.?\s/i.test(name) ? name : `Dr. ${name}`);

function EditScheduleDialog({ doctor, onClose, onSaved }) {
  const [rows, setRows] = useState(() => scheduleRows(doctor.availabilities));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const problem = validateRows(rows);
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError('');
    try {
      await client.put(`/availability/doctor/${doctor.id}`, rowsToPayload(rows));
      onSaved();
    } catch (err) {
      setError(err.response?.data?.detail ?? 'Save failed');
      setSaving(false);
    }
  };

  return (
    <div className="dialog-bg" onClick={onClose}>
      <div className="dialog-box dialog-box-wide" onClick={e => e.stopPropagation()}>
        <h3 className="dialog-title">Working days — {withDr(doctor.user?.full_name)}</h3>
        <p className="dialog-msg" style={{ marginBottom: 14 }}>
          {doctor.department?.name} · {doctor.slot_minutes}-minute slots. Patients can only book on ticked days.
        </p>
        {error && <div className="login-err">{error}</div>}
        <ScheduleEditor rows={rows} onChange={setRows} />
        <div className="dialog-actions" style={{ marginTop: 20 }}>
          <button className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save schedule'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ReceptionDoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deptFilter, setDeptFilter] = useState('');
  const [editing, setEditing] = useState(null);
  const [toast, setToast] = useState({ msg: '', type: 'info' });

  const load = useCallback(() => {
    client.get('/doctors')
      .then(({ data }) => setDoctors(data))
      .catch((err) => setToast({ msg: err.response?.data?.detail ?? 'Could not load doctors', type: 'error' }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const departments = useMemo(
    () => [...new Set(doctors.map(d => d.department?.name).filter(Boolean))].sort(),
    [doctors],
  );
  const shown = useMemo(() => {
    const list = deptFilter ? doctors.filter(d => d.department?.name === deptFilter) : doctors;
    return [...list].sort((a, b) =>
      (a.department?.name ?? '').localeCompare(b.department?.name ?? '') ||
      (a.user?.full_name ?? '').localeCompare(b.user?.full_name ?? ''));
  }, [doctors, deptFilter]);

  return (
    <div className="site-wrapper fit">
      <Navbar />
      <main className="site-main">
      <div className="page">
        <div className="page-head">
          <div>
            <h1 className="page-title">Doctors</h1>
            <p className="page-subtitle">All doctors, their departments and the days they see patients.</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <select className="form-control" style={{ width: 200 }} value={deptFilter}
              onChange={e => setDeptFilter(e.target.value)} aria-label="Filter by department">
              <option value="">All departments</option>
              {departments.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            <span className="muted" style={{ fontSize: 14, whiteSpace: 'nowrap' }}>{shown.length} doctors</span>
          </div>
        </div>

        <Toast message={toast.msg} type={toast.type} onClose={() => setToast({ msg: '' })} />

        <div className="card fill-card">
          {loading ? (
            <Loader />
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Department</th>
                    <th>Specialization</th>
                    <th>Working days</th>
                    <th>Fee (Rs)</th>
                    <th>Slot</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.length === 0 ? (
                    <tr><td colSpan={7} style={{ color: 'var(--muted)', textAlign: 'center', padding: 24 }}>No doctors found.</td></tr>
                  ) : shown.map(d => {
                    const sched = summarizeSchedule(d.availabilities);
                    return (
                      <tr key={d.id}>
                        <td style={{ fontWeight: 600 }}>
                          {withDr(d.user?.full_name ?? d.full_name)}
                          <div className="tbl-sub">{d.user?.email ?? '—'}</div>
                        </td>
                        <td>{d.department?.name ?? '—'}</td>
                        <td>
                          {d.specialization ?? '—'}
                          {d.experience_years ? <div className="tbl-sub">{d.experience_years} yrs</div> : null}
                        </td>
                        <td style={{ fontSize: 13 }}>
                          {sched.length ? sched.map(s => (
                            <div key={s.label}><b>{s.label}</b> <span className="muted">{s.hours}</span></div>
                          )) : <span className="muted">Not set</span>}
                        </td>
                        <td>{d.consultation_fee ? Number(d.consultation_fee).toLocaleString() : '—'}</td>
                        <td>{d.slot_minutes} min</td>
                        <td>
                          <button className="btn btn-ghost btn-sm" onClick={() => setEditing(d)}>Edit days</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      </main>
      <SiteFooter />

      {editing && (
        <EditScheduleDialog
          doctor={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setToast({ msg: `Schedule updated for ${withDr(editing.user?.full_name)}.`, type: 'success' });
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}
