import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Clock, FileText, XCircle } from 'lucide-react';
import HealthForm from '../components/HealthForm';
import { usePatientHealth } from '../hooks/usePatientHealth';
import { toForm, changedFields, validateHealth, missingRequired, REQUIRED_FIELDS } from '../utils/healthForm';
import { deptIcon } from '../utils/health';
import Navbar from '../components/Navbar';
import BookingSummary from '../components/BookingSummary';
import ConfirmDialog from '../components/ConfirmDialog';
import Toast from '../components/Toast';
import Loader from '../components/Loader';
import StatusBadge from '../components/StatusBadge';
import SiteFooter from '../components/SiteFooter';
import DoctorCard from '../components/DoctorCard';
import { useDoctorSlots } from '../hooks/useDoctorSlots';
import { backendWeekday, toYMD, workDaySet } from '../utils/schedule';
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

/* ── Department pills ── */
function DeptPills({ departments, selected, onSelect }) {
  return (
    <div className="pill-row">
      {departments.map(d => {
        const Icon = deptIcon(d.name);
        return (
          <button
            key={d.id}
            className={`pill${selected === d.id ? ' pill-active' : ''}`}
            onClick={() => onSelect(d.id)}
          >
            <Icon size={16} /> {d.name}
          </button>
        );
      })}
    </div>
  );
}

/* ── Date chips (next 14 days; only the doctor's working days are clickable) ── */
function DateChips({ selected, onSelect, workDays }) {
  const chips = [];
  const today = new Date();
  const days   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  for (let i = 0; i < 14; i++) {
    const d   = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const off = workDays ? !workDays.has(backendWeekday(d)) : false;
    chips.push({ val: toYMD(d), day: days[d.getDay()], num: d.getDate(), mon: months[d.getMonth()], disabled: off });
  }
  if (workDays && workDays.size === 0) {
    return <p className="muted" style={{ fontSize: 13 }}>This doctor has no working days set yet.</p>;
  }
  return (
    <div className="date-row" style={{ flexWrap: 'wrap' }}>
      {chips.map(c => (
        <button
          key={c.val}
          className={`date-chip${selected === c.val ? ' date-chip-sel' : ''}`}
          disabled={c.disabled}
          onClick={() => !c.disabled && onSelect(c.val)}
        >
          <span className="chip-day">{c.day}</span>
          <span className="chip-num">{c.num}</span>
          <span className="chip-mon">{c.mon}</span>
        </button>
      ))}
    </div>
  );
}

/* ── Slot grid ── */
function SlotGrid({ slots, selected, onSelect, loading }) {
  if (loading) return <Loader rows={2} />;
  if (!slots?.length) return <p className="muted" style={{ fontSize: 14 }}>No slots available for this date.</p>;
  return (
    <div className="slot-grid">
      {slots.map(s => (
        <button
          key={s.time}
          className={`slot-btn${!s.available ? ' slot-booked' : selected === s.time ? ' slot-sel' : ''}`}
          disabled={!s.available}
          onClick={() => s.available && onSelect(s.time)}
        >
          {s.time}
        </button>
      ))}
    </div>
  );
}

