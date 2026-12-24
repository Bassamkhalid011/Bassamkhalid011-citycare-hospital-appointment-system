import { useState, useEffect, useMemo } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Eye, Search } from 'lucide-react';
import Navbar from '../components/Navbar';
import HeartHero from '../components/HeartHero';
import HealthCards from '../components/HealthCards';
import PatientDetailsDrawer from '../components/PatientDetailsDrawer';
import { usePatientHealth } from '../hooks/usePatientHealth';
import { todayYMD, lastName, fmtShortDate, initials, UPCOMING } from '../utils/health';
import AppointmentTable from '../components/AppointmentTable';
import Toast from '../components/Toast';
import Loader from '../components/Loader';
import StatusBadge from '../components/StatusBadge';
import SiteFooter from '../components/SiteFooter';
import { useAppointments } from '../hooks/useAppointments';
import { useAuth } from '../hooks/useAuth';
import client from '../api/client';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const WDAYS  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

/* ── Compact inline stat card ── */
function CompactStat({ value, label, color }) {
  return (
    <div className="stat-inline">
      <span className={`si-num${color ? ` si-num-${color}` : ''}`}>{value}</span>
      <span className="si-label">{label}</span>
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
              <div className="tbl-actions" style={{ marginTop: 6, flexWrap: 'wrap' }}>
                <button className="btn btn-primary btn-sm" onClick={() => onAction('confirmed', a)}>Confirm</button>
                <button className="btn btn-danger-outline btn-sm" onClick={() => onAction('cancelled', a)}>Decline</button>
                <button className="btn btn-soft btn-sm" onClick={() => onAction('view_details', a)}><Eye size={14} /> View details</button>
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

const byTime = (a, b) => (a.appointment_date + a.start_time).localeCompare(b.appointment_date + b.start_time);

/* Status actions — same transitions as before (pending → confirm/decline, confirmed/checked-in → complete/no-show) */
function Actions({ a, onAction }) {
  const s = a.status;
  return (
    <div className="tbl-actions" onClick={e => e.stopPropagation()}>
      {s === 'pending' && (
        <>
          <button className="btn btn-sm btn-primary" onClick={() => onAction('confirmed', a)}>Confirm</button>
          <button className="btn btn-sm btn-danger-outline" onClick={() => onAction('cancelled', a)}>Decline</button>
        </>
      )}
      {(s === 'confirmed' || s === 'checked_in') && (
        <>
          <button className="btn btn-sm btn-primary" onClick={() => onAction('completed', a)}>Complete</button>
          <button className="btn btn-sm btn-ghost" onClick={() => onAction('no_show', a)}>No-show</button>
        </>
      )}
      <button className="btn btn-sm btn-soft" onClick={() => onAction('view_details', a)} aria-label={`View details for ${a.patient.full_name}`}>
        <Eye size={14} /> Details
      </button>
    </div>
  );
}

/* Today's queue: compact rows, the selected one highlighted */
function QueueList({ items, selectedId, onSelect, onAction, empty }) {
  if (!items.length) return <p className="muted" style={{ fontSize: 14, padding: '8px 2px' }}>{empty}</p>;
  return (
    <div className="queue">
      {items.map(a => (
        <div key={a.id} role="button" tabIndex={0}
          className={`queue-item${selectedId === a.id ? ' queue-item-sel' : ''}`}
          onClick={() => onSelect(a)} onKeyDown={e => e.key === 'Enter' && onSelect(a)}>
          <div className="queue-top">
            <span className="queue-time">{a.start_time?.slice(0, 5)}</span>
            <span className="queue-name">
              <strong>{a.patient.full_name}</strong>
              {a.reason && <small>{a.reason}</small>}
            </span>
            <StatusBadge status={a.status} />
          </div>
          <Actions a={a} onAction={onAction} />
        </div>
      ))}
    </div>
  );
}

export default function DoctorDashboard() {
  const { user, updateUser }  = useAuth();
  const { pathname }          = useLocation();
  const [params, setParams]   = useSearchParams();
  const view = pathname === '/doctor/schedule' ? 'schedule' : pathname === '/doctor/patients' ? 'patients' : 'today';

  const [filter, setFilter]   = useState('all');
  const [toast, setToast]     = useState({ msg: '', type: 'info' });
  const [pickedId, setPickedId] = useState(null);        // selected appointment (Today)
  const [patientQ, setPatientQ] = useState('');
  const [pickedPatient, setPickedPatient] = useState(null); // selected patient id (Patients)
  const [drawer, setDrawer]   = useState(null);

  const todayStr = todayYMD();
  const { appointments: allAppts, loading, refetch } = useAppointments({ page_size: 100 });

  useEffect(() => {
    client.get('/doctors/me')
      .then(({ data }) => {
        if (data.department?.name && user && !user.department) updateUser({ department: data.department.name });
      })
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const todayAppts = useMemo(() => allAppts.filter(a => a.appointment_date === todayStr).sort(byTime), [allAppts, todayStr]);
  const upcoming = useMemo(() => allAppts.filter(a => a.appointment_date >= todayStr).sort(byTime), [allAppts, todayStr]);

  /* Today: next active patient is selected by default */
  const nextAppt = todayAppts.find(a => UPCOMING.includes(a.status))
    ?? upcoming.find(a => UPCOMING.includes(a.status)) ?? null;
  const selectedAppt = allAppts.find(a => a.id === pickedId) ?? nextAppt;

  /* Patients: unique patients with their visits (navbar search sends ?patient=<id>) */
  const patients = useMemo(() => {
    const m = new Map();
    [...allAppts].sort(byTime).forEach(a => {
      const p = m.get(a.patient.id) ?? { ...a.patient, visits: [] };
      p.visits.push(a);
      m.set(a.patient.id, p);
    });
    return [...m.values()].sort((x, y) => x.full_name.localeCompare(y.full_name));
  }, [allAppts]);
  const searchPatient = Number(params.get('patient')) || null;
  const selPatientId = pickedPatient ?? searchPatient ?? patients[0]?.id ?? null;
  const selPatient = patients.find(p => p.id === selPatientId) ?? null;

  const healthTarget = view === 'patients' ? selPatientId : (view === 'today' ? selectedAppt?.patient?.id : null);
  const { health, loading: healthLoading } = usePatientHealth(healthTarget ?? null);

  const handleAction = async (action, appt) => {
    if (action === 'view_details' || action === 'view_notes') {
      setDrawer({ patientId: appt.patient.id, reason: appt.reason });
      return;
    }
    try {
      await client.patch(`/appointments/${appt.id}/status`, { status: action });
      setToast({ msg: `Marked as ${action.replace('_', ' ')}.`, type: 'success' });
      refetch();
    } catch (err) {
      setToast({ msg: err.response?.data?.detail ?? 'Action failed', type: 'error' });
    }
  };

  const stats = {
    today: todayAppts.length,
    pending: upcoming.filter(a => a.status === 'pending').length,
    done: todayAppts.filter(a => a.status === 'completed').length,
  };
  const dateLabel = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const filtered = filter === 'all' ? upcoming : upcoming.filter(a => a.status === filter);
  const shownPatients = patients.filter(p => !patientQ.trim()
    || [p.full_name, p.phone].some(s => s?.toLowerCase().includes(patientQ.trim().toLowerCase())));

  return (
    <div className="site-wrapper fit">
      <Navbar />
      <main className="site-main">
        <div className="page">
          <Toast message={toast.msg} type={toast.type} onClose={() => setToast({ msg: '' })} />

          {view === 'today' && (
            <>
              <div className="row-head">
                <div className="greet">
                  <h1 style={{ fontSize: 32 }}>Hi, Dr. {lastName(user?.full_name)}!</h1>
                  <p>{dateLabel}</p>
                </div>
                <div className="page-stat-cards">
                  <CompactStat value={stats.today} label="Today" />
                  <CompactStat value={stats.pending} label="Awaiting confirmation" color="amber" />
                  <CompactStat value={stats.done} label="Completed today" color="indigo" />
                </div>
              </div>
              <div className="today-grid grow">
                <section className="today-heart">
                  <HeartHero health={health} />
                </section>
                <section className="col">
                  <HealthCards
                    health={health}
                    loading={healthLoading}
                    title={selectedAppt ? selectedAppt.patient.full_name : 'No patient selected'}
                    subtitle={selectedAppt
                      ? `${selectedAppt === nextAppt && !pickedId ? 'Next patient · ' : ''}${fmtShortDate(selectedAppt.appointment_date)}, ${selectedAppt.start_time?.slice(0, 5)}`
                      : 'Pick a patient from today\u2019s queue'}
                    actions={selectedAppt && (
                      <button className="btn btn-soft btn-sm" onClick={() => handleAction('view_details', selectedAppt)}>
                        <Eye size={14} /> View details
                      </button>
                    )}
                  />
                </section>
                <section className="card col">
                  <div className="card-head" style={{ marginBottom: 0 }}>
                    <span className="card-title">Today&apos;s queue</span>
                    <span className="muted" style={{ fontSize: 12 }}>{todayAppts.length} patients</span>
                  </div>
                  <div className="scroll grow">
                    {loading ? <Loader rows={5} /> : (
                      <QueueList items={todayAppts} selectedId={selectedAppt?.id}
                        onSelect={a => setPickedId(a.id)} onAction={handleAction}
                        empty="No appointments today. Your upcoming ones are on the Schedule page." />
                    )}
                  </div>
                </section>
              </div>
            </>
          )}

          {view === 'schedule' && (
            <>
              <div className="row-head">
                <div>
                  <h1 className="page-title">Schedule</h1>
                  <p className="page-subtitle">All upcoming appointments — confirm requests and manage visits.</p>
                </div>
                <div className="page-stat-cards">
                  <div className="filter-pills">
                    {['all', 'pending', 'confirmed', 'checked_in'].map(f => (
                      <button key={f} className={`fpill${filter === f ? ' fpill-active' : ''}`} onClick={() => setFilter(f)}>
                        {f === 'all' ? 'All' : f === 'checked_in' ? 'Checked in' : f.charAt(0).toUpperCase() + f.slice(1)}
                      </button>
                    ))}
                  </div>
                  <button className="btn btn-ghost btn-sm">Block a time slot</button>
                </div>
              </div>
              <div className="split-3 grow">
                <section className="card col">
                  <div className="card-head" style={{ marginBottom: 0 }}>
                    <span className="card-title">Upcoming appointments</span>
                    <span className="muted" style={{ fontSize: 12 }}>{filtered.length} shown</span>
                  </div>
                  <div className="scroll grow">
                    {loading ? <Loader /> : (
                      <AppointmentTable appointments={filtered} role="doctor" onAction={handleAction} showDate />
                    )}
                  </div>
                </section>
                <section className="col">
                  <div className="scroll grow col">
                    <PendingRequestsCard appointments={upcoming} onAction={handleAction} />
                  </div>
                  <ThisWeekCard appointments={allAppts} />
                </section>
              </div>
            </>
          )}

          {view === 'patients' && (
            <>
              <div className="row-head">
                <div>
                  <h1 className="page-title">My Patients</h1>
                  <p className="page-subtitle">Everyone who has booked with you. Select a patient to see their health and visits.</p>
                </div>
                <div className="search-pill">
                  <Search size={16} className="muted" />
                  <input value={patientQ} onChange={e => setPatientQ(e.target.value)} placeholder="Search name or phone…" aria-label="Search patients" />
                </div>
              </div>
              <div className="patients-grid grow">
                <section className="card col">
                  <div className="card-head" style={{ marginBottom: 0 }}>
                    <span className="card-title">Patients</span>
                    <span className="muted" style={{ fontSize: 12 }}>{shownPatients.length}</span>
                  </div>
                  <div className="scroll grow">
                    {loading ? <Loader /> : shownPatients.length === 0 ? (
                      <p className="muted" style={{ fontSize: 14 }}>No patients found.</p>
                    ) : shownPatients.map(p => {
                      const next = p.visits.find(v => v.appointment_date >= todayStr && UPCOMING.includes(v.status));
                      return (
                        <button key={p.id} type="button" className={`pt-item${p.id === selPatientId ? ' pt-item-sel' : ''}`}
                          onClick={() => { setPickedPatient(p.id); if (searchPatient) { params.delete('patient'); setParams(params, { replace: true }); } }}>
                          <span className="avatar avatar-sm">{initials(p.full_name)}</span>
                          <span className="pop-item-text">
                            <strong>{p.full_name}</strong>
                            <small>{next ? `Next: ${fmtShortDate(next.appointment_date)}, ${next.start_time.slice(0, 5)}` : `${p.visits.length} visit${p.visits.length === 1 ? '' : 's'}`}</small>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
                <section className="col">
                  <HealthCards
                    health={selPatient ? health : null}
                    loading={healthLoading}
                    title={selPatient ? selPatient.full_name : 'No patient selected'}
                    subtitle={selPatient ? `${selPatient.phone} · ${selPatient.email}` : ''}
                    actions={selPatient && (
                      <button className="btn btn-soft btn-sm" onClick={() => setDrawer({ patientId: selPatient.id })}>
                        <Eye size={14} /> Full details
                      </button>
                    )}
                  />
                </section>
                <section className="card col">
                  <div className="card-head" style={{ marginBottom: 0 }}>
                    <span className="card-title">Visits with you</span>
                  </div>
                  <div className="scroll grow">
                    {!selPatient ? <p className="muted" style={{ fontSize: 14 }}>Select a patient.</p> : (
                      [...selPatient.visits].reverse().map(v => (
                        <div key={v.id} className="visit-row">
                          <div>
                            <strong>{fmtShortDate(v.appointment_date)}, {v.start_time?.slice(0, 5)}</strong>
                            {v.reason && <small>{v.reason}</small>}
                          </div>
                          <StatusBadge status={v.status} />
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      </main>
      <SiteFooter />
      <PatientDetailsDrawer
        open={!!drawer}
        patientId={drawer?.patientId}
        reason={drawer?.reason}
        onClose={() => setDrawer(null)}
      />
    </div>
  );
}
