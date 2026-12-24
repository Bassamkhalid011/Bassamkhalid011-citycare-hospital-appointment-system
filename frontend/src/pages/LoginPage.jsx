import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import client from '../api/client';
import HeartHero from '../components/HeartHero';
import Logo from '../components/Logo';
import { isValidEmail } from '../utils/validation';

const ROLES = ['Patient', 'Doctor', 'Receptionist'];
const ROLE_KEYS = { 0: 'patient', 1: 'doctor', 2: 'receptionist' };
const REGISTER_LINKS = {
  0: { to: '/register',              text: 'New patient? Create an account' },
  1: { to: '/register/doctor',       text: 'New doctor? Register here'       },
  2: { to: '/register/receptionist', text: 'New receptionist? Register here'  },
};
const HOME = { patient: '/patient', doctor: '/doctor', receptionist: '/reception' };

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  // Coming from a registration page: { registered: role, email }
  const registered = useLocation().state ?? null;
  const [roleIdx, setRoleIdx] = useState(() => {
    const i = Object.values(ROLE_KEYS).indexOf(registered?.registered);
    return i >= 0 ? i : 0;
  });
  const [form, setForm] = useState({ email: registered?.email ?? '', password: '' });
  const [notice, setNotice] = useState(registered?.registered ? 'Registered successfully! Please sign in with your email and password.' : '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleTabSwitch = (i) => {
    setRoleIdx(i);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!form.email || !form.password) { setError('Email and password are required.'); return; }
    if (!isValidEmail(form.email)) { setError('Enter a valid email address, e.g. name@example.com'); return; }
    setLoading(true);
    try {
      const { data } = await client.post('/auth/login', form);
      const expectedRole = ROLE_KEYS[roleIdx];
      if (data.user.role !== expectedRole) {
        setError(
          `This is a ${data.user.role} account. Please select the "${data.user.role.charAt(0).toUpperCase() + data.user.role.slice(1)}" tab above.`
        );
        setLoading(false);
        return;
      }
      login(data.user, data.access_token);
      navigate(HOME[data.user.role] ?? '/', { replace: true });
    } catch (err) {
      if (!err.response) {
        setError('Cannot connect to server. Make sure the backend is running (uvicorn on port 8000).');
      } else {
        setError(err.response.data?.detail ?? 'Invalid email or password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const reg = REGISTER_LINKS[roleIdx];

  return (
    <div className="login-split">
      {/* Left teal panel */}
      <div className="login-panel">
        <div className="login-panel-brand">
          <Logo size={40} />
          <span className="login-panel-brandname">CityCare Hospital</span>
        </div>
        <div className="login-panel-body">
          <h1 className="login-panel-headline">
            Book, manage and track hospital appointments in one place.
          </h1>
          <p className="login-panel-desc">
            Patients book open slots, doctors confirm and complete visits, and
            the front desk checks people in.
          </p>
        </div>
        <HeartHero compact showDots={false} />
      </div>

      {/* Right form side */}
      <div className="login-form-side">
        <div className="login-form-box">
          <h2 className="login-title">Sign in</h2>
          <p className="login-sub">Use the account for your role.</p>

          {/* Segmented control */}
          <div className="seg-ctrl">
            {ROLES.map((r, i) => (
              <button
                key={r}
                className={`seg-btn${roleIdx === i ? ' seg-btn-active' : ''}`}
                onClick={() => handleTabSwitch(i)}
                type="button"
              >
                {r}
              </button>
            ))}
          </div>

          {notice && <div className="login-ok" role="status">{notice}</div>}
          {error && <div className="login-err">{error}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="login-form-group">
              <label className="login-label">Email</label>
              <input
                className="form-control"
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={set('email')}
                autoFocus
              />
            </div>
            <div className="login-form-group">
              <label className="login-label">Password</label>
              <input
                className="form-control"
                type="password"
                placeholder="Enter your password"
                value={form.password}
                onChange={set('password')}
              />
            </div>
            <button
              className="btn btn-primary btn-full"
              type="submit"
              disabled={loading}
              style={{ marginTop: 4 }}
            >
              {loading ? 'Signing in…' : `Sign in as ${ROLES[roleIdx]}`}
            </button>
          </form>

          <p className="login-switch">
            <Link to={reg.to}>{reg.text}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
