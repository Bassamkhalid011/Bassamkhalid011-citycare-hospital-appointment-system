import { WEEKDAYS } from '../utils/schedule';

/** Seven rows (Mon–Sun): checkbox to work that day + start/end time. Controlled via rows/onChange. */
export default function ScheduleEditor({ rows, onChange }) {
  const update = (i, patch) => onChange(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  return (
    <div className="sched">
      {rows.map((r, i) => (
        <div key={r.weekday} className={`sched-row${r.active ? ' sched-row-on' : ''}`}>
          <label className="sched-day">
            <input type="checkbox" checked={r.active} onChange={() => update(i, { active: !r.active })} />
            <span>{WEEKDAYS[r.weekday]}</span>
          </label>
          {r.active ? (
            <div className="sched-times">
              <input type="time" className="form-control sched-time" value={r.start_time}
                aria-label={`${WEEKDAYS[r.weekday]} start`}
                onChange={(e) => update(i, { start_time: e.target.value })} />
              <span className="muted">to</span>
              <input type="time" className="form-control sched-time" value={r.end_time}
                aria-label={`${WEEKDAYS[r.weekday]} end`}
                onChange={(e) => update(i, { end_time: e.target.value })} />
            </div>
          ) : (
            <span className="muted sched-off">Off</span>
          )}
        </div>
      ))}
    </div>
  );
}
