import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
    User, Mail, Shield, LogOut, Trash2, Calendar,
    Heart, Award, Clock, BookOpen, Save,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { scaleIn, fadeUpInView, cardHoverLift } from '../utils/motion';
import { useAuth } from '../context/AuthContext';
import { tripAPI, authAPI } from '../services/api';
import { handleApiResponse, extractErrorMessage } from '../utils/apiHelpers';
import PageTransition from '../components/layout/PageTransition';
import { GlassCard, Button, FloatingDecorations, InputField } from '../components/ui';

const _MOTION = motion;

const BADGES = [
    { icon: '🌍', label: 'Explorer', desc: 'Joined Tripee', earned: true },
    { icon: '🏛️', label: 'Artifact Seeker', desc: 'First visual search', earned: true },
    { icon: '🗺️', label: 'Planner', desc: 'Created first trip', earned: false },
    { icon: '⭐', label: 'Reviewer', desc: 'Left a review', earned: false },
    { icon: '📸', label: 'Photographer', desc: 'Uploaded 5 photos', earned: false },
    { icon: '🎒', label: 'Globetrotter', desc: '10 trips planned', earned: false },
];

const deriveNameFromEmail = (email) => {
    if (!email || typeof email !== 'string') return 'User';
    const local = email.split('@')[0] || '';
    const cleaned = local.replace(/[._-]+/g, ' ').trim();
    if (!cleaned) return 'User';
    return cleaned
        .split(' ')
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
};

