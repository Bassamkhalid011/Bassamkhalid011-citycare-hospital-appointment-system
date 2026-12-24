import { useState, useEffect, useCallback } from 'react';
import client from '../api/client';

/**
 * Fetch appointments with optional filters.
 * Returns { appointments, pagination, loading, error, refetch }.
 */
export function useAppointments(filters = {}) {
  const [appointments, setAppointments] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, page_size: 20, pages: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Remove empty/undefined filter values before sending
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== undefined && v !== '' && v !== null)
      );
      const { data } = await client.get('/appointments', { params });
      setAppointments(data.items);
      setPagination({ total: data.total, page: data.page, page_size: data.page_size, pages: data.pages });
    } catch (e) {
      setError(e.response?.data?.detail || 'Failed to load appointments');
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(filters)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fetch(); }, [fetch]);

  return { appointments, pagination, loading, error, refetch: fetch };
}
