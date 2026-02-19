import { Globe, Trash2, Palette } from 'lucide-react';
import toast from 'react-hot-toast';
import PageTransition from '../components/layout/PageTransition';
import { GlassCard, Button, ThemeSwitcher } from '../components/ui';

const Settings = () => {
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';

  const clearAppData = () => {
    localStorage.removeItem('accessToken'); localStorage.removeItem('refreshToken');
    localStorage.removeItem('user'); localStorage.removeItem('favoriteArtifactIds');
    toast.success('Local app data cleared'); window.location.href = '/';
  };

  return (
    <PageTransition>
      <div className="max-w-3xl mx-auto px-6 space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text)]">Settings</h1>
          <p className="text-[var(--text-secondary)] mt-1">Personalize your experience</p>
        </div>

        {/* Theme */}
        <GlassCard hover={false}>
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center"><Palette size={18} className="text-white" /></div>
            <div><h2 className="text-lg font-semibold text-[var(--text)]">Theme</h2><p className="text-xs text-[var(--text-muted)]">Choose your preferred look</p></div>
          </div>
          <ThemeSwitcher variant="full" />
        </GlassCard>

        {/* API info */}
        <GlassCard hover={false}>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-lg bg-[var(--primary)]/20 flex items-center justify-center"><Globe size={18} className="text-[var(--primary)]" /></div>
            <h2 className="text-lg font-semibold text-[var(--text)]">API</h2>
          </div>
          <div className="p-3 rounded-xl bg-[var(--glass-bg)]">
            <p className="text-xs text-[var(--text-muted)]">Base URL</p>
            <p className="text-sm font-mono text-[var(--text)]">{apiUrl}</p>
          </div>
        </GlassCard>

        {/* Danger zone */}
        <GlassCard hover={false} className="border border-red-500/20">
          <h2 className="text-lg font-semibold text-red-400 mb-2">Danger Zone</h2>
          <p className="text-sm text-[var(--text-muted)] mb-4">This clears tokens, cached user data, and favorites.</p>
          <Button variant="danger" icon={Trash2} onClick={clearAppData}>Clear Local App Data</Button>
        </GlassCard>
      </div>
    </PageTransition>
  );
};

export default Settings;
