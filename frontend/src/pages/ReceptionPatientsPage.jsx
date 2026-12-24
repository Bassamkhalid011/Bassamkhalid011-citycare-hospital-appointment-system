import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Eye } from 'lucide-react';
import Navbar from '../components/Navbar';
import SiteFooter from '../components/SiteFooter';
import Loader from '../components/Loader';
import Toast from '../components/Toast';
import PatientDetailsDrawer from '../components/PatientDetailsDrawer';
import client from '../api/client';
import { initials } from '../utils/health';

export default function ReceptionPatientsPage() {
  const [params, setParams] = useSearchParams();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const [toast, setToast] = useState({ msg: '', type: 'info' });

  useEffect(() => {
    // Derive unique patients from appointments
    client.get('/appointments', { params: { page_size: 100 } })
      .then(({ data }) => {
        const seen = new Set();
        const list = [];
        for (const a of data.items) {
          if (!seen.has(a.patient.id)) {
            seen.add(a.patient.id);
            list.push(a.patient);
          }
        }
        setPatients(list);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return patients;
    return patients.filter(p => [p.full_name, p.phone, p.email].some(s => s?.toLowerCase().includes(t)));
  }, [patients, q]);

  // Navbar search opens a patient via ?patient=<id>
  const fromSearch = Number(params.get('patient')) || null;
  const drawerId = openId ?? fromSearch;
  const close = () => {
    setOpenId(null);
    if (fromSearch) { params.delete('patient'); setParams(params, { replace: true }); }
  };

  return (
    <div className="site-wrapper fit">
      <Navbar />
      <main className="site-main">
        <div className="page">
          <div className="page-head">
            <div>
              <h1 className="page-title">Patients</h1>
              <p className="page-subtitle">All patients who have had appointments at CityCare.</p>
            </div>
            <div className="search-pill">
              <Search size={16} className="muted" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, phone or email…" aria-label="Search patients" />
              <span className="muted" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{shown.length} of {patients.length}</span>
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
                      <th>Email</th>
                      <th>Phone</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.length === 0 ? (
                      <tr><td colSpan={4} style={{ color: 'var(--muted)', textAlign: 'center', padding: 24 }}>No patients found.</td></tr>
                    ) : shown.map(p => (
                      <tr key={p.id}>
                        <td>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontWeight: 600 }}>
                            <span className="avatar avatar-sm">{initials(p.full_name)}</span>{p.full_name}
                          </span>
                        </td>
                        <td style={{ color: 'var(--muted)' }}>{p.email ?? '—'}</td>
                        <td>{p.phone ?? '—'}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button className="btn btn-soft btn-sm" onClick={() => setOpenId(p.id)}>
                            <Eye size={14} /> View / Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
      <PatientDetailsDrawer
        open={!!drawerId}
        patientId={drawerId}
        canEdit
        onClose={close}
        onSaved={(d) => setToast({ msg: `Health information saved for ${d.patient_name}.`, type: 'success' })}
      />
    </div>
  );
}
