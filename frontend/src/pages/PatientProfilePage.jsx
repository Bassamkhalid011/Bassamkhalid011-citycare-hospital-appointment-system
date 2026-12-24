import { useState } from 'react';
import { LogOut } from 'lucide-react';
import Navbar from '../components/Navbar';
import SiteFooter from '../components/SiteFooter';
import HealthForm from '../components/HealthForm';
import Toast from '../components/Toast';
import Loader from '../components/Loader';
import { useAuth } from '../hooks/useAuth';
import { usePatientHealth } from '../hooks/usePatientHealth';
import { initials } from '../utils/health';
import { toForm, changedFields, validateHealth } from '../utils/healthForm';

export default function PatientProfilePage() {
  const { user, logout } = useAuth();
  const { health, loading, save } = usePatientHealth('me');
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ msg: '', type: 'info' });

  if (!user) return null;
  const form = draft ?? toForm(health);
  const dirty = draft ? Object.keys(changedFields(draft, health)).length > 0 : false;

  const handleSave = async () => {
    const problem = validateHealth(form);
    if (problem) { setToast({ msg: problem, type: 'error' }); return; }
    const changes = changedFields(form, health);
    if (!Object.keys(changes).length) return;
    setSaving(true);
    try {
      await save(changes);
      setDraft(null);
      setToast({ msg: 'Health information saved.', type: 'success' });
    } catch (e) {
      setToast({ msg: e.response?.data?.detail ?? 'Could not save health information', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="site-wrapper fit">
      <Navbar />
      <main className="site-main">
        <div className="page">
          <div className="page-head">
            <div>
              <h1 className="page-title">My Profile</h1>
              <p className="page-subtitle">Your account and the health details your doctors can see.</p>
            </div>
          </div>
          <Toast message={toast.msg} type={toast.type} onClose={() => setToast({ msg: '' })} />

          <div className="profile-layout grow">
            <div className="card profile-card">
              <div className="profile-id">
                <span className="avatar avatar-lg">{initials(user.full_name)}</span>
                <div>
                  <div className="profile-name">{user.full_name}</div>
                  <div className="muted" style={{ fontSize: 13 }}>Patient account</div>
                </div>
              </div>
              <div className="profile-rows">
                {[
                  { label: 'Email', value: user.email },
                  { label: 'Phone', value: user.phone || '--' },
                  { label: 'Role',  value: 'Patient' },
                ].map(r => (
                  <div key={r.label} className="dr-row">
                    <span>{r.label}</span>
                    <strong>{r.value}</strong>
                  </div>
                ))}
              </div>
              {health?.updated_at && (
                <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
                  Health details last updated {new Date(health.updated_at).toLocaleString()}
                  {health.updated_by_name ? ` by ${health.updated_by_name}` : ''}.
                </p>
              )}
              <button className="btn btn-ghost btn-full" style={{ marginTop: 16 }}
                onClick={() => { logout(); window.location.href = '/login'; }}>
                <LogOut size={16} /> Sign out
              </button>
            </div>

            <div className="card col">
              <div className="card-head">
                <span className="card-title">Health information</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  {dirty && <button className="btn btn-ghost btn-sm" onClick={() => setDraft(null)} disabled={saving}>Discard</button>}
                  <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={!dirty || saving}>
                    {saving ? 'Saving…' : 'Save'}
                  </button>
                </div>
              </div>
              <div className="scroll grow">
                {loading && !health ? <Loader rows={6} /> : (
                  <HealthForm value={form} onChange={setDraft} disabled={saving} />
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
