import { motion } from 'framer-motion';
import { User, Mail, Shield, LogOut, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { scaleIn } from '../utils/motion';
import { useAuth } from '../context/AuthContext';
import PageTransition from '../components/layout/PageTransition';
import { GlassCard, Button } from '../components/ui';

const Profile = () => {
  const { user, logout } = useAuth();

  const clearLocal = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    toast.success('Local session cleared');
    window.location.href = '/login';
  };

  const initial = (user?.name || 'U').charAt(0).toUpperCase();

  const stats = [
    { label: 'Member since', value: user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '\u2014' },
    { label: 'Role', value: user?.role || 'user' },
  ];

  return (
    <PageTransition>
      <div className="max-w-3xl mx-auto px-6 space-y-8">
        {/* Avatar / hero */}
        <GlassCard className="text-center" hover={false}>
          <motion.div
            {...scaleIn}
            className="w-24 h-24 mx-auto rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-white text-4xl font-bold mb-4 shadow-lg"
          >
            {initial}
          </motion.div>
          <h1 className="text-2xl font-bold text-[var(--text)]">{user?.name || 'User'}</h1>
          <p className="text-[var(--text-secondary)]">{user?.email || '\u2014'}</p>

          <div className="flex justify-center gap-6 mt-6">
            {stats.map((s) => (
              <div key={s.label} className="text-center">
                <p className="text-xs text-[var(--text-muted)]">{s.label}</p>
                <p className="text-sm font-semibold text-[var(--text)] capitalize">{s.value}</p>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Info cards */}
        <GlassCard hover={false}>
          <h2 className="text-lg font-semibold text-[var(--text)] mb-4">Account Details</h2>
          <div className="space-y-4">
            {[
              { icon: User, label: 'Full Name', value: user?.name || '\u2014' },
              { icon: Mail, label: 'Email', value: user?.email || '\u2014' },
              { icon: Shield, label: 'Role', value: user?.role || 'user' },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-3 p-3 rounded-xl bg-[var(--glass-bg)]">
                <div className="w-9 h-9 rounded-lg bg-[var(--primary)]/20 flex items-center justify-center shrink-0">
                  <Icon size={18} className="text-[var(--primary)]" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-[var(--text-muted)]">{label}</p>
                  <p className="text-sm font-medium text-[var(--text)] truncate">{value}</p>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Actions */}
        <GlassCard hover={false}>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" icon={LogOut} onClick={logout}>Logout</Button>
            <Button variant="ghost" icon={Trash2} onClick={clearLocal}>Clear Local Session</Button>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-4">Profile editing is not yet available via the API.</p>
        </GlassCard>
      </div>
    </PageTransition>
  );
};

export default Profile;
