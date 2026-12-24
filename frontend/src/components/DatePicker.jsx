/**
 * Next-14-days date chip selector.
 * Days the doctor doesn't work are shown but disabled.
 * Props: selected (YYYY-MM-DD), onSelect(dateStr), workDays (Set of backend weekdays, optional)
 */
import { backendWeekday, toYMD } from '../utils/schedule';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export default function DatePicker({ selected, onSelect, workDays }) {
  const chips = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + 1 + i);
    return {
      value: toYMD(d),
      day: DAYS[d.getDay()],
      date: d.getDate(),
      month: MONTHS[d.getMonth()],
      off: workDays ? !workDays.has(backendWeekday(d)) : false,
    };
  });

  if (workDays && workDays.size === 0) {
    return <p className="muted" style={{ fontSize: 13 }}>This doctor has no working days set yet.</p>;
  }

  return (
    <div className="date-row">
      {chips.map((c) => (
        <button
          key={c.value}
          type="button"
          className={`date-chip${selected === c.value ? ' date-chip-sel' : ''}`}
          disabled={c.off}
          title={c.off ? 'Doctor is off this day' : undefined}
          onClick={() => onSelect(c.value)}
        >
          <span className="chip-day">{c.day}</span>
          <span className="chip-num">{c.date}</span>
          <span className="chip-mon">{c.month}</span>
        </button>
      ))}
    </div>
  );
}
