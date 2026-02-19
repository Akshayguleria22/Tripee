import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, useMotionValue, useTransform, animate } from 'framer-motion';
import {
  ArrowRight, Camera, MapPin, Globe, Sparkles, Shield,
  Calendar, Star, Users, TrendingUp, Compass, Heart,
  Mail, Github, Linkedin, Plane, Map, Landmark,
  Binoculars, Ship, Ticket, BookOpen, Coffee, User
} from 'lucide-react';
import {
  slideLeft, scaleUpSoft, floatLoop, scrollBounce,
  fadeUpInView, cardHoverLift, btnScale,
} from '../utils/motion';
import PageTransition from '../components/layout/PageTransition';
import { GlassCard, FloatingDecorations } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { placeAPI } from '../services/api';

/* Animated counter hook */
const AnimatedCounter = ({ target, suffix = '', duration = 2 }) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });
  const count = useMotionValue(0);
  const rounded = useTransform(count, (v) => {
    if (target >= 1000) return Math.round(v).toLocaleString();
    return Math.round(v).toString();
  });

  useEffect(() => {
    if (!isInView) return;
    const controls = animate(count, typeof target === 'number' ? target : 0, {
      duration,
      ease: 'easeOut',
    });
    return controls.stop;
  }, [isInView, target, count, duration]);

  return (
    <span ref={ref}>
      <motion.span>{rounded}</motion.span>{suffix}
    </span>
  );
};

/* Fun floating passport stamp */
const PassportStamp = ({ city, top, left, rotate, delay }) => (
  <motion.div
    className="absolute hidden lg:block"
    style={{ top, left }}
    initial={{ opacity: 0, scale: 0, rotate: rotate - 20 }}
    whileInView={{ opacity: 0.12, scale: 1, rotate }}
    viewport={{ once: true }}
    transition={{ delay, duration: 0.6, type: 'spring' }}
  >
    <div className="w-24 h-24 rounded-full border-3 border-[var(--primary)] flex items-center justify-center">
      <div className="text-center">
        <p className="text-[10px] font-bold text-[var(--primary)] uppercase tracking-widest">{city}</p>
        <div className="w-8 h-px bg-[var(--primary)] mx-auto my-0.5" />
        <p className="text-[8px] text-[var(--primary)]">APPROVED</p>
      </div>
    </div>
  </motion.div>
);

/* Static data */
const FEATURES = [
  { icon: Sparkles, title: 'AI Trip Planning', desc: 'Get smart itineraries tailored to your interests, budget, and travel style.', deco: Compass, gradient: 'from-purple-500 to-indigo-600' },
  { icon: Camera, title: 'Visual Search', desc: 'Snap a photo of any artifact — our AI identifies it and suggests related sites.', deco: Binoculars, gradient: 'from-pink-500 to-rose-600' },
  { icon: Calendar, title: 'Trip Management', desc: 'Organize your trips with budget tracking, day-by-day itineraries, and sharing.', deco: Ticket, gradient: 'from-blue-500 to-cyan-600' },
  { icon: Globe, title: 'Cultural Discovery', desc: 'Explore thousands of artifacts, museums, and heritage sites worldwide.', deco: Globe, gradient: 'from-emerald-500 to-teal-600' },
  { icon: Shield, title: 'Budget Aware', desc: 'Set your budget and get recommendations that respect your wallet.', deco: Shield, gradient: 'from-amber-500 to-orange-600' },
  { icon: Users, title: 'Collaborative', desc: 'Share trips with friends, co-plan, and keep everyone in the loop.', deco: Users, gradient: 'from-violet-500 to-purple-600' },
];

