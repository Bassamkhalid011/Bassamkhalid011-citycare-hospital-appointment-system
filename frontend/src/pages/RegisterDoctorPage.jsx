import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import client from '../api/client';
import ScheduleEditor from '../components/ScheduleEditor';
import { scheduleRows, validateRows, rowsToPayload } from '../utils/schedule';

const NO_SERVER = 'Cannot connect to server. Make sure the backend is running (uvicorn on port 8000).';

export default function RegisterDoctorPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [departments, setDepartments] = useState([]);
  const [deptState, setDeptState] = useState('loading'); // loading | ok | error
  const [form, setForm] = useState({
    full_name: '', email: '', phone: '', password: '', confirm: '',
    department_id: '', specialization: '', experience_years: '', consultation_fee: '', slot_minutes: '30',
  });
  const [schedule, setSchedule] = useState(() => scheduleRows([], [0, 1, 2, 3, 4]));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadDepartments = useCallback(() => {
    setDeptState('loading');
    client.get('/departments')
      .then(({ data }) => { setDepartments(data); setDeptState('ok'); })
      .catch(() => setDeptState('error'));
  }, []);

  useEffect(() => { loadDepartments(); }, [loadDepartments]);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.full_name || !form.email || !form.phone || !form.password || !form.department_id) {
      setError('Full name, email, phone, password and department are required.');
      return;
    }
    if (!/^\d{10,13}$/.test(form.phone.trim())) { setError('Phone must be 10–13 digits (numbers only).'); return; }
    if (form.password !== form.confirm) { setError('Passwords do not match.'); return; }
    if (form.password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    const scheduleError = validateRows(schedule);
    if (scheduleError) { setError(scheduleError); return; }
    setLoading(true);
    try {
      const payload = {
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        password: form.password,
        department_id: Number(form.department_id),
      };
      if (form.specialization) payload.specialization = form.specialization.trim();
      if (form.experience_years) payload.experience_years = Number(form.experience_years);
      if (form.consultation_fee) payload.consultation_fee = Number(form.consultation_fee);
      if (form.slot_minutes)    payload.slot_minutes     = Number(form.slot_minutes);
      payload.availability = rowsToPayload(schedule);

      const { data } = await client.post('/auth/register/doctor', payload);
      const deptName = departments.find(d => d.id === Number(form.department_id))?.name;
      login({ ...data.user, department: deptName }, data.access_token);
      navigate('/doctor', { replace: true });
    } catch (err) {
      setError(err.response ? (err.response.data?.detail ?? 'Registration failed') : NO_SERVER);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-split">
      <div className="login-panel">
        <div className="login-panel-brand">
          <div className="login-panel-logo"><Plus size={18} color="#fff" strokeWidth={2.5} /></div>
          <span className="login-panel-brandname">CityCare Hospital</span>
        </div>
        <div className="login-panel-body">
          <h1 className="login-panel-headline">Join CityCare as a Doctor.</h1>
          <p className="login-panel-desc">
            Create your doctor account to manage your schedule, confirm appointments, and
            track your patients.
          </p>
        </div>
        <div className="login-panel-footer">CSC336 Web Technologies · Semester Project</div>
      </div>

      <div className="login-form-side" style={{ overflowY: 'auto', alignItems: 'flex-start', paddingTop: 40 }}>
        <div className="login-form-box" style={{ maxWidth: 460 }}>
          <h2 className="login-title">Doctor registration</h2>
          <p className="login-sub">Fill in your details to create a doctor account.</p>

          {error && <div className="login-err">{error}</div>}

          <form onSubmit={handleSubmit} noValidate>
            {[
              { key: 'full_name',  label: 'Full name',          type: 'text',  ph: 'Dr. Ahmed Ali',  required: true },
              { key: 'email',      label: 'Email',              type: 'email', ph: 'doctor@example.com', required: true },
              { key: 'phone',      label: 'Phone (10–13 digits)',type: 'tel',   ph: '03001234567',    required: true },
              { key: 'password',   label: 'Password',           type: 'password', ph: 'Min. 6 characters', required: true },
              { key: 'confirm',    label: 'Confirm password',   type: 'password', ph: 'Repeat password', required: true },
            ].map(f => (
              <div key={f.key} className="login-form-group">
                <label className="login-label">{f.label}</label>
                <input className="form-control" type={f.type} placeholder={f.ph}
                  value={form[f.key]} onChange={set(f.key)} />
              </div>
            ))}

            <div className="login-form-group">
              <label className="login-label">Department *</label>
              <select className="form-control" value={form.department_id} onChange={set('department_id')}
                disabled={deptState !== 'ok'}>
                <option value="">
                  {deptState === 'loading' ? 'Loading departments…'
                    : deptState === 'error' ? 'Could not load departments'
                    : 'Select department…'}
                </option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              {deptState === 'error' && (
                <div className="login-err" style={{ marginTop: 8, marginBottom: 0 }}>
                  Couldn't load departments — the backend may not be running.{' '}
                  <button type="button" className="btn btn-ghost btn-sm" onClick={loadDepartments}>Retry</button>
                </div>
              )}
            </div>

            <div className="login-form-group">
              <label className="login-label">Specialization</label>
              <input className="form-control" placeholder="e.g. Cardiologist" value={form.specialization} onChange={set('specialization')} />
            </div>

            <div className="form-row" style={{ marginBottom: 14 }}>
              <div>
                <label className="login-label">Experience (years)</label>
                <input className="form-control" type="number" min="0" placeholder="0" value={form.experience_years} onChange={set('experience_years')} />
              </div>
              <div>
                <label className="login-label">Consultation fee (Rs)</label>
                <input className="form-control" type="number" min="0" placeholder="1500" value={form.consultation_fee} onChange={set('consultation_fee')} />
              </div>
            </div>

            <div className="login-form-group">
              <label className="login-label">Slot length (minutes)</label>
              <select className="form-control" value={form.slot_minutes} onChange={set('slot_minutes')}>
                <option value="15">15 min</option>
                <option value="30">30 min</option>
                <option value="45">45 min</option>
                <option value="60">60 min</option>
              </select>
            </div>

            <div className="login-form-group">
              <label className="login-label">Working days & hours *</label>
              <p className="muted" style={{ fontSize: 12, margin: '0 0 8px' }}>
                Patients can only book on these days. You can change this later.
              </p>
              <ScheduleEditor rows={schedule} onChange={setSchedule} />
            </div>

            <button className="btn btn-primary btn-full" type="submit" disabled={loading}>
              {loading ? 'Creating account…' : 'Create doctor account'}
            </button>
          </form>

          <p className="login-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
