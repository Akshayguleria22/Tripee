import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../services/api';
import { handleApiResponse, extractErrorMessage } from '../utils/apiHelpers';
import toast from 'react-hot-toast';

const AuthContext = createContext(null);

const isUsableStoredValue = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed === 'undefined' || trimmed === 'null') return false;
  return true;
};

const safeJsonParse = (value) => {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const getDefaultNameFromEmail = (email) => {
  if (!isUsableStoredValue(email)) return 'User';
  const localPart = String(email).split('@')[0] || '';
  const cleaned = localPart.replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return 'User';
  return cleaned
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const normalizeUserData = (rawUser) => {
  if (!rawUser || typeof rawUser !== 'object') return null;

  const nextEmail = typeof rawUser.email === 'string' ? rawUser.email.trim().toLowerCase() : '';
  const nextName = typeof rawUser.name === 'string' && rawUser.name.trim()
    ? rawUser.name.trim()
    : getDefaultNameFromEmail(nextEmail);

  return {
    ...rawUser,
    email: nextEmail || rawUser.email,
    name: nextName,
  };
};

/** Clear every auth-related localStorage key */
const clearAuthStorage = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const response = await authAPI.getMe();
      const data = handleApiResponse(response);
      const normalizedUser = normalizeUserData(data?.user || data);

      if (normalizedUser) {
        localStorage.setItem('user', JSON.stringify(normalizedUser));
        setUser(normalizedUser);
        setIsAuthenticated(true);
      }
    } catch {
      // Ignore refresh failures here; existing auth interceptor handles hard auth failures
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    const userData = localStorage.getItem('user');

    const hasToken = isUsableStoredValue(token);
    const hasUser = isUsableStoredValue(userData);

    if (hasToken && hasUser) {
      const parsedUser = safeJsonParse(userData);
      if (parsedUser && typeof parsedUser === 'object') {
        setUser(normalizeUserData(parsedUser));
        setIsAuthenticated(true);
      } else {
        clearAuthStorage();
      }
    } else if (hasToken || hasUser) {
      clearAuthStorage();
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    if (!loading && isAuthenticated) {
      refreshUser();
    }
  }, [loading, isAuthenticated, refreshUser]);

  const login = useCallback(async (email, password) => {
    try {
      const response = await authAPI.login({ email, password });
      const data = handleApiResponse(response);
      const { user: userData, tokens } = data;
      const normalizedUser = normalizeUserData(userData);

      if (!normalizedUser || !tokens?.accessToken) {
        throw new Error('Invalid login response');
      }

      localStorage.setItem('accessToken', tokens.accessToken);
      if (tokens.refreshToken) localStorage.setItem('refreshToken', tokens.refreshToken);
      localStorage.setItem('user', JSON.stringify(normalizedUser));

      setUser(normalizedUser);
      setIsAuthenticated(true);

      toast.success(`Welcome back, ${normalizedUser.name || 'User'}!`);
      return { success: true };
    } catch (error) {
      const message = extractErrorMessage(error);
      toast.error(message);
      return { success: false, error: message };
    }
  }, []);

  const register = useCallback(async (name, email, password) => {
    try {
      const response = await authAPI.register({ name, email, password });
      const data = handleApiResponse(response);
      const { user: userData, tokens } = data;
      const normalizedUser = normalizeUserData(userData);

      if (!normalizedUser || !tokens?.accessToken) {
        throw new Error('Invalid registration response');
      }

      localStorage.setItem('accessToken', tokens.accessToken);
      if (tokens.refreshToken) localStorage.setItem('refreshToken', tokens.refreshToken);
      localStorage.setItem('user', JSON.stringify(normalizedUser));

      setUser(normalizedUser);
      setIsAuthenticated(true);

      toast.success(`Welcome to Tripee, ${normalizedUser.name || 'User'}!`);
      return { success: true };
    } catch (error) {
      const message = extractErrorMessage(error);
      toast.error(message);
      return { success: false, error: message };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        await authAPI.logout(refreshToken);
      }
    } catch (error) {
      console.error('Logout API error (non-critical):', error);
    } finally {
      clearAuthStorage();
      setUser(null);
      setIsAuthenticated(false);
      toast.success('Logged out successfully');
    }
  }, []);

  const updateUser = useCallback((updatedData) => {
    setUser((prev) => {
      const updatedUser = normalizeUserData({ ...prev, ...updatedData });
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return updatedUser;
    });
  }, []);

  const value = {
    user,
    loading,
    isAuthenticated,
    login,
    register,
    logout,
    updateUser,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
