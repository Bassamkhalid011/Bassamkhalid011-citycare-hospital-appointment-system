import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import client from '../api/client';
import HeartHero from '../components/HeartHero';
import Logo from '../components/Logo';
import PasswordRules from '../components/PasswordRules';
import { isValidEmail, passwordProblem } from '../utils/validation';

export default function RegisterReceptionistPage() {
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
    if (!isValidEmail(form.email)) { setError('Enter a valid email address, e.g. name@example.com'); return; }
    if (!/^\d{10,13}$/.test(form.phone.trim())) { setError('Phone must be 10–13 digits (numbers only).'); return; }
    const pw = passwordProblem(form.password);
    if (pw) { setError(pw); return; }
    if (form.password !== form.confirm) { setError('Passwords do not match.'); return; }
    setLoading(true);
    try {
      const email = form.email.trim().toLowerCase();
      await client.post('/auth/register/receptionist', {
        full_name: form.full_name.trim(),
        email,
        phone: form.phone.trim(),
        password: form.password,
      });
      navigate('/login', { replace: true, state: { registered: 'receptionist', email } });
    } catch (err) {
      setError(err.response
        ? (err.response.data?.detail ?? 'Registration failed')
        : 'Cannot connect to server. Make sure the backend is running (uvicorn on port 8000).');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-split">
      <div className="login-panel">
        <div className="login-panel-brand">
          <Logo size={40} />
          <span className="login-panel-brandname">CityCare Hospital</span>
        </div>
        <div className="login-panel-body">
          <h1 className="login-panel-headline">Join CityCare as a Receptionist.</h1>
          <p className="login-panel-desc">
            Create your receptionist account to manage walk-ins, check-ins and
            appointment scheduling at the front desk.
          </p>
        </div>
        <HeartHero compact showDots={false} />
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
              { key: 'password',  label: 'Password',            type: 'password', ph: 'Min. 8 characters' },
              { key: 'confirm',   label: 'Confirm password',    type: 'password', ph: 'Repeat password' },
            ].map(f => (
              <div key={f.key} className="login-form-group">
                <label className="login-label">{f.label}</label>
                <input className="form-control" type={f.type} placeholder={f.ph}
                  value={form[f.key]} onChange={set(f.key)} />
                {f.key === 'password' && <PasswordRules password={form.password} />}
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
