import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, Camera, Sparkles, MapPin, Star,
  Calendar, Compass, Clock3, Wallet, Globe,
  Plane, Heart, TrendingUp, Award,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { artifactAPI, tripAPI } from '../services/api';
import { handleApiResponse } from '../utils/apiHelpers';
import { fadeUpInView, cardHoverLift, btnScale, fadeUpDelayed } from '../utils/motion';
import PageTransition from '../components/layout/PageTransition';
import { GlassCard, FloatingDecorations } from '../components/ui';
import TripPlannerForm from '../components/trip/TripPlannerForm';

const TRAVEL_TIPS = [
  { emoji: '🕐', tip: 'Visit popular monuments early morning for fewer crowds.' },
  { emoji: '📱', tip: 'Download offline maps — they are lifesavers in remote areas.' },
  { emoji: '🍜', tip: 'Eat where locals eat — best food, best prices.' },
  { emoji: '📸', tip: 'Golden hour (sunrise/sunset) gives the best travel photos.' },
  { emoji: '💰', tip: 'Keep 15–20% budget buffer for surprises and local gems.' },
];

const QUICK_ACTIONS = [
  { icon: Compass, label: 'Explore Artifacts', to: '/explore' },
  { icon: Camera, label: 'Visual Search', to: '/visual-search' },
  { icon: MapPin, label: 'Places', to: '/places' },
];

