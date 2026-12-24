// name@domain.tld — no spaces, exactly one @, a dot in the domain
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isValidEmail = (email) => EMAIL_RE.test(email.trim());

/** Rules shown under the password field; each has a label and a test. */
export const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'One capital letter (A–Z)', test: (p) => /[A-Z]/.test(p) },
  { label: 'One digit (0–9)', test: (p) => /\d/.test(p) },
  { label: 'One special symbol (! @ # $ …)', test: (p) => /[^A-Za-z0-9\s]/.test(p) },
];

/** First unmet password rule as a message, or null when the password is strong enough. */
export function passwordProblem(p) {
  const miss = PASSWORD_RULES.find(r => !r.test(p));
  return miss ? `Password needs: ${miss.label.toLowerCase()}.` : null;
}
