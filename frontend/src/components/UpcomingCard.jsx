import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowUpRight, Phone, MessageCircle } from 'lucide-react';
import {
  initials, withDr, deptIcon, ymd, parseYMD, todayYMD, WDAYS, MONTHS,
  fmtLongDate, fmtTimeRange, UPCOMING,
} from '../utils/health';

/** Week strip + doctor details for the selected day + next appointments. */
export default function UpcomingCard({ appointments, loading }) {
  const today = todayYMD();
  const upcoming = useMemo(() => appointments
    .filter(a => UPCOMING.includes(a.status) && a.appointment_date >= today)
    .sort((a, b) => (a.appointment_date + a.start_time).localeCompare(b.appointment_date + b.start_time)),
  [appointments, today]);

  const firstDate = upcoming[0]?.appointment_date ?? today;
  const [startDate, setStartDate] = useState(null);
  const [selected, setSelected] = useState(null);
  const sel = selected ?? firstDate;
  const start = startDate ?? (firstDate > ymd(new Date(Date.now() + 6 * 864e5)) ? firstDate : today);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = parseYMD(start);
    d.setDate(d.getDate() + i);
    return ymd(d);
  });
  const shift = (n) => {
    const d = parseYMD(start);
    d.setDate(d.getDate() + n);
    setStartDate(ymd(d));
  };

  const dayAppt = upcoming.find(a => a.appointment_date === sel);
  const next3 = upcoming.filter(a => a.id !== dayAppt?.id).slice(0, 3);
  const doc = dayAppt?.doctor;

  return (
    <div className="card up-card">
      <div className="card-head" style={{ marginBottom: 0 }}>
        <span className="card-title">Upcoming Appointments</span>
        <Link to="/patient/appointments" className="btn-link" style={{ fontSize: 13 }}>View all</Link>
      </div>

      <div className="up-strip">
        <button type="button" className="dept-arrow" onClick={() => shift(-7)} disabled={start <= today} aria-label="Previous week"><ChevronLeft size={18} /></button>
        <div className="up-days">
          {days.map(d => {
            const dt = parseYMD(d);
            const hasAppt = upcoming.some(a => a.appointment_date === d);
            return (
              <button key={d} type="button" onClick={() => setSelected(d)}
                className={`up-day${d === sel ? ' up-day-sel' : ''}${hasAppt ? ' up-day-has' : ''}`}
                aria-pressed={d === sel} aria-label={`${WDAYS[dt.getDay()]} ${dt.getDate()} ${MONTHS[dt.getMonth()]}${hasAppt ? ', has appointment' : ''}`}>
                <b>{dt.getDate()}</b>{WDAYS[dt.getDay()]}
              </button>
            );
          })}
        </div>
        <button type="button" className="dept-arrow" onClick={() => shift(7)} aria-label="Next week"><ChevronRight size={18} /></button>
      </div>

      <div className="up-details">
        <div className="up-details-head">
          <span>Doctor Details</span>
          <Link to="/patient/appointments" aria-label="Open my appointments"><ArrowUpRight size={18} /></Link>
        </div>
        {loading ? <div className="skel" style={{ height: 44 }} /> : dayAppt ? (
          <div className="up-doc">
            <span className="avatar">{initials(doc?.user?.full_name)}</span>
            <span className="up-doc-name">
              <strong>{withDr(doc?.user?.full_name ?? '')}</strong>
              <small>{doc?.specialization}</small>
            </span>
            <span className="up-doc-time">
              {fmtTimeRange(dayAppt.start_time, doc?.slot_minutes)}
              <small>{fmtLongDate(dayAppt.appointment_date)}</small>
            </span>
            <span className="up-doc-actions">
              <a className="icon-btn icon-btn-blue" href={`tel:${doc?.user?.phone}`} aria-label="Call doctor"><Phone size={18} /></a>
              <a className="icon-btn icon-btn-blue" href={`mailto:${doc?.user?.email}`} aria-label="Message doctor"><MessageCircle size={18} /></a>
            </span>
          </div>
        ) : (
          <p className="up-empty">No appointment on this day. <Link to="/patient/book">Book one</Link></p>
        )}
      </div>

      {next3.length > 0 && (
        <div className="up-mini">
          {next3.map(a => {
            const Icon = deptIcon(a.doctor?.department?.name);
            return (
              <button key={a.id} type="button" className="up-mini-card" onClick={() => setSelected(a.appointment_date)}
                style={{ textAlign: 'left' }}>
                <span className="up-mini-top">
                  <span className="up-mini-icon"><Icon size={16} /></span>
                  {fmtLongDate(a.appointment_date)}
                </span>
                <span className="up-mini-doc">
                  <span className="avatar avatar-sm">{initials(a.doctor?.user?.full_name)}</span>
                  <span>
                    <strong>{withDr(a.doctor?.user?.full_name ?? '')}</strong>
                    <small>{a.doctor?.specialization}</small>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