const Home = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [highlights, setHighlights] = useState([]);
  const [recentTrips, setRecentTrips] = useState([]);

  const loadHighlights = useCallback(async () => {
    try {
      const res = await artifactAPI.getAll({ limit: 4, sortBy: 'averageRating', order: 'desc' });
      const data = handleApiResponse(res);
      setHighlights(data?.artifacts || []);
    } catch {}
  }, []);

  const loadTrips = useCallback(async () => {
    try {
      const res = await tripAPI.getAll({ limit: 4 });
      const data = handleApiResponse(res);
      setRecentTrips(data?.trips || []);
    } catch {}
  }, []);

  useEffect(() => {
    loadHighlights();
    loadTrips();
  }, [loadHighlights, loadTrips]);

  const firstName = user?.name?.split(' ')[0] || 'Traveller';

  return (
    <PageTransition>
      <section className="relative -mt-20 h-80 flex items-end overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1524492412937-b28074a5d7da?q=80&w=2000&auto=format&fit=crop"
          alt="Taj Mahal"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/55 to-transparent" />
        <FloatingDecorations variant="default" />

        {/* Passport stamp decoration */}
        <div className="absolute top-28 right-8 opacity-10 -rotate-12 pointer-events-none hidden lg:block">
          <div className="w-24 h-24 rounded-full border-4 border-dashed border-[var(--text)] flex items-center justify-center">
            <div className="text-center">
              <p className="text-[10px] font-bold text-[var(--text)] uppercase">Dashboard</p>
              <p className="text-[8px] text-[var(--text)]">✈️ Tripee</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 pb-8 w-full">
          <motion.div {...fadeUpInView()}>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--primary)]/10 border border-[var(--primary)]/20 text-[var(--primary)] text-sm font-medium mb-2">
              <Compass size={14} /> Planner Dashboard
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mt-1">
              Welcome back, {firstName} <motion.span animate={{ rotate: [0, 14, -8, 14, 0] }} transition={{ repeat: Infinity, duration: 2.5 }} className="inline-block">👋</motion.span>
            </h1>
            <p className="text-[var(--text-secondary)] mt-1">
              Build a smarter cultural itinerary with AI suggestions and curated highlights.
            </p>
          </motion.div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <motion.div {...fadeUpInView()}>
              <GlassCard className="p-6 sm:p-8" glow animate={false}>
                <div className="flex items-center gap-2 mb-4 text-[var(--primary)] text-sm font-semibold">
                  <Sparkles size={16} /> Plan a New Trip
                </div>
                <TripPlannerForm />
              </GlassCard>
            </motion.div>

            <motion.div {...fadeUpInView(0.08)}>
              <GlassCard className="p-5" animate={false}>
                <div className="flex items-end justify-between mb-4">
                  <div>
                    <h2 className="text-xl font-bold text-[var(--text)]">Recent Trips</h2>
                    <p className="text-sm text-[var(--text-muted)]">Continue planning from your latest itineraries</p>
                  </div>
                  <Link to="/my-trips" className="text-sm font-medium text-[var(--primary)] hover:underline flex items-center gap-1">
                    View all <ArrowRight size={14} />
                  </Link>
                </div>

                {recentTrips.length === 0 ? (
                  <div className="py-10 text-center border border-dashed border-[var(--glass-border)] rounded-2xl">
                    <Calendar size={30} className="mx-auto mb-2 text-[var(--text-muted)]" />
                    <p className="text-[var(--text-secondary)]">No trips yet. Start with the planner above.</p>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    {recentTrips.map((trip, i) => (
                      <motion.button
                        key={trip._id}
                        {...fadeUpDelayed(i, 0.08)}
                        {...cardHoverLift}
                        onClick={() => navigate('/my-trips')}
                        className="text-left rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-bg)] p-4"
                      >
                        <h3 className="font-semibold text-[var(--text)] line-clamp-1">{trip.title}</h3>
                        <p className="text-xs text-[var(--text-muted)] mt-1 flex items-center gap-1">
                          <MapPin size={12} className="text-[var(--primary)]" />
                          {trip.destination?.city || 'Unknown'}{trip.destination?.country ? `, ${trip.destination.country}` : ''}
                        </p>
                        <div className="mt-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
                          <span>
                            {trip.startDate ? new Date(trip.startDate).toLocaleDateString() : 'No dates'}
                          </span>
                          <span className="capitalize">{trip.status || 'planning'}</span>
                        </div>
                      </motion.button>
                    ))}
                  </div>
                )}
              </GlassCard>
            </motion.div>

            {highlights.length > 0 && (
              <motion.div {...fadeUpInView(0.12)}>
                <GlassCard className="p-5" animate={false}>
                  <div className="flex items-end justify-between mb-4">
                    <div>
                      <h2 className="text-xl font-bold text-[var(--text)]">Cultural Highlights</h2>
                      <p className="text-sm text-[var(--text-muted)]">Top-rated artifacts for your next plan</p>
                    </div>
                    <Link to="/explore" className="text-sm font-medium text-[var(--primary)] hover:underline flex items-center gap-1">
                      Explore <ArrowRight size={14} />
                    </Link>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    {highlights.map((a, i) => (
                      <motion.div key={a._id} {...fadeUpDelayed(i, 0.08)} {...cardHoverLift}>
                        <div className="rounded-2xl border border-[var(--glass-border)] overflow-hidden bg-[var(--glass-bg)]">
                          {(a.imageUrl || a.images?.[0]?.thumbnailUrl || a.images?.[0]?.url) ? (
                            <img
                              src={a.imageUrl || a.images?.[0]?.thumbnailUrl || a.images?.[0]?.url}
                              alt={a.title}
                              className="w-full h-36 object-cover"
                              onError={(e) => { e.currentTarget.style.display = 'none'; }}
                            />
                          ) : (
                            <div className="w-full h-36 bg-gradient-to-br from-[var(--primary)]/20 via-[var(--surface)] to-[var(--accent)]/20 flex items-center justify-center">
                              <div className="text-center px-4">
                                <Sparkles size={20} className="mx-auto mb-1 text-[var(--primary)]" />
                                <span className="text-xs text-[var(--text-muted)] line-clamp-1">{a.title}</span>
                              </div>
                            </div>
                          )}
                          <div className="p-3">
                            <h3 className="font-semibold text-[var(--text)] line-clamp-1">{a.title}</h3>
                            <p className="text-xs text-[var(--text-muted)] mt-1 flex items-center gap-1">
                              <MapPin size={12} className="text-[var(--primary)]" />
                              {a.place?.name || a.originCountry || 'Unknown'}
                            </p>
                            {a.averageRating > 0 && (
                              <div className="mt-2 flex items-center gap-1 text-amber-400 text-sm font-medium">
                                <Star size={13} className="fill-amber-400" /> {Number(a.averageRating).toFixed(1)}
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </GlassCard>
              </motion.div>
            )}
          </div>

          <div className="lg:col-span-4 space-y-6">
            <div className="lg:sticky lg:top-24 space-y-6">
              <motion.div {...fadeUpInView(0.06)}>
                <GlassCard className="p-5" animate={false}>
                  <h3 className="text-base font-bold text-[var(--text)] mb-4">Quick Actions</h3>
                  <div className="space-y-2.5">
                    {QUICK_ACTIONS.map((action) => (
                      <Link key={action.label} to={action.to} className="block">
                        <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] px-3.5 py-3 flex items-center justify-between hover:border-[var(--primary)]/40 transition-all">
                          <div className="flex items-center gap-2.5">
                            <action.icon size={16} className="text-[var(--primary)]" />
                            <span className="text-sm font-medium text-[var(--text)]">{action.label}</span>
                          </div>
                          <ArrowRight size={14} className="text-[var(--text-muted)]" />
                        </div>
                      </Link>
                    ))}
                  </div>
                </GlassCard>
              </motion.div>

              <motion.div {...fadeUpInView(0.12)}>
                <GlassCard className="p-5 relative overflow-hidden" animate={false}>
                  <div className="absolute -top-4 -right-3 text-6xl opacity-10">💡</div>
                  <h3 className="text-base font-bold text-[var(--text)] mb-4 flex items-center gap-2">
                    <span className="text-lg">📝</span> Planning Tips
                  </h3>
                  <div className="space-y-3 text-sm text-[var(--text-secondary)]">
                    {TRAVEL_TIPS.map((t, i) => (
                      <motion.p key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 * i }} className="flex items-start gap-2">
                        <span className="text-base">{t.emoji}</span> {t.tip}
                      </motion.p>
                    ))}
                  </div>
                </GlassCard>
              </motion.div>

              <motion.div {...fadeUpInView(0.16)}>
                <GlassCard className="p-0 overflow-hidden" animate={false}>
                  <img
                    src="https://images.unsplash.com/photo-1572715376701-98568319fd0b?q=80&w=1200&auto=format&fit=crop"
                    alt="Travel inspiration"
                    className="w-full h-52 object-cover"
                  />
                  <div className="p-4">
                    <p className="text-sm font-semibold text-[var(--text)]">Need inspiration?</p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">Browse curated destinations and build your trip block-by-block.</p>
                    <Link to="/explore" className="inline-flex items-center gap-1.5 mt-3 text-sm font-medium text-[var(--primary)] hover:underline">
                      Start exploring <ArrowRight size={14} />
                    </Link>
                  </div>
                </GlassCard>
              </motion.div>

              <motion.div {...fadeUpInView(0.2)}>
                <GlassCard className="text-center py-8 px-5 relative overflow-hidden" animate={false} glow>
                  <div className="absolute -top-6 -left-6 text-7xl opacity-10">📷</div>
                  <motion.div
                    animate={{ y: [0, -4, 0], rotate: [0, 3, -3, 0] }}
                    transition={{ repeat: Infinity, duration: 3 }}
                  >
                    <Camera size={32} className="mx-auto mb-3 text-[var(--primary)]" />
                  </motion.div>
                  <p className="font-semibold text-[var(--text)]">Try Visual Search 🔍</p>
                  <p className="text-xs text-[var(--text-muted)] mt-1 mb-4">Upload an image and discover related artifacts instantly.</p>
                  <Link to="/visual-search">
                    <motion.button
                      {...btnScale}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] rounded-xl shadow-lg"
                    >
                      Open Visual Search <Camera size={14} />
                    </motion.button>
                  </Link>
                </GlassCard>
              </motion.div>

              {/* Fun travel fact */}
              <motion.div {...fadeUpInView(0.24)}>
                <GlassCard className="relative overflow-hidden" animate={false}>
                  <div className="absolute -bottom-3 -right-3 opacity-10">
                    <Globe size={48} className="text-[var(--primary)]" />
                  </div>
                  <span className="text-2xl mb-2 block">🌍</span>
                  <p className="text-sm text-[var(--text-secondary)] italic leading-relaxed">
                    "Not all those who wander are lost."
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">— J.R.R. Tolkien</p>
                </GlassCard>
              </motion.div>
            </div>
          </div>
        </div>
      </section>
    </PageTransition>
  );
};

export default Home;
