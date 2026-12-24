import { Check, X } from 'lucide-react';
import { PASSWORD_RULES } from '../utils/validation';

/** Live checklist under a new-password field. */
export default function PasswordRules({ password }) {
  return (
    <ul className="pw-rules" aria-label="Password requirements">
      {PASSWORD_RULES.map(r => {
        const ok = r.test(password);
        return (
          <li key={r.label} className={ok ? 'pw-ok' : ''}>
            {ok ? <Check size={13} /> : <X size={13} />} {r.label}
          </li>
        );
      })}
    </ul>
  );
}
