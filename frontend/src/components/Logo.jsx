import { useState } from 'react';
import { HeartPulse } from 'lucide-react';

const found = import.meta.glob('../assets/heart.png', { eager: true, query: '?url', import: 'default' });
const HEART_URL = Object.values(found)[0] ?? null;

/** CityCare logo: the heart illustration in a white rounded tile (icon fallback if the image is missing). */
export default function Logo({ size = 38 }) {
  const [failed, setFailed] = useState(!HEART_URL);
  return (
    <span className="logo" style={{ width: size, height: size }}>
      {failed
        ? <HeartPulse size={size * 0.6} color="var(--danger)" />
        : <img src={HEART_URL} alt="" onError={() => setFailed(true)} />}
    </span>
  );
}
