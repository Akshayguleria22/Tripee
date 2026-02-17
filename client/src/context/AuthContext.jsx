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

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    const userData = localStorage.getItem('user');

    const hasToken = isUsableStoredValue(token);
    const hasUser = isUsableStoredValue(userData);

    if (hasToken && hasUser) {
      const parsedUser = safeJsonParse(userData);
      if (parsedUser && typeof parsedUser === 'object') {
        setUser(parsedUser);
        setIsAuthenticated(true);
      } else {
        clearAuthStorage();
      }
    } else if (hasToken || hasUser) {
      clearAuthStorage();
    }

    setLoading(false);
  }, []);

  const login = useCallback(async (email, password) => {
    try {
      const response = await authAPI.login({ email, password });
      const data = handleApiResponse(response);
      const { user: userData, tokens } = data;

      if (!userData || !tokens?.accessToken) {
        throw new Error('Invalid login response');
      }

      localStorage.setItem('accessToken', tokens.accessToken);
      if (tokens.refreshToken) localStorage.setItem('refreshToken', tokens.refreshToken);
      localStorage.setItem('user', JSON.stringify(userData));

      setUser(userData);
      setIsAuthenticated(true);

      toast.success(`Welcome back, ${userData.name || 'User'}!`);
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

      if (!userData || !tokens?.accessToken) {
        throw new Error('Invalid registration response');
      }

      localStorage.setItem('accessToken', tokens.accessToken);
      if (tokens.refreshToken) localStorage.setItem('refreshToken', tokens.refreshToken);
      localStorage.setItem('user', JSON.stringify(userData));

      setUser(userData);
      setIsAuthenticated(true);

      toast.success(`Welcome to Tripee, ${userData.name || 'User'}!`);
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
      const updatedUser = { ...prev, ...updatedData };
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
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