const Profile = () => {
    const { user, logout, updateUser, refreshUser } = useAuth();
    const [tripCount, setTripCount] = useState(0);
    const [favCount, setFavCount] = useState(0);
    const [showBadgeDetail, setShowBadgeDetail] = useState(null);
    const [savingProfile, setSavingProfile] = useState(false);

    const [form, setForm] = useState({
        name: '',
        email: '',
    });

    useEffect(() => {
        tripAPI.getAll({ limit: 1 }).then((r) => {
            const d = handleApiResponse(r);
            setTripCount(d?.pagination?.total || d?.trips?.length || 0);
        }).catch(() => { });

        try {
            const ids = JSON.parse(localStorage.getItem('favoriteArtifactIds') || '[]');
            setFavCount(Array.isArray(ids) ? ids.length : 0);
        } catch {
            setFavCount(0);
        }
    }, []);

    useEffect(() => {
        setForm({
            name: user?.name || '',
            email: user?.email || '',
        });
    }, [user?.name, user?.email]);

  const clearLocal = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    toast.success('Local session cleared');
    window.location.href = '/login';
  };

    const memberSince = user?.createdAt ? new Date(user.createdAt) : null;
    const daysSinceJoin = memberSince ? Math.floor((Date.now() - memberSince.getTime()) / 86400000) : 0;

    const displayName = useMemo(() => {
        if (user?.name && user.name.trim()) return user.name.trim();
        return deriveNameFromEmail(user?.email);
    }, [user?.name, user?.email]);

    const initial = (displayName || 'U').charAt(0).toUpperCase();

    const statsCards = [
        { icon: Calendar, label: 'Trips Planned', value: tripCount, color: 'from-blue-500 to-cyan-500', emoji: '🗺️' },
        { icon: Heart, label: 'Favorites', value: favCount, color: 'from-pink-500 to-rose-500', emoji: '❤️' },
        { icon: Clock, label: 'Days on Tripee', value: daysSinceJoin, color: 'from-amber-500 to-orange-500', emoji: '📅' },
        { icon: Award, label: 'Travel Score', value: Math.min(99, tripCount * 15 + favCount * 5 + daysSinceJoin), color: 'from-purple-500 to-violet-500', emoji: '⭐' },
  ];

    const handleProfileSave = async () => {
        const nextName = form.name.trim();
        const nextEmail = form.email.trim().toLowerCase();

        if (!nextEmail) {
            toast.error('Email is required');
            return;
        }

        setSavingProfile(true);
        try {
            const response = await authAPI.updateMe({
                name: nextName,
                email: nextEmail,
            });
            const data = handleApiResponse(response);
            const savedUser = data?.user || data;

            if (savedUser) {
                updateUser(savedUser);
            }

            await refreshUser();
            toast.success('Profile updated successfully');
        } catch (error) {
            toast.error(extractErrorMessage(error));
        } finally {
            setSavingProfile(false);
        }
    };

  return (
    <PageTransition>
          <section className="relative -mt-20 h-80 flex items-end overflow-hidden">
              <img
                  src="https://images.unsplash.com/photo-1488646953014-85cb44e25828?q=80&w=2000&auto=format&fit=crop"
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/60 to-transparent" />
              <FloatingDecorations variant="profile" />

              <div className="relative z-10 max-w-5xl mx-auto px-6 pb-8 w-full">
                  <div className="flex items-end gap-6">
                      <motion.div {...scaleIn} className="relative shrink-0">
                          <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-white text-4xl font-bold shadow-2xl ring-4 ring-[var(--background)]">
                              {initial}
                          </div>
                          <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 border-2 border-[var(--background)] flex items-center justify-center">
                              <span className="text-[10px]">✓</span>
                          </div>
                      </motion.div>

                      <motion.div {...fadeUpInView()}>
                          <h1 className="text-3xl font-bold text-[var(--text)]">{displayName}</h1>
                          <p className="text-[var(--text-secondary)] flex items-center gap-1.5 mt-0.5">
                              <Mail size={14} /> {user?.email || '—'}
                          </p>
                          <div className="flex items-center gap-3 mt-2">
                              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] font-medium">
                                  {user?.role || 'user'}
                              </span>
                              {memberSince && (
                                  <span className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                                      <Clock size={12} /> Since {memberSince.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                                  </span>
                              )}
                          </div>
                      </motion.div>
                  </div>
              </div>
          </section>

          <div className="max-w-5xl mx-auto px-6 mt-8 space-y-8">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {statsCards.map((s, i) => (
                      <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                          <GlassCard hover className="text-center py-5 relative overflow-hidden group">
                              <div className="absolute top-2 right-2 text-2xl opacity-20 group-hover:opacity-40 transition-opacity">{s.emoji}</div>
                              <div className={`w-10 h-10 mx-auto rounded-xl bg-gradient-to-br ${s.color} flex items-center justify-center mb-2`}>
                                  <s.icon size={20} className="text-white" />
                              </div>
                              <p className="text-2xl font-bold text-[var(--text)]">{s.value}</p>
                              <p className="text-xs text-[var(--text-muted)] mt-0.5">{s.label}</p>
                          </GlassCard>
                      </motion.div>
                  ))}
              </div>

              <div className="grid lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-8">
                      <motion.div {...fadeUpInView(0.05)}>
                          <GlassCard hover={false}>
                              <h2 className="text-lg font-semibold text-[var(--text)] mb-4 flex items-center gap-2">
                                  <BookOpen size={18} className="text-[var(--primary)]" /> Personal Information
                              </h2>
                              <div className="grid sm:grid-cols-2 gap-4">
                                  <InputField
                                      label="Full Name"
                                      icon={User}
                                      value={form.name}
                                      onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                                      placeholder="Enter your full name"
                                  />
                                  <InputField
                                      label="Email"
                                      icon={Mail}
                                      type="email"
                                      value={form.email}
                                      onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                                      placeholder="you@example.com"
                                  />
                              </div>

                              <div className="mt-4 flex justify-end">
                                  <Button icon={Save} onClick={handleProfileSave} loading={savingProfile}>
                                      Save Profile
                                  </Button>
                              </div>
                          </GlassCard>
                      </motion.div>

                      <motion.div {...fadeUpInView(0.12)}>
                          <GlassCard hover={false}>
                              <h2 className="text-lg font-bold text-[var(--text)] mb-4 flex items-center gap-2">
                                  <Award size={18} className="text-amber-400" /> Travel Badges
                              </h2>
                              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                                  {BADGES.map((badge) => (
                                      <motion.button
                                          key={badge.label}
                                          {...cardHoverLift}
                                          onClick={() => setShowBadgeDetail(showBadgeDetail === badge.label ? null : badge.label)}
                                          className={`relative flex flex-col items-center p-3 rounded-xl border transition-all text-center
                        ${badge.earned
                                                  ? 'bg-[var(--glass-bg)] border-amber-500/30 hover:border-amber-500/50'
                                                  : 'bg-[var(--glass-bg)]/50 border-[var(--glass-border)] opacity-40 grayscale'}`}
                                      >
                                          <span className="text-2xl mb-1">{badge.icon}</span>
                                          <span className="text-[10px] font-medium text-[var(--text)] leading-tight">{badge.label}</span>
                                      </motion.button>
                                  ))}
                              </div>
                              {showBadgeDetail && (
                                  <div className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                                      <p className="text-sm text-[var(--text)]">
                                          <strong>{showBadgeDetail}</strong>: {BADGES.find((b) => b.label === showBadgeDetail)?.desc}
                                      </p>
                                  </div>
                              )}
                          </GlassCard>
                      </motion.div>
                  </div>

                  <div className="space-y-6">
                      <div className="lg:sticky lg:top-24 space-y-6">
                          <motion.div {...fadeUpInView(0.1)}>
                              <GlassCard hover={false}>
                                  <h3 className="text-base font-bold text-[var(--text)] mb-3">Account Snapshot</h3>
                                  <div className="space-y-3">
                                      <div className="flex items-center justify-between text-sm">
                                          <span className="text-[var(--text-muted)]">Role</span>
                                          <span className="text-[var(--text)]">{user?.role || 'user'}</span>
                                      </div>
                                      <div className="flex items-center justify-between text-sm">
                                          <span className="text-[var(--text-muted)]">Member Since</span>
                                          <span className="text-[var(--text)]">{memberSince ? memberSince.toLocaleDateString() : '—'}</span>
                                      </div>
                                      <div className="flex items-center justify-between text-sm">
                                          <span className="text-[var(--text-muted)]">Trips</span>
                                          <span className="text-[var(--text)]">{tripCount}</span>
                                      </div>
                                  </div>
                              </GlassCard>
                          </motion.div>

                          <motion.div {...fadeUpInView(0.2)}>
                              <GlassCard hover={false}>
                                  <h3 className="text-base font-bold text-[var(--text)] mb-3">Actions</h3>
                                  <div className="space-y-2">
                                      <Button variant="primary" icon={LogOut} onClick={logout} className="w-full justify-center">
                                          Log Out
                                      </Button>
                                      <Button variant="ghost" icon={Trash2} onClick={clearLocal} className="w-full justify-center">
                                          Clear Local Session
                                      </Button>
                                  </div>
                              </GlassCard>
                          </motion.div>
                      </div>
                  </div>
              </div>
      </div>
    </PageTransition>
  );
};

export default Profile;
