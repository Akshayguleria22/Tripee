import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, CalendarDays, MapPin, IndianRupee, Trash2, Loader,
  ChevronRight, Sparkles, BrainCircuit, Receipt,
  Plane, Hotel, UtensilsCrossed, ShoppingBag, Landmark, MoreHorizontal,
  CheckCircle2, Clock, AlertCircle, XCircle, TrendingUp, X,
  Globe, Compass, Map, Wallet, TrendingDown, ArrowUpRight,
} from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip } from 'recharts';
import toast from 'react-hot-toast';
import { tripAPI, aiAPI } from '../services/api';
import { handleApiResponse, toastError } from '../utils/apiHelpers';
import PageTransition from '../components/layout/PageTransition';
import { GlassCard, Button, InputField, BudgetMeter, ChartCard, Modal, LoadingSkeleton } from '../components/ui';

/* Curated destination images (source.unsplash.com API is deprecated) */
const DESTINATION_IMAGES = {
  paris: 'photo-1502602898657-3e91760cbb34',
  london: 'photo-1513635269975-59663e0ac1ad',
  rome: 'photo-1552832230-c0197dd311b5',
  tokyo: 'photo-1540959733332-eab4deabeeaf',
  'new york': 'photo-1496442226666-8d4d0e62e6e9',
  dubai: 'photo-1512453979798-5ea266f8880c',
  istanbul: 'photo-1524231757912-21f4fe3a7200',
  cairo: 'photo-1572252009286-268acec5ca0a',
  delhi: 'photo-1587474260584-136574528ed5',
  agra: 'photo-1564507592333-c60657eea523',
  mumbai: 'photo-1570168007204-dfb528c6958f',
  jaipur: 'photo-1599661046289-e31897846e41',
  barcelona: 'photo-1583422409516-2895a77efded',
  kyoto: 'photo-1493976040374-85c8e12f0c0e',
  athens: 'photo-1555993539-1732b0258235',
  sydney: 'photo-1506973035872-a4ec16b8e8d9',
  bangkok: 'photo-1508009603885-50cf7c579365',
  singapore: 'photo-1525625293386-3f8f99389edd',
  amsterdam: 'photo-1534351590666-13e3e96b5017',
  lisbon: 'photo-1585208798174-6cedd86e019a',
};
const FALLBACK_TRAVEL_IMAGE = 'photo-1488646953014-85cb44e25828';

const getDestinationImage = (city, country) => {
  const key = (city || '').toLowerCase().trim();
  const id = DESTINATION_IMAGES[key] || FALLBACK_TRAVEL_IMAGE;
  return `https://images.unsplash.com/${id}?w=800&h=400&fit=crop&q=75`;
};

const TRAVEL_QUOTES = [
  { text: 'The world is a book and those who do not travel read only one page.', author: 'Saint Augustine' },
  { text: 'Travel makes one modest. You see what a tiny place you occupy in the world.', author: 'Gustave Flaubert' },
  { text: 'Not all those who wander are lost.', author: 'J.R.R. Tolkien' },
  { text: 'Life is short and the world is wide.', author: 'Simon Raven' },
  { text: 'Adventure is worthwhile in itself.', author: 'Amelia Earhart' },
];

const PIE_COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#0ea5e9', '#d97706'];

