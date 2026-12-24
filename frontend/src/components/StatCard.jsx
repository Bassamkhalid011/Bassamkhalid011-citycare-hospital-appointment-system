export default function StatCard({ label, value, color }) {
  const cls = color === 'amber'  ? 'stat-value stat-value-amber'
            : color === 'indigo' ? 'stat-value stat-value-indigo'
            : 'stat-value';
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className={cls}>{value}</div>
    </div>
  );
}
