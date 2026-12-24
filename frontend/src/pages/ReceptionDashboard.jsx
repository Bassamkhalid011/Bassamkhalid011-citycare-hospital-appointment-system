import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import FilterBar from '../components/FilterBar';
import AppointmentTable from '../components/AppointmentTable';
import ConfirmDialog from '../components/ConfirmDialog';
import Toast from '../components/Toast';
import Loader from '../components/Loader';
import StatusBadge from '../components/StatusBadge';
import SiteFooter from '../components/SiteFooter';
import { useAppointments } from '../hooks/useAppointments';
import client from '../api/client';

/* ── Compact inline stat card ── */
function CompactStat({ value, label, color }) {
  return (
    <div className="stat-inline">
      <span className={`si-num${color ? ` si-num-${color}` : ''}`}>{value}</span>
      <span className="si-label">{label}</span>
    </div>
  );
}

/* ── Today at a glance card ── */
function TodayGlanceCard({ todayAppts }) {
  const statuses = ['pending', 'confirmed', 'checked_in', 'completed', 'cancelled', 'no_show'];

  const rows = statuses.map(s => ({
    status: s,
    count: todayAppts.filter(a => a.status === s).length,
  })).filter(r => r.count > 0);

  return (
    <div className="card">
      <div className="card-title" style={{ marginBottom: 12 }}>Today at a glance</div>
      {rows.length === 0 ? (
        <p className="muted" style={{ fontSize: 14 }}>No appointments today.</p>
      ) : (
        rows.map(r => (
          <div key={r.status} className="glance-row">
            <StatusBadge status={r.status} />
            <span className="glance-num">{r.count}</span>
          </div>
        ))
      )}
    </div>
  );
}

