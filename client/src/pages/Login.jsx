import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, Loader, Mountain } from 'lucide-react';
import { fadeUp, scaleIn } from '../utils/motion';
import { useAuth } from '../context/AuthContext';
import { InputField, Button, GlassCard } from '../components/ui';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const result = await login(email, password);
    setLoading(false);
    if (result.success) navigate('/plan');
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12">
      {/* BG */}
      <div className="absolute inset-0">
        <img src="https://images.unsplash.com/photo-1488646953014-85cb44e25828?q=80&w=2000&auto=format&fit=crop" alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-[var(--background)]/80 backdrop-blur-sm" />
      </div>

      <motion.div {...fadeUp} className="relative z-10 w-full max-w-md">
        <GlassCard className="p-8" animate={false}>
          {/* Header */}
          <div className="text-center mb-8">
            <motion.div {...scaleIn}
              className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-white">
              <Mountain size={32} />
            </motion.div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">Welcome Back</h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">Login to continue your cultural journey</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <InputField label="Email" icon={Mail} type="email" placeholder="your@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[var(--text-secondary)]">Password</label>
              <div className="relative">
                <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className="w-full pl-11 pr-12 py-3 text-sm bg-[var(--glass-bg)] backdrop-blur-sm border border-[var(--glass-border)] rounded-xl text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/50 focus:border-[var(--primary)] transition-all"
                />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors">
                  {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="text-right">
              <Link to="/forgot-password" className="text-xs text-[var(--primary)] hover:underline">Forgot password?</Link>
            </div>

            <Button type="submit" loading={loading} className="w-full" size="lg">
              {loading ? 'Logging in...' : 'Login'}
            </Button>
          </form>

          <p className="text-center text-sm text-[var(--text-secondary)] mt-6">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="text-[var(--primary)] font-semibold hover:underline">Sign up</Link>
          </p>

          {/* Demo */}
          <div className="mt-6 p-4 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] text-center space-y-1">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">Demo Accounts</p>
            <p className="text-xs text-[var(--text-muted)]">Admin: admin@tripee.com / admin123</p>
            <p className="text-xs text-[var(--text-muted)]">User: demo@tripee.com / demo123</p>
          </div>
        </GlassCard>
      </motion.div>
    </div>
  );
};

export default Login;
