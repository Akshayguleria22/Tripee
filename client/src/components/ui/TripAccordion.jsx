import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, MapPin, Calendar, IndianRupee } from 'lucide-react';
import { collapse } from '../../utils/motion';

export default function TripAccordion({ trip, children }) {
  const [open, setOpen] = useState(false);

  const destinationLabel = [trip?.destination?.city, trip?.destination?.country]
    .filter(Boolean)
    .join(', ');

  const totalBudgetAmount =
    typeof trip?.budget?.total === 'number'
      ? trip.budget.total
      : trip?.budget?.total?.amount || 0;

  const formatDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const statusColors = {
    planning: 'bg-blue-500/20 text-blue-400',
    active: 'bg-green-500/20 text-green-400',
    completed: 'bg-purple-500/20 text-purple-400',
    cancelled: 'bg-red-500/20 text-red-400',
  };

  return (
    <div className="bg-[var(--card)] backdrop-blur-xl border border-[var(--glass-border)] rounded-2xl overflow-hidden shadow-[var(--shadow-card)]">
      {/* Header */}
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-4 p-5 text-left hover:bg-[var(--glass-bg)] transition-colors"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-[var(--text)] truncate">{trip.title}</h3>
            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${statusColors[trip.status] || statusColors.planning}`}>
              {trip.status}
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm text-[var(--text-secondary)]">
            {destinationLabel && (
              <span className="flex items-center gap-1">
                <MapPin size={14} className="text-[var(--primary)]" />
                {destinationLabel}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Calendar size={14} />
              {formatDate(trip.startDate)}
            </span>
            {totalBudgetAmount > 0 && (
              <span className="flex items-center gap-1">
                <IndianRupee size={14} />
                ₹{totalBudgetAmount.toLocaleString('en-IN')}
              </span>
            )}
          </div>
        </div>
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown size={20} className="text-[var(--text-muted)]" />
        </motion.div>
      </button>

      {/* Body */}
      <AnimatePresence>
        {open && (
          <motion.div
            {...collapse}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 pt-0 border-t border-[var(--glass-border)]">
              {children || (
                <div className="pt-4 space-y-3">
                  {trip.items?.length > 0 ? (
                    trip.items.map((item, i) => (
                      <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-[var(--glass-bg)]">
                        <div className="w-2 h-2 rounded-full bg-[var(--primary)]" />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-[var(--text)]">{item.name || item.title}</p>
                          {item.notes && <p className="text-xs text-[var(--text-muted)]">{item.notes}</p>}
                        </div>
                        {item.cost > 0 && (
                          <span className="text-sm font-medium text-[var(--primary)]">₹{item.cost.toLocaleString('en-IN')}</span>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-[var(--text-muted)] pt-3 text-center">No items added yet</p>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
