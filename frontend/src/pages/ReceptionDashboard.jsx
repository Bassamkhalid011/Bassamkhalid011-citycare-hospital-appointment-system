import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, UserPlus } from 'lucide-react';
import Navbar from '../components/Navbar';
import HealthCards from '../components/HealthCards';
import HealthEditDialog from '../components/HealthEditDialog';
import PatientDetailsDrawer from '../components/PatientDetailsDrawer';
import { useAuth } from '../hooks/useAuth';
import { usePatientHealth } from '../hooks/usePatientHealth';
import { todayYMD, firstName, fmtShortDate, withDr, UPCOMING } from '../utils/health';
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


const byTime = (a, b) => (a.appointment_date + a.start_time).localeCompare(b.appointment_date + b.start_time);

export default function ReceptionDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [filters, setFilters]           = useState({ page: 1, page_size: 20 });
  const [departments, setDepartments]   = useState([]);
  const [doctors, setDoctors]           = useState([]);
  const [todayAppts, setTodayAppts]     = useState([]);
  const [confirmDialog, setConfirmDialog] = useState({ open: false });
  const [toast, setToast]               = useState({ msg: '', type: 'info' });
  const [pickedId, setPickedId]         = useState(null);
  const [drawer, setDrawer]             = useState(null);
  const [editOpen, setEditOpen]         = useState(false);

  const { appointments, pagination, loading, refetch } = useAppointments(filters);

  const todayStr = todayYMD();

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

  /* Selected patient: clicked row, else next of today's waiting patients, else first row */
  const nextToday = useMemo(() => [...todayAppts].filter(a => UPCOMING.includes(a.status)).sort(byTime)[0] ?? null,
    [todayAppts]);
  const selected = [...appointments, ...todayAppts].find(a => a.id === pickedId) ?? nextToday ?? appointments[0] ?? null;
  const { health, loading: healthLoading, save } = usePatientHealth(selected?.patient?.id ?? null);

  const handleAction = (action, appt) => {
    if (action === 'view_details') {
      setDrawer({ patientId: appt.patient.id, reason: appt.reason });
      return;
    }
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
  const shown = appointments.length;
  const pages = pagination?.pages ?? 1;

  return (
    <div className="site-wrapper fit">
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

          <div className="row-head">
            <div className="greet">
              <h1 style={{ fontSize: 32 }}>Hi, {firstName(user?.full_name)}!</h1>
              <p>Book walk-ins, reschedule and check in arrivals.</p>
            </div>
            <div className="page-stat-cards">
              <CompactStat value={todayTotal} label="Today total" />
              <CompactStat value={checkedIn}  label="Checked in"  color="indigo" />
              <CompactStat value={waiting}    label="Waiting"      color="amber" />
              <button className="btn btn-primary" onClick={() => navigate('/reception/new')}>
                <UserPlus size={16} /> New walk-in booking
              </button>
            </div>
          </div>

          <FilterBar filters={filters} onFiltersChange={setFilters} departments={departments} doctors={doctors} />

          <div className="recep-grid grow section-gap">
            <section className="card col">
              <div className="card-head" style={{ marginBottom: 0 }}>
                <span className="card-title">All appointments</span>
                <span className="muted" style={{ fontSize: 12 }}>Click a row to see that patient&apos;s health on the right.</span>
              </div>
              <div className="scroll grow">
                {loading ? <Loader /> : (
                  <AppointmentTable
                    appointments={appointments}
                    role="receptionist"
                    onAction={handleAction}
                    selectedId={selected?.id}
                    onRowClick={(a) => setPickedId(a.id)}
                  />
                )}
              </div>
              <div className="tbl-footer">
                <span>Showing {shown} of {total} appointment{total !== 1 ? 's' : ''}</span>
                <div className="tbl-footer-actions">
                  <button className="btn btn-ghost btn-sm" disabled={page <= 1}
                    onClick={() => setFilters(f => ({ ...f, page: f.page - 1 }))}>Previous</button>
                  <button className="btn btn-ghost btn-sm" disabled={page >= pages}
                    onClick={() => setFilters(f => ({ ...f, page: f.page + 1 }))}>Next</button>
                </div>
              </div>
            </section>

            <section className="col">
              <HealthCards
                health={health}
                loading={healthLoading}
                onEdit={selected ? () => setEditOpen(true) : undefined}
                title={selected ? selected.patient.full_name : 'No patient selected'}
                subtitle={selected
                  ? `${fmtShortDate(selected.appointment_date)}, ${selected.start_time?.slice(0, 5)} · ${withDr(selected.doctor?.user?.full_name ?? '')}`
                  : 'Click an appointment to see the patient\u2019s health'}
                actions={selected && (
                  <button className="btn btn-soft btn-sm" onClick={() => handleAction('view_details', selected)}>
                    <Eye size={14} /> Details
                  </button>
                )}
              />
              <div className="today-pair">
                <div className="scroll"><TodayGlanceCard todayAppts={todayAppts} /></div>
                <div className="scroll"><DoctorsOnDutyCard doctors={doctors} todayAppts={todayAppts} /></div>
              </div>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
      <PatientDetailsDrawer
        open={!!drawer}
        patientId={drawer?.patientId}
        reason={drawer?.reason}
        canEdit
        onClose={() => setDrawer(null)}
      />
      {editOpen && selected && (
        <HealthEditDialog
          open
          title={`Edit health — ${selected.patient.full_name}`}
          health={health}
          save={save}
          onClose={() => setEditOpen(false)}
          onSaved={() => setToast({ msg: `Health information saved for ${selected.patient.full_name}.`, type: 'success' })}
        />
      )}
    </div>
  );
}
