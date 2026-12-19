import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { ROLE_HOME } from '../utils/format';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('worksphere_token'));
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem('worksphere_token');
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const savedToken = localStorage.getItem('worksphere_token');
    if (!savedToken) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.data.user);
      setToken(savedToken);
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
    const handleUnauthorized = () => clearSession();
    window.addEventListener('worksphere:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('worksphere:unauthorized', handleUnauthorized);
  }, [refreshUser, clearSession]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    const { token: newToken, user: loggedInUser } = data.data;
    localStorage.setItem('worksphere_token', newToken);
    setToken(newToken);
    setUser(loggedInUser);
    return loggedInUser;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    const { token: newToken, user: newUser } = data.data;
    localStorage.setItem('worksphere_token', newToken);
    setToken(newToken);
    setUser(newUser);
    return newUser;
  };

  const logout = async () => {
    try {
      if (token) await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    } finally {
      clearSession();
    }
  };

  const homePath = user ? ROLE_HOME[user.role] || '/employee/dashboard' : '/login';

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, register, logout, refreshUser, setUser, homePath }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
