import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, Camera, Sparkles, MapPin, Star,
  Calendar, Compass, Clock3, Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { artifactAPI, tripAPI } from '../services/api';
import { handleApiResponse } from '../utils/apiHelpers';
import { fadeUpInView, cardHoverLift, btnScale, fadeUpDelayed } from '../utils/motion';
import PageTransition from '../components/layout/PageTransition';
import { GlassCard } from '../components/ui';
import TripPlannerForm from '../components/trip/TripPlannerForm';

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
        <div className="relative z-10 max-w-7xl mx-auto px-6 pb-8 w-full">
          <motion.div {...fadeUpInView()}>
            <p className="text-sm text-[var(--text-muted)]">Planner Dashboard</p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mt-1">
              Welcome back, {firstName}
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
                          <img
                            src={a.imageUrl || a.images?.[0]?.thumbnailUrl || a.images?.[0]?.url || 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400&q=75'}
                            alt={a.title}
                            className="w-full h-36 object-cover"
                          />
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
                <GlassCard className="p-5" animate={false}>
                  <h3 className="text-base font-bold text-[var(--text)] mb-3">Planning Tips</h3>
                  <div className="space-y-3 text-sm text-[var(--text-secondary)]">
                    <p className="flex items-start gap-2"><Clock3 size={15} className="mt-0.5 text-[var(--primary)]" /> Start with must-see places, then fit nearby activities.</p>
                    <p className="flex items-start gap-2"><Wallet size={15} className="mt-0.5 text-[var(--primary)]" /> Keep 15–20% budget buffer for local transport and surprises.</p>
                    <p className="flex items-start gap-2"><Sparkles size={15} className="mt-0.5 text-[var(--primary)]" /> Use AI itinerary to generate day-wise structure quickly.</p>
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
                <GlassCard className="text-center py-8 px-5" animate={false} glow>
                  <Camera size={28} className="mx-auto mb-2 text-[var(--primary)]" />
                  <p className="font-semibold text-[var(--text)]">Try Visual Search</p>
                  <p className="text-xs text-[var(--text-muted)] mt-1 mb-4">Upload an image and discover related artifacts instantly.</p>
                  <Link to="/visual-search">
                    <motion.button
                      {...btnScale}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] rounded-xl"
                    >
                      Open Visual Search <Camera size={14} />
                    </motion.button>
                  </Link>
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
