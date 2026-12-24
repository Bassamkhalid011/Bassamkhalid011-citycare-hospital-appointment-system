/**
 * Doctor availability editor — pick working days and hours for each day.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Toast from '../components/Toast';
import Loader from '../components/Loader';
import SiteFooter from '../components/SiteFooter';
import ScheduleEditor from '../components/ScheduleEditor';
import client from '../api/client';
import { scheduleRows, validateRows, rowsToPayload } from '../utils/schedule';

export default function DoctorAvailabilityPage() {
  const navigate = useNavigate();
  const [rows, setRows] = useState(() => scheduleRows([]));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ msg: '', type: 'info' });

  useEffect(() => {
    client.get('/availability/me')
      .then(({ data }) => setRows(scheduleRows(data)))
      .catch((err) => setToast({ msg: err.response?.data?.detail ?? 'Could not load your schedule', type: 'error' }))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    const problem = validateRows(rows);
    if (problem) { setToast({ msg: problem, type: 'error' }); return; }
    setSaving(true);
    try {
      const { data } = await client.put('/availability/me', rowsToPayload(rows));
      setRows(scheduleRows(data));
      setToast({ msg: 'Availability saved. Patients will see the new days right away.', type: 'success' });
    } catch (err) {
      setToast({ msg: err.response?.data?.detail ?? 'Save failed', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="site-wrapper">
      <Navbar />
      <main className="site-main">
        <div className="page">
          <div className="page-head">
            <div>
              <h1 className="page-title">Weekly availability</h1>
              <p className="page-subtitle">Tick the days you work and set your hours. Patients can only book inside these windows.</p>
            </div>
          </div>
          <Toast message={toast.msg} type={toast.type} onClose={() => setToast({ msg: '' })} />
          <div className="card" style={{ maxWidth: 640 }}>
            {loading ? <Loader /> : (
              <>
                <ScheduleEditor rows={rows} onChange={setRows} />
                <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                  <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                    {saving ? 'Saving…' : 'Save availability'}
                  </button>
                  <button className="btn btn-ghost" onClick={() => navigate('/doctor')}>Back to dashboard</button>
                </div>
                <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
                  Existing bookings are kept even if you remove a day — cancel them from your dashboard if needed.
                </p>
              </>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
