import StatusBadge from './StatusBadge';

function fmtDate(dateStr, timeStr) {
  if (!dateStr) return '—';
  const [, m, d] = dateStr.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const mon = months[parseInt(m, 10) - 1];
  const day = parseInt(d, 10);
  const time = timeStr ? timeStr.slice(0, 5) : '';
  return { date: `${day} ${mon}`, time };
}

function EmptyRow() {
  return (
    <tr>
      <td colSpan={99}>
        <div className="empty-state">No appointments found.</div>
      </td>
    </tr>
  );
}

/* ── Doctor-view table (TIME, PATIENT+reason, STATUS, ACTIONS) ── */
function DoctorTable({ appointments, onAction }) {
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Time</th>
            <th>Patient</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {appointments.length === 0 ? <EmptyRow /> : appointments.map(a => {
            const s = a.status;
            return (
              <tr key={a.id}>
                <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {a.start_time?.slice(0, 5)}
                </td>
                <td>
                  <div style={{ fontWeight: 600 }}>{a.patient.full_name}</div>
                  {a.reason && <div className="tbl-sub">{a.reason}</div>}
                </td>
                <td><StatusBadge status={s} /></td>
                <td>
                  <div className="tbl-actions">
                    {s === 'pending' && (
                      <>
                        <button className="btn btn-sm btn-primary"
                          onClick={() => onAction('confirmed', a)}>Confirm</button>
                        <button className="btn btn-sm btn-danger-outline"
                          onClick={() => onAction('cancelled', a)}>Decline</button>
                      </>
                    )}
                    {(s === 'confirmed' || s === 'checked_in') && (
                      <>
                        <button className="btn btn-sm btn-primary"
                          onClick={() => onAction('completed', a)}>Mark completed</button>
                        <button className="btn btn-sm btn-ghost"
                          onClick={() => onAction('no_show', a)}>No-show</button>
                      </>
                    )}
                    {s === 'completed' && (
                      <button className="btn-link btn-sm"
                        onClick={() => onAction('view_notes', a)}>View notes</button>
                    )}
                    {(s === 'cancelled' || s === 'no_show') && (
                      <span className="muted">—</span>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ── Patient-view table (DOCTOR, DEPT, DATE & TIME, STATUS, ACTION) ── */
function PatientTable({ appointments, onAction }) {
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Doctor</th>
            <th>Department</th>
            <th>Date &amp; Time</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {appointments.length === 0 ? <EmptyRow /> : appointments.map(a => {
            const { date, time } = fmtDate(a.appointment_date, a.start_time);
            const s = a.status;
            const docName = a.doctor?.user?.full_name ?? a.doctor?.full_name ?? '—';
            const dept = a.doctor?.department?.name ?? '—';
            return (
              <tr key={a.id}>
                <td style={{ fontWeight: 600 }}>{docName}</td>
                <td>{dept}</td>
                <td>
                  {date}{time && ` · ${time}`}
                </td>
                <td><StatusBadge status={s} /></td>
                <td>
                  <div className="tbl-actions">
                    {(s === 'pending' || s === 'confirmed') && (
                      <button className="btn btn-sm btn-danger-outline"
                        onClick={() => onAction('cancel', a)}>Cancel</button>
                    )}
                    {s === 'completed' && (
                      <button className="btn-link btn-sm"
                        onClick={() => onAction('view_notes', a)}>View notes</button>
                    )}
                    {(s === 'cancelled' || s === 'no_show') && (
                      <span className="muted">—</span>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ── Receptionist-view table ── */
function ReceptionTable({ appointments, onAction }) {
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Patient</th>
            <th>Doctor</th>
            <th>Date &amp; Time</th>
            <th>Contact</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {appointments.length === 0 ? <EmptyRow /> : appointments.map(a => {
            const { date, time } = fmtDate(a.appointment_date, a.start_time);
            const s = a.status;
            const docName = a.doctor?.user?.full_name ?? a.doctor?.full_name ?? '—';
            const dept = a.doctor?.department?.name ?? '—';
            return (
              <tr key={a.id}>
                <td style={{ fontWeight: 600 }}>{a.patient.full_name}</td>
                <td>
                  <div>{docName}</div>
                  <div className="tbl-sub">{dept}</div>
                </td>
                <td>
                  {date}
                  {time && <div className="tbl-sub">{time}</div>}
                </td>
                <td>{a.patient.phone ?? '—'}</td>
                <td><StatusBadge status={s} /></td>
                <td>
                  <div className="tbl-actions">
                    {s === 'confirmed' && (
                      <button className="btn btn-sm btn-primary"
                        onClick={() => onAction('checked_in', a)}>Check in</button>
                    )}
                    {(s === 'pending' || s === 'confirmed') && (
                      <>
                        <button className="btn btn-sm btn-ghost"
                          onClick={() => onAction('reschedule', a)}>Reschedule</button>
                        <button className="btn btn-sm btn-danger-outline"
                          onClick={() => onAction('cancelled', a)}>Cancel</button>
                      </>
                    )}
                    {s === 'checked_in' && (
                      <span className="muted" style={{ fontSize: 13 }}>Waiting room</span>
                    )}
                    {s === 'no_show' && (
                      <button className="btn btn-sm btn-ghost"
                        onClick={() => onAction('rebook', a)}>Rebook</button>
                    )}
                    {(s === 'completed' || s === 'cancelled') && (
                      <span className="muted">—</span>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function AppointmentTable({ appointments = [], role, onAction }) {
  if (role === 'doctor')       return <DoctorTable      appointments={appointments} onAction={onAction} />;
  if (role === 'patient')      return <PatientTable     appointments={appointments} onAction={onAction} />;
  if (role === 'receptionist') return <ReceptionTable   appointments={appointments} onAction={onAction} />;
  return null;
}