const DESTINATIONS = [
  { city: 'Rome', country: 'Italy', img: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600&q=75', tag: 'Ancient History' },
  { city: 'Cairo', country: 'Egypt', img: 'https://images.unsplash.com/photo-1572252009286-268acec5ca0a?w=600&q=75', tag: 'Pyramids & Pharaohs' },
  { city: 'Kyoto', country: 'Japan', img: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&q=75', tag: 'Zen & Temples' },
  { city: 'Athens', country: 'Greece', img: 'https://images.unsplash.com/photo-1555993539-1732b0258235?w=600&q=75', tag: 'Classical Heritage' },
  { city: 'Agra', country: 'India', img: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?w=600&q=75', tag: 'Mughal Wonders' },
  { city: 'Machu Picchu', country: 'Peru', img: 'https://images.unsplash.com/photo-1587595431973-160d0d94add1?w=600&q=75', tag: 'Inca Civilization' },
];

const TESTIMONIALS = [
  { name: 'Sarah M.', role: 'History Enthusiast', avatar: 'SM', text: 'Tripee helped me discover hidden gems in Rome I never knew existed. The AI itinerary was spot-on!' },
  { name: 'Raj K.', role: 'Solo Traveller', avatar: 'RK', text: 'Visual search blew my mind — I snapped a photo of a statue and instantly got its full history.' },
  { name: 'Emma L.', role: 'Cultural Blogger', avatar: 'EL', text: 'Best trip planning tool ever. Budget tracking + cultural context = perfect combo for my travels.' },
];

const TRAVEL_TIPS = [
  { icon: Coffee, tip: 'Always try local cafés near heritage sites — they often have stories not in guidebooks.' },
  { icon: Camera, tip: 'Use Visual Search to learn about artifacts on the spot — no WiFi needed for saved results.' },
  { icon: Map, tip: 'Plan one "get lost" day per trip — the best discoveries happen by accident.' },
  { icon: BookOpen, tip: 'Read about cultural etiquette before visiting temples and sacred sites.' },
];

const STAT_ICONS = [Star, MapPin, Globe, Users];

const Landing = () => {
  const { isAuthenticated } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    placeAPI.getPublicStats()
      .then(r => setStats(r.data?.data || r.data))
      .catch(() => { });
  }, []);

  const statsDisplay = [
    { value: stats ? stats.artifacts : 0, label: 'Artifacts', icon: STAT_ICONS[0], suffix: '+' },
    { value: stats ? stats.places : 0, label: 'Places', icon: STAT_ICONS[1], suffix: '+' },
    { value: stats ? stats.countries : 0, label: 'Countries', icon: STAT_ICONS[2], suffix: '' },
    { value: stats ? stats.users : 0, label: 'Explorers', icon: STAT_ICONS[3], suffix: '+' },
  ];

  return (
    <PageTransition className="pt-0">
      {/* HERO */}
      <section className="relative min-h-screen flex items-center overflow-hidden">
        <div className="absolute inset-0">
          <img src="https://images.unsplash.com/photo-1564507592333-c60657eea523?q=80&w=2000&auto=format&fit=crop" alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--background)]/95 via-[var(--background)]/80 to-[var(--background)]/40" />
        </div>

        {/* Floating decorative elements */}
        <FloatingDecorations variant="landing" />

        {/* Passport stamps */}
        <PassportStamp city="PARIS" top="15%" left="70%" rotate={-12} delay={0.4} />
        <PassportStamp city="TOKYO" top="65%" left="82%" rotate={8} delay={0.8} />
        <PassportStamp city="ROME" top="30%" left="60%" rotate={-5} delay={1.2} />

        <div className="relative z-10 max-w-7xl mx-auto px-6 py-32 grid lg:grid-cols-2 gap-12 items-center w-full">
          <motion.div {...slideLeft}>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 mb-6 rounded-full bg-[var(--primary)]/10 border border-[var(--primary)]/20 text-sm font-medium text-[var(--primary)]">
              <Sparkles size={16} /> AI-Powered Travel Platform
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.1] mb-6 text-[var(--text)]">
              Discover Culture.{' '}
              <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">Plan Smarter.</span>
            </h1>
            <p className="text-lg text-[var(--text-secondary)] max-w-lg mb-8">
              Explore thousands of cultural artifacts, plan budget-aware trips with AI, and discover the world's heritage — all in one place.
            </p>

            {/* Animated feature pills */}
            <div className="flex flex-wrap gap-2 mb-8">
              {['AI Planning', 'Visual Search', 'Budget Tracking', 'Cultural Context'].map((tag, i) => (
                <motion.span
                  key={tag}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.6 + i * 0.1 }}
                  className="px-3 py-1 text-xs font-medium rounded-full bg-[var(--glass-bg)] border border-[var(--glass-border)] text-[var(--text-secondary)]"
                >
                  • {tag}
                </motion.span>
              ))}
            </div>

            <div className="flex flex-wrap gap-4">
              {isAuthenticated ? (
                <>
                  <Link to="/home">
                    <motion.button {...btnScale} className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-dark)] rounded-2xl shadow-[var(--shadow-glow)] transition-all">
                      Go to Dashboard <ArrowRight size={18} />
                    </motion.button>
                  </Link>
                  <Link to="/explore">
                    <motion.button {...btnScale} className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold text-[var(--text)] bg-[var(--glass-bg-strong)] hover:bg-[var(--glass-bg)] backdrop-blur-sm border border-[var(--glass-border)] rounded-2xl transition-all">
                      Browse Artifacts
                    </motion.button>
                  </Link>
                </>
              ) : (
                <>
                    <Link to="/register">
                      <motion.button {...btnScale} className="group inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-dark)] rounded-2xl shadow-[var(--shadow-glow)] transition-all">
                        Get Started Free <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                      </motion.button>
                    </Link>
                    <Link to="/explore">
                      <motion.button {...btnScale} className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold text-[var(--text)] bg-[var(--glass-bg-strong)] hover:bg-[var(--glass-bg)] backdrop-blur-sm border border-[var(--glass-border)] rounded-2xl transition-all">
                        Browse Artifacts
                      </motion.button>
                    </Link>
                </>
              )}
            </div>

            {/* Mini inline stats */}
            <div className="flex gap-6 mt-10">
              {statsDisplay.slice(0, 3).map((s) => (
                <div key={s.label} className="text-center">
                  <p className="text-xl font-bold text-[var(--text)]">
                    {stats ? <AnimatedCounter target={s.value} suffix={s.suffix} /> : '...'}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">{s.label}</p>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right side — Floating card stack */}
          <motion.div {...scaleUpSoft} className="hidden lg:block relative">
            <motion.div {...floatLoop}>
              <GlassCard className="max-w-sm ml-auto overflow-hidden" hover={false} animate={false}>
                <img src="https://images.unsplash.com/photo-1564507592333-c60657eea523?q=80&w=600&auto=format&fit=crop" alt="Taj Mahal" className="w-full h-56 object-cover rounded-xl mb-4" />
                <h3 className="text-lg font-bold text-[var(--text)]">Taj Mahal</h3>
                <p className="text-sm text-[var(--text-secondary)]">Agra, India — 17th Century</p>
                <div className="flex items-center gap-1 mt-2 text-amber-400 text-sm">
                  <Star size={14} className="fill-amber-400" /> 4.9
                  <span className="text-[var(--text-muted)] ml-1">(2.4k reviews)</span>
                </div>
              </GlassCard>
            </motion.div>

            {/* Floating mini cards */}
            <motion.div
              className="absolute -bottom-4 -left-8 z-20"
              animate={{ y: [0, -10, 0], rotate: [0, -3, 0] }}
              transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut', delay: 1 }}
            >
              <div className="bg-[var(--glass-bg-strong)] backdrop-blur-md border border-[var(--glass-border)] rounded-xl px-3 py-2 shadow-lg">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                    <MapPin size={14} className="text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[var(--text)]">245 Places</p>
                    <p className="text-[10px] text-[var(--text-muted)]">Near you</p>
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div
              className="absolute top-0 -left-12 z-20"
              animate={{ y: [0, -8, 0], rotate: [0, 3, 0] }}
              transition={{ repeat: Infinity, duration: 5, ease: 'easeInOut', delay: 0.5 }}
            >
              <div className="bg-[var(--glass-bg-strong)] backdrop-blur-md border border-[var(--glass-border)] rounded-xl px-3 py-2 shadow-lg">
                <div className="flex items-center gap-2">
                  <Binoculars size={18} className="text-violet-400" />
                  <div>
                    <p className="text-xs font-bold text-[var(--text)]">Visual AI</p>
                    <p className="text-[10px] text-[var(--text-muted)]">98% accurate</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* Scroll indicator */}
        <motion.div {...scrollBounce} className="absolute bottom-8 left-1/2 -translate-x-1/2 w-6 h-10 border-2 border-[var(--glass-border)] rounded-full flex justify-center pt-2">
          <div className="w-1.5 h-3 bg-[var(--primary)] rounded-full" />
        </motion.div>
      </section>

      {/* STATS BAR */}
      <section className="py-16 px-6 border-y border-[var(--glass-border)] bg-[var(--surface)]/50 backdrop-blur-sm relative overflow-hidden">
        {/* Decorative airplane trail */}
        <motion.div
          className="absolute top-1/2 -translate-y-1/2"
          animate={{ x: ['-100px', 'calc(100vw + 100px)'] }}
          transition={{ repeat: Infinity, duration: 12, ease: 'linear' }}
        >
          <Plane size={24} className="text-[var(--primary)] opacity-20" />
        </motion.div>
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-4 left-[10%] w-2 h-2 rounded-full bg-[var(--primary)]/10" />
          <div className="absolute bottom-6 right-[20%] w-3 h-3 rounded-full bg-[var(--accent)]/10" />
          <div className="absolute top-8 right-[40%] w-1.5 h-1.5 rounded-full bg-amber-400/15" />
        </div>

        <div className="max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-8 relative z-10">
          {statsDisplay.map((s, i) => (
            <motion.div key={s.label} {...fadeUpInView(i * 0.1)} className="text-center">
              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-[var(--primary)]/20 to-[var(--accent)]/10 flex items-center justify-center">
                <s.icon size={24} className="text-[var(--primary)]" />
              </div>
              <p className="text-3xl sm:text-4xl font-bold text-[var(--text)]">
                {stats ? <AnimatedCounter target={s.value} suffix={s.suffix} duration={2.5} /> : '...'}
              </p>
              <p className="text-sm text-[var(--text-muted)] mt-1">{s.label}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section className="py-24 px-6 relative overflow-hidden">
        <div className="absolute top-20 left-10 opacity-5">
          <Globe size={200} className="text-[var(--primary)]" />
        </div>
        <div className="absolute bottom-20 right-10 opacity-5">
          <Compass size={180} className="text-[var(--accent)]" />
        </div>

        <div className="max-w-7xl mx-auto relative z-10">
          <motion.div {...fadeUpInView()} className="text-center mb-16">
            <Compass size={36} className="mx-auto mb-4 text-[var(--primary)]" />
            <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mb-4">
              Everything You Need to{' '}
              <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">Travel Better</span>
            </h2>
            <p className="text-[var(--text-secondary)] max-w-lg mx-auto">From AI-powered planning to cultural exploration, Tripee has it all.</p>
          </motion.div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((f, i) => (
              <motion.div key={f.title} {...fadeUpInView(i * 0.08)} {...cardHoverLift}>
                <GlassCard className="h-full group" animate={false}>
                  <div className="flex items-center gap-3 mb-4">
                    <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${f.gradient} flex items-center justify-center shadow-lg`}>
                      <f.icon size={24} className="text-white" />
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-[var(--primary)]/10 border border-[var(--glass-border)] flex items-center justify-center">
                      <f.deco size={16} className="text-[var(--primary)]" />
                    </div>
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--text)] mb-2 group-hover:text-[var(--primary)] transition-colors">{f.title}</h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{f.desc}</p>
                </GlassCard>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* POPULAR DESTINATIONS */}
      <section className="py-20 px-6 bg-[var(--surface)]/30 relative overflow-hidden">
        <PassportStamp city="DELHI" top="5%" left="85%" rotate={15} delay={0.2} />
        <PassportStamp city="LIMA" top="75%" left="5%" rotate={-8} delay={0.6} />

        <div className="max-w-7xl mx-auto relative z-10">
          <motion.div {...fadeUpInView()} className="text-center mb-12">
            <Map size={36} className="mx-auto mb-4 text-[var(--accent)]" />
            <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mb-3">
              Popular{' '}
              <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">Destinations</span>
            </h2>
            <p className="text-[var(--text-secondary)] max-w-md mx-auto">Trending cultural hotspots loved by travellers worldwide</p>
          </motion.div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {DESTINATIONS.map((d, i) => (
              <motion.div key={d.city} {...fadeUpInView(i * 0.1)} {...cardHoverLift}>
                <Link to={`/places?q=${encodeURIComponent(d.city)}`}>
                  <div className="relative h-72 rounded-2xl overflow-hidden group cursor-pointer">
                    <img src={d.img} alt={d.city} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                    <div className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-black/35 backdrop-blur-sm flex items-center justify-center border border-white/20">
                      <MapPin size={14} className="text-white" />
                    </div>
                    <div className="absolute bottom-4 left-4 text-white">
                      <h3 className="text-xl font-bold">{d.city}</h3>
                      <p className="text-sm text-gray-300 flex items-center gap-1"><MapPin size={12} /> {d.country}</p>
                      <p className="text-xs text-gray-400 mt-1 flex items-center gap-1"><Landmark size={10} /> {d.tag}</p>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-24 px-6 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <motion.div
            className="absolute top-10 right-[10%]"
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 30, ease: 'linear' }}
          >
            <Globe size={60} className="text-[var(--primary)] opacity-5" />
          </motion.div>
        </div>

        <div className="max-w-5xl mx-auto relative z-10">
          <motion.div {...fadeUpInView()} className="text-center mb-16">
            <Ticket size={36} className="mx-auto mb-4 text-[var(--primary)]" />
            <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mb-4">
              How <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">Tripee Works</span>
            </h2>
            <p className="text-[var(--text-secondary)]">Three simple steps to your next cultural adventure</p>
          </motion.div>

          <div className="relative">
            <div className="absolute top-0 bottom-0 left-1/2 w-px bg-gradient-to-b from-[var(--primary)]/0 via-[var(--primary)]/30 to-[var(--primary)]/0 hidden md:block" />
            <div className="grid md:grid-cols-3 gap-8">
              {[
                { step: '01', title: 'Create Your Trip', desc: 'Set your destination, dates, and budget. Our AI suggests a perfect itinerary.', icon: Calendar, deco: Ticket },
                { step: '02', title: 'Discover & Add', desc: 'Browse artifacts, museums, and cultural sites. Add them to your trip with a tap.', icon: Globe, deco: Map },
                { step: '03', title: 'Travel & Explore', desc: 'Follow your plan, snap photos for visual search, and uncover hidden gems.', icon: TrendingUp, deco: Plane },
              ].map((s, i) => (
                <motion.div key={s.step} {...fadeUpInView(i * 0.15)} className="text-center relative">
                  <div className="relative mx-auto w-20 h-20 rounded-3xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center mb-6 shadow-[var(--shadow-glow)]">
                    <s.icon size={32} className="text-white" />
                    <span className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-[var(--background)] border-2 border-[var(--primary)] flex items-center justify-center text-xs font-bold text-[var(--primary)]">{s.step}</span>
                    <div className="absolute -bottom-2 -left-2 w-8 h-8 rounded-full bg-[var(--glass-bg-strong)] border border-[var(--glass-border)] flex items-center justify-center">
                      <s.deco size={13} className="text-[var(--primary)]" />
                    </div>
                  </div>
                  <h3 className="text-lg font-bold text-[var(--text)] mb-2">{s.title}</h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-xs mx-auto">{s.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-20 px-6 bg-[var(--surface)]/30 relative overflow-hidden">
        <div className="absolute top-10 left-10 opacity-5">
          <Heart size={120} className="text-[var(--accent)]" />
        </div>

        <div className="max-w-6xl mx-auto relative z-10">
          <motion.div {...fadeUpInView()} className="text-center mb-12">
            <Heart size={36} className="mx-auto mb-4 text-[var(--accent)]" />
            <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mb-3">
              Loved by{' '}
              <span className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">Travellers</span>
            </h2>
            <p className="text-[var(--text-secondary)]">Real experiences from the Tripee community</p>
          </motion.div>
          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t, i) => (
              <motion.div key={t.name} {...fadeUpInView(i * 0.12)} {...cardHoverLift}>
                <GlassCard className="h-full" animate={false}>
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-base font-bold w-10 h-10 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] inline-flex items-center justify-center">{t.avatar}</span>
                    <div>
                      <p className="font-semibold text-[var(--text)]">{t.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">{t.role}</p>
                    </div>
                  </div>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed italic">"{t.text}"</p>
                  <div className="flex gap-0.5 mt-4">
                    {[...Array(5)].map((_, j) => (
                      <Star key={j} size={14} className="text-amber-400 fill-amber-400" />
                    ))}
                  </div>
                </GlassCard>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* TRAVEL TIPS */}
      <section className="py-20 px-6 relative overflow-hidden">
        <PassportStamp city="LONDON" top="10%" left="80%" rotate={10} delay={0.3} />

        <div className="max-w-5xl mx-auto relative z-10">
          <motion.div {...fadeUpInView()} className="text-center mb-12">
            <Coffee size={36} className="mx-auto mb-4 text-[var(--primary)]" />
            <h2 className="text-3xl font-bold text-[var(--text)] mb-3">Pro Travel Tips</h2>
            <p className="text-[var(--text-secondary)]">Quick tips from seasoned cultural travellers</p>
          </motion.div>
          <div className="grid sm:grid-cols-2 gap-4">
            {TRAVEL_TIPS.map((t, i) => (
              <motion.div key={i} {...fadeUpInView(i * 0.1)}>
                <div className="flex items-start gap-4 p-4 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-bg)] hover:border-[var(--primary)]/30 transition-colors">
                  <div className="w-10 h-10 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center shrink-0">
                    <t.icon size={20} className="text-[var(--primary)]" />
                  </div>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{t.tip}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* VISUAL SEARCH SHOWCASE */}
      <section className="py-24 px-6 bg-[var(--surface)]/30 relative overflow-hidden">
        <div className="max-w-6xl mx-auto relative z-10">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div {...fadeUpInView()}>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/20 text-pink-400 text-sm font-medium mb-4">
                <Camera size={14} /> Visual Search
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mb-4">
                Snap. Discover.{' '}
                <span className="bg-gradient-to-r from-pink-500 to-purple-500 bg-clip-text text-transparent">Learn.</span>
              </h2>
              <p className="text-[var(--text-secondary)] mb-6 leading-relaxed">
                Point your camera at any artifact, sculpture, or cultural piece. Our AI instantly identifies it and shows you its history, origin, and related sites.
              </p>
              <div className="space-y-3 mb-6">
                {['Upload any image — JPG, PNG, or WebP', 'AI-powered CLIP model for accurate matching', 'Get instant cultural context and history'].map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                    <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
                      <span className="text-emerald-400 text-xs">?</span>
                    </div>
                    {item}
                  </div>
                ))}
              </div>
              <Link to="/visual-search">
                <motion.button {...btnScale} className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-gradient-to-r from-pink-500 to-purple-500 rounded-2xl shadow-lg hover:opacity-90 transition-opacity">
                  Try Visual Search <Camera size={16} />
                </motion.button>
              </Link>
            </motion.div>

            <motion.div {...fadeUpInView(0.2)} className="relative">
              <div className="relative bg-[var(--glass-bg)] border border-[var(--glass-border)] rounded-3xl p-6 backdrop-blur-sm">
                <div className="h-56 bg-gradient-to-br from-purple-500/20 via-[var(--surface)] to-pink-500/20 rounded-2xl flex items-center justify-center mb-4">
                  <motion.div
                    animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }}
                    transition={{ repeat: Infinity, duration: 4 }}
                  >
                    <Camera size={48} className="text-pink-400" />
                  </motion.div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-2 rounded-full bg-[var(--glass-border)] overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-pink-500 to-purple-500 rounded-full"
                      animate={{ width: ['0%', '100%'] }}
                      transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
                    />
                  </div>
                  <span className="text-xs font-mono text-[var(--text-muted)]">Analyzing...</span>
                </div>
              </div>

              {/* Floating result card */}
              <motion.div
                className="absolute -bottom-4 -right-4 z-10"
                animate={{ y: [0, -8, 0] }}
                transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut', delay: 0.5 }}
              >
                <div className="bg-[var(--glass-bg-strong)] backdrop-blur-md border border-[var(--glass-border)] rounded-xl px-4 py-3 shadow-lg">
                  <p className="text-xs font-bold text-[var(--text)]">Colosseum</p>
                  <p className="text-[10px] text-[var(--text-muted)]">98.2% match · Rome, Italy</p>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-6 relative overflow-hidden">
        <FloatingDecorations variant="default" />

        <div className="max-w-4xl mx-auto relative z-10">
          <motion.div {...fadeUpInView()}>
            <GlassCard className="text-center py-16 px-8 relative overflow-hidden" animate={false} glow>
              {/* Background emoji pattern */}
              <div className="absolute inset-0 opacity-[.04] pointer-events-none text-6xl leading-none overflow-hidden select-none">
                <div className="whitespace-nowrap">
                  {'TRIPEE MAP GLOBE PLACE DISCOVER SEARCH PLAN TRAVEL '.repeat(5)}
                </div>
                <div className="whitespace-nowrap -ml-20">
                  {'CULTURE HERITAGE ROUTE MUSEUM LANDMARK ITINERARY '.repeat(6)}
                </div>
              </div>

              <Compass size={40} className="mx-auto mb-4 text-[var(--primary)] relative z-10" />
              <h2 className="text-3xl sm:text-4xl font-bold text-[var(--text)] mb-4 relative z-10">
                {isAuthenticated ? 'Continue Your Journey' : 'Ready to Start Your Journey?'}
              </h2>
              <p className="text-[var(--text-secondary)] mb-8 max-w-lg mx-auto relative z-10">
                {isAuthenticated
                  ? 'Your next cultural adventure awaits. Explore new destinations and plan your next trip.'
                  : 'Join cultural travellers who plan smarter with Tripee. Free to get started.'}
              </p>
              <div className="flex flex-wrap justify-center gap-4 relative z-10">
                {isAuthenticated ? (
                  <>
                    <Link to="/places">
                      <motion.button {...btnScale} className="inline-flex items-center gap-2 px-8 py-4 text-sm font-bold text-white bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] hover:opacity-90 rounded-2xl shadow-[var(--shadow-glow)] transition-all">
                        Discover Places <MapPin size={18} />
                      </motion.button>
                    </Link>
                    <Link to="/home">
                      <motion.button {...btnScale} className="inline-flex items-center gap-2 px-8 py-4 text-sm font-bold text-[var(--text)] bg-[var(--glass-bg-strong)] hover:bg-[var(--glass-bg)] backdrop-blur-sm border border-[var(--glass-border)] rounded-2xl transition-all">
                        My Dashboard
                      </motion.button>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link to="/register">
                        <motion.button {...btnScale} className="inline-flex items-center gap-2 px-8 py-4 text-sm font-bold text-white bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] hover:opacity-90 rounded-2xl shadow-[var(--shadow-glow)] transition-all">
                          Create Free Account <ArrowRight size={18} />
                        </motion.button>
                      </Link>
                      <Link to="/explore">
                        <motion.button {...btnScale} className="inline-flex items-center gap-2 px-8 py-4 text-sm font-bold text-[var(--text)] bg-[var(--glass-bg-strong)] hover:bg-[var(--glass-bg)] backdrop-blur-sm border border-[var(--glass-border)] rounded-2xl transition-all">
                          Explore First
                        </motion.button>
                      </Link>
                  </>
                )}
              </div>
            </GlassCard>
          </motion.div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[var(--glass-border)] bg-[var(--surface)]/40 backdrop-blur-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[var(--primary)]/40 to-transparent" />

        <div className="max-w-7xl mx-auto px-6 py-12">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-10">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center">
                  <Compass size={16} className="text-white" />
                </div>
                <span className="text-lg font-bold text-[var(--text)]">Tripee</span>
              </div>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-4">AI-powered cultural travel platform. Discover heritage, plan smarter, explore the world.</p>
              <div className="flex gap-3">
                <a href="https://github.com/AkshayGuleria22" target="_blank" rel="noreferrer" className="w-8 h-8 rounded-lg bg-[var(--glass-bg)] flex items-center justify-center hover:bg-[var(--glass-bg-strong)] transition-colors"><Github size={14} className="text-[var(--text-muted)]" /></a>
                <a href="https://www.linkedin.com/in/akshay-guleria-64885a28a/" target="_blank" rel="noreferrer" className="w-8 h-8 rounded-lg bg-[var(--glass-bg)] flex items-center justify-center hover:bg-[var(--glass-bg-strong)] transition-colors"><Linkedin size={14} className="text-[var(--text-muted)]" /></a>
                <a href="https://portfolio-ruddy-nu-67.vercel.app/" className="w-8 h-8 rounded-lg bg-[var(--glass-bg)] flex items-center justify-center hover:bg-[var(--glass-bg-strong)] transition-colors"><User size={14} className="text-[var(--text-muted)]" /></a>
              </div>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[var(--text)] mb-4">Explore</h4>
              <ul className="space-y-2.5">
                <li><Link to="/places" className="text-sm text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors flex items-center gap-1"><MapPin size={12} /> Places</Link></li>
                <li><Link to="/explore" className="text-sm text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors flex items-center gap-1"><Sparkles size={12} /> Artifacts</Link></li>
                <li><Link to="/visual-search" className="text-sm text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors flex items-center gap-1"><Camera size={12} /> Visual Search</Link></li>
                <li><Link to="/places?type=museum" className="text-sm text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors flex items-center gap-1"><Landmark size={12} /> Museums</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[var(--text)] mb-4">Account</h4>
              <ul className="space-y-2.5">
                {isAuthenticated ? (
                  <>
                    <li><Link to="/home" className="text-sm text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors">Dashboard</Link></li>
                    <li><Link to="/my-trips" className="text-sm text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors">My Trips</Link></li>
                    <li><Link to="/profile" className="text-sm text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors">Profile</Link></li>
                    <li><Link to="/settings" className="text-sm text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors">Settings</Link></li>
                  </>
                ) : (
                  <>
                    <li><Link to="/login" className="text-sm text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors">Login</Link></li>
                    <li><Link to="/register" className="text-sm text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors">Sign Up</Link></li>
                  </>
                )}
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[var(--text)] mb-4">Features</h4>
              <ul className="space-y-2.5">
                <li><span className="text-sm text-[var(--text-muted)] flex items-center gap-1"><Sparkles size={12} /> AI Trip Planning</span></li>
                <li><span className="text-sm text-[var(--text-muted)] flex items-center gap-1"><Camera size={12} /> Visual Search</span></li>
                <li><span className="text-sm text-[var(--text-muted)] flex items-center gap-1"><Shield size={12} /> Budget Tracking</span></li>
                <li><span className="text-sm text-[var(--text-muted)] flex items-center gap-1"><Globe size={12} /> Cultural Discovery</span></li>
              </ul>
            </div>
          </div>
          <div className="pt-6 border-t border-[var(--glass-border)] flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-[var(--text-muted)]">&copy; {new Date().getFullYear()} Tripee. All rights reserved.</p>
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1">Made with <Heart size={12} className="text-[var(--accent)]" /> for cultural travellers</p>
          </div>
        </div>
      </footer>
    </PageTransition>
  );
};

export default Landing;
