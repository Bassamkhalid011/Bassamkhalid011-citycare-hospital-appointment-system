import { deptIcon } from '../utils/health';

/**
 * Row of department selection pills.
 * Props: departments[], selected (id), onSelect(id)
 */
export default function DepartmentPills({ departments, selected, onSelect }) {
  return (
    <div className="pill-row">
      {departments.map((d) => {
        const Icon = deptIcon(d.name);
        return (
          <button
            key={d.id}
            className={`pill ${selected === d.id ? 'pill-active' : ''}`}
            onClick={() => onSelect(d.id)}
            type="button"
          >
            <Icon size={16} /> {d.name}
          </button>
        );
      })}
    </div>
  );
}
