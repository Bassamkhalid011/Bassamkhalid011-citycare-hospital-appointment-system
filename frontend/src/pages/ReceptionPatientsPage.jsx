import { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Loader from '../components/Loader';
import client from '../api/client';

export default function ReceptionPatientsPage() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <>
      <Navbar />
      <div className="page">
        <div className="page-head">
          <div>
            <h1 className="page-title">Patients</h1>
            <p className="page-subtitle">All patients who have had appointments at CityCare.</p>
          </div>
          <span className="muted" style={{ fontSize: 14 }}>{patients.length} patients</span>
        </div>

        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {loading ? (
            <div style={{ padding: 20 }}><Loader /></div>
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                  </tr>
                </thead>
                <tbody>
                  {patients.length === 0 ? (
                    <tr><td colSpan={3} style={{ color: 'var(--muted)', textAlign: 'center', padding: 24 }}>No patients found.</td></tr>
                  ) : patients.map(p => (
                    <tr key={p.id}>
                      <td style={{ fontWeight: 600 }}>{p.full_name}</td>
                      <td style={{ color: 'var(--muted)' }}>{p.email ?? '—'}</td>
                      <td>{p.phone ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
