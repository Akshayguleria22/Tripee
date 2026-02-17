import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, ArrowLeft, Mountain } from 'lucide-react';
import { fadeUp, scaleIn } from '../utils/motion';
import { authAPI } from '../services/api';
import { handleApiResponse, extractErrorMessage } from '../utils/apiHelpers';
import toast from 'react-hot-toast';
import { InputField, Button, GlassCard } from '../components/ui';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) { toast.error('Please enter your email'); return; }

    setLoading(true);
    try {
      const response = await authAPI.forgotPassword(email.trim());
      handleApiResponse(response);
      setSent(true);
      toast.success('If that email exists, a reset link has been sent');
    } catch (error) {
      // Backend intentionally returns success even for unknown emails,
      // so a real error here is a server/network issue.
      toast.error(extractErrorMessage(error));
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
              <Mountain size={32} />
            </motion.div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] bg-clip-text text-transparent">
              Forgot Password
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              {sent
                ? 'Check your email for a reset link'
                : "Enter your email and we'll send a reset link"}
            </p>
          </div>

          {sent ? (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/30 text-center">
                <p className="text-sm text-green-400">
                  If an account exists for <strong>{email}</strong>, you will receive a password reset email shortly.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                <Button variant="secondary" onClick={() => setSent(false)} className="w-full">
                  Try another email
                </Button>
                <Link to="/login" className="w-full">
                  <Button variant="ghost" icon={ArrowLeft} className="w-full">
                    Back to Login
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <InputField
                label="Email"
                icon={Mail}
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <Button type="submit" loading={loading} className="w-full" size="lg">
                {loading ? 'Sending...' : 'Send Reset Link'}
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-[var(--text-secondary)] mt-6">
            Remember your password?{' '}
            <Link to="/login" className="text-[var(--primary)] font-semibold hover:underline">
              Login
            </Link>
          </p>
        </GlassCard>
      </motion.div>
    </div>
  );
};

export default ForgotPassword;
