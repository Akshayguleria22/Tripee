import { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, Eye, EyeOff, Mountain, CheckCircle } from 'lucide-react';
import { fadeUp, scaleIn } from '../utils/motion';
import { authAPI } from '../services/api';
import { handleApiResponse, extractErrorMessage } from '../utils/apiHelpers';
import toast from 'react-hot-toast';
import { InputField, Button, GlassCard } from '../components/ui';

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setError('Invalid or missing reset token. Please request a new reset link.');
    }
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const response = await authAPI.resetPassword(token, password);
      handleApiResponse(response);
      setSuccess(true);
      toast.success('Password reset successfully!');
    } catch (err) {
      const msg = extractErrorMessage(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12">
      {/* BG */}
      <div className="absolute inset-0">
        <img
          src="https://images.unsplash.com/photo-1488646953014-85cb44e25828?q=80&w=2000&auto=format&fit=crop"
          alt=""
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-[var(--background)]/80 backdrop-blur-sm" />
      </div>

      <motion.div
        {...fadeUp}
        className="relative z-10 w-full max-w-md"
      >
        <GlassCard className="p-8" animate={false}>
          {/* Header */}
          <div className="text-center mb-8">
            <motion.div
              {...scaleIn}
              className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-white"
            >
              {success ? <CheckCircle size={32} /> : <Mountain size={32} />}
            </motion.div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">
              {success ? 'Password Reset' : 'Set New Password'}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              {success ? 'Your password has been updated' : 'Enter your new password below'}
            </p>
          </div>

          {error && !success && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-400 text-center"
            >
              {error}
            </motion.div>
          )}

          {success ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/30 text-center">
                <p className="text-sm text-green-400">
                  Your password has been reset successfully. You can now log in with your new password.
                </p>
              </div>
              <Link to="/login">
                <Button className="w-full" size="lg">
                  Go to Login
                </Button>
              </Link>
            </div>
          ) : token ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[var(--text-secondary)]">
                  New Password
                </label>
                <div className="relative">
                  <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(''); }}
                    placeholder="Min 6 characters"
                    required
                    minLength={6}
                    className="w-full pl-11 pr-12 py-3 text-sm bg-[var(--glass-bg)] backdrop-blur-sm border border-[var(--glass-border)] rounded-xl text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/50 focus:border-[var(--primary)] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
                  >
                    {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <InputField
                label="Confirm Password"
                icon={Lock}
                type={showPw ? 'text' : 'password'}
                placeholder="Confirm your password"
                value={confirm}
                onChange={(e) => { setConfirm(e.target.value); setError(''); }}
                required
              />

              <Button type="submit" loading={loading} className="w-full" size="lg">
                {loading ? 'Resetting...' : 'Reset Password'}
              </Button>
            </form>
          ) : (
            <div className="space-y-4">
              <Link to="/forgot-password">
                <Button className="w-full" size="lg">
                  Request New Reset Link
                </Button>
              </Link>
            </div>
          )}

          <p className="text-center text-sm text-[var(--text-secondary)] mt-6">
            <Link to="/login" className="text-[var(--primary)] font-semibold hover:underline">
              Back to Login
            </Link>
          </p>
        </GlassCard>
      </motion.div>
    </div>
  );
};

export default ResetPassword;
