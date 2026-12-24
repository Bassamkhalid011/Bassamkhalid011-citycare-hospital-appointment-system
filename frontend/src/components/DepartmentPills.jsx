/**
 * Horizontal scrollable row of department selection pills.
 * Props: departments[], selected (id), onSelect(id)
 */
export default function DepartmentPills({ departments, selected, onSelect }) {
  return (
    <div className="pill-row">
      {departments.map((d) => (
        <button
          key={d.id}
          className={`pill ${selected === d.id ? 'pill-active' : ''}`}
          onClick={() => onSelect(d.id)}
          type="button"
        >
          {d.name}
        </button>
      ))}
    </div>
  );
}
