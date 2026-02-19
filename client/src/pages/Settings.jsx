import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
    Palette, Trash2, Bell, Shield, Sliders,
    Save, User, Mail, Globe, Coins,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { fadeUpInView } from '../utils/motion';
import PageTransition from '../components/layout/PageTransition';
import { GlassCard, Button, ThemeSwitcher, FloatingDecorations, InputField } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../services/api';
import { handleApiResponse, extractErrorMessage } from '../utils/apiHelpers';

const _MOTION = motion;

const LANGUAGES = [
    { value: 'en', label: 'English' },
    { value: 'hi', label: 'Hindi' },
    { value: 'es', label: 'Spanish' },
    { value: 'fr', label: 'French' },
    { value: 'de', label: 'German' },
    { value: 'ja', label: 'Japanese' },
];

const CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'JPY', 'AED'];

const Settings = () => {
    const { user, updateUser, refreshUser } = useAuth();

    const [accountForm, setAccountForm] = useState({ name: '', email: '' });
    const [preferencesForm, setPreferencesForm] = useState({
        language: 'en',
        currency: 'USD',
        notifications: {
            email: true,
            push: true,
        },
    });

    const [savingAccount, setSavingAccount] = useState(false);
    const [savingPrefs, setSavingPrefs] = useState(false);

    useEffect(() => {
        setAccountForm({
            name: user?.name || '',
            email: user?.email || '',
        });

        setPreferencesForm({
            language: user?.preferences?.language || 'en',
            currency: user?.preferences?.currency || 'USD',
            notifications: {
                email: user?.preferences?.notifications?.email ?? true,
                push: user?.preferences?.notifications?.push ?? true,
            },
        });
    }, [user]);

    const selectedLanguageLabel = useMemo(() => {
        return LANGUAGES.find((l) => l.value === preferencesForm.language)?.label || 'English';
    }, [preferencesForm.language]);

    const handleSaveAccount = async () => {
        const nextName = accountForm.name.trim();
        const nextEmail = accountForm.email.trim().toLowerCase();

        if (!nextEmail) {
            toast.error('Email is required');
            return;
        }

        setSavingAccount(true);
        try {
            const response = await authAPI.updateMe({ name: nextName, email: nextEmail });
            const data = handleApiResponse(response);
            updateUser(data?.user || data);
            await refreshUser();
            toast.success('Account settings updated');
        } catch (error) {
            toast.error(extractErrorMessage(error));
        } finally {
            setSavingAccount(false);
        }
    };

    const handleSavePreferences = async () => {
        setSavingPrefs(true);
        try {
            const response = await authAPI.updatePreferences(preferencesForm);
            const data = handleApiResponse(response);
            updateUser(data?.user || data);
            await refreshUser();
            toast.success('Preferences saved');
        } catch (error) {
            toast.error(extractErrorMessage(error));
        } finally {
            setSavingPrefs(false);
        }
    };

  const clearAppData = () => {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      localStorage.removeItem('favoriteArtifactIds');
      toast.success('All local data cleared');
      window.location.href = '/';
  };

  return (
    <PageTransition>
          <section className="relative -mt-20 h-72 flex items-end overflow-hidden">
              <img
                  src="https://images.unsplash.com/photo-1452421822248-d4c2b47f0c81?q=80&w=2000&auto=format&fit=crop"
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/60 to-transparent" />
              <FloatingDecorations variant="settings" />

              <div className="relative z-10 max-w-5xl mx-auto px-6 pb-8 w-full">
                  <motion.div {...fadeUpInView()}>
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--primary)]/10 border border-[var(--primary)]/20 text-[var(--primary)] text-sm font-medium mb-2">
                          <Sliders size={14} /> Account Settings
                      </div>
                      <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text)]">Settings</h1>
                      <p className="text-[var(--text-secondary)] mt-1">Manage your account, preferences, and notifications</p>
                  </motion.div>
              </div>
          </section>

          <div className="max-w-5xl mx-auto px-6 mt-8">
              <div className="grid lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-8">
                      <motion.div {...fadeUpInView()}>
                          <GlassCard hover={false}>
                              <h2 className="text-lg font-semibold text-[var(--text)] mb-4 flex items-center gap-2">
                                  <User size={18} className="text-[var(--primary)]" /> Profile Details
                              </h2>

                              <div className="grid sm:grid-cols-2 gap-4">
                                  <InputField
                                      label="Full Name"
                                      icon={User}
                                      value={accountForm.name}
                                      onChange={(e) => setAccountForm((prev) => ({ ...prev, name: e.target.value }))}
                                      placeholder="Enter your full name"
                                  />
                                  <InputField
                                      label="Email"
                                      icon={Mail}
                                      type="email"
                                      value={accountForm.email}
                                      onChange={(e) => setAccountForm((prev) => ({ ...prev, email: e.target.value }))}
                                      placeholder="you@example.com"
                                  />
                              </div>

                              <div className="mt-4 flex justify-end">
                                  <Button icon={Save} onClick={handleSaveAccount} loading={savingAccount}>Save Profile</Button>
                              </div>
                          </GlassCard>
                      </motion.div>

                      <motion.div {...fadeUpInView(0.08)}>
                          <GlassCard hover={false}>
                              <div className="flex items-center gap-3 mb-5">
                                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center">
                                      <Palette size={20} className="text-white" />
                                  </div>
                                  <div>
                                      <h2 className="text-lg font-semibold text-[var(--text)]">Theme</h2>
                                      <p className="text-xs text-[var(--text-muted)]">Choose your visual style</p>
                                  </div>
                              </div>
                              <ThemeSwitcher variant="full" />
                          </GlassCard>
                      </motion.div>

                      <motion.div {...fadeUpInView(0.12)}>
                          <GlassCard hover={false}>
                              <h2 className="text-lg font-semibold text-[var(--text)] mb-4 flex items-center gap-2">
                                  <Globe size={18} className="text-[var(--primary)]" /> Regional Preferences
                              </h2>

                              <div className="grid sm:grid-cols-2 gap-4">
                                  <label className="space-y-1.5">
                                      <span className="text-sm font-medium text-[var(--text-secondary)]">Language</span>
                                      <select
                                          value={preferencesForm.language}
                                          onChange={(e) => setPreferencesForm((prev) => ({ ...prev, language: e.target.value }))}
                                          className="w-full px-4 py-3 text-sm bg-[var(--glass-bg)] border border-[var(--glass-border)] rounded-xl text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/40"
                                      >
                                          {LANGUAGES.map((option) => (
                                              <option key={option.value} value={option.value}>{option.label}</option>
                                          ))}
                                      </select>
                                  </label>

                                  <label className="space-y-1.5">
                                      <span className="text-sm font-medium text-[var(--text-secondary)]">Currency</span>
                                      <select
                                          value={preferencesForm.currency}
                                          onChange={(e) => setPreferencesForm((prev) => ({ ...prev, currency: e.target.value }))}
                                          className="w-full px-4 py-3 text-sm bg-[var(--glass-bg)] border border-[var(--glass-border)] rounded-xl text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/40"
                                      >
                                          {CURRENCIES.map((currency) => (
                                              <option key={currency} value={currency}>{currency}</option>
                                          ))}
                                      </select>
                                  </label>
                              </div>

                              <div className="mt-4 grid sm:grid-cols-2 gap-3">
                                  <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--glass-bg)]">
                                      <div>
                                          <p className="text-sm font-medium text-[var(--text)]">Email Notifications</p>
                                          <p className="text-xs text-[var(--text-muted)]">Trip updates and account alerts</p>
                                      </div>
                                      <button
                                          onClick={() => setPreferencesForm((prev) => ({
                                              ...prev,
                                              notifications: { ...prev.notifications, email: !prev.notifications.email },
                                          }))}
                                          className={`w-11 h-6 rounded-full relative transition-colors ${preferencesForm.notifications.email ? 'bg-[var(--primary)]' : 'bg-[var(--glass-border)]'
                                              }`}
                                      >
                                          <motion.div
                                              className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow"
                                              animate={{ left: preferencesForm.notifications.email ? '22px' : '2px' }}
                                              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                                          />
                                      </button>
                                  </div>

                                  <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--glass-bg)]">
                                      <div>
                                          <p className="text-sm font-medium text-[var(--text)]">Push Notifications</p>
                                          <p className="text-xs text-[var(--text-muted)]">Real-time reminders and activity alerts</p>
                                      </div>
                                      <button
                                          onClick={() => setPreferencesForm((prev) => ({
                                              ...prev,
                                              notifications: { ...prev.notifications, push: !prev.notifications.push },
                                          }))}
                                          className={`w-11 h-6 rounded-full relative transition-colors ${preferencesForm.notifications.push ? 'bg-[var(--primary)]' : 'bg-[var(--glass-border)]'
                                              }`}
                                      >
                                          <motion.div
                                              className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow"
                                              animate={{ left: preferencesForm.notifications.push ? '22px' : '2px' }}
                                              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                                          />
                                      </button>
                                  </div>
                              </div>

                              <div className="mt-4 flex justify-end">
                                  <Button icon={Save} onClick={handleSavePreferences} loading={savingPrefs}>Save Preferences</Button>
                              </div>
                          </GlassCard>
                      </motion.div>

                      <motion.div {...fadeUpInView(0.2)}>
                          <GlassCard hover={false} className="border border-red-500/20">
                              <div className="flex items-center gap-2 mb-3">
                                  <Shield size={18} className="text-red-400" />
                                  <h2 className="text-lg font-semibold text-red-400">Danger Zone</h2>
                              </div>
                              <p className="text-sm text-[var(--text-muted)] mb-4">
                                  Clear local session and cached app data from this browser.
                              </p>
                              <Button variant="danger" icon={Trash2} onClick={clearAppData}>Clear Local Data</Button>
                          </GlassCard>
                      </motion.div>
                  </div>

                  <div className="space-y-6">
                      <div className="lg:sticky lg:top-24 space-y-6">
                          <motion.div {...fadeUpInView(0.08)}>
                              <GlassCard hover={false}>
                                  <h3 className="text-base font-bold text-[var(--text)] mb-3 flex items-center gap-2">
                                      <Bell size={16} className="text-[var(--primary)]" /> Notification Summary
                                  </h3>
                                  <div className="space-y-2 text-sm">
                                      <p className="text-[var(--text-secondary)]">Language: <span className="text-[var(--text)] font-medium">{selectedLanguageLabel}</span></p>
                                      <p className="text-[var(--text-secondary)]">Currency: <span className="text-[var(--text)] font-medium">{preferencesForm.currency}</span></p>
                                      <p className="text-[var(--text-secondary)]">Email Alerts: <span className="text-[var(--text)] font-medium">{preferencesForm.notifications.email ? 'On' : 'Off'}</span></p>
                                      <p className="text-[var(--text-secondary)]">Push Alerts: <span className="text-[var(--text)] font-medium">{preferencesForm.notifications.push ? 'On' : 'Off'}</span></p>
                                  </div>
                              </GlassCard>
                          </motion.div>

                          <motion.div {...fadeUpInView(0.12)}>
                              <GlassCard hover={false}>
                                  <h3 className="text-base font-bold text-[var(--text)] mb-3 flex items-center gap-2">
                                      <Coins size={16} className="text-[var(--primary)]" /> Account Tips
                                  </h3>
                                  <div className="space-y-2 text-xs text-[var(--text-muted)]">
                                      <p>• Keep your email up to date for account recovery.</p>
                                      <p>• Set your preferred currency for better trip budgeting.</p>
                                      <p>• Enable notifications for travel reminders.</p>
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

export default Settings;
