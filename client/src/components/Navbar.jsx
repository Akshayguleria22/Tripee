import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu, X, User, LogOut, Settings, Mountain,
  Compass, MapPin, Camera, Heart, Calendar,
  MoreHorizontal, Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeSwitcher } from './ui';

const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const profileRef = useRef(null);
  const moreRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (moreRef.current && !moreRef.current.contains(e.target)) setMoreOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Close menus on route change
  useEffect(() => { setMobileOpen(false); setProfileOpen(false); setMoreOpen(false); }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/landing');
  };

  /* ─── Primary nav links ─── */
  const primaryLinks = isAuthenticated
    ? [
        { path: '/plan',      icon: Sparkles, label: 'Plan' },
        // { path: '/landing',   icon: Mountain, label: 'Landing' },
        { path: '/my-trips',  icon: Calendar, label: 'My Trips' },
        { path: '/places',    icon: MapPin,   label: 'Places' },
      ]
    : [
        { path: '/landing',   icon: Mountain, label: 'Landing' },
        { path: '/explore',   icon: Compass, label: 'Explore' },
      ];

  /* ─── Secondary nav links (grouped under "More") ─── */
  const secondaryLinks = isAuthenticated
    ? [
        { path: '/explore',       icon: Compass, label: 'Explore' },
        { path: '/visual-search', icon: Camera,  label: 'Visual Search' },
        { path: '/favorites',     icon: Heart,   label: 'Favorites' },
      ]
    : [];

  return (
    <nav
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300
        ${scrolled
          ? 'bg-[var(--surface)]/80 backdrop-blur-2xl border-b border-[var(--glass-border)] shadow-lg'
          : 'bg-transparent'}
      `}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
        {/* Logo */}
        <Link to="/landing" className="flex items-center gap-2">
          <motion.div whileHover={{ scale: 1.05, rotate: 5 }} whileTap={{ scale: 0.95 }} className="flex items-center gap-2">
            <Mountain size={28} className="text-[var(--primary)]" />
            <span className="text-xl font-bold bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">
              Tripee
            </span>
          </motion.div>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-1">
          {/* Primary links */}
          {primaryLinks.map(({ path, icon: Icon, label }) => {
            const active = location.pathname === path;
            return (
              <Link key={path} to={path}>
                <motion.div
                  whileHover={{ y: -2 }}
                  className={`
                    relative flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors
                    ${active ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text)]'}
                  `}
                >
                  <Icon size={18} />
                  <span>{label}</span>
                  {active && (
                    <motion.div
                      layoutId="nav-pill"
                      className="absolute inset-0 bg-[var(--primary)]/10 rounded-xl border border-[var(--primary)]/20"
                      transition={{ type: 'spring', duration: 0.4 }}
                    />
                  )}
                </motion.div>
              </Link>
            );
          })}

          {/* Divider + More dropdown (only when there are secondary links) */}
          {secondaryLinks.length > 0 && (
            <>
            <div className="w-px h-5 bg-[var(--glass-border)] mx-1" />

            {/* More dropdown */}
            <div className="relative" ref={moreRef}>
            <motion.button
              whileHover={{ y: -2 }}
              onClick={() => setMoreOpen(!moreOpen)}
              className={`
                relative flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors
                ${secondaryLinks.some(l => location.pathname === l.path)
                  ? 'text-[var(--primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'}
              `}
            >
              <MoreHorizontal size={18} />
              <span>More</span>
              {secondaryLinks.some(l => location.pathname === l.path) && (
                <motion.div
                  layoutId="nav-pill"
                  className="absolute inset-0 bg-[var(--primary)]/10 rounded-xl border border-[var(--primary)]/20"
                  transition={{ type: 'spring', duration: 0.4 }}
                />
              )}
            </motion.button>

            <AnimatePresence>
              {moreOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-0 mt-2 w-48 bg-[var(--surface)] backdrop-blur-2xl border border-[var(--glass-border)] rounded-2xl shadow-2xl overflow-hidden"
                >
                  <div className="py-1">
                    {secondaryLinks.map(({ path, icon: Icon, label }) => {
                      const active = location.pathname === path;
                      return (
                        <Link key={path} to={path}
                          className={`flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors
                            ${active
                              ? 'text-[var(--primary)] bg-[var(--primary)]/10'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--glass-bg)] hover:text-[var(--text)]'}
                          `}
                        >
                          <Icon size={16} /> {label}
                        </Link>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          </>
          )}
        </div>

        {/* Right section */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:block">
            <ThemeSwitcher compact />
          </div>

          {isAuthenticated ? (
            <div className="relative" ref={profileRef}>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-[var(--glass-bg)] border border-[var(--glass-border)] hover:border-[var(--primary)]/40 transition-all"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-white text-sm font-bold">
                  {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                </div>
                <span className="hidden md:inline text-sm font-medium text-[var(--text)]">{user?.name}</span>
              </motion.button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-56 bg-[var(--surface)] backdrop-blur-2xl border border-[var(--glass-border)] rounded-2xl shadow-2xl overflow-hidden"
                  >
                    <div className="px-4 py-3 border-b border-[var(--glass-border)]">
                      <p className="text-sm font-semibold text-[var(--text)] truncate">{user?.name}</p>
                      <p className="text-xs text-[var(--text-muted)] truncate">{user?.email}</p>
                    </div>
                    <div className="py-1">
                      <Link to="/profile" className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--text-secondary)] hover:bg-[var(--glass-bg)] hover:text-[var(--text)] transition-colors">
                        <User size={16} /> Profile
                      </Link>
                      <Link to="/settings" className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--text-secondary)] hover:bg-[var(--glass-bg)] hover:text-[var(--text)] transition-colors">
                        <Settings size={16} /> Settings
                      </Link>
                    </div>
                    <div className="border-t border-[var(--glass-border)] py-1">
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        <LogOut size={16} /> Logout
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login">
                <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  className="px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text)] transition-colors rounded-xl">
                  Login
                </motion.button>
              </Link>
              <Link to="/register">
                <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-dark)] rounded-xl shadow-[var(--shadow-glow)] transition-all">
                  Sign Up
                </motion.button>
              </Link>
            </div>
          )}

          {/* Mobile hamburger */}
          <motion.button
            whileTap={{ scale: 0.9 }}
            className="md:hidden p-2 rounded-xl text-[var(--text)] hover:bg-[var(--glass-bg)] transition-colors"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </motion.button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="md:hidden overflow-hidden bg-[var(--surface)]/95 backdrop-blur-2xl border-t border-[var(--glass-border)]"
          >
            <div className="px-4 py-3 space-y-1">
              {/* Primary section label */}
              <p className="px-4 pt-1 pb-2 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Plan</p>
              {primaryLinks.map(({ path, icon: Icon, label }) => {
                const active = location.pathname === path;
                return (
                  <Link key={path} to={path}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors
                      ${active ? 'bg-[var(--primary)]/10 text-[var(--primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--glass-bg)]'}
                    `}
                  >
                    <Icon size={18} /> {label}
                  </Link>
                );
              })}

              {/* Secondary section (only when authenticated) */}
              {secondaryLinks.length > 0 && (
                <>
                <p className="px-4 pt-4 pb-2 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Discover</p>
                {secondaryLinks.map(({ path, icon: Icon, label }) => {
                  const active = location.pathname === path;
                  return (
                    <Link key={path} to={path}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors
                        ${active ? 'bg-[var(--primary)]/10 text-[var(--primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--glass-bg)]'}
                      `}
                    >
                      <Icon size={18} /> {label}
                    </Link>
                  );
                })}
                </>
              )}
              <div className="pt-3 pb-1">
                <ThemeSwitcher compact />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
