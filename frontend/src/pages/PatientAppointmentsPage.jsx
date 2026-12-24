import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus } from 'lucide-react';
import Navbar from '../components/Navbar';
import SiteFooter from '../components/SiteFooter';
import AppointmentTable from '../components/AppointmentTable';
import ConfirmDialog from '../components/ConfirmDialog';
import Toast from '../components/Toast';
import Loader from '../components/Loader';
import UpcomingCard from '../components/UpcomingCard';
import { useAppointments } from '../hooks/useAppointments';
import client from '../api/client';

function Chip({ value, label, color }) {
  return (
    <div className="stat-inline">
      <span className={`si-num${color ? ` si-num-${color}` : ''}`}>{value}</span>
      <span className="si-label">{label}</span>
    </div>
  );
}

export default function PatientAppointmentsPage() {
  const { appointments, loading, refetch } = useAppointments();
  const [cancelTarget, setCancelTarget] = useState(null);
  const [toast, setToast] = useState({ msg: '', type: 'info' });

  const counts = useMemo(() => ({
    active: appointments.filter(a => ['pending', 'confirmed'].includes(a.status)).length,
    pending: appointments.filter(a => a.status === 'pending').length,
    done: appointments.filter(a => a.status === 'completed').length,
  }), [appointments]);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    try {
      await client.patch(`/appointments/${cancelTarget.id}/status`, { status: 'cancelled' });
      setToast({ msg: 'Appointment cancelled.', type: 'info' });
      refetch();
    } catch (err) {
      setToast({ msg: err.response?.data?.detail ?? 'Cancel failed', type: 'error' });
    } finally {
      setCancelTarget(null);
    }
  };

  return (
    <div className="site-wrapper fit">
      <Navbar />
      <main className="site-main">
        <div className="page">
          <Toast message={toast.msg} type={toast.type} onClose={() => setToast({ msg: '' })} />
          <ConfirmDialog
            open={!!cancelTarget}
            title="Cancel Appointment"
            message="Are you sure you want to cancel this appointment?"
            onConfirm={handleCancel}
            onCancel={() => setCancelTarget(null)}
            confirmLabel="Yes, cancel"
            confirmClass="btn-danger-outline"
          />
          <div className="page-title-row">
            <div className="page-title-left">
              <h1 className="page-title">My Appointments</h1>
              <p className="page-subtitle">View and manage all your upcoming and past appointments.</p>
            </div>
            <Link to="/patient/book" className="btn btn-primary"><CalendarPlus size={16} /> Book appointment</Link>
          </div>

          <div className="page-split grow">
            <div className="card fill-card">
              <div className="card-head">
                <span className="card-title">All appointments</span>
                <span className="muted" style={{ fontSize: 13 }}>You can hold up to 3 active bookings.</span>
              </div>
              <div className="scroll grow">
                {loading
                  ? <Loader />
                  : <AppointmentTable
                      appointments={appointments}
                      role="patient"
                      onAction={(action, appt) => {
                        if (action === 'cancel') setCancelTarget(appt);
                      }}
                    />
                }
              </div>
            </div>

            <aside className="page-split-side">
              <div className="card chip-grid">
                <Chip value={appointments.length} label="Total" />
                <Chip value={counts.active} label="Active" color="indigo" />
                <Chip value={counts.pending} label="Awaiting confirmation" color="amber" />
                <Chip value={counts.done} label="Completed" />
              </div>
              <UpcomingCard appointments={appointments} loading={loading} />
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
