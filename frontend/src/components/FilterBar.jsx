export default function FilterBar({ filters, onFiltersChange, departments = [], doctors = [] }) {
  const set = (key, val) => onFiltersChange(f => ({ ...f, [key]: val || undefined, page: 1 }));

  return (
    <div className="card section-gap" style={{ padding: '16px 20px' }}>
      <div className="filter-bar">
        <div className="filter-search form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Search</label>
          <input
            className="form-control"
            placeholder="Patient name or phone"
            value={filters.q ?? ''}
            onChange={e => set('q', e.target.value)}
          />
        </div>

        <div className="filter-field form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Department</label>
          <select className="form-control"
            value={filters.department_id ?? ''}
            onChange={e => set('department_id', e.target.value)}>
            <option value="">All departments</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        <div className="filter-field form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Doctor</label>
          <select className="form-control"
            value={filters.doctor_id ?? ''}
            onChange={e => set('doctor_id', e.target.value)}>
            <option value="">All doctors</option>
            {doctors.map(d => (
              <option key={d.id} value={d.id}>
                {d.user?.full_name ?? d.full_name}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Date</label>
          <input
            type="date"
            className="form-control"
            value={filters.date ?? ''}
            onChange={e => set('date', e.target.value)}
          />
        </div>

        <div className="filter-field form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Status</label>
          <select className="form-control"
            value={filters.status ?? ''}
            onChange={e => set('status', e.target.value)}>
            <option value="">Any status</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="checked_in">Checked in</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no_show">No-show</option>
          </select>
        </div>
      </div>
    </div>
  );
}
