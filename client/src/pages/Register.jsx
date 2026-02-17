import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, User, UserPlus } from 'lucide-react';
import { fadeUp, scaleIn, fadeIn } from '../utils/motion';
import { useAuth } from '../context/AuthContext';
import { InputField, Button, GlassCard } from '../components/ui';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) { setError('Passwords do not match'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
    setLoading(true);
    const result = await register(name, email, password);
    setLoading(false);
    if (result.success) navigate('/plan');
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0">
        <img src="https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=2000&auto=format&fit=crop" alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-[var(--background)]/80 backdrop-blur-sm" />
      </div>

      <motion.div {...fadeUp} className="relative z-10 w-full max-w-md">
        <GlassCard className="p-8" animate={false}>
          <div className="text-center mb-8">
            <motion.div {...scaleIn}
              className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-white">
              <UserPlus size={32} />
            </motion.div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">Join Tripee</h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">Start exploring cultural treasures</p>
          </div>

          {error && (
            <motion.div {...fadeIn}
              className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-400 text-center">
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <InputField label="Full Name" icon={User} placeholder="John Doe" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} required />
            <InputField label="Email" icon={Mail} type="email" placeholder="your@email.com" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} required />

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[var(--text-secondary)]">Password</label>
              <div className="relative">
                <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input type={showPw ? 'text' : 'password'} value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} placeholder="Min 6 characters" required minLength={6}
                  className="w-full pl-11 pr-12 py-3 text-sm bg-[var(--glass-bg)] backdrop-blur-sm border border-[var(--glass-border)] rounded-xl text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/50 focus:border-[var(--primary)] transition-all" />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors">
                  {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <InputField label="Confirm Password" icon={Lock} type={showPw ? 'text' : 'password'} placeholder="Confirm your password" value={confirm} onChange={(e) => { setConfirm(e.target.value); setError(''); }} required />

            <Button type="submit" loading={loading} className="w-full" size="lg">
              {loading ? 'Creating account...' : 'Sign Up'}
            </Button>
          </form>

          <p className="text-center text-sm text-[var(--text-secondary)] mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-[var(--primary)] font-semibold hover:underline">Login</Link>
          </p>
        </GlassCard>
      </motion.div>
    </div>
  );
};

export default Register;
