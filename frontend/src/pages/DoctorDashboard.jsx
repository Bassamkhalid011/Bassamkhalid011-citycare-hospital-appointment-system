import { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';
import AppointmentTable from '../components/AppointmentTable';
import Toast from '../components/Toast';
import Loader from '../components/Loader';
import StatusBadge from '../components/StatusBadge';
import SiteFooter from '../components/SiteFooter';
import { useAppointments } from '../hooks/useAppointments';
import { useAuth } from '../hooks/useAuth';
import client from '../api/client';

const DAYS   = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const WDAYS  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

function groupAvailability(rows) {
  if (!rows?.length) return [];
  const groups = [];
  let i = 0;
  while (i < rows.length) {
    const cur = rows[i];
    let j = i + 1;
    while (
      j < rows.length &&
      rows[j].start_time === cur.start_time &&
      rows[j].end_time   === cur.end_time &&
      rows[j].weekday    === rows[j-1].weekday + 1
    ) j++;
    const span  = rows.slice(i, j);
    const label = span.length > 1
      ? `${DAYS[span[0].weekday].slice(0,3)} – ${DAYS[span[span.length-1].weekday].slice(0,3)}`
      : DAYS[span[0].weekday];
    groups.push({ label, start: cur.start_time, end: cur.end_time });
    i = j;
  }
  return groups;
}

/* ── Compact inline stat card ── */
function CompactStat({ value, label, color }) {
  return (
    <div className="stat-inline">
      <span className={`si-num${color ? ` si-num-${color}` : ''}`}>{value}</span>
      <span className="si-label">{label}</span>
    </div>
  );
}

/* ── Weekly availability card ── */
function AvailabilityCard({ availability, slotMinutes }) {
  const groups     = useMemo(() => groupAvailability(availability), [availability]);
  const coveredDays = new Set(availability?.map(a => a.weekday) ?? []);
  const offDays    = DAYS.filter((_, i) => !coveredDays.has(i));

  return (
    <div className="card">
      <div className="avail-title">Weekly availability</div>
      <div className="avail-sub">Patients can only book inside these hours.</div>
      <div className="avail-rows">
        {groups.map((g, i) => (
          <div key={i} className="avail-row">
            <span className="avail-day-label">{g.label}</span>
            <span className="avail-time-val">{g.start?.slice(0,5)} – {g.end?.slice(0,5)}</span>
          </div>
        ))}
        {offDays.map(d => (
          <div key={d} className="avail-row">
            <span className="avail-day-label">{d}</span>
            <span className="avail-off">Off</span>
          </div>
        ))}
        {slotMinutes && (
          <div className="avail-row">
            <span className="avail-day-label">Slot length</span>
            <span className="avail-time-val">{slotMinutes} min</span>
          </div>
        )}
      </div>
      <button
        className="btn btn-teal-outline btn-full"
        style={{ marginTop: 16 }}
        onClick={() => window.location.href = '/doctor/availability'}
      >
        Edit availability
      </button>
    </div>
  );
}

/* ── Next patient card ── */
function NextPatientCard({ appointments, onAction }) {
  const next = appointments.find(a => ['confirmed', 'checked_in', 'pending'].includes(a.status));

  if (!next) return (
    <div className="card">
      <div className="card-title" style={{ marginBottom: 8 }}>Next patient</div>
      <p className="muted" style={{ fontSize: 14 }}>No upcoming patients today.</p>
    </div>
  );

  return (
    <div className="card">
      <div className="card-title" style={{ marginBottom: 12 }}>Next patient</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--primary)' }}>
        {next.start_time?.slice(0, 5)}
      </div>
      <div style={{ fontSize: 15, fontWeight: 600, marginTop: 4 }}>{next.patient.full_name}</div>
      {next.reason && (
        <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{next.reason}</div>
      )}
      <div style={{ marginTop: 10 }}><StatusBadge status={next.status} /></div>
      {next.status === 'pending' && (
        <button
          className="btn btn-primary btn-full"
          style={{ marginTop: 12 }}
          onClick={() => onAction('confirmed', next)}
        >
          Confirm appointment
        </button>
      )}
      {next.status === 'confirmed' && (
        <button
          className="btn btn-primary btn-full"
          style={{ marginTop: 12 }}
          onClick={() => onAction('completed', next)}
        >
          Mark completed
        </button>
      )}
    </div>
  );
}

