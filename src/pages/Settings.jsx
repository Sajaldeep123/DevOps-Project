import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/Modal';
import { pipelineService } from '../services/pipelineService';
import { authService } from '../services/authService';
import { getApiBaseUrl, resetApiBaseUrl, setApiBaseUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import {
  Save,
  Server,
  RotateCcw,
  Check,
  AlertCircle,
  User,
  Lock,
  Sliders,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import { cn } from '../utils/utils';

export default function Settings() {
  const { user, updateProfile, settings, setSettings } = useAuth();
  const { setTheme: applyAppTheme } = useTheme();
  const { toast } = useToast();

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    role: user?.role || 'DevOps Engineer',
    organization: user?.organization || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPassword, setSavingPassword] = useState(false);

  // Backend / App settings state
  const [apiUrl, setApiUrl] = useState(() => settings?.api_base_url || getApiBaseUrl());
  const [themePref, setThemePref] = useState(() => settings?.theme || 'system');
  const [autoRefresh, setAutoRefresh] = useState(() => Boolean(settings?.auto_refresh));
  const [refreshInterval, setRefreshInterval] = useState(() =>
    String(settings?.refresh_interval || 30)
  );
  const [isTesting, setIsTesting] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadRemoteSettings = useCallback(async () => {
    try {
      const remote = await pipelineService.getSettings();
      if (remote) {
        setSettings(remote);
        setThemePref(remote.theme || 'system');
        applyAppTheme(remote.theme || 'system');
        setAutoRefresh(Boolean(remote.auto_refresh));
        setRefreshInterval(String(remote.refresh_interval || 30));
        if (remote.api_base_url) {
          setApiUrl(remote.api_base_url);
        }
      }
    } catch {
      // Keep current values if backend temporarily fails
    }
  }, [applyAppTheme, setSettings]);

  useEffect(() => {
    loadRemoteSettings();
  }, [loadRemoteSettings]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (profileForm.name.trim().length < 2) {
      toast.error('Full name must be at least 2 characters long.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
        role: profileForm.role.trim(),
        organization: profileForm.organization.trim(),
      });
      toast.success('Profile updated in backend.', 'Profile Saved');
    } catch (err) {
      toast.error(err.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword.length < 6) {
      toast.error('New password must be at least 6 characters long.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      await authService.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password updated successfully.', 'Security Updated');
    } catch (err) {
      toast.error(err.message || 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await pipelineService.getHealth(apiUrl.trim());
      setTestResult({
        success: res.status === 'healthy',
        message: `Connected to backend API (database: ${res.database}).`,
      });
    } catch (err) {
      setTestResult({
        success: false,
        message: err.message || 'Connection failed. Backend server is unreachable.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const cleanedUrl = apiUrl.trim().replace(/\/+$/, '');
    const parsedInterval = parseInt(refreshInterval, 10);

    if (!cleanedUrl.startsWith('http://') && !cleanedUrl.startsWith('https://')) {
      toast.error('API Base URL must start with http:// or https://.');
      return;
    }
    if (isNaN(parsedInterval) || parsedInterval < 5 || parsedInterval > 3600) {
      toast.error('Refresh interval must be between 5 and 3600 seconds.');
      return;
    }

    setIsSavingSettings(true);
    try {
      const updated = await pipelineService.updateSettings(
        {
          api_base_url: cleanedUrl,
          theme: themePref,
          auto_refresh: autoRefresh,
          refresh_interval: parsedInterval,
        },
        cleanedUrl
      );
      setApiBaseUrl(cleanedUrl);
      setSettings(updated);
      applyAppTheme(updated.theme);
      toast.success('Workspace preferences saved to backend.', 'Settings Saved');
    } catch (err) {
      toast.error(err.message || 'Failed to save settings to backend.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleResetDefaults = async () => {
    setResetting(true);
    try {
      const defaultUrl = resetApiBaseUrl();
      const updated = await pipelineService.updateSettings(
        {
          api_base_url: defaultUrl,
          theme: 'system',
          auto_refresh: false,
          refresh_interval: 30,
        },
        defaultUrl
      );
      setApiUrl(defaultUrl);
      setThemePref('system');
      setAutoRefresh(false);
      setRefreshInterval('30');
      setTestResult(null);
      setSettings(updated);
      applyAppTheme('system');
      setResetOpen(false);
      toast.success('Settings restored to defaults.', 'Reset Complete');
    } catch (err) {
      toast.error(err.message || 'Failed to reset settings in backend.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl animate-fade-in">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
          Profile & Workspace Settings
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your engineering profile, security credentials, theme, and backend configuration.
        </p>
      </div>

      {/* User Profile Card */}
      <Card>
        <CardHeader
          title="User Profile"
          subtitle="Your account details persisted in the backend database"
          icon={User}
        />
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={profileForm.email}
                  onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Engineering Role
                </label>
                <input
                  type="text"
                  value={profileForm.role}
                  onChange={(e) => setProfileForm((p) => ({ ...p, role: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Organization / Team
                </label>
                <input
                  type="text"
                  value={profileForm.organization}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, organization: e.target.value }))
                  }
                  placeholder="Optional"
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button type="submit" size="sm" icon={Save} loading={savingProfile}>
                Update Profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Security / Change Password */}
      <Card>
        <CardHeader
          title="Security & Password"
          subtitle="Update your password (refreshes your active session token)"
          icon={Lock}
        />
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Current Password *
                </label>
                <input
                  type="password"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  New Password *
                </label>
                <input
                  type="password"
                  required
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))
                  }
                  placeholder="Min. 6 characters"
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  required
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button type="submit" variant="secondary" size="sm" icon={Lock} loading={savingPassword}>
                Change Password
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Workspace & Backend Configuration */}
      <form onSubmit={handleSaveSettings}>
        <Card>
          <CardHeader
            title="Workspace & Backend Preferences"
            subtitle="Persisted per user in the Flask + MySQL backend"
            icon={Sliders}
          />
          <CardContent className="space-y-6">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                API Base URL
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Server className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                    placeholder="http://localhost:5000/api"
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleTestConnection}
                  loading={isTesting}
                >
                  {isTesting ? 'Testing...' : 'Test Connection'}
                </Button>
              </div>
              {testResult && (
                <div
                  className={cn(
                    'mt-3 p-3 rounded-xl text-xs sm:text-sm flex items-center gap-2 border',
                    testResult.success
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                      : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                  )}
                >
                  {testResult.success ? (
                    <Check className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2.5">
                Appearance Theme
              </label>
              <div className="grid grid-cols-3 gap-3 max-w-md">
                {[
                  { value: 'light', label: 'Light', Icon: Sun },
                  { value: 'dark', label: 'Dark', Icon: Moon },
                  { value: 'system', label: 'System', Icon: Monitor },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setThemePref(opt.value);
                      applyAppTheme(opt.value);
                    }}
                    className={cn(
                      'flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all cursor-pointer',
                      themePref === opt.value
                        ? 'bg-violet-50 dark:bg-violet-950/60 border-violet-500 text-violet-700 dark:text-violet-300 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    )}
                  >
                    <opt.Icon className="w-4 h-4" />
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 cursor-pointer">
                <div>
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-100 block">
                    Dashboard Auto-Refresh
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Automatically poll overview telemetry
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                  className="w-4 h-4 accent-violet-600 rounded"
                />
              </label>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Refresh Interval (seconds)
                </label>
                <input
                  type="number"
                  min="5"
                  max="3600"
                  disabled={!autoRefresh}
                  value={refreshInterval}
                  onChange={(e) => setRefreshInterval(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100 disabled:opacity-50"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                variant="dangerOutline"
                size="sm"
                icon={RotateCcw}
                onClick={() => setResetOpen(true)}
              >
                Reset Defaults
              </Button>
              <Button type="submit" size="sm" icon={Save} loading={isSavingSettings}>
                Save Preferences
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      <ConfirmDialog
        isOpen={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={handleResetDefaults}
        loading={resetting}
        confirmLabel="Reset Settings"
        title="Reset Workspace Preferences"
        message="Reset API URL, theme, and auto-refresh settings back to system defaults in the backend?"
      />
    </div>
  );
}
