import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string | undefined;
  duration?: number | undefined;
}

interface ToastContextValue {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
  success: (title: string, description?: string, duration?: number) => string;
  error: (title: string, description?: string, duration?: number) => string;
  info: (title: string, description?: string, duration?: number) => string;
  warning: (title: string, description?: string, duration?: number) => string;
}

const ToastContext = createContext<ToastContextValue | null>(null);

type ToastSubscriber = (toasts: ToastItem[]) => void;
let toastsStore: ToastItem[] = [];
const subscribers = new Set<ToastSubscriber>();

function notifySubscribers() {
  const snapshot = [...toastsStore];
  subscribers.forEach((subscriber) => {
    try {
      subscriber(snapshot);
    } catch {
      // ignore subscriber error
    }
  });
}

export interface ToastOptions {
  type?: ToastType | undefined;
  title: string;
  description?: string | undefined;
  duration?: number | undefined;
}

export const toast = {
  show: (options: ToastOptions): string => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newItem: ToastItem = {
      id,
      type: options.type ?? 'info',
      title: options.title,
      description: options.description,
      duration: options.duration ?? 4000,
    };
    toastsStore = [...toastsStore, newItem];
    notifySubscribers();
    return id;
  },
  success: (
    title: string,
    description?: string | undefined,
    duration?: number | undefined,
  ): string => {
    return toast.show({ type: 'success', title, description, duration });
  },
  error: (
    title: string,
    description?: string | undefined,
    duration?: number | undefined,
  ): string => {
    return toast.show({ type: 'error', title, description, duration });
  },
  info: (
    title: string,
    description?: string | undefined,
    duration?: number | undefined,
  ): string => {
    return toast.show({ type: 'info', title, description, duration });
  },
  warning: (
    title: string,
    description?: string | undefined,
    duration?: number | undefined,
  ): string => {
    return toast.show({ type: 'warning', title, description, duration });
  },
  dismiss: (id: string) => {
    toastsStore = toastsStore.filter((t) => t.id !== id);
    notifySubscribers();
  },
  clear: () => {
    toastsStore = [];
    notifySubscribers();
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>(toastsStore);

  useEffect(() => {
    subscribers.add(setToasts);
    setToasts([...toastsStore]);
    return () => {
      subscribers.delete(setToasts);
    };
  }, []);

  const addToast = useCallback((t: Omit<ToastItem, 'id'>) => {
    toast.show(t);
  }, []);

  const removeToast = useCallback((id: string) => {
    toast.dismiss(id);
  }, []);

  return (
    <ToastContext.Provider
      value={{
        toasts,
        addToast,
        removeToast,
        success: toast.success,
        error: toast.error,
        info: toast.info,
        warning: toast.warning,
      }}
    >
      {children}
      <Toaster />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    return {
      toasts: toastsStore,
      addToast: (t: Omit<ToastItem, 'id'>) => toast.show(t),
      removeToast: toast.dismiss,
      success: toast.success,
      error: toast.error,
      info: toast.info,
      warning: toast.warning,
    };
  }
  return context;
}

export function Toaster() {
  const { toasts, removeToast } = useToast();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[99999] flex flex-col gap-2.5 max-w-md w-full px-4 sm:px-0"
    >
      {toasts.map((t) => (
        <ToastCard key={t.id} item={t} onDismiss={() => removeToast(t.id)} />
      ))}
    </div>
  );
}

function ToastCard({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  useEffect(() => {
    if (!item.duration) return;
    const timer = setTimeout(onDismiss, item.duration);
    return () => clearTimeout(timer);
  }, [item.duration, onDismiss]);

  const icons = {
    success: <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />,
    error: <AlertCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />,
    info: <Info className="h-5 w-5 text-sky-400 shrink-0 mt-0.5" />,
    warning: <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />,
  };

  const borders = {
    success:
      'border-emerald-500/40 bg-slate-900/95 text-emerald-300 shadow-xl shadow-emerald-950/30',
    error: 'border-rose-500/40 bg-slate-900/95 text-rose-300 shadow-xl shadow-rose-950/30',
    info: 'border-sky-500/40 bg-slate-900/95 text-sky-300 shadow-xl shadow-sky-950/30',
    warning: 'border-amber-500/40 bg-slate-900/95 text-amber-300 shadow-xl shadow-amber-950/30',
  };

  return (
    <div
      role="status"
      className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-2xl backdrop-blur-md transition-all toast-enter ${
        borders[item.type]
      }`}
    >
      {icons[item.type]}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-white leading-tight">{item.title}</p>
        {item.description && (
          <p className="mt-1 text-xs text-slate-300 leading-normal break-words">
            {item.description}
          </p>
        )}
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onDismiss}
        className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