/* ── Pending requests card ── */
function PendingRequestsCard({ appointments, onAction }) {
  const pending = appointments.filter(a => a.status === 'pending').slice(0, 5);

  const fmtMeta = (a) => {
    if (!a.appointment_date) return '';
    const [y, m, day] = a.appointment_date.split('-');
    const dt = new Date(Number(y), Number(m)-1, Number(day));
    const time = a.start_time ? ` at ${a.start_time.slice(0,5)}` : '';
    return `${WDAYS[dt.getDay()]} ${parseInt(day,10)} ${MONTHS[Number(m)-1]}${time}`;
  };

  return (
    <div className="card" style={{ padding: 0 }}>
      <div className="card-head" style={{ padding: '16px 20px', marginBottom: 0 }}>
        <span className="card-title">Pending requests</span>
        {pending.length > 0 && <span className="badge badge-pending">{pending.length}</span>}
      </div>
      {pending.length === 0 ? (
        <p className="muted" style={{ padding: '0 20px 16px', fontSize: 14 }}>No pending requests.</p>
      ) : (
        <div className="mini-appt-list" style={{ padding: '0 20px' }}>
          {pending.map(a => (
            <div key={a.id} className="mini-appt-item">
              <div className="mini-appt-top">
                <span className="mini-appt-name">{a.patient.full_name}</span>
              </div>
              <div className="mini-appt-meta">{fmtMeta(a)}</div>
              <div className="tbl-actions" style={{ marginTop: 6 }}>
                <button className="btn btn-primary btn-sm" onClick={() => onAction('confirmed', a)}>Confirm</button>
                <button className="btn btn-danger-outline btn-sm" onClick={() => onAction('cancelled', a)}>Decline</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── This week card (next 5 days with appointment counts) ── */
function ThisWeekCard({ appointments }) {
  const today = new Date();
  const week  = Array.from({ length: 5 }, (_, i) => {
    const d   = new Date(today);
    d.setDate(today.getDate() + i);
    const yyyy = d.getFullYear();
    const mm   = String(d.getMonth()+1).padStart(2,'0');
    const dd   = String(d.getDate()).padStart(2,'0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const count = appointments.filter(
      a => a.appointment_date === dateStr && ['pending','confirmed','checked_in'].includes(a.status)
    ).length;
    return { dateStr, day: WDAYS[d.getDay()], num: d.getDate(), mon: MONTHS[d.getMonth()], count, isToday: i === 0 };
  });

  return (
    <div className="card">
      <div className="card-title" style={{ marginBottom: 12 }}>This week</div>
      <div>
        {week.map(d => (
          <div key={d.dateStr} className="avail-row">
            <span className="avail-day-label" style={d.isToday ? { fontWeight: 700 } : {}}>
              {d.isToday ? 'Today' : `${d.day}, ${d.num} ${d.mon}`}
            </span>
            <span style={{
              fontSize: 14,
              fontWeight: d.count > 0 ? 600 : 400,
              color: d.count > 0 ? 'var(--text)' : 'var(--muted)',
            }}>
              {d.count} {d.count === 1 ? 'appt' : 'appts'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DoctorDashboard() {
  const { user, updateUser }  = useAuth();
  const { pathname }          = useLocation();
  const isScheduleView        = pathname === '/doctor/schedule' || pathname === '/doctor/patients';

  const [filter, setFilter]         = useState('all');
  const [toast, setToast]           = useState({ msg: '', type: 'info' });
  const [availability, setAvailability] = useState([]);
  const [slotMinutes, setSlotMinutes]   = useState(null);

  const todayStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  })();

  /* Fetch all appointments once; filter clientside */
  const { appointments: allAppts, loading, refetch } = useAppointments({});

  /* For the main table: today only (or all upcoming for schedule view) */
  const tableAppts = useMemo(() => {
    if (isScheduleView) return allAppts.filter(a => a.appointment_date >= todayStr);
    return allAppts.filter(a => a.appointment_date === todayStr);
  }, [allAppts, isScheduleView, todayStr]);

  const filtered = useMemo(() => {
    if (filter === 'all') return tableAppts;
    return tableAppts.filter(a => a.status === filter);
  }, [tableAppts, filter]);

  const stats = useMemo(() => ({
    total:     tableAppts.length,
    pending:   tableAppts.filter(a => a.status === 'pending').length,
    completed: tableAppts.filter(a => a.status === 'completed').length,
  }), [tableAppts]);

  useEffect(() => {
    client.get('/doctors/me')
      .then(({ data }) => {
        if (data.department?.name && user && !user.department) {
          updateUser({ department: data.department.name });
        }
        setSlotMinutes(data.slot_minutes);
      })
      .catch(() => {});

    client.get('/availability/me')
      .then(({ data }) => setAvailability(data))
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAction = async (action, appt) => {
    try {
      await client.patch(`/appointments/${appt.id}/status`, { status: action });
      setToast({ msg: `Marked as ${action.replace('_', ' ')}.`, type: 'success' });
      refetch();
    } catch (err) {
      setToast({ msg: err.response?.data?.detail ?? 'Action failed', type: 'error' });
    }
  };

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  const lastName  = user?.full_name?.split(' ').slice(-1)[0] ?? '';
  const dateLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
  const tableTitle = isScheduleView ? 'Upcoming appointments' : "Today's schedule";

  return (
    <div className="site-wrapper">
      <Navbar />
      <main className="site-main">
        <div className="page">
          <Toast message={toast.msg} type={toast.type} onClose={() => setToast({ msg: '' })} />

          {/* Title row with inline stat cards + action button */}
          <div className="page-title-row">
            <div className="page-title-left">
              <h1 className="page-title">{greeting}, Dr. {lastName}</h1>
              <p className="page-subtitle">{dateLabel}</p>
            </div>
            <div className="page-stat-cards">
              <CompactStat value={stats.total}     label={isScheduleView ? 'Total appointments' : "Today's appointments"} />
              <CompactStat value={stats.pending}   label="Awaiting confirmation" color="amber" />
              <CompactStat value={stats.completed} label="Completed"             color="indigo" />
              <button className="btn btn-ghost" style={{ whiteSpace: 'nowrap' }}>
                Block a time slot
              </button>
            </div>
          </div>

          {/* 3-column layout */}
          <div className="wide-layout">
            {/* Col 1 — today's schedule table */}
            <div className="wide-col1">
              <div className="card">
                <div className="card-head">
                  <span className="card-title">{tableTitle}</span>
                  <div className="filter-pills">
                    {['all', 'pending', 'confirmed', 'checked_in'].map(f => (
                      <button
                        key={f}
                        className={`fpill${filter === f ? ' fpill-active' : ''}`}
                        onClick={() => setFilter(f)}
                      >
                        {f === 'all' ? 'All' : f === 'checked_in' ? 'Checked in' : f.charAt(0).toUpperCase() + f.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                {loading ? <Loader /> : filtered.length === 0 ? (
                  <p className="muted" style={{ padding: '8px 0', fontSize: 14 }}>No appointments found.</p>
                ) : (
                  <AppointmentTable
                    appointments={filtered}
                    role="doctor"
                    onAction={handleAction}
                  />
                )}
              </div>
            </div>

            {/* Col 2 — next patient + pending requests */}
            <div className="wide-col2">
              <NextPatientCard appointments={tableAppts} onAction={handleAction} />
              <PendingRequestsCard appointments={tableAppts} onAction={handleAction} />
            </div>

            {/* Col 3 — weekly availability + this week */}
            <div className="wide-col3">
              <AvailabilityCard availability={availability} slotMinutes={slotMinutes} />
              <ThisWeekCard appointments={allAppts} />
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
