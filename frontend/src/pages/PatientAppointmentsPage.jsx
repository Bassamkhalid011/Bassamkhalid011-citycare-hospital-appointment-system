import { useState } from 'react';
import Navbar from '../components/Navbar';
import AppointmentTable from '../components/AppointmentTable';
import ConfirmDialog from '../components/ConfirmDialog';
import Toast from '../components/Toast';
import Loader from '../components/Loader';
import { useAppointments } from '../hooks/useAppointments';
import client from '../api/client';

export default function PatientAppointmentsPage() {
  const { appointments, loading, refetch } = useAppointments();
  const [cancelTarget, setCancelTarget] = useState(null);
  const [toast, setToast] = useState({ msg: '', type: 'info' });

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
    <>
      <Navbar />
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
        <div className="page-head">
          <div>
            <h1 className="page-title">My appointments</h1>
            <p className="page-subtitle">View and manage all your upcoming and past appointments.</p>
          </div>
          <span className="muted" style={{ fontSize: 14 }}>{appointments.length} total</span>
        </div>

        <div className="card">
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
    </>
  );
}
