/* ─────────────────────────────────────────────────────────
 * TripContext — provides the user's active/upcoming trip
 * context across the app so pages can show trip-aware
 * recommendations alongside global content.
 * ───────────────────────────────────────────────────────── */
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { tripAPI } from '../services/api';
import { useAuth } from './AuthContext';

/** @typedef {{ tripId: string, title: string, destination: { city?: string, country?: string }, startDate: string, endDate: string, status: string }} TripContextData */

const TripContext = createContext({
  /** @type {TripContextData|null} */
  activeTrip: null,
  /** Whether the "trip mode" overlay / sections are turned on */
  tripMode: false,
  setTripMode: () => {},
  /** Whether we're still fetching context */
  loading: false,
  /** Re-fetch trip context (e.g. after creating a new trip) */
  refresh: () => {},
});

export const useTripContext = () => useContext(TripContext);

export function TripContextProvider({ children }) {
  const { user } = useAuth();
  const [activeTrip, setActiveTrip] = useState(null);
  const [tripMode, setTripMode] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchContext = useCallback(async () => {
    if (!user) {
      setActiveTrip(null);
      setTripMode(false);
      return;
    }

    setLoading(true);
    try {
      const res = await tripAPI.getContext();
      const payload = res.data?.data ?? null;
      const trip = payload?.trip ?? (payload?.tripId ? payload : null);
      setActiveTrip(trip);
      // Automatically enable trip mode when there's an active trip
      if (trip) setTripMode(true);
    } catch {
      // Silently fail — trip context is optional enrichment
      setActiveTrip(null);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchContext();
  }, [fetchContext]);

  return (
    <TripContext.Provider
      value={{ activeTrip, tripMode, setTripMode, loading, refresh: fetchContext }}
    >
      {children}
    </TripContext.Provider>
  );
}

export default TripContext;
