import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';
import { pipelineService } from '../services/pipelineService';
import { clearAuthToken, getAuthToken } from '../services/api';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getAuthToken()));
  const [settings, setSettings] = useState(null);
  const { setTheme } = useTheme();

  const syncUserSettings = useCallback(async () => {
    try {
      const remoteSettings = await pipelineService.getSettings();
      setSettings(remoteSettings);
      if (remoteSettings?.theme) {
        setTheme(remoteSettings.theme);
      }
    } catch {
      // Non-fatal: keep default theme if settings endpoint fails temporarily
    }
  }, [setTheme]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      return;
    }

    let cancelled = false;
    authService
      .getMe()
      .then((fetchedUser) => {
        if (cancelled) return;
        setUser(fetchedUser);
        return syncUserSettings();
      })
      .catch(() => {
        if (cancelled) return;
        clearAuthToken();
        setUser(null);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [syncUserSettings]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setSettings(null);
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  const login = useCallback(
    async (credentials) => {
      const res = await authService.login(credentials);
      setUser(res.user);
      await syncUserSettings();
      return res.user;
    },
    [syncUserSettings]
  );

  const register = useCallback(
    async (payload) => {
      const res = await authService.register(payload);
      setUser(res.user);
      await syncUserSettings();
      return res.user;
    },
    [syncUserSettings]
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setSettings(null);
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const updatedUser = await authService.updateProfile(payload);
    setUser(updatedUser);
    return updatedUser;
  }, []);

  const refreshSettings = useCallback(async () => {
    await syncUserSettings();
  }, [syncUserSettings]);

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        setSettings,
        isAuthenticated: Boolean(user),
        loading,
        login,
        register,
        logout,
        updateProfile,
        refreshSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
