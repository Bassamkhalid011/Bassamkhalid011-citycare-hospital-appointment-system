import { summarizeSchedule } from '../utils/schedule';

export default function DoctorCard({ doctor, selected, onSelect, disabled }) {
  const dept = doctor.department?.name ?? '';
  const spec = doctor.specialization ?? dept;
  const years = doctor.experience_years;
  const fee   = doctor.consultation_fee;
  const name  = doctor.user?.full_name ?? doctor.full_name ?? '';
  const schedule = summarizeSchedule(doctor.availabilities);

  return (
    <div
      className={`doctor-card${selected ? ' doctor-card-selected' : ''}`}
      onClick={() => !disabled && onSelect(doctor)}
      role="button"
      tabIndex={0}
      aria-disabled={disabled || undefined}
      onKeyDown={e => e.key === 'Enter' && !disabled && onSelect(doctor)}
    >
      <div className="dc-name">{name}</div>
      <div className="dc-spec">{spec}{years ? ` · ${years} yrs` : ''}</div>
      {fee != null && (
        <div className="dc-fee">Fee Rs {Number(fee).toLocaleString()}</div>
      )}
      {doctor.availabilities && (
        <div className="dc-days">
          {schedule.length
            ? schedule.map(s => <div key={s.label}><b>{s.label}</b> · {s.hours}</div>)
            : 'No working days set'}
        </div>
      )}
    </div>
  );
}
