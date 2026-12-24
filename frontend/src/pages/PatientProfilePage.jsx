import Navbar from '../components/Navbar';
import { useAuth } from '../hooks/useAuth';

export default function PatientProfilePage() {
  const { user, logout } = useAuth();
  if (!user) return null;

  const initials = user.full_name.split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase();

  return (
    <>
      <Navbar />
      <div className="page">
        <div className="page-head">
          <h1 className="page-title">My profile</h1>
        </div>

        <div className="card" style={{ maxWidth: 480 }}>
          {/* Avatar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
            <div style={{
              width: 60, height: 60, borderRadius: '50%',
              background: 'var(--primary-soft)', color: 'var(--primary)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 22, fontWeight: 700, flexShrink: 0,
            }}>
              {initials}
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>{user.full_name}</div>
              <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>
                Patient account
              </div>
            </div>
          </div>

          {/* Details */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {[
              { label: 'Email',  value: user.email },
              { label: 'Phone',  value: user.phone || '—' },
              { label: 'Role',   value: 'Patient' },
            ].map(r => (
              <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
                <span style={{ color: 'var(--muted)', fontWeight: 500 }}>{r.label}</span>
                <span style={{ fontWeight: 500 }}>{r.value}</span>
              </div>
            ))}
          </div>

          <button
            className="btn btn-ghost"
            style={{ marginTop: 24, width: '100%' }}
            onClick={() => { logout(); window.location.href = '/login'; }}
          >
            Sign out
          </button>
        </div>
      </div>
    </>
  );
}
