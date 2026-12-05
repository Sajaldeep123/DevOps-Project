import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { cn } from '../utils/utils';

const ToastContext = createContext(null);

const toastStyles = {
  success: {
    container: 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-800/60 text-slate-900 dark:text-slate-100',
    iconWrap: 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400',
    Icon: CheckCircle2,
  },
  error: {
    container: 'bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-800/60 text-slate-900 dark:text-slate-100',
    iconWrap: 'bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400',
    Icon: AlertCircle,
  },
  warning: {
    container: 'bg-white dark:bg-slate-900 border-amber-200 dark:border-amber-800/60 text-slate-900 dark:text-slate-100',
    iconWrap: 'bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400',
    Icon: AlertTriangle,
  },
  info: {
    container: 'bg-white dark:bg-slate-900 border-indigo-200 dark:border-indigo-800/60 text-slate-900 dark:text-slate-100',
    iconWrap: 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400',
    Icon: Info,
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, message, type = 'info', duration = 4500 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { id, title, message, type }]);
      if (duration > 0) {
        setTimeout(() => {
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, duration);
      }
      return id;
    },
    []
  );

  const toast = {
    success: (message, title = 'Success') => showToast({ type: 'success', title, message }),
    error: (message, title = 'Error') => showToast({ type: 'error', title, message, duration: 6000 }),
    warning: (message, title = 'Notice') => showToast({ type: 'warning', title, message }),
    info: (message, title = 'Info') => showToast({ type: 'info', title, message }),
  };

  return (
    <ToastContext.Provider value={{ toast, showToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((item) => {
          const style = toastStyles[item.type] || toastStyles.info;
          const IconComponent = style.Icon;
          return (
            <div
              key={item.id}
              className={cn(
                'pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-lg shadow-slate-900/10 dark:shadow-black/40 animate-slide-in-right',
                style.container
              )}
            >
              <div className={cn('p-1.5 rounded-lg shrink-0 mt-0.5', style.iconWrap)}>
                <IconComponent className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                {item.title && (
                  <p className="text-xs font-semibold uppercase tracking-wide opacity-80">
                    {item.title}
                  </p>
                )}
                <p className="text-sm font-medium leading-snug break-words">{item.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
