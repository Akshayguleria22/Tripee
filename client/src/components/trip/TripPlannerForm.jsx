import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin, CalendarDays, Tag, Loader, ArrowRight, Sparkles,
  BrainCircuit, Clock, Lightbulb, X, IndianRupee,
  Landmark, UtensilsCrossed, Footprints, Bus, ShoppingBag, MoreHorizontal, Backpack, ChevronDown,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { tripAPI, aiAPI } from '../../services/api';
import { handleApiResponse, toastError } from '../../utils/apiHelpers';
import { fadeUpSmall, btnScale } from '../../utils/motion';
import { GlassCard, InputField, Button } from '../ui';

/* ── Interest tags the user can pick ─────────────────────── */
const INTEREST_TAGS = [
  'Museums', 'Architecture', 'History', 'Art', 'Food',
  'Nature', 'Photography', 'Adventure', 'Shopping', 'Nightlife',
];

const EMPTY_FORM = {
  title: '',
  city: '',
  country: '',
  startDate: '',
  endDate: '',
  budget: 5000,
  interests: [],
};

/* Activity type styling */
const ACTIVITY_STYLES = {
  museum:    { icon: Landmark,           bg: 'bg-indigo-500/15', text: 'text-indigo-400',  border: 'border-indigo-500/20' },
  monument:  { icon: Landmark,           bg: 'bg-amber-500/15',  text: 'text-amber-400',   border: 'border-amber-500/20' },
  food:      { icon: UtensilsCrossed,    bg: 'bg-orange-500/15', text: 'text-orange-400',  border: 'border-orange-500/20' },
  walk:      { icon: Footprints,         bg: 'bg-green-500/15',  text: 'text-green-400',   border: 'border-green-500/20' },
  transport: { icon: Bus,                bg: 'bg-sky-500/15',    text: 'text-sky-400',     border: 'border-sky-500/20' },
  shopping:  { icon: ShoppingBag,        bg: 'bg-pink-500/15',   text: 'text-pink-400',    border: 'border-pink-500/20' },
  other:     { icon: MoreHorizontal,     bg: 'bg-slate-500/15',  text: 'text-slate-400',   border: 'border-slate-500/20' },
};

/**
 * Reusable trip-planning form.
 * - On an authenticated user, submits `POST /trips` and redirects to `/my-trips`.
 * - On an unauthenticated visitor, redirects to `/login?returnTo=/`.
 *
 * @param {{ compact?: boolean, onCreated?: (trip: Object) => void }} props
 */
