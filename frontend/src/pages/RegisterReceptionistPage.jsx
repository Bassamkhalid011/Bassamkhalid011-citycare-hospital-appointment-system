import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import client from '../api/client';

export default function RegisterReceptionistPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.full_name || !form.email || !form.phone || !form.password) {
      setError('All fields are required.'); return;
    }
    if (form.password !== form.confirm) { setError('Passwords do not match.'); return; }
    if (form.password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    setLoading(true);
    try {
      const { data } = await client.post('/auth/register/receptionist', {
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        password: form.password,
      });
      login(data.user, data.access_token);
      navigate('/reception', { replace: true });
    } catch (err) {
      setError(err.response?.data?.detail ?? 'Registration failed');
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
          <h1 className="login-panel-headline">Join CityCare as a Receptionist.</h1>
          <p className="login-panel-desc">
            Create your receptionist account to manage walk-ins, check-ins and
            appointment scheduling at the front desk.
          </p>
        </div>
        <div className="login-panel-footer">CSC336 Web Technologies · Semester Project</div>
      </div>

      <div className="login-form-side">
        <div className="login-form-box">
          <h2 className="login-title">Receptionist registration</h2>
          <p className="login-sub">Fill in your details to create an account.</p>

          {error && <div className="login-err">{error}</div>}

          <form onSubmit={handleSubmit} noValidate>
            {[
              { key: 'full_name', label: 'Full name',           type: 'text',     ph: 'Zara Qureshi' },
              { key: 'email',     label: 'Email',               type: 'email',    ph: 'reception@citycare.com' },
              { key: 'phone',     label: 'Phone (10–13 digits)', type: 'tel',     ph: '03001234567' },
              { key: 'password',  label: 'Password',            type: 'password', ph: 'Min. 6 characters' },
              { key: 'confirm',   label: 'Confirm password',    type: 'password', ph: 'Repeat password' },
            ].map(f => (
              <div key={f.key} className="login-form-group">
                <label className="login-label">{f.label}</label>
                <input className="form-control" type={f.type} placeholder={f.ph}
                  value={form[f.key]} onChange={set(f.key)} />
              </div>
            ))}
            <button className="btn btn-primary btn-full" type="submit" disabled={loading}>
              {loading ? 'Creating account…' : 'Create receptionist account'}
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
