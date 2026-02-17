import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, Camera, MapPin, Globe, Sparkles, Shield,
  Calendar, Star, Users, TrendingUp, Mountain,
} from 'lucide-react';
import {
  slideLeft, scaleUpSoft, floatLoop, scrollBounce,
  fadeUpInView, cardHoverLift, btnScale,
} from '../utils/motion';
import PageTransition from '../components/layout/PageTransition';
import { GlassCard } from '../components/ui';

/* ── Static data ─────────────────────────────────────── */
const FEATURES = [
  {
    icon: Sparkles,
    title: 'AI Trip Planning',
    desc: 'Get smart itineraries tailored to your interests, budget, and travel style.',
  },
  {
    icon: Camera,
    title: 'Visual Search',
    desc: 'Snap a photo of any artifact — our AI identifies it and suggests related sites.',
  },
  {
    icon: Calendar,
    title: 'Trip Management',
    desc: 'Organize your trips with budget tracking, day-by-day itineraries, and sharing.',
  },
  {
    icon: Globe,
    title: 'Cultural Discovery',
    desc: 'Explore thousands of artifacts, museums, and heritage sites worldwide.',
  },
  {
    icon: Shield,
    title: 'Budget Aware',
    desc: 'Set your budget and get recommendations that respect your wallet.',
  },
  {
    icon: Users,
    title: 'Collaborative',
    desc: 'Share trips with friends, co-plan, and keep everyone in the loop.',
  },
];

