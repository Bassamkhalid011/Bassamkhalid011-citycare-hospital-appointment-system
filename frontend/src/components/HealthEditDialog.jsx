import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import HealthForm from './HealthForm';
import { toForm, changedFields, validateHealth } from '../utils/healthForm';

/** Modal with the full HealthForm. save(changes) must return a promise (e.g. usePatientHealth().save). */
export default function HealthEditDialog({ open, title = 'Edit health information', health, save, onClose, onSaved }) {
  const [form, setForm] = useState(() => toForm(health));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && !saving) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  const submit = async () => {
    const problem = validateHealth(form);
    if (problem) { setError(problem); return; }
    const changes = changedFields(form, health);
    if (!Object.keys(changes).length) { onClose(); return; }
    setSaving(true);
    setError('');
    try {
      const data = await save(changes);
      onSaved?.(data);
      onClose();
    } catch (e) {
      setError(e.response?.data?.detail ?? 'Could not save health information');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="dialog-bg" onClick={() => !saving && onClose()}>
      <div className="dialog-box dialog-box-wide hed" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="card-head">
          <h3 className="dialog-title" style={{ margin: 0 }}>{title}</h3>
          <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} disabled={saving} aria-label="Close"><X size={16} /></button>
        </div>
        {error && <div className="login-err">{error}</div>}
        <HealthForm value={form} onChange={setForm} disabled={saving} />
        <div className="dialog-actions" style={{ marginTop: 18 }}>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </div>
  );
}
