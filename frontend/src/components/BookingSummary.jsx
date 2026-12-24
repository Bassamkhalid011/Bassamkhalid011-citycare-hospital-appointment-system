export default function BookingSummary({
  department, doctor, date, time, fee,
  onConfirm, loading, activeCount, note,
}) {
  const ready = department && doctor && date && time && activeCount < 3;

  const fmtDate = (d) => {
    if (!d) return '—';
    const [y, m, day] = d.split('-');
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const days   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    const dt = new Date(Number(y), Number(m) - 1, Number(day));
    return `${days[dt.getDay()]}, ${parseInt(day,10)} ${months[Number(m)-1]} ${y}`;
  };

  const fmtTime = (t) => {
    if (!t) return '—';
    const [h, min] = t.split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hh   = h % 12 || 12;
    return `${hh}:${String(min).padStart(2,'0')} ${ampm}`;
  };

  const docName = doctor ? (doctor.user?.full_name ?? doctor.full_name ?? '—') : '—';

  return (
    <div className="card book-side">
      <div className="sum-title">Summary</div>

      <div className="sum-rows">
        <SumRow label="Department" value={department?.name ?? '—'} />
        <SumRow label="Doctor"     value={docName} />
        <SumRow label="Date"       value={fmtDate(date)} />
        <SumRow label="Time"       value={fmtTime(time)} />
      </div>

      <hr className="sum-divider" />

      <div className="sum-fee-row">
        <span className="sum-fee-label">Consultation fee</span>
        <span className="sum-fee-val">
          {fee != null ? `Rs ${Number(fee).toLocaleString()}` : '—'}
        </span>
      </div>

      <button
        className="btn btn-primary btn-full"
        disabled={!ready || loading}
        onClick={onConfirm}
      >
        {loading ? 'Booking…' : 'Confirm booking'}
      </button>

      <p className="sum-note">
        Status starts as <strong>Pending</strong> until the doctor confirms.
      </p>
      {note && <p className="sum-note" style={{ color: 'var(--danger)', marginTop: 4 }}>{note}</p>}

      {activeCount >= 3 && (
        <div className="warn-box">
          Booking limit reached. Cancel an existing appointment to book a new one.
        </div>
      )}
    </div>
  );
}

function SumRow({ label, value }) {
  return (
    <div className="sum-row">
      <span className="sum-label">{label}</span>
      <span className="sum-value">{value}</span>
    </div>
  );
}
