import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader, Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * OAuth callback handler.
 * Receives token + refresh from the URL and stores them.
 */
const AuthCallback = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { updateUser } = useAuth();
  const [error, setError] = useState(null);

  useEffect(() => {
    const token = searchParams.get('token');
    const refresh = searchParams.get('refresh');

    if (!token || !refresh) {
      setError('Authentication failed. Missing tokens.');
      setTimeout(() => navigate('/login', { replace: true }), 2000);
      return;
    }

    // Store tokens
    localStorage.setItem('accessToken', token);
    localStorage.setItem('refreshToken', refresh);

    // Decode the JWT to get user info (basic decode, not verification)
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const userData = {
        id: payload.sub,
        email: payload.email,
        name: payload.name || '',
        role: payload.role || 'user',
      };
      localStorage.setItem('user', JSON.stringify(userData));
      if (updateUser) updateUser(userData);
    } catch {
      // Will be resolved on next API call
    }

    // Force page reload to pick up auth state
    window.location.href = '/plan';
  }, [searchParams, navigate, updateUser]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <p className="text-red-400 text-sm mb-2">{error}</p>
        <p className="text-[var(--text-muted)] text-xs">Redirecting to login...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-4">
      <Compass size={40} className="text-[var(--primary)]" />
      <Loader size={24} className="animate-spin text-[var(--primary)]" />
      <p className="text-sm text-[var(--text-secondary)]">Completing sign in...</p>
    </div>
  );
};

export default AuthCallback;