const STATUS_TABS = [
  { value: '',          label: 'All' },
  { value: 'planning',  label: 'Planning' },
  { value: 'upcoming',  label: 'Upcoming' },
  { value: 'ongoing',   label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
];

const STATUS_CONFIG = {
  planning:  { color: 'bg-blue-500/20 text-blue-400 border-blue-500/30',     icon: Clock,         label: 'Planning',  dot: 'bg-blue-400' },
  upcoming:  { color: 'bg-amber-500/20 text-amber-400 border-amber-500/30',  icon: Plane,         label: 'Upcoming',  dot: 'bg-amber-400' },
  ongoing:   { color: 'bg-green-500/20 text-green-400 border-green-500/30',   icon: TrendingUp,    label: 'Ongoing',   dot: 'bg-green-400' },
  completed: { color: 'bg-purple-500/20 text-purple-400 border-purple-500/30', icon: CheckCircle2, label: 'Completed', dot: 'bg-purple-400' },
  cancelled: { color: 'bg-red-500/20 text-red-400 border-red-500/30',        icon: XCircle,       label: 'Cancelled', dot: 'bg-red-400' },
};

const ITEM_ICONS = {
  artifact: Landmark,
  place: MapPin,
  accommodation: Hotel,
  transportation: Plane,
  activity: Sparkles,
  meal: UtensilsCrossed,
  other: MoreHorizontal,
};

const EXPENSE_CATEGORIES = [
  { value: 'accommodation',  label: 'Stay',      icon: Hotel },
  { value: 'transportation', label: 'Transport',  icon: Plane },
  { value: 'food',           label: 'Food',       icon: UtensilsCrossed },
  { value: 'activities',     label: 'Activities', icon: Sparkles },
  { value: 'shopping',       label: 'Shopping',   icon: ShoppingBag },
  { value: 'other',          label: 'Other',      icon: MoreHorizontal },
];

const STATUS_FLOW = ['planning', 'upcoming', 'ongoing', 'completed'];

const EMPTY_FORM = { title: '', city: '', country: '', startDate: '', endDate: '', budget: '' };
const EMPTY_EXPENSE = { title: '', amount: '', category: 'food', notes: '' };

const MyTrips = () => {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [expenseModal, setExpenseModal] = useState(null);
  const [expense, setExpense] = useState(EMPTY_EXPENSE);
  const [addingExpense, setAddingExpense] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(null);
  const [aiSuggestions, setAiSuggestions] = useState({});
  const [aiLoading, setAiLoading] = useState({});
  const fetchedRef = useRef(false);

  /* ---------- fetch ---------- */
  const fetchTrips = useCallback(async () => {
    try {
      setLoading(true);
      const params = { limit: 50 };
      if (statusFilter) params.status = statusFilter;
      const r = await tripAPI.getAll(params);
      const data = handleApiResponse(r);
      setTrips(data?.trips || []);
    } catch (err) { toastError(err, 'Failed to load trips'); }
    finally { setLoading(false); }
  }, [statusFilter]);

  useEffect(() => {
    if (!fetchedRef.current) { fetchedRef.current = true; fetchTrips(); return; }
    fetchTrips();
  }, [fetchTrips]);

  /* ---------- validate form ---------- */
  const validate = () => {
    const errs = {};
    if (!form.title.trim()) errs.title = 'Title is required';
    if (!form.startDate)    errs.startDate = 'Start date required';
    if (!form.endDate)      errs.endDate = 'End date required';
    if (form.startDate && form.endDate && form.endDate < form.startDate)
      errs.endDate = 'End date must be after start date';
    if (form.budget && (isNaN(Number(form.budget)) || Number(form.budget) < 0))
      errs.budget = 'Budget must be a positive number';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  /* ---------- create ---------- */
  const handleCreate = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      setCreating(true);
      const payload = {
        title: form.title.trim(),
        startDate: form.startDate,
        endDate: form.endDate,
        destination: { city: form.city.trim() || undefined, country: form.country.trim() || undefined },
        budget: form.budget ? { total: { amount: Number(form.budget), currency: 'INR' } } : undefined,
      };
      const r = await tripAPI.create(payload);
      const created = handleApiResponse(r);
      if (created?._id) {
        toast.success('Trip created!');
        setModal(false);
        setForm(EMPTY_FORM);
        setFormErrors({});
        fetchTrips();
      }
    } catch (err) { toastError(err, 'Failed to create trip'); }
    finally { setCreating(false); }
  };

  /* ---------- delete ---------- */
  const handleDelete = async (id) => {
    if (!window.confirm('Delete this trip? This cannot be undone.')) return;
    try {
      setDeletingId(id);
      await tripAPI.delete(id);
      toast.success('Trip deleted');
      setTrips(prev => prev.filter(t => t._id !== id));
    } catch (err) { toastError(err, 'Failed to delete trip'); }
    finally { setDeletingId(null); }
  };

  /* ---------- status update ---------- */
  const handleStatusUpdate = async (tripId, newStatus) => {
    try {
      setUpdatingStatus(tripId);
      const r = await tripAPI.updateStatus(tripId, newStatus);
      const updated = handleApiResponse(r);
      if (updated) {
        setTrips(prev => prev.map(t => t._id === tripId ? { ...t, status: newStatus } : t));
        toast.success(`Trip marked as ${STATUS_CONFIG[newStatus].label}`);
      }
    } catch (err) { toastError(err, 'Failed to update status'); }
    finally { setUpdatingStatus(null); }
  };

  /* ---------- add expense ---------- */
  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!expense.title.trim() || !expense.amount || Number(expense.amount) <= 0) {
      toast.error('Enter a valid expense title and amount');
      return;
    }
    try {
      setAddingExpense(true);
      const r = await tripAPI.addExpense(expenseModal, {
        title: expense.title.trim(),
        amount: Number(expense.amount),
        category: expense.category,
        notes: expense.notes.trim() || undefined,
      });
      const updated = handleApiResponse(r);
      if (updated) {
        setTrips(prev => prev.map(t => t._id === expenseModal ? updated : t));
        toast.success('Expense added!');
        setExpenseModal(null);
        setExpense(EMPTY_EXPENSE);
      }
    } catch (err) { toastError(err, 'Failed to add expense'); }
    finally { setAddingExpense(false); }
  };

  /* ---------- delete item ---------- */
  const handleDeleteItem = async (tripId, itemId) => {
    try {
      const r = await tripAPI.deleteItem(tripId, itemId);
      const updated = handleApiResponse(r);
      if (updated) {
        setTrips(prev => prev.map(t => t._id === tripId ? updated : t));
        toast.success('Item removed');
      }
    } catch (err) { toastError(err, 'Failed to remove item'); }
  };

  /* ---------- AI suggestions ---------- */
  const handleGetSuggestions = async (trip) => {
    const dest = [trip.destination?.city, trip.destination?.country].filter(Boolean).join(', ');
    if (!dest) { toast.error('Trip has no destination'); return; }
    try {
      setAiLoading(prev => ({ ...prev, [trip._id]: true }));
      const r = await aiAPI.getTripSuggestions({
        destination: dest,
        existingItems: trip.items?.map(i => i.title || i.name).filter(Boolean) || [],
        interests: [],
      });
      const data = r.data?.data ?? r.data;
      setAiSuggestions(prev => ({ ...prev, [trip._id]: data }));
    } catch (err) { toastError(err, 'AI suggestions failed'); }
    finally { setAiLoading(prev => ({ ...prev, [trip._id]: false })); }
  };

  /* ---------- helpers ---------- */
  const getNextStatuses = (current) => {
    const idx = STATUS_FLOW.indexOf(current);
    if (idx === -1) return STATUS_FLOW;
    return STATUS_FLOW.filter((_, i) => i !== idx);
  };

  const formatDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getDaysLeft = (startDate) => {
    const diff = Math.ceil((new Date(startDate) - new Date()) / 86400000);
    if (diff < 0) return null;
    if (diff === 0) return 'Today!';
    return `${diff} day${diff !== 1 ? 's' : ''} away`;
  };

  const getTripBudgetAmount = (trip) =>
    typeof trip?.budget?.total === 'number' ? trip.budget.total : trip?.budget?.total?.amount || 0;

  const getTripSpentAmount = (trip) =>
    typeof trip?.budget?.spent === 'number' ? trip.budget.spent : trip?.budget?.spent?.amount || 0;

  /* ---------- budget chart data ---------- */
  const chartData = trips
    .filter(t => getTripBudgetAmount(t) > 0)
    .map(t => ({ name: t.title, value: getTripBudgetAmount(t) }))
    .slice(0, 6);

  const totalBudget = chartData.reduce((s, d) => s + d.value, 0);
  const totalSpent = trips.reduce((s, t) => s + getTripSpentAmount(t), 0);

  /* Derived stats for sidebar */
  const upcomingTrips = useMemo(() => trips.filter(t => t.status === 'upcoming'), [trips]);
  const ongoingTrips = useMemo(() => trips.filter(t => t.status === 'ongoing'), [trips]);
  const completedTrips = useMemo(() => trips.filter(t => t.status === 'completed'), [trips]);
  const nextTrip = useMemo(() => {
    const future = [...upcomingTrips].sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    return future[0] || null;
  }, [upcomingTrips]);
  const destinations = useMemo(() => {
    const set = new Set();
    trips.forEach(t => { if (t.destination?.country) set.add(t.destination.country); });
    return set.size;
  }, [trips]);
  const quote = useMemo(() => TRAVEL_QUOTES[Math.floor(Math.random() * TRAVEL_QUOTES.length)], []);

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">

        {/* ===== Hero Banner ===== */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-[var(--primary)]/20 via-[var(--accent)]/10 to-[var(--primary)]/5" />
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=1400&q=60')] bg-cover bg-center opacity-[0.08]" />
          <div className="relative px-6 py-8 sm:px-10 sm:py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="shrink-0 w-16 h-16 rounded-2xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center shadow-lg shadow-[var(--primary)]/20">
                <Compass size={32} className="text-white" />
              </div>
              <div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--text)] tracking-tight">My Trips</h1>
                <p className="text-[var(--text-secondary)] mt-1 text-sm sm:text-base">Plan, track and manage your journeys</p>
              </div>
            </div>

            {/* Quick hero stats */}
            <div className="flex items-center gap-4 sm:gap-6 flex-wrap">
              <div className="text-center">
                <p className="text-2xl font-bold text-[var(--primary)]">{trips.length}</p>
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-medium">Trips</p>
              </div>
              <div className="w-px h-8 bg-[var(--glass-border)]" />
              <div className="text-center">
                <p className="text-2xl font-bold text-amber-400">{destinations}</p>
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-medium">Countries</p>
              </div>
              <div className="w-px h-8 bg-[var(--glass-border)]" />
              <div className="text-center">
                <p className="text-2xl font-bold text-emerald-400">{completedTrips.length}</p>
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-medium">Completed</p>
              </div>
              <Button icon={Plus} onClick={() => setModal(true)} className="ml-2">New Trip</Button>
            </div>
          </div>
        </motion.div>

        {/* ===== Status filter tabs ===== */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {STATUS_TABS.map(t => {
            const count = t.value ? trips.filter(tr => tr.status === t.value).length : trips.length;
            return (
              <motion.button key={t.value} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                onClick={() => setStatusFilter(t.value)}
                className={`shrink-0 px-4 py-2 text-sm font-medium rounded-full border transition-all inline-flex items-center gap-2
                  ${statusFilter === t.value
                    ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-[var(--shadow-glow)]'
                    : 'bg-[var(--glass-bg)] text-[var(--text-secondary)] border-[var(--glass-border)] hover:border-[var(--primary)]/40'}
                `}
              >
                {t.label}
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${statusFilter === t.value ? 'bg-white/20' : 'bg-[var(--glass-border)]'}`}>{count}</span>
              </motion.button>
            );
          })}
        </div>

        {/* ===== Main Grid: Content + Sidebar ===== */}
        <div className="grid lg:grid-cols-[1fr_320px] gap-8">

          {/* LEFT COLUMN — Trips */}
          <div className="space-y-6 min-w-0">

            {/* Budget overview */}
            {chartData.length > 0 && (
              <div className="grid md:grid-cols-2 gap-6">
                <ChartCard title="Budget Breakdown" subtitle={`${trips.length} trip${trips.length !== 1 ? 's' : ''} total`}>
                  <div className="w-full h-full flex items-center justify-center">
                    <PieChart width={320} height={240}>
                      <Pie data={chartData} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={4} dataKey="value" stroke="none">
                        {chartData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: 'var(--surface)', border: '1px solid var(--glass-border)', borderRadius: '0.75rem', color: 'var(--text)' }}
                        formatter={(v) => [`₹${v.toLocaleString('en-IN')}`, 'Budget']}
                      />
                    </PieChart>
                  </div>
                </ChartCard>

                <GlassCard className="flex flex-col justify-center" hover={false}>
                  <h3 className="text-lg font-semibold text-[var(--text)] mb-6">Overall Budget</h3>
                  <BudgetMeter spent={totalSpent} total={totalBudget || 1} label="Total Spending" currency="₹" />
                  <div className="grid grid-cols-3 gap-3 mt-6">
                    <div className="p-3 rounded-xl bg-[var(--glass-bg)]">
                      <p className="text-xs text-[var(--text-muted)]">Total Budget</p>
                      <p className="text-lg font-bold text-[var(--primary)]">₹{totalBudget.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--glass-bg)]">
                      <p className="text-xs text-[var(--text-muted)]">Spent</p>
                      <p className="text-lg font-bold text-red-400">₹{totalSpent.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--glass-bg)]">
                      <p className="text-xs text-[var(--text-muted)]">Remaining</p>
                      <p className="text-lg font-bold text-emerald-400">₹{(totalBudget - totalSpent).toLocaleString('en-IN')}</p>
                    </div>
                  </div>
                </GlassCard>
              </div>
            )}

            {/* Section title */}
            <div className="flex items-center gap-3">
              <Map size={18} className="text-[var(--primary)]" />
              <h2 className="text-lg font-bold text-[var(--text)]">
                {statusFilter ? `${STATUS_CONFIG[statusFilter]?.label || statusFilter} Trips` : 'All Trips'}
              </h2>
              <div className="flex-1 h-px bg-gradient-to-r from-[var(--glass-border)] to-transparent" />
            </div>

            {/* Trips list */}
            {loading ? (
              <div className="space-y-4">
                <LoadingSkeleton type="line" count={4} className="h-28 rounded-2xl" />
              </div>
            ) : trips.length === 0 ? (
              <GlassCard className="text-center py-16" hover={false}>
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[var(--primary)]/10 to-[var(--accent)]/10 flex items-center justify-center mx-auto mb-5">
                  <Globe size={40} className="text-[var(--primary)]" />
                </div>
                <p className="text-xl font-semibold text-[var(--text)]">
                  {statusFilter ? `No ${statusFilter} trips` : 'No trips yet'}
                </p>
                <p className="text-sm text-[var(--text-muted)] mb-6 max-w-sm mx-auto">
                  {statusFilter ? 'Try a different status filter' : 'Your adventure starts here. Create your first trip and start exploring the world!'}
                </p>
                {!statusFilter && <Button icon={Plus} onClick={() => setModal(true)}>Create Your First Trip</Button>}
              </GlassCard>
            ) : (
              <div className="space-y-5">
                <AnimatePresence>
                  {trips.map((trip, i) => {
                    const isExpanded = expandedId === trip._id;
                    const statusCfg = STATUS_CONFIG[trip.status] || STATUS_CONFIG.planning;
                    const StatusIcon = statusCfg.icon;
                    const budget = getTripBudgetAmount(trip);
                    const spent = getTripSpentAmount(trip);
                    const destination = [trip.destination?.city, trip.destination?.country].filter(Boolean).join(', ');
                    const daysLeft = trip.status === 'upcoming' ? getDaysLeft(trip.startDate) : null;
                    const duration = trip.startDate && trip.endDate
                      ? Math.ceil((new Date(trip.endDate) - new Date(trip.startDate)) / 86400000) + 1
                      : null;

                    return (
                      <motion.div
                        key={trip._id}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -40 }}
                        transition={{ delay: i * 0.04 }}
                        className="bg-[var(--card)] backdrop-blur-xl border border-[var(--glass-border)] rounded-2xl overflow-hidden shadow-[var(--shadow-card)] hover:shadow-lg transition-all group/card"
                      >
                        {/* Destination Image Banner */}
                        {destination && (
                          <div className="relative h-32 overflow-hidden">
                            <img
                              src={getDestinationImage(trip.destination?.city, trip.destination?.country)}
                              alt={destination}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-105"
                              loading="lazy"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[var(--card)] via-[var(--card)]/60 to-transparent" />
                            <div className="absolute bottom-3 left-5 flex items-center gap-2">
                              <MapPin size={14} className="text-[var(--primary)]" />
                              <span className="text-sm font-semibold text-[var(--text)] drop-shadow-lg">{destination}</span>
                            </div>
                            <div className="absolute top-3 right-3">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full border backdrop-blur-sm ${statusCfg.color}`}>
                                <StatusIcon size={12} />
                                {statusCfg.label}
                              </span>
                            </div>
                            {daysLeft && (
                              <div className="absolute top-3 left-5">
                                <span className="text-xs font-bold text-amber-300 bg-amber-900/60 backdrop-blur-sm px-2.5 py-1 rounded-full">
                                  {daysLeft}
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Trip Header */}
                        <button
                          onClick={() => setExpandedId(isExpanded ? null : trip._id)}
                          className="w-full flex items-center gap-4 p-5 text-left hover:bg-[var(--glass-bg)]/50 transition-colors"
                        >
                          {!destination && <div className={`w-3 h-3 rounded-full shrink-0 ${statusCfg.dot} ring-4 ring-current/10`} />}

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                              <h3 className="font-semibold text-lg text-[var(--text)] truncate">{trip.title}</h3>
                              {!destination && (
                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold rounded-full border ${statusCfg.color}`}>
                                  <StatusIcon size={12} />
                                  {statusCfg.label}
                                </span>
                              )}
                              {!destination && daysLeft && (
                                <span className="text-xs font-medium text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full">
                                  {daysLeft}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-4 text-sm text-[var(--text-secondary)] flex-wrap">
                              <span className="flex items-center gap-1">
                                <CalendarDays size={14} />
                                {formatDate(trip.startDate)} — {formatDate(trip.endDate)}
                                {duration && <span className="text-[var(--text-muted)]">({duration}d)</span>}
                              </span>
                              {budget > 0 && (
                                <span className="flex items-center gap-1">
                                  <IndianRupee size={14} />
                                  ₹{spent.toLocaleString('en-IN')} / ₹{budget.toLocaleString('en-IN')}
                                </span>
                              )}
                              {trip.items?.length > 0 && (
                                <span className="text-[var(--text-muted)]">
                                  {trip.items.length} item{trip.items.length !== 1 ? 's' : ''}
                                </span>
                              )}
                            </div>

                            {budget > 0 && (
                              <div className="mt-2 h-1.5 rounded-full bg-[var(--glass-bg)] overflow-hidden max-w-xs">
                                <div
                                  className="h-full rounded-full transition-all duration-700"
                                  style={{
                                    width: `${Math.min((spent / budget) * 100, 100)}%`,
                                    background: spent / budget > 0.9 ? 'var(--t-danger)' : spent / budget > 0.7 ? 'var(--t-warning)' : 'var(--primary)',
                                  }}
                                />
                              </div>
                            )}
                          </div>

                          <motion.div animate={{ rotate: isExpanded ? 90 : 0 }} transition={{ duration: 0.2 }}>
                            <ChevronRight size={20} className="text-[var(--text-muted)]" />
                          </motion.div>
                        </button>

                    {/* Expanded body */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: 'easeInOut' }}
                          className="overflow-hidden"
                        >
                          <div className="px-5 pb-5 pt-0 border-t border-[var(--glass-border)] space-y-5">

                            {/* Status Management */}
                            <div className="pt-4">
                              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">Change Status</p>
                              <div className="flex flex-wrap gap-2">
                                {getNextStatuses(trip.status).map(s => {
                                  const cfg = STATUS_CONFIG[s];
                                  const SIcon = cfg.icon;
                                  return (
                                    <motion.button
                                      key={s}
                                      whileHover={{ scale: 1.05 }}
                                      whileTap={{ scale: 0.95 }}
                                      disabled={updatingStatus === trip._id}
                                      onClick={() => handleStatusUpdate(trip._id, s)}
                                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border transition-all hover:shadow-md disabled:opacity-50 ${cfg.color}`}
                                    >
                                      {updatingStatus === trip._id ? <Loader size={12} className="animate-spin" /> : <SIcon size={12} />}
                                      Mark as {cfg.label}
                                    </motion.button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Budget Detail */}
                            {budget > 0 && (
                              <div>
                                <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">Budget</p>
                                <BudgetMeter spent={spent} total={budget} label="Trip Budget" currency="₹" />
                                {trip.budget?.categories && (
                                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-3">
                                    {EXPENSE_CATEGORIES.map(cat => {
                                      const amount = trip.budget.categories[cat.value] || 0;
                                      const CatIcon = cat.icon;
                                      return (
                                        <div key={cat.value} className="p-2 rounded-lg bg-[var(--glass-bg)] text-center">
                                          <CatIcon size={14} className="mx-auto text-[var(--text-muted)] mb-1" />
                                          <p className="text-[10px] text-[var(--text-muted)]">{cat.label}</p>
                                          <p className="text-xs font-semibold text-[var(--text)]">₹{amount.toLocaleString('en-IN')}</p>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Trip Items */}
                            {trip.items?.length > 0 && (
                              <div>
                                <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
                                  Items & Expenses ({trip.items.length})
                                </p>
                                <div className="grid sm:grid-cols-2 gap-3">
                                  {trip.items.map((item) => {
                                    const ItemIcon = ITEM_ICONS[item.type] || ITEM_ICONS.other;
                                    const itemCost = item.cost?.amount || 0;
                                    return (
                                      <motion.div
                                        key={item._id}
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        className="group relative flex items-start gap-3 p-4 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] hover:border-[var(--primary)]/30 transition-all"
                                      >
                                        <div className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${item.completed ? 'bg-emerald-500/15' : 'bg-[var(--primary)]/10'}`}>
                                          <ItemIcon size={18} className={item.completed ? 'text-emerald-400' : 'text-[var(--primary)]'} />
                                        </div>

                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-2 mb-0.5">
                                            <p className="text-sm font-semibold text-[var(--text)] truncate">
                                              {item.title || item.name}
                                            </p>
                                            {item.completed && (
                                              <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                                            )}
                                          </div>
                                          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                                            <span className="capitalize px-1.5 py-0.5 rounded bg-[var(--glass-bg)] border border-[var(--glass-border)]">
                                              {item.type}
                                            </span>
                                            {item.date && (
                                              <span>{new Date(item.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}</span>
                                            )}
                                          </div>
                                          {(item.notes || item.description) && (
                                            <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                                              {item.notes || item.description}
                                            </p>
                                          )}
                                        </div>

                                        {itemCost > 0 && (
                                          <div className="shrink-0 text-right">
                                            <p className="text-sm font-bold text-[var(--primary)]">₹{itemCost.toLocaleString('en-IN')}</p>
                                          </div>
                                        )}

                                        <button
                                          onClick={() => handleDeleteItem(trip._id, item._id)}
                                          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-red-500/20 text-[var(--text-muted)] hover:text-red-400 transition-all"
                                          title="Remove item"
                                        >
                                          <X size={14} />
                                        </button>
                                      </motion.div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {trip.items?.length === 0 && (
                              <div className="text-center py-6 text-[var(--text-muted)]">
                                <AlertCircle size={24} className="mx-auto mb-2" />
                                <p className="text-sm">No items or expenses yet</p>
                              </div>
                            )}

                            {/* AI Suggestions */}
                            {aiSuggestions[trip._id] && (
                              <div>
                                <div className="flex items-center justify-between mb-3">
                                  <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                                    <Sparkles size={12} className="text-[var(--primary)]" /> AI Suggestions
                                  </p>
                                  <button onClick={() => setAiSuggestions(prev => { const n = { ...prev }; delete n[trip._id]; return n; })} className="text-[var(--text-muted)] hover:text-[var(--text)]">
                                    <X size={14} />
                                  </button>
                                </div>
                                <div className="grid sm:grid-cols-2 gap-3">
                                  {(aiSuggestions[trip._id]?.suggestions || []).map((s, j) => (
                                    <div key={j} className="p-3 rounded-xl bg-gradient-to-br from-[var(--primary)]/5 to-[var(--primary)]/10 border border-[var(--primary)]/20">
                                      <p className="text-sm font-semibold text-[var(--text)] mb-1">{s.name}</p>
                                      <p className="text-xs text-[var(--text-secondary)] mb-2">{s.description}</p>
                                      <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                                        <span className="capitalize">{s.type}</span>
                                        {s.estimatedCost > 0 && <span className="text-[var(--primary)] font-medium">₹{s.estimatedCost.toLocaleString('en-IN')}</span>}
                                        {s.bestTime && <span>{s.bestTime}</span>}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                                {aiSuggestions[trip._id]?.raw && (
                                  <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap mt-2">{aiSuggestions[trip._id].raw}</p>
                                )}
                              </div>
                            )}

                            {/* Action buttons */}
                            <div className="flex flex-wrap gap-3 pt-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                icon={Receipt}
                                onClick={() => { setExpenseModal(trip._id); setExpense(EMPTY_EXPENSE); }}
                              >
                                Add Expense
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                icon={aiLoading[trip._id] ? Loader : BrainCircuit}
                                disabled={aiLoading[trip._id]}
                                onClick={() => handleGetSuggestions(trip)}
                              >
                                {aiLoading[trip._id] ? 'Thinking…' : 'AI Suggestions'}
                              </Button>
                              <div className="flex-1" />
                              <Button
                                variant="danger"
                                size="sm"
                                icon={deletingId === trip._id ? Loader : Trash2}
                                disabled={deletingId === trip._id}
                                onClick={() => handleDelete(trip._id)}
                              >
                                {deletingId === trip._id ? 'Deleting…' : 'Delete'}
                              </Button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
          </div>
          {/* END LEFT COLUMN */}

          {/* ===== RIGHT SIDEBAR ===== */}
          <aside className="space-y-6 hidden lg:block">

            {/* Quick Stats Cards */}
            <GlassCard className="space-y-4" hover={false}>
              <h3 className="text-sm font-bold text-[var(--text)] uppercase tracking-wider flex items-center gap-2">
                <TrendingUp size={14} className="text-[var(--primary)]" />
                Quick Stats
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Upcoming', value: upcomingTrips.length, icon: Plane, color: 'text-amber-400', bg: 'bg-amber-500/10' },
                  { label: 'Ongoing', value: ongoingTrips.length, icon: TrendingUp, color: 'text-green-400', bg: 'bg-green-500/10' },
                  { label: 'Completed', value: completedTrips.length, icon: CheckCircle2, color: 'text-purple-400', bg: 'bg-purple-500/10' },
                  { label: 'Countries', value: destinations, icon: Globe, color: 'text-blue-400', bg: 'bg-blue-500/10' },
                ].map(stat => {
                  const SIcon = stat.icon;
                  return (
                    <div key={stat.label} className="p-3 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)]">
                      <div className={`w-8 h-8 rounded-lg ${stat.bg} flex items-center justify-center mb-2`}>
                        <SIcon size={16} className={stat.color} />
                      </div>
                      <p className="text-xl font-bold text-[var(--text)]">{stat.value}</p>
                      <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">{stat.label}</p>
                    </div>
                  );
                })}
              </div>
            </GlassCard>

            {/* Next Trip Highlight */}
            {nextTrip && (
              <GlassCard className="overflow-hidden p-0" hover={false}>
                <div className="relative h-28">
                  <img
                    src={getDestinationImage(nextTrip.destination?.city, nextTrip.destination?.country)}
                    alt="Next trip"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--card)] to-transparent" />
                  <div className="absolute bottom-2 left-3 right-3">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--primary)] font-bold">Next Adventure</p>
                    <p className="text-sm font-bold text-[var(--text)] truncate">{nextTrip.title}</p>
                  </div>
                </div>
                <div className="p-4 space-y-2">
                  {nextTrip.destination?.city && (
                    <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                      <MapPin size={12} className="text-[var(--primary)]" />
                      {[nextTrip.destination.city, nextTrip.destination.country].filter(Boolean).join(', ')}
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <CalendarDays size={12} />
                    {formatDate(nextTrip.startDate)} — {formatDate(nextTrip.endDate)}
                  </div>
                  {getDaysLeft(nextTrip.startDate) && (
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full flex items-center gap-1">
                        <Clock size={10} /> {getDaysLeft(nextTrip.startDate)}
                      </span>
                    </div>
                  )}
                </div>
              </GlassCard>
            )}

            {/* Budget Summary Sidebar */}
            {totalBudget > 0 && (
              <GlassCard className="space-y-4" hover={false}>
                <h3 className="text-sm font-bold text-[var(--text)] uppercase tracking-wider flex items-center gap-2">
                  <Wallet size={14} className="text-[var(--primary)]" />
                  Budget Summary
                </h3>
                <BudgetMeter spent={totalSpent} total={totalBudget} label="Total" currency="₹" />
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-[var(--text-muted)]">Budget</span>
                    <span className="font-semibold text-[var(--primary)]">₹{totalBudget.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-[var(--text-muted)]">Spent</span>
                    <span className="font-semibold text-red-400">₹{totalSpent.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="h-px bg-[var(--glass-border)]" />
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-[var(--text-muted)]">Remaining</span>
                    <span className={`font-bold ${totalBudget - totalSpent >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      ₹{Math.abs(totalBudget - totalSpent).toLocaleString('en-IN')}
                      {totalBudget - totalSpent < 0 && ' over'}
                    </span>
                  </div>
                </div>
              </GlassCard>
            )}

            {/* Inspiration Quote */}
            <GlassCard className="relative overflow-hidden" hover={false}>
              <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-bl from-[var(--primary)]/10 to-transparent rounded-bl-full" />
              <Sparkles size={16} className="text-[var(--primary)] mb-3" />
              <p className="text-sm italic text-[var(--text-secondary)] leading-relaxed">"{quote.text}"</p>
              <p className="text-xs text-[var(--text-muted)] mt-2 font-medium">— {quote.author}</p>
            </GlassCard>

            {/* Quick Action */}
            <Button icon={Plus} onClick={() => setModal(true)} className="w-full justify-center">
              Plan New Trip
            </Button>
          </aside>
        </div>
        {/* END GRID */}

      </div>

      {/* Create Trip Modal */}
      <Modal isOpen={modal} onClose={() => { setModal(false); setFormErrors({}); }} title="Create New Trip" size="md">
        <form onSubmit={handleCreate} className="space-y-4" noValidate>
          <InputField
            label="Trip Title"
            placeholder="e.g. Summer in Rajasthan"
            value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            error={formErrors.title}
            required
          />
          <div className="grid grid-cols-2 gap-4">
            <InputField label="City" icon={MapPin} placeholder="Jaipur" value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} />
            <InputField label="Country" placeholder="India" value={form.country} onChange={e => setForm(f => ({ ...f, country: e.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="Start Date"
              type="date"
              value={form.startDate}
              onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))}
              error={formErrors.startDate}
              required
            />
            <InputField
              label="End Date"
              type="date"
              value={form.endDate}
              onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))}
              error={formErrors.endDate}
              min={form.startDate || undefined}
              required
            />
          </div>
          <InputField
            label="Budget (₹ INR)"
            icon={IndianRupee}
            type="number"
            min="0"
            placeholder="50000"
            value={form.budget}
            onChange={e => setForm(f => ({ ...f, budget: e.target.value }))}
            error={formErrors.budget}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" type="button" onClick={() => { setModal(false); setFormErrors({}); }}>Cancel</Button>
            <Button type="submit" loading={creating}>Create Trip</Button>
          </div>
        </form>
      </Modal>

      {/* Expense Modal */}
      <Modal isOpen={!!expenseModal} onClose={() => { setExpenseModal(null); }} title="Add Expense" size="sm">
        <form onSubmit={handleAddExpense} className="space-y-4" noValidate>
          <InputField
            label="Description"
            placeholder="e.g. Hotel booking, lunch"
            value={expense.title}
            onChange={e => setExpense(p => ({ ...p, title: e.target.value }))}
            required
          />
          <InputField
            label="Amount (₹)"
            icon={IndianRupee}
            type="number"
            min="0"
            placeholder="500"
            value={expense.amount}
            onChange={e => setExpense(p => ({ ...p, amount: e.target.value }))}
            required
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[var(--text-secondary)]">Category</label>
            <div className="grid grid-cols-3 gap-2">
              {EXPENSE_CATEGORIES.map(cat => {
                const CatIcon = cat.icon;
                const active = expense.category === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setExpense(p => ({ ...p, category: cat.value }))}
                    className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border text-xs font-medium transition-all
                      ${active
                        ? 'bg-[var(--primary)]/10 border-[var(--primary)] text-[var(--primary)] shadow-sm'
                        : 'bg-[var(--glass-bg)] border-[var(--glass-border)] text-[var(--text-muted)] hover:border-[var(--primary)]/40'}
                    `}
                  >
                    <CatIcon size={16} />
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
          <InputField
            label="Notes (optional)"
            placeholder="Any details…"
            value={expense.notes}
            onChange={e => setExpense(p => ({ ...p, notes: e.target.value }))}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" type="button" onClick={() => setExpenseModal(null)}>Cancel</Button>
            <Button type="submit" loading={addingExpense} icon={Receipt}>Add Expense</Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
};

export default MyTrips;
