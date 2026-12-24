import { useState, useEffect, useCallback } from 'react';
import client from '../api/client';

/**
 * Load / save a patient's health record.
 * target: 'me' for the logged-in patient, a patient id, or null to skip loading.
 * Returns { health, loading, error, reload, save(changes) → updated record }.
 */
export function usePatientHealth(target) {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const url = target ? `/patients/${target}/health` : null;

  const reload = useCallback(async () => {
    if (!url) { setHealth(null); return; }
    setLoading(true);
    setError(null);
    try {
      const { data } = await client.get(url);
      setHealth(data);
    } catch (e) {
      setHealth(null);
      setError(e.response?.data?.detail ?? 'Could not load health information');
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => { reload(); }, [reload]);

  const save = useCallback(async (changes) => {
    const { data } = await client.put(url, changes);
    setHealth(data);
    return data;
  }, [url]);

  return { health, loading, error, reload, save };
}
