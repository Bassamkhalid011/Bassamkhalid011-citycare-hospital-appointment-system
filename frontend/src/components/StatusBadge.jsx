const LABELS = {
  pending:    'Pending',
  confirmed:  'Confirmed',
  checked_in: 'Checked in',
  completed:  'Completed',
  cancelled:  'Cancelled',
  no_show:    'No-show',
};

export default function StatusBadge({ status }) {
  return (
    <span className={`badge badge-${status}`}>
      {LABELS[status] ?? status}
    </span>
  );
}