/* ── Doctors on duty today card ── */
function DoctorsOnDutyCard({ doctors, todayAppts }) {
  const counts = useMemo(() => {
    const m = {};
    todayAppts.forEach(a => {
      const id = a.doctor?.id;
      if (id) m[id] = (m[id] || 0) + 1;
    });
    return m;
  }, [todayAppts]);

  const active = doctors
    .filter(d => counts[d.id] > 0)
    .sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0))
    .slice(0, 7);

  return (
    <div className="card">
      <div className="card-title" style={{ marginBottom: 12 }}>Doctors on duty today</div>
      {active.length === 0 ? (
        <p className="muted" style={{ fontSize: 14 }}>No doctors scheduled today.</p>
      ) : (
        <div>
          {active.map(d => (
            <div key={d.id} className="avail-row">
              <div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>
                  {d.user?.full_name ?? d.full_name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {d.department?.name}
                </div>
              </div>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>
                {counts[d.id]} {counts[d.id] === 1 ? 'appt' : 'appts'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ReceptionDashboard() {
  const navigate = useNavigate();
  const [filters, setFilters]           = useState({ page: 1, page_size: 20 });
  const [departments, setDepartments]   = useState([]);
  const [doctors, setDoctors]           = useState([]);
  const [todayAppts, setTodayAppts]     = useState([]);
  const [confirmDialog, setConfirmDialog] = useState({ open: false });
  const [toast, setToast]               = useState({ msg: '', type: 'info' });

  const { appointments, pagination, loading, refetch } = useAppointments(filters);

  const todayStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  })();

  useEffect(() => {
    client.get('/departments').then(({ data }) => setDepartments(data));
    client.get('/doctors').then(({ data }) => setDoctors(data));
  }, []);

  /* Fetch today's appointments for sidebar stats */
  useEffect(() => {
    client.get('/appointments', { params: { date: todayStr, page_size: 100 } })
      .then(({ data }) => setTodayAppts(Array.isArray(data) ? data : data.items ?? []))
      .catch(() => {});
  }, [todayStr]);

  /* Refresh today's sidebar when main table changes */
  useEffect(() => {
    if (appointments.length > 0) {
      client.get('/appointments', { params: { date: todayStr, page_size: 100 } })
        .then(({ data }) => setTodayAppts(Array.isArray(data) ? data : data.items ?? []))
        .catch(() => {});
    }
  }, [appointments]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAction = (action, appt) => {
    if (action === 'reschedule') {
      navigate('/reception/new', { state: { reschedule: appt } });
      return;
    }
    if (action === 'rebook') {
      navigate('/reception/new', { state: { rebook: appt } });
      return;
    }
    const label = action.replace('_', ' ');
    setConfirmDialog({
      open: true,
      title: `${label.replace(/\b\w/g, c => c.toUpperCase())} Appointment`,
      message: `Confirm: ${label} appointment for ${appt.patient.full_name}?`,
      onConfirm: async () => {
        setConfirmDialog({ open: false });
        try {
          await client.patch(`/appointments/${appt.id}/status`, { status: action });
          setToast({ msg: `Updated to ${label}.`, type: 'success' });
          refetch();
        } catch (err) {
          setToast({ msg: err.response?.data?.detail ?? 'Action failed', type: 'error' });
        }
      },
    });
  };

  /* Sidebar stats from today's appointments */
  const todayTotal   = todayAppts.length;
  const checkedIn    = todayAppts.filter(a => a.status === 'checked_in').length;
  const waiting      = todayAppts.filter(a => ['pending', 'confirmed'].includes(a.status)).length;

  const total = pagination?.total ?? appointments.length;
  const page  = filters.page ?? 1;
  const size  = filters.page_size ?? 20;
  const shown = appointments.length;
  const pages = pagination?.pages ?? 1;

  return (
    <div className="site-wrapper">
      <Navbar />
      <main className="site-main">
        <div className="page">
          <Toast message={toast.msg} type={toast.type} onClose={() => setToast({ msg: '' })} />
          <ConfirmDialog
            open={confirmDialog.open}
            title={confirmDialog.title}
            message={confirmDialog.message}
            onConfirm={confirmDialog.onConfirm}
            onCancel={() => setConfirmDialog({ open: false })}
            confirmLabel="Confirm"
            confirmClass="btn-primary"
          />

          {/* Title row with inline stat cards + action button */}
          <div className="page-title-row">
            <div className="page-title-left">
              <h1 className="page-title">All appointments</h1>
              <p className="page-subtitle">Book for walk-in patients, reschedule and check in arrivals.</p>
            </div>
            <div className="page-stat-cards">
              <CompactStat value={todayTotal} label="Today total" />
              <CompactStat value={checkedIn}  label="Checked in"  color="indigo" />
              <CompactStat value={waiting}    label="Waiting"      color="amber" />
              <button
                className="btn btn-primary"
                style={{ whiteSpace: 'nowrap' }}
                onClick={() => navigate('/reception/new')}
              >
                + New walk-in booking
              </button>
            </div>
          </div>

          {/* Filter bar */}
          <FilterBar
            filters={filters}
            onFiltersChange={setFilters}
            departments={departments}
            doctors={doctors}
          />

          {/* 2-column layout: table | sidebar */}
          <div className="wide-layout" style={{ marginTop: 0 }}>
            {/* Col 1 — appointments table */}
            <div className="wide-col1">
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                {loading ? (
                  <div style={{ padding: 20 }}><Loader /></div>
                ) : (
                  <AppointmentTable
                    appointments={appointments}
                    role="receptionist"
                    onAction={handleAction}
                  />
                )}
                <div className="tbl-footer" style={{ padding: '12px 20px' }}>
                  <span>Showing {shown} of {total} appointment{total !== 1 ? 's' : ''}</span>
                  <div className="tbl-footer-actions">
                    <button
                      className="btn btn-ghost btn-sm"
                      disabled={page <= 1}
                      onClick={() => setFilters(f => ({ ...f, page: f.page - 1 }))}
                    >
                      Previous
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      disabled={page >= pages}
                      onClick={() => setFilters(f => ({ ...f, page: f.page + 1 }))}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Col 2 — today glance + doctors on duty */}
            <div className="wide-col2">
              <TodayGlanceCard todayAppts={todayAppts} />
              <DoctorsOnDutyCard doctors={doctors} todayAppts={todayAppts} />
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
