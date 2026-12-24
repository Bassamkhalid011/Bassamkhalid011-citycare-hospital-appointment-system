import { useState, useEffect, useCallback } from 'react';
import client from '../api/client';

/**
 * Fetch available time slots for a doctor on a given date.
 * Returns { slots, loading, error, refetch }.
 */
export function useDoctorSlots(doctorId, date) {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const refetch = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!doctorId || !date) { setSlots([]); return; }

    setLoading(true);
    setError(null);

    client.get(`/doctors/${doctorId}/slots`, { params: { date } })
      .then(({ data }) => setSlots(data))
      .catch((e) => setError(e.response?.data?.detail || 'Failed to load slots'))
      .finally(() => setLoading(false));
  }, [doctorId, date, version]);

  return { slots, loading, error, refetch };
}
