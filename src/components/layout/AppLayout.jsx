import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  PlaySquare,
  BarChart2,
  Zap,
  Bug,
  GitCompare,
  Settings as SettingsIcon,
  Menu,
  Bell,
  X,
  LogOut,
  ChevronDown,
  Sun,
  Moon,
  Monitor,
  UserCheck,
  AlertTriangle,
  CheckCircle2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { cn } from '../../utils/utils';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { pipelineService } from '../../services/pipelineService';

const navGroups = [
  {
    label: 'Observability',
    items: [
      { name: 'Overview', path: '/', icon: LayoutDashboard, subtitle: 'Executive pipeline telemetry & KPIs' },
      { name: 'Pipeline Runs', path: '/runs', icon: PlaySquare, subtitle: 'Manage executions, stages & logs' },
      { name: 'Stage Analytics', path: '/analytics', icon: BarChart2, subtitle: 'Bottleneck detection & stage metrics' },
    ],
  },
  {
    label: 'Quality & ROI',
    items: [
      { name: 'Optimization Center', path: '/optimization', icon: Zap, subtitle: 'Rule-based recommendations & actions' },
      { name: 'Mutation Testing', path: '/mutation', icon: Bug, subtitle: 'Fault injection & test suite coverage' },
      { name: 'Performance Comparison', path: '/comparison', icon: GitCompare, subtitle: 'Baseline vs. optimized ROI calculator' },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { name: 'Settings', path: '/settings', icon: SettingsIcon, subtitle: 'Profile, security & API configuration' },
    ],
  },
];

const allNavItems = navGroups.flatMap((g) => g.items);

function getInitials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function AppLayout() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [backendStatus, setBackendStatus] = useState('checking'); // 'connected' | 'disconnected' | 'checking'

  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, settings, setSettings } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const userMenuRef = useRef(null);
  const notifRef = useRef(null);

  const currentNav =
    allNavItems.find(
      (nav) => nav.path === location.pathname || (nav.path !== '/' && location.pathname.startsWith(nav.path))
    ) || allNavItems[0];

  const loadHeaderSignals = useCallback(async () => {
    try {
      const [health, recs, failedRuns] = await Promise.all([
        pipelineService.getHealth(),
        pipelineService.getRecommendations(),
        pipelineService.getRuns({ status: 'failed' }),
      ]);
      setBackendStatus(health?.status === 'healthy' ? 'connected' : 'disconnected');

      const pendingRecs = recs
        .filter((r) => !r.reviewed)
        .slice(0, 3)
        .map((r) => ({
          id: `rec-${r.id}`,
          type: 'recommendation',
          title: r.title,
          detail: `${r.stage} • ${r.priority} priority`,
          path: '/optimization',
        }));

      const recentFailed = failedRuns.slice(0, 3).map((run) => ({
        id: `run-${run.id}`,
        type: 'failure',
        title: `${run.workflowName} failed`,
        detail: `${run.id} on ${run.branch}`,
        path: `/runs?id=${encodeURIComponent(run.id)}`,
      }));

      setAlerts([...recentFailed, ...pendingRecs]);
    } catch {
      setBackendStatus('disconnected');
    }
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active) loadHeaderSignals();
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [loadHeaderSignals, location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCycleTheme = async () => {
    const order = ['light', 'dark', 'system'];
    const nextTheme = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(nextTheme);
    try {
      const updated = await pipelineService.updateSettings({
        theme: nextTheme,
        api_base_url: settings?.api_base_url,
      });
      setSettings(updated);
      toast.info(`Theme switched to ${nextTheme} mode.`, 'Appearance');
    } catch (err) {
      toast.error(err.message || 'Could not save theme preference to backend.');
    }
  };

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout();
    toast.info('You have been signed out.', 'Signed Out');
    navigate('/login', { replace: true });
  };

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-navy-950 overflow-hidden font-sans transition-colors">
      {/* Mobile Sidebar Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-68 bg-navy-900 dark:bg-slate-950 text-slate-300 border-r border-slate-800/80 transform transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 flex flex-col shrink-0',
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between h-16 px-5 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-violet-600 text-white shadow-lg shadow-violet-600/25">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <span className="text-base font-bold text-white tracking-tight block leading-none">
                DevOps Optimizer
              </span>
              <span className="text-[11px] text-slate-400">Pipeline Intelligence</span>
            </div>
          </div>
          <button
            type="button"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3.5 py-5 space-y-6 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                        isActive
                          ? 'bg-violet-600/15 text-violet-300 border border-violet-500/25 shadow-xs'
                          : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 border border-transparent'
                      )
                    }
                  >
                    <item.icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.name}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar User Summary */}
        <div className="p-3.5 border-t border-slate-800/80 bg-slate-950/40">
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/70">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">{user?.name || 'Authenticated User'}</p>
              <p className="text-xs text-slate-400 truncate">{user?.role || user?.email}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Top Navbar */}
        <header className="flex items-center justify-between h-16 px-4 sm:px-6 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentNav.name}
              </h1>
              <p className="hidden md:block text-xs text-slate-500 dark:text-slate-400 truncate">
                {currentNav.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Live Backend Status */}
            <div
              className={cn(
                'hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border',
                backendStatus === 'connected'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                  : backendStatus === 'disconnected'
                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              )}
              title="Backend API connection status"
            >
              {backendStatus === 'connected' ? (
                <Wifi className="w-3.5 h-3.5" />
              ) : (
                <WifiOff className="w-3.5 h-3.5" />
              )}
              <span>
                {backendStatus === 'connected'
                  ? 'API Connected'
                  : backendStatus === 'disconnected'
                  ? 'API Offline'
                  : 'Checking...'}
              </span>
            </div>

            {/* Theme Cycle */}
            <button
              type="button"
              onClick={handleCycleTheme}
              title={`Theme: ${theme} (click to switch)`}
              className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Switch theme"
            >
              <ThemeIcon className="w-4 h-4" />
            </button>

            {/* Notifications Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Workspace alerts"
              >
                <Bell className="w-4 h-4" />
                {alerts.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white dark:ring-slate-900" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl z-50 overflow-hidden animate-fade-in">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Pipeline Alerts
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {alerts.length} active
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {alerts.length > 0 ? (
                      alerts.map((alert) => (
                        <button
                          key={alert.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate(alert.path);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-start gap-3"
                        >
                          <div
                            className={cn(
                              'p-1.5 rounded-lg mt-0.5 shrink-0',
                              alert.type === 'failure'
                                ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400'
                                : 'bg-violet-100 dark:bg-violet-950/70 text-violet-600 dark:text-violet-400'
                            )}
                          >
                            {alert.type === 'failure' ? (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            ) : (
                              <Zap className="w-3.5 h-3.5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {alert.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {alert.detail}
                            </p>
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="px-4 py-8 text-center">
                        <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          All clear — no pending alerts
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div className="relative pl-2 sm:pl-3 border-l border-slate-200 dark:border-slate-800" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                className="flex items-center gap-2.5 p-1 pr-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                  {getInitials(user?.name)}
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                    {user?.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                    {user?.role}
                  </p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl z-50 overflow-hidden animate-fade-in">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {user?.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
                    {user?.organization && (
                      <p className="text-[11px] text-violet-600 dark:text-violet-400 font-medium mt-1 truncate">
                        {user.organization}
                      </p>
                    )}
                  </div>
                  <div className="p-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/settings');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4 text-slate-400" />
                      Profile & Settings
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