const DESTINATIONS = [
  { city: 'Rome',   country: 'Italy',  img: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600&q=75', artifacts: 142 },
  { city: 'Cairo',  country: 'Egypt',  img: 'https://images.unsplash.com/photo-1572252009286-268acec5ca0a?w=600&q=75', artifacts: 98  },
  { city: 'Kyoto',  country: 'Japan',  img: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&q=75', artifacts: 76  },
  { city: 'Athens', country: 'Greece', img: 'https://images.unsplash.com/photo-1555993539-1732b0258235?w=600&q=75', artifacts: 115 },
];

const STATS = [
  { value: '10k+', label: 'Artifacts', icon: Star },
  { value: '50+',  label: 'Countries', icon: Globe },
  { value: '2k+',  label: 'Travellers', icon: Users },
  { value: '500+', label: 'Museums',   icon: MapPin },
];

const TESTIMONIALS = [
  { name: 'Sarah M.', role: 'Solo Traveller', text: 'Tripee completely changed how I plan my trips. The AI suggestions were spot on!', rating: 5 },
  { name: 'James K.', role: 'History Buff',   text: 'The visual search feature is incredible. I scanned a sculpture and got its full history.',   rating: 5 },
  { name: 'Priya R.', role: 'Budget Traveller', text: 'Finally a travel app that actually respects my budget. Saved me hundreds on my Europe trip.', rating: 5 },
];

const Landing = () => {
  return (
    <PageTransition className="pt-0">
      {/* ──────────── Hero ──────────── */}
      <section className="relative min-h-screen flex items-center overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1564507592333-c60657eea523?q=80&w=2000&auto=format&fit=crop"
            alt=""
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--background)]/95 via-[var(--background)]/80 to-[var(--background)]/40" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 py-32 grid lg:grid-cols-2 gap-12 items-center w-full">
          {/* Left: headline */}
          <motion.div {...slideLeft}>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 mb-6 rounded-full bg-[var(--primary)]/10 border border-[var(--primary)]/20 text-sm font-medium text-[var(--primary)]">
              <Sparkles size={16} /> AI-Powered Travel Platform
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.1] mb-6 text-[var(--text)]">
              Discover Culture.{' '}
              <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">
                Plan Smarter.
              </span>
            </h1>

            <p className="text-lg text-[var(--text-secondary)] max-w-lg mb-8">
              Explore thousands of cultural artifacts, plan budget-aware trips with AI, and discover the world's heritage — all in one place.
            </p>

            <div className="flex flex-wrap gap-4">
              <Link to="/register">
                <motion.button {...btnScale}
                  className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-dark)] rounded-2xl shadow-[var(--shadow-glow)] transition-all">
                  Get Started Free <ArrowRight size={18} />
                </motion.button>
              </Link>
              <Link to="/explore">
                <motion.button {...btnScale}
                  className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold text-[var(--text)] bg-[var(--glass-bg-strong)] hover:bg-[var(--glass-bg)] backdrop-blur-sm border border-[var(--glass-border)] rounded-2xl transition-all">
                  Browse Artifacts
                </motion.button>
              </Link>
            </div>

            {/* Mini stats under CTA */}
            <div className="flex gap-6 mt-10">
              {STATS.slice(0, 3).map((s) => (
                <div key={s.label} className="text-center">
                  <p className="text-xl font-bold text-[var(--text)]">{s.value}</p>
                  <p className="text-xs text-[var(--text-muted)]">{s.label}</p>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right: floating card */}
          <motion.div {...scaleUpSoft} className="hidden lg:block">
            <motion.div {...floatLoop}>
              <GlassCard className="max-w-sm ml-auto overflow-hidden" hover={false} animate={false}>
                <img
                  src="https://images.unsplash.com/photo-1564507592333-c60657eea523?q=80&w=600&auto=format&fit=crop"
                  alt="Taj Mahal"
                  className="w-full h-56 object-cover rounded-xl mb-4"
                />
                <h3 className="text-lg font-bold text-[var(--text)]">Taj Mahal</h3>
                <p className="text-sm text-[var(--text-secondary)]">Agra, India — 17th Century</p>
                <div className="flex items-center gap-1 mt-2 text-amber-400 text-sm">
                  <Star size={14} className="fill-amber-400" /> 4.9
                  <span className="text-[var(--text-muted)] ml-1">(2.4k reviews)</span>
                </div>
              </GlassCard>
            </motion.div>
          </motion.div>
        </div>

        {/* Scroll indicator */}
        <motion.div
          {...scrollBounce}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 w-6 h-10 border-2 border-[var(--glass-border)] rounded-full flex justify-center pt-2"
        >
          <div className="w-1.5 h-3 bg-[var(--primary)] rounded-full" />
        </motion.div>
      </section>

      {/* ──────────── Stats Bar ──────────── */}
      <section className="py-12 px-6 border-y border-[var(--glass-border)] bg-[var(--surface)]/50 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-8">
          {STATS.map((s, i) => (
            <motion.div key={s.label} {...fadeUpInView(i * 0.1)} className="text-center">
              <s.icon size={24} className="mx-auto mb-2 text-[var(--primary)]" />
              <p className="text-2xl sm:text-3xl font-bold text-[var(--text)]">{s.value}</p>
              <p className="text-sm text-[var(--text-muted)]">{s.label}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ──────────── Features ──────────── */}
      <section className="py-24 px-6">
        <div className="max-w-7xl mx-auto">
          <motion.div {...fadeUpInView()} className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mb-4">
              Everything You Need to{' '}
              <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">
                Travel Better
              </span>
            </h2>
            <p className="text-[var(--text-secondary)] max-w-lg mx-auto">
              From AI-powered planning to cultural exploration, Tripee has it all.
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((f, i) => (
              <motion.div key={f.title} {...fadeUpInView(i * 0.08)} {...cardHoverLift}>
                <GlassCard className="h-full" animate={false}>
                  <div className="w-12 h-12 rounded-2xl bg-[var(--primary)]/10 flex items-center justify-center mb-4">
                    <f.icon size={24} className="text-[var(--primary)]" />
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--text)] mb-2">{f.title}</h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{f.desc}</p>
                </GlassCard>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ──────────── Popular Destinations ──────────── */}
      <section className="py-20 px-6 bg-[var(--surface)]/30">
        <div className="max-w-7xl mx-auto">
          <motion.div {...fadeUpInView()} className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mb-3">
              Popular{' '}
              <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">
                Destinations
              </span>
            </h2>
            <p className="text-[var(--text-secondary)] max-w-md mx-auto">
              Trending cultural hotspots loved by travellers worldwide
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {DESTINATIONS.map((d, i) => (
              <motion.div key={d.city} {...fadeUpInView(i * 0.1)} {...cardHoverLift}>
                <Link to={`/explore?q=${encodeURIComponent(d.city)}`}>
                  <div className="relative h-72 rounded-2xl overflow-hidden group cursor-pointer">
                    <img src={d.img} alt={d.city} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                    <div className="absolute bottom-4 left-4 text-white">
                      <h3 className="text-xl font-bold">{d.city}</h3>
                      <p className="text-sm text-gray-300 flex items-center gap-1"><MapPin size={12} /> {d.country}</p>
                      <p className="text-xs text-gray-400 mt-1">{d.artifacts} artifacts</p>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ──────────── How it works ──────────── */}
      <section className="py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <motion.div {...fadeUpInView()} className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mb-4">
              How{' '}
              <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">
                Tripee Works
              </span>
            </h2>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              { step: '01', title: 'Create Your Trip', desc: 'Set your destination, dates, and budget. Our AI suggests a perfect itinerary.', icon: Calendar },
              { step: '02', title: 'Discover & Add', desc: 'Browse artifacts, museums, and cultural sites. Add them to your trip with a tap.', icon: Globe },
              { step: '03', title: 'Travel & Explore', desc: 'Follow your plan, snap photos for visual search, and uncover hidden gems.', icon: TrendingUp },
            ].map((s, i) => (
              <motion.div key={s.step} {...fadeUpInView(i * 0.15)} className="text-center">
                <div className="relative mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center mb-6 shadow-[var(--shadow-glow)]">
                  <s.icon size={28} className="text-white" />
                  <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-[var(--background)] border-2 border-[var(--primary)] flex items-center justify-center text-xs font-bold text-[var(--primary)]">
                    {s.step}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-[var(--text)] mb-2">{s.title}</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ──────────── Testimonials ──────────── */}
      <section className="py-20 px-6 bg-[var(--surface)]/30">
        <div className="max-w-6xl mx-auto">
          <motion.div {...fadeUpInView()} className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mb-3">
              Loved by{' '}
              <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">
                Travellers
              </span>
            </h2>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t, i) => (
              <motion.div key={t.name} {...fadeUpInView(i * 0.1)} {...cardHoverLift}>
                <GlassCard className="h-full" animate={false}>
                  <div className="flex gap-0.5 mb-4">
                    {Array.from({ length: t.rating }, (_, k) => (
                      <Star key={k} size={16} className="fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-sm text-[var(--text-secondary)] mb-4 italic leading-relaxed">"{t.text}"</p>
                  <div>
                    <p className="text-sm font-semibold text-[var(--text)]">{t.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">{t.role}</p>
                  </div>
                </GlassCard>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ──────────── CTA ──────────── */}
      <section className="py-24 px-6">
        <div className="max-w-4xl mx-auto">
          <motion.div {...fadeUpInView()}>
            <GlassCard className="text-center py-16 px-8" animate={false} glow>
              <Mountain size={40} className="mx-auto mb-4 text-[var(--primary)]" />
              <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mb-4">
                Ready to Start Your Journey?
              </h2>
              <p className="text-[var(--text-secondary)] mb-8 max-w-lg mx-auto">
                Join thousands of cultural travellers who plan smarter with Tripee. Free to get started.
              </p>
              <div className="flex flex-wrap justify-center gap-4">
                <Link to="/register">
                  <motion.button {...btnScale}
                    className="inline-flex items-center gap-2 px-8 py-4 text-sm font-bold text-white bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] hover:opacity-90 rounded-2xl shadow-[var(--shadow-glow)] transition-all">
                    Create Free Account <ArrowRight size={18} />
                  </motion.button>
                </Link>
                <Link to="/explore">
                  <motion.button {...btnScale}
                    className="inline-flex items-center gap-2 px-8 py-4 text-sm font-bold text-[var(--text)] bg-[var(--glass-bg-strong)] hover:bg-[var(--glass-bg)] backdrop-blur-sm border border-[var(--glass-border)] rounded-2xl transition-all">
                    Explore First
                  </motion.button>
                </Link>
              </div>
            </GlassCard>
          </motion.div>
        </div>
      </section>

      {/* ──────────── Footer ──────────── */}
      <footer className="py-8 px-6 border-t border-[var(--glass-border)]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-[var(--text-muted)] text-sm">
            <Mountain size={18} className="text-[var(--primary)]" />
            <span>&copy; {new Date().getFullYear()} Tripee. All rights reserved.</span>
          </div>
          <div className="flex gap-6 text-sm text-[var(--text-muted)]">
            <Link to="/explore" className="hover:text-[var(--text)] transition-colors">Explore</Link>
            <Link to="/login" className="hover:text-[var(--text)] transition-colors">Login</Link>
            <Link to="/register" className="hover:text-[var(--text)] transition-colors">Sign Up</Link>
          </div>
        </div>
      </footer>
    </PageTransition>
  );
};

export default Landing;
