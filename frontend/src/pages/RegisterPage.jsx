import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import client from '../api/client';
import HeartHero from '../components/HeartHero';
import Logo from '../components/Logo';
import PasswordRules from '../components/PasswordRules';
import { isValidEmail, passwordProblem } from '../utils/validation';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    if (!form.full_name || !form.email || !form.phone || !form.password) return 'All fields are required';
    if (form.full_name.trim().length < 2) return 'Name must be at least 2 characters';
    if (!isValidEmail(form.email)) return 'Enter a valid email address, e.g. name@example.com';
    if (!/^\d{10,13}$/.test(form.phone)) return 'Phone must be 10–13 digits';
    const pw = passwordProblem(form.password);
    if (pw) return pw;
    if (form.password !== form.confirm) return 'Passwords do not match';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validate();
    if (err) { setError(err); return; }
    setError(''); setLoading(true);
    try {
      const email = form.email.trim().toLowerCase();
      await client.post('/auth/register', {
        full_name: form.full_name.trim(),
        email,
        phone: form.phone.trim(),
        password: form.password,
      });
      // Account created — the user signs in themselves on the login page
      navigate('/login', { replace: true, state: { registered: 'patient', email } });
    } catch (err) {
      if (!err.response) {
        setError('Cannot connect to server. Make sure the backend is running (uvicorn on port 8000).');
      } else {
        setError(err.response.data?.detail ?? 'Registration failed');
      }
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
          <h1 className="login-panel-headline">Join CityCare Hospital today.</h1>
          <p className="login-panel-desc">
            Create a patient account to book appointments with our specialists.
          </p>
        </div>
        <HeartHero compact showDots={false} />
      </div>

      <div className="login-form-side">
        <div className="login-form-box">
          <h2 className="login-title">Create account</h2>
          <p className="login-sub">Register as a patient to book appointments.</p>

          {error && <div className="login-err">{error}</div>}

          <form onSubmit={handleSubmit} noValidate>
            {[
              { key: 'full_name', label: 'Full name',          type: 'text',     ph: 'Ali Hassan' },
              { key: 'email',     label: 'Email',              type: 'email',    ph: 'ali@example.com' },
              { key: 'phone',     label: 'Phone (10–13 digits)',type: 'tel',      ph: '03001234567' },
              { key: 'password',  label: 'Password',           type: 'password', ph: 'Min. 8 characters' },
              { key: 'confirm',   label: 'Confirm password',   type: 'password', ph: 'Repeat password' },
            ].map(f => (
              <div key={f.key} className="login-form-group">
                <label className="login-label">{f.label}</label>
                <input
                  className="form-control"
                  type={f.type}
                  placeholder={f.ph}
                  value={form[f.key]}
                  onChange={set(f.key)}
                />
                {f.key === 'password' && <PasswordRules password={form.password} />}
              </div>
            ))}
            <button className="btn btn-primary btn-full" type="submit" disabled={loading}>
              {loading ? 'Creating account…' : 'Create account'}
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
