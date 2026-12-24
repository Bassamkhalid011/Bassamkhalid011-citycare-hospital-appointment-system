/**
 * 6-column time-slot grid.
 * Booked slots are grey with strikethrough; selected = teal border.
 * Props: slots[], selected (time string "HH:MM"), onSelect(time)
 */
import Loader from './Loader';
import EmptyState from './EmptyState';

export default function SlotGrid({ slots, selected, onSelect, loading }) {
  if (loading) return <Loader />;
  if (!slots.length) return <EmptyState icon="🕐" message="No slots available for this day." />;

  return (
    <div className="slot-grid">
      {slots.map((slot) => (
        <button
          key={slot.time}
          type="button"
          disabled={!slot.available}
          className={`slot-btn${!slot.available ? ' slot-booked' : ''}${selected === slot.time ? ' slot-sel' : ''}`}
          onClick={() => slot.available && onSelect(slot.time)}
        >
          {slot.time}
        </button>
      ))}
    </div>
  );
}