export default function TripPlannerForm({ compact = false, onCreated }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [form, setForm]           = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [creating, setCreating]   = useState(false);

  /* ── AI state ──────────────────────────────────────────── */
  const [aiAvailable, setAiAvailable] = useState(false);
  const [aiLoading, setAiLoading]     = useState(false);
  const [aiResult, setAiResult]       = useState(null);
  const [expandedDays, setExpandedDays] = useState({});

  useEffect(() => {
    aiAPI.getStatus()
      .then((r) => setAiAvailable(r.data?.data?.available ?? false))
      .catch(() => setAiAvailable(false));
  }, []);

  /* ── helpers ───────────────────────────────────────────── */
  const set = (key) => (e) => {
    setForm((p) => ({ ...p, [key]: e?.target?.value ?? e }));
    setFormErrors((p) => ({ ...p, [key]: undefined }));
  };

  const toggleInterest = (tag) => {
    setForm((p) => {
      const has = p.interests.includes(tag);
      return { ...p, interests: has ? p.interests.filter((t) => t !== tag) : [...p.interests, tag] };
    });
  };

  /* ── validation ────────────────────────────────────────── */
  const validate = useCallback(() => {
    const errs = {};
    if (!form.city.trim() && !form.country.trim()) errs.city = 'Enter a destination';
    if (!form.startDate)                            errs.startDate = 'Pick a start date';
    if (!form.endDate)                              errs.endDate = 'Pick an end date';
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      errs.endDate = 'End date must be after start date';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  }, [form]);

  /* ── submit ────────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();

    /* Auth gate */
    if (!isAuthenticated) {
      toast('Please log in to plan a trip', { icon: '🔒' });
      navigate('/login?returnTo=/');
      return;
    }

    if (!validate()) return;

    try {
      setCreating(true);

      /* Build title from destination when omitted */
      const dest = [form.city.trim(), form.country.trim()].filter(Boolean).join(', ');
      const title = form.title.trim() || `Trip to ${dest}`;

      const payload = {
        title,
        startDate: form.startDate,
        endDate: form.endDate,
        destination: {
          city: form.city.trim() || undefined,
          country: form.country.trim() || undefined,
        },
        budget: form.budget
          ? { total: { amount: Number(form.budget), currency: 'INR' } }
          : undefined,
      };

      const r = await tripAPI.create(payload);
      const created = handleApiResponse(r);

      if (created?._id) {
        toast.success('Trip created! Let\'s start planning 🎉');
        setForm(EMPTY_FORM);
        setFormErrors({});
        onCreated?.(created);
        navigate('/my-trips');
      }
    } catch (err) {
      toastError(err, 'Failed to create trip');
    } finally {
      setCreating(false);
    }
  };

  /* ── days count ────────────────────────────────────────── */
  const days =
    form.startDate && form.endDate
      ? Math.max(1, Math.ceil((new Date(form.endDate) - new Date(form.startDate)) / 86400000) + 1)
      : null;

  /* ── AI itinerary ──────────────────────────────────────── */
  const handleGenerateAI = async () => {
    if (!isAuthenticated) {
      toast('Please log in to use AI features', { icon: '🔒' });
      return;
    }
    const dest = [form.city.trim(), form.country.trim()].filter(Boolean).join(', ');
    if (!dest) {
      toast.error('Enter a destination first');
      return;
    }
    try {
      setAiLoading(true);
      const r = await aiAPI.generateItinerary({
        destination: dest,
        days: days || 3,
        budget: Number(form.budget) || 500,
        interests: form.interests,
      });
      const data = r.data?.data ?? r.data;
      setAiResult(data);
      toast.success('AI itinerary ready!');
    } catch (err) {
      toastError(err, 'AI generation failed');
    } finally {
      setAiLoading(false);
    }
  };

  /* ── render ────────────────────────────────────────────── */
  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* ── Destination ─────────────────────────────────── */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <InputField
            label="City"
            icon={MapPin}
            placeholder="e.g. Rome"
            value={form.city}
            onChange={set('city')}
            error={formErrors.city}
          />
        </div>
        <div className="space-y-1.5">
          <InputField
            label="Country"
            icon={MapPin}
            placeholder="e.g. Italy"
            value={form.country}
            onChange={set('country')}
          />
        </div>
      </div>

      {/* ── Dates ────────────────────────────────────────── */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[var(--text-secondary)]">Start Date</label>
          <div className="relative">
            <CalendarDays size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="date"
              value={form.startDate}
              onChange={set('startDate')}
              min={new Date().toISOString().split('T')[0]}
              className="w-full pl-10 pr-4 py-3 text-sm bg-[var(--glass-bg)] border border-[var(--glass-border)] rounded-xl text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/50 transition-all"
            />
          </div>
          {formErrors.startDate && <p className="text-xs text-red-400">{formErrors.startDate}</p>}
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[var(--text-secondary)]">End Date</label>
          <div className="relative">
            <CalendarDays size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="date"
              value={form.endDate}
              onChange={set('endDate')}
              min={form.startDate || new Date().toISOString().split('T')[0]}
              className="w-full pl-10 pr-4 py-3 text-sm bg-[var(--glass-bg)] border border-[var(--glass-border)] rounded-xl text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/50 transition-all"
            />
          </div>
          {formErrors.endDate && <p className="text-xs text-red-400">{formErrors.endDate}</p>}
        </div>
      </div>

      {/* ── Days indicator ───────────────────────────────── */}
      <AnimatePresence>
        {days && (
          <motion.div {...fadeUpSmall} className="flex items-center gap-2 text-sm text-[var(--primary)] font-medium">
            <Sparkles size={14} /> {days} day{days > 1 ? 's' : ''} trip
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Budget slider ────────────────────────────────── */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
            <IndianRupee size={14} /> Budget
          </label>
          <span className="text-sm font-semibold text-[var(--primary)]">
            ₹{Number(form.budget).toLocaleString('en-IN')}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={500000}
          step={1000}
          value={form.budget}
          onChange={set('budget')}
          className="w-full h-2 rounded-full appearance-none cursor-pointer bg-[var(--glass-bg)] accent-[var(--primary)]"
        />
        <div className="flex justify-between text-xs text-[var(--text-muted)]">
          <span>₹0</span>
          <span>₹5,00,000</span>
        </div>
      </div>

      {/* ── Interest tags ────────────────────────────────── */}
      {!compact && (
        <div className="space-y-2">
          <label className="text-sm font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
            <Tag size={14} /> Interests
          </label>
          <div className="flex flex-wrap gap-2">
            {INTEREST_TAGS.map((tag) => {
              const active = form.interests.includes(tag);
              return (
                <motion.button
                  type="button"
                  key={tag}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => toggleInterest(tag)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-full border transition-all
                    ${active
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-[var(--shadow-glow)]'
                      : 'bg-[var(--glass-bg)] text-[var(--text-secondary)] border-[var(--glass-border)] hover:border-[var(--primary)]/40'}
                  `}
                >
                  {tag}
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Optional trip title ──────────────────────────── */}
      {!compact && (
        <InputField
          label="Trip Name (optional)"
          placeholder="e.g. Roman Holiday 2026"
          value={form.title}
          onChange={set('title')}
        />
      )}

      {/* ── Submit ───────────────────────────────────────── */}
      <div className={`flex gap-3 ${compact ? '' : 'flex-col sm:flex-row'}`}>
        <Button type="submit" size="lg" className="flex-1" loading={creating} iconRight={creating ? undefined : ArrowRight}>
          {creating ? 'Creating…' : 'Start Planning'}
        </Button>

        {aiAvailable && !compact && (
          <Button
            type="button"
            size="lg"
            variant="secondary"
            className="flex-1"
            loading={aiLoading}
            onClick={handleGenerateAI}
            iconRight={aiLoading ? undefined : BrainCircuit}
          >
            {aiLoading ? 'Generating…' : 'AI Itinerary'}
          </Button>
        )}
      </div>

      {/* ── AI Result Panel — Enhanced ────────────────────── */}
      <AnimatePresence>
        {aiResult && !aiResult.raw && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-4 rounded-2xl border-2 border-[var(--primary)]/30 bg-gradient-to-br from-[var(--primary)]/5 via-[var(--card)] to-[var(--card)] overflow-hidden shadow-lg shadow-[var(--primary)]/5">
              {/* Header */}
              <div className="relative px-6 py-5 bg-gradient-to-r from-[var(--primary)]/15 to-transparent border-b border-[var(--primary)]/20">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--primary)]/20 flex items-center justify-center">
                      <Sparkles size={20} className="text-[var(--primary)]" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-[var(--text)]">
                        {aiResult.title || 'AI Itinerary'}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)]">Powered by Tripee AI</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setAiResult(null); setExpandedDays({}); }}
                    className="p-2 rounded-lg hover:bg-[var(--glass-bg)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>
                {aiResult.summary && (
                  <p className="text-sm text-[var(--text-secondary)] mt-3 leading-relaxed">{aiResult.summary}</p>
                )}
                {/* Quick stats */}
                <div className="flex gap-4 mt-4">
                  {aiResult.itinerary?.length && (
                    <div className="px-3 py-1.5 rounded-lg bg-[var(--glass-bg)] border border-[var(--glass-border)]">
                      <p className="text-xs text-[var(--text-muted)]">Days</p>
                      <p className="text-sm font-bold text-[var(--text)]">{aiResult.itinerary.length}</p>
                    </div>
                  )}
                  {aiResult.dailyBudget > 0 && (
                    <div className="px-3 py-1.5 rounded-lg bg-[var(--glass-bg)] border border-[var(--glass-border)]">
                      <p className="text-xs text-[var(--text-muted)]">Daily Budget</p>
                      <p className="text-sm font-bold text-[var(--primary)]">₹{aiResult.dailyBudget.toLocaleString('en-IN')}</p>
                    </div>
                  )}
                  {aiResult.estimatedTotalCost > 0 && (
                    <div className="px-3 py-1.5 rounded-lg bg-[var(--primary)]/10 border border-[var(--primary)]/20">
                      <p className="text-xs text-[var(--text-muted)]">Est. Total</p>
                      <p className="text-sm font-bold text-[var(--primary)]">₹{aiResult.estimatedTotalCost.toLocaleString('en-IN')}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Day-by-day itinerary */}
              <div className="px-6 py-4 space-y-3">
                {aiResult.itinerary?.map((day) => {
                  const isOpen = expandedDays[day.day] !== false; // default open
                  const dayCost = day.activities?.reduce((s, a) => s + (a.estimatedCost || 0), 0) || 0;

                  return (
                    <div key={day.day} className="rounded-xl border border-[var(--glass-border)] overflow-hidden bg-[var(--glass-bg)]/50">
                      {/* Day header — clickable */}
                      <button
                        type="button"
                        onClick={() => setExpandedDays(prev => ({ ...prev, [day.day]: !isOpen }))}
                        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[var(--glass-bg)] transition-colors"
                      >
                        <div className="w-8 h-8 rounded-lg bg-[var(--primary)] text-white flex items-center justify-center text-sm font-bold shrink-0">
                          {day.day}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[var(--text)]">{day.theme}</p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {day.activities?.length || 0} activities
                            {dayCost > 0 && <> &middot; ₹{dayCost.toLocaleString('en-IN')}</>}
                          </p>
                        </div>
                        <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
                          <ChevronDown size={16} className="text-[var(--text-muted)]" />
                        </motion.div>
                      </button>

                      {/* Activities */}
                      <AnimatePresence>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25 }}
                            className="overflow-hidden"
                          >
                            <div className="px-4 pb-3 space-y-2">
                              {day.activities?.map((act, i) => {
                                const style = ACTIVITY_STYLES[act.type] || ACTIVITY_STYLES.other;
                                const ActIcon = style.icon;
                                return (
                                  <div
                                    key={i}
                                    className={`flex items-start gap-3 p-3 rounded-xl border ${style.border} ${style.bg}`}
                                  >
                                    <div className={`shrink-0 w-9 h-9 rounded-lg flex items-center justify-center ${style.bg}`}>
                                      <ActIcon size={16} className={style.text} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-black/10 text-[var(--text-muted)]">{act.time}</span>
                                        <span className="text-sm font-semibold text-[var(--text)]">{act.name}</span>
                                        {act.duration && (
                                          <span className="text-xs text-[var(--text-muted)] flex items-center gap-0.5">
                                            <Clock size={10} /> {act.duration}
                                          </span>
                                        )}
                                      </div>
                                      {act.description && (
                                        <p className="text-xs text-[var(--text-secondary)] mt-1">{act.description}</p>
                                      )}
                                      {act.tip && (
                                        <p className="text-xs text-amber-400 mt-1 flex items-center gap-1">
                                          <Lightbulb size={10} /> {act.tip}
                                        </p>
                                      )}
                                    </div>
                                    {act.estimatedCost > 0 && (
                                      <div className="shrink-0 text-right">
                                        <p className={`text-sm font-bold ${style.text}`}>₹{act.estimatedCost.toLocaleString('en-IN')}</p>
                                        <p className="text-[10px] text-[var(--text-muted)]">est.</p>
                                      </div>
                                    )}
                                    {act.estimatedCost === 0 && (
                                      <span className="text-xs font-medium text-emerald-400 shrink-0">Free</span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>

              {/* Footer: tips & etiquette */}
              <div className="px-6 pb-5 space-y-4">
                {aiResult.culturalEtiquette?.length > 0 && (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
                    <h4 className="text-sm font-semibold text-amber-400 flex items-center gap-1.5 mb-2">
                      <Lightbulb size={14} /> Cultural Etiquette
                    </h4>
                    <ul className="text-xs text-[var(--text-secondary)] space-y-1.5">
                      {aiResult.culturalEtiquette.map((tip, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-amber-400 mt-0.5">•</span>
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {aiResult.packingTips?.length > 0 && (
                  <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-500/20">
                    <h4 className="text-sm font-semibold text-sky-400 flex items-center gap-1.5 mb-2">
                      <Backpack size={14} /> Packing Tips
                    </h4>
                    <ul className="text-xs text-[var(--text-secondary)] space-y-1.5">
                      {aiResult.packingTips.map((tip, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-sky-400 mt-0.5">•</span>
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {aiResult?.raw && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-4 rounded-2xl border border-[var(--primary)]/30 bg-gradient-to-br from-[var(--primary)]/5 to-[var(--card)] overflow-hidden">
              <div className="px-6 py-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-[var(--text)] flex items-center gap-2">
                    <Sparkles size={16} className="text-[var(--primary)]" /> AI Suggestions
                  </h3>
                  <button type="button" onClick={() => setAiResult(null)} className="text-[var(--text-muted)] hover:text-[var(--text)]">
                    <X size={16} />
                  </button>
                </div>
                <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">{aiResult.raw}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
