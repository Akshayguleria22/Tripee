import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Calendar, Loader, X, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { tripAPI } from '../../services/api';
import { handleApiResponse, toastError } from '../../utils/apiHelpers';
import { modalContent, fadeUpSmall, btnScale } from '../../utils/motion';

/**
 * Modal that lists the user's trips and lets them add an item to one.
 *
 * @param {{ open: boolean, onClose: () => void, item: { type: string, referenceId?: string, name: string, description?: string } }} props
 * - `item.type` must be one of: artifact, place, accommodation, transportation, activity, meal, other
 */
export default function AddToTripModal({ open, onClose, item }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [trips, setTrips]     = useState([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding]   = useState(null); // tripId currently being added to

  /* ── load user trips when modal opens ──────────────── */
  const loadTrips = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setLoading(true);
      const res  = await tripAPI.getAll({ limit: 50, sortBy: 'startDate', order: 'desc' });
      const data = handleApiResponse(res);
      setTrips(data?.trips || []);
    } catch (err) {
      toastError(err, 'Failed to load trips');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (open) loadTrips();
  }, [open, loadTrips]);

  /* ── auth gate ─────────────────────────────────────── */
  const handleAuthGate = () => {
    toast('Please log in to add items to a trip', { icon: '🔒' });
    onClose();
    navigate('/login?returnTo=' + encodeURIComponent(window.location.pathname));
  };

  /* ── add item to selected trip ─────────────────────── */
  const handleAdd = async (tripId) => {
    try {
      setAdding(tripId);
      const payload = {
        type: item.type,
        name: item.name,
        ...(item.referenceId && { referenceId: item.referenceId }),
        ...(item.description && { notes: item.description }),
      };
      await tripAPI.addItem(tripId, payload);
      toast.success(`Added "${item.name}" to trip`);
      onClose();
    } catch (err) {
      toastError(err, 'Failed to add item');
    } finally {
      setAdding(null);
    }
  };

  if (!open) return null;

  if (!isAuthenticated) {
    handleAuthGate();
    return null;
  }

  return (
    <AnimatePresence>
      {open && (
        /* Backdrop */
        <motion.div
          key="add-trip-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
        >
          {/* Panel */}
          <motion.div
            {...modalContent}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-[var(--surface)] border border-[var(--glass-border)] rounded-2xl shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--glass-border)]">
              <h3 className="text-lg font-bold text-[var(--text)]">Add to Trip</h3>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--glass-bg)] text-[var(--text-muted)] transition-colors">
                <X size={18} />
              </button>
            </div>

            {/* Item preview */}
            <div className="px-6 py-3 bg-[var(--glass-bg)]/50 border-b border-[var(--glass-border)]">
              <p className="text-sm font-medium text-[var(--text)] truncate">{item?.name}</p>
              <p className="text-xs text-[var(--text-muted)] capitalize">{item?.type}</p>
            </div>

            {/* Trip list */}
            <div className="px-6 py-4 max-h-72 overflow-y-auto space-y-2">
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader size={24} className="animate-spin text-[var(--primary)]" />
                </div>
              ) : trips.length === 0 ? (
                <div className="text-center py-8">
                  <Calendar size={32} className="mx-auto text-[var(--text-muted)] mb-2" />
                  <p className="text-sm text-[var(--text-muted)] mb-3">No trips yet</p>
                  <motion.button
                    {...btnScale}
                    onClick={() => { onClose(); navigate('/'); }}
                    className="px-4 py-2 text-sm font-medium text-white bg-[var(--primary)] rounded-xl hover:opacity-90 transition-opacity"
                  >
                    Create a Trip
                  </motion.button>
                </div>
              ) : (
                trips.map((trip) => (
                  <motion.button
                    key={trip._id}
                    {...fadeUpSmall}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    disabled={adding === trip._id}
                    onClick={() => handleAdd(trip._id)}
                    className="w-full flex items-center gap-3 p-3 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-strong)] border border-[var(--glass-border)] hover:border-[var(--primary)]/30 transition-all text-left disabled:opacity-60"
                  >
                    <div className="shrink-0 w-10 h-10 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center">
                      {adding === trip._id
                        ? <Loader size={16} className="animate-spin text-[var(--primary)]" />
                        : <Plus size={16} className="text-[var(--primary)]" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[var(--text)] truncate">{trip.title}</p>
                      <p className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                        {trip.destination?.city && (
                          <><MapPin size={10} /> {trip.destination.city}{trip.destination.country ? `, ${trip.destination.country}` : ''}</>
                        )}
                        {trip.startDate && (
                          <> &middot; {new Date(trip.startDate).toLocaleDateString()}</>
                        )}
                      </p>
                    </div>
                  </motion.button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