/* ── Before your visit tips ── */
function BeforeVisitCard() {
  const tips = [
    { icon: <Clock size={16} color="var(--primary)" />, text: 'Arrive 15 minutes early for check-in at reception.' },
    { icon: <FileText size={16} color="var(--primary)" />, text: 'Bring previous reports and your CNIC.' },
    { icon: <XCircle size={16} color="#DC2626" />, text: 'Cancel at least 2 hours before if you can\'t come.' },
  ];
  return (
    <div className="card book-tips">
      <div className="card-title" style={{ marginBottom: 14 }}>Before your visit</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {tips.map((t, i) => (
          <div key={i} className="tip-row">
            <span className="tip-icon">{t.icon}</span>
            <span style={{ fontSize: 14, lineHeight: 1.5 }}>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── My appointments mini list (col 3) ── */
function MyAppointmentsMini({ appointments, loading, onCancel }) {
  const toShow = appointments.slice(0, 4);

  const fmtMeta = (a) => {
    const dept = a.doctor?.department?.name ?? '—';
    if (!a.appointment_date) return dept;
    const [y, m, day] = a.appointment_date.split('-');
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const days   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    const dt = new Date(Number(y), Number(m)-1, Number(day));
    const time = a.start_time ? `, ${a.start_time.slice(0,5)}` : '';
    return `${dept} · ${days[dt.getDay()]} ${parseInt(day,10)} ${months[Number(m)-1]}${time}`;
  };

  return (
    <div className="card" style={{ padding: 0 }}>
      <div className="card-head" style={{ padding: '16px 20px', marginBottom: 0 }}>
        <span className="card-title">My appointments</span>
        <Link to="/patient/appointments" className="btn-link" style={{ fontSize: 13 }}>View all</Link>
      </div>

      {loading ? (
        <div style={{ padding: '12px 20px' }}><Loader rows={3} /></div>
      ) : toShow.length === 0 ? (
        <p className="muted" style={{ padding: '12px 20px', fontSize: 14 }}>No appointments yet.</p>
      ) : (
        <div className="mini-appt-list" style={{ padding: '0 20px' }}>
          {toShow.map(a => (
            <div key={a.id} className="mini-appt-item">
              <div className="mini-appt-top">
                <span className="mini-appt-name">
                  {a.doctor?.user?.full_name ?? a.doctor?.full_name ?? '—'}
                </span>
                <StatusBadge status={a.status} />
              </div>
              <div className="mini-appt-meta">{fmtMeta(a)}</div>
              {['pending', 'confirmed'].includes(a.status) && (
                <button
                  className="btn btn-danger-outline btn-sm"
                  style={{ marginTop: 4 }}
                  onClick={() => onCancel(a)}
                >
                  Cancel
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mini-appt-footer" style={{ padding: '10px 20px' }}>
        You can hold up to 3 active bookings.
      </div>
    </div>
  );
}

export default function PatientBookPage() {
  const [params] = useSearchParams();
  const [departments, setDepartments]   = useState([]);
  const [doctors, setDoctors]           = useState([]);
  const [selectedDept, setSelectedDept] = useState(() => Number(params.get('dept')) || null);
  // Doctor picked from navbar search; selected once that department's doctors arrive
  const pendingDoctor = useRef(Number(params.get('doctor')) || null);
  const { health, save: saveHealth } = usePatientHealth('me');
  const [healthForm, setHealthForm] = useState(null);
  const [invalid, setInvalid] = useState([]);
  const [healthError, setHealthError] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [reason, setReason]             = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [toast, setToast]               = useState({ msg: '', type: 'info' });
  const [cancelTarget, setCancelTarget] = useState(null);

  const { appointments, loading: apptLoading, refetch } = useAppointments();
  const activeCount  = appointments.filter(a => ['pending', 'confirmed'].includes(a.status)).length;
  const awaitingCount = appointments.filter(a => a.status === 'pending').length;
  const completedCount = appointments.filter(a => a.status === 'completed').length;
  const isAtLimit    = activeCount >= 3;

  const { slots, loading: slotsLoading, refetch: refetchSlots } = useDoctorSlots(selectedDoctor?.id, selectedDate);

  useEffect(() => {
    client.get('/departments').then(({ data }) => setDepartments(data));
  }, []);

  useEffect(() => {
    if (!selectedDept) return;
    setSelectedDoctor(null); setSelectedDate(''); setSelectedTime('');
    client.get('/doctors', { params: { department_id: selectedDept } })
      .then(({ data }) => {
        setDoctors(data);
        const want = data.find(d => d.id === pendingDoctor.current);
        pendingDoctor.current = null;
        if (want) setSelectedDoctor(want);
      });
  }, [selectedDept]);

  // Health step starts from the saved record; untouched fields are not sent
  const form = healthForm ?? toForm(health);
  const missing = missingRequired(form);

  const handleDeptSelect = (id) => setSelectedDept(id);

  const handleDoctorSelect = (doc) => {
    if (isAtLimit) return;
    setSelectedDoctor(doc);
    setSelectedDate(''); setSelectedTime('');
  };

  const handleDateSelect = (d) => { setSelectedDate(d); setSelectedTime(''); };

  const handleConfirmBooking = async () => {
    setHealthError('');
    // Mandatory health details must be filled before booking
    if (missing.length) {
      setInvalid(Object.keys(REQUIRED_FIELDS).filter(k => !(form[k] ?? '').toString().trim()));
      const msg = `Please fill the required health details: ${missing.join(', ')}.`;
      setHealthError(msg);
      setToast({ msg: `${msg} Booking was not made.`, type: 'error' });
      return;
    }
    const problem = validateHealth(form);
    if (problem) {
      setHealthError(problem);
      setToast({ msg: `Health information: ${problem} Booking was not made.`, type: 'error' });
      return;
    }
    setInvalid([]);
    const changes = changedFields(form, health);
    setBookingLoading(true);
    if (Object.keys(changes).length) {
      try {
        await saveHealth(changes);
        setHealthForm(null);
      } catch (err) {
        const msg = err.response?.data?.detail ?? 'Could not save health information';
        setHealthError(msg);
        setToast({ msg: `Health information was not saved: ${msg} Booking was not made.`, type: 'error' });
        setBookingLoading(false);
        return;
      }
    }
    try {
      await client.post('/appointments', {
        doctor_id: selectedDoctor.id,
        appointment_date: selectedDate,
        start_time: selectedTime,
        reason: reason || null,
      });
      setToast({ msg: 'Appointment booked! Awaiting doctor confirmation.', type: 'success' });
      setSelectedDept(null); setSelectedDoctor(null);
      setSelectedDate(''); setSelectedTime(''); setReason('');
      refetch();
    } catch (err) {
      setToast({ msg: err.response?.data?.detail ?? 'Booking failed', type: 'error' });
      setSelectedTime('');
      refetchSlots();
    } finally {
      setBookingLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    try {
      await client.patch(`/appointments/${cancelTarget.id}/status`, { status: 'cancelled' });
      setToast({ msg: 'Appointment cancelled.', type: 'info' });
      refetch();
      refetchSlots();
    } catch (err) {
      setToast({ msg: err.response?.data?.detail ?? 'Cancel failed', type: 'error' });
    } finally {
      setCancelTarget(null);
    }
  };

  const selectedDeptObj = departments.find(d => d.id === selectedDept);

  return (
    <div className="site-wrapper book-page">
      <Navbar />
      <main className="site-main">
        <div className="page">
          <Toast message={toast.msg} type={toast.type} onClose={() => setToast({ msg: '' })} />
          <ConfirmDialog
            open={!!cancelTarget}
            title="Cancel Appointment"
            message="Are you sure you want to cancel this appointment? This cannot be undone."
            onConfirm={handleCancel}
            onCancel={() => setCancelTarget(null)}
            confirmLabel="Yes, cancel"
            confirmClass="btn-danger-outline"
          />

          {/* Amber banner when at booking limit */}
          {isAtLimit && (
            <div className="banner-amber">
              You already have 3 active bookings. Cancel one before making a new appointment.
            </div>
          )}

          {/* Title row with inline stat cards */}
          <div className="page-title-row">
            <div className="page-title-left">
              <h1 className="page-title">Book an appointment</h1>
              <p className="page-subtitle">Choose a department, a doctor and an open slot.</p>
            </div>
            <div className="page-stat-cards">
              <CompactStat value={activeCount}    label="Upcoming appointments" />
              <CompactStat value={awaitingCount}  label="Awaiting confirmation" color="amber" />
              <CompactStat value={completedCount} label="Completed visits"      color="indigo" />
            </div>
          </div>

          {/* 3-column layout */}
          <div className="wide-layout three">
            {/* Col 1 — booking steps */}
            <div className="wide-col1">
              <div className="card">
                {/* Step 1 — Department */}
                <div className="step-section">
                  <div className="step-head">
                    <span className="step-num">1</span>Department
                  </div>
                  <DeptPills departments={departments} selected={selectedDept} onSelect={handleDeptSelect} />
                </div>

                {/* Step 2 — Doctor */}
                <div className="step-section">
                  <div className="step-head">
                    <span className="step-num">2</span>Doctor
                  </div>
                  {!selectedDept ? (
                    <>
                      <div className="doctor-grid">
                        {[1, 2, 3].map(i => <div key={i} className="skel skel-doctor-card" />)}
                      </div>
                      <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>
                        Select a department to see doctors.
                      </p>
                    </>
                  ) : doctors.length === 0 ? (
                    <p className="muted" style={{ fontSize: 14 }}>No doctors in this department.</p>
                  ) : (
                    <div className="doctor-grid">
                      {doctors.map(d => (
                        <div key={d.id} style={isAtLimit ? { opacity: 0.5, cursor: 'not-allowed' } : {}}>
                          <DoctorCard
                            doctor={d}
                            selected={selectedDoctor?.id === d.id}
                            disabled={isAtLimit}
                            onSelect={handleDoctorSelect}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Steps 3 + 4 — Date & Time side by side */}
                <div className="step-section">
                  <div className="step-34-row">
                    <div className="step-34-date">
                      <div className="step-head">
                        <span className="step-num">3</span>Date
                      </div>
                      {!selectedDoctor ? (
                        <p className="muted" style={{ fontSize: 13 }}>Select a doctor first.</p>
                      ) : (
                        <DateChips selected={selectedDate} onSelect={handleDateSelect}
                          workDays={workDaySet(selectedDoctor.availabilities)} />
                      )}
                    </div>

                    <div className="step-34-time">
                      <div className="step-head">
                        <span className="step-num">4</span>Time slot
                        {selectedDoctor?.slot_minutes && (
                          <span className="step-sub">{selectedDoctor.slot_minutes} min</span>
                        )}
                      </div>
                      {!selectedDoctor ? (
                        <p className="muted" style={{ fontSize: 13 }}>Select a doctor first.</p>
                      ) : !selectedDate ? (
                        <p className="muted" style={{ fontSize: 13 }}>Select a date first.</p>
                      ) : (
                        <SlotGrid
                          slots={slots}
                          selected={selectedTime}
                          onSelect={setSelectedTime}
                          loading={slotsLoading}
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* Step 5 — Reason */}
                <div className="step-section">
                  <div className="step-head">
                    <span className="step-num">5</span>Reason for visit
                  </div>
                  <textarea
                    className="form-control"
                    rows={1}
                    style={{ resize: 'none' }}
                    maxLength={500}
                    placeholder="Briefly describe your symptoms or reason (optional)…"
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    disabled={isAtLimit}
                  />
                </div>

                {/* Step 6 — Health information (required fields marked *) */}
                <div className="step-section">
                  <div className="step-head">
                    <span className="step-num">6</span>Health information
                    <span className="step-sub"><b className="hf-req">*</b> required</span>
                  </div>
                  {healthError && <div className="login-err">{healthError}</div>}
                  <HealthForm value={form} compact required invalid={invalid}
                    onChange={v => { setHealthForm(v); setHealthError(''); setInvalid([]); }}
                    disabled={isAtLimit || bookingLoading} />
                  <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>
                    Your details are shared with the doctor you book. Changes are saved when you confirm the booking.
                  </p>
                </div>
              </div>
            </div>

            {/* Col 2 — Summary + Before your visit */}
            <div className="wide-col2">
              <BookingSummary
                department={selectedDeptObj}
                doctor={selectedDoctor}
                date={selectedDate}
                time={selectedTime}
                fee={selectedDoctor?.consultation_fee}
                onConfirm={handleConfirmBooking}
                loading={bookingLoading}
                activeCount={activeCount}
              />
              <BeforeVisitCard />
            </div>

            {/* Col 3 — My appointments mini list */}
            <div className="wide-col3">
              <MyAppointmentsMini
                appointments={appointments}
                loading={apptLoading}
                onCancel={setCancelTarget}
              />
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
