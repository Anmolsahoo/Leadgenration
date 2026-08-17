import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

export type ToastType = 'success' | 'error' | 'info';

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
  success: (title: string, description?: string | undefined) => void;
  error: (title: string, description?: string | undefined) => void;
  info: (title: string, description?: string | undefined) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let toastGlobal: {
  success: (title: string, description?: string | undefined) => void;
  error: (title: string, description?: string | undefined) => void;
  info: (title: string, description?: string | undefined) => void;
} | null = null;

export const toast = {
  success: (title: string, description?: string | undefined) => toastGlobal?.success(title, description),
  error: (title: string, description?: string | undefined) => toastGlobal?.error(title, description),
  info: (title: string, description?: string | undefined) => toastGlobal?.info(title, description),
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ type, title, description, duration = 4000 }: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, description, duration }]);
    },
    [],
  );

  const success = useCallback(
    (title: string, description?: string | undefined) => {
      addToast({ type: 'success', title, description });
    },
    [addToast],
  );

  const error = useCallback(
    (title: string, description?: string | undefined) => {
      addToast({ type: 'error', title, description });
    },
    [addToast],
  );

  const info = useCallback(
    (title: string, description?: string | undefined) => {
      addToast({ type: 'info', title, description });
    },
    [addToast],
  );

  useEffect(() => {
    toastGlobal = { success, error, info };
  }, [success, error, info]);

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast, success, error, info }}>
      {children}
      <Toaster />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

function Toaster() {
  const { toasts, removeToast } = useToast();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-md w-full px-4 sm:px-0"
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
    success: <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />,
    error: <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />,
    info: <Info className="h-5 w-5 text-sky-400 shrink-0" />,
  };

  const borders = {
    success: 'border-emerald-500/30 bg-slate-900/95 text-emerald-300',
    error: 'border-rose-500/30 bg-slate-900/95 text-rose-300',
    info: 'border-sky-500/30 bg-slate-900/95 text-sky-300',
  };

  return (
    <div
      role="status"
      className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-2xl backdrop-blur transition-all animate-in fade-in slide-in-from-bottom-2 ${
        borders[item.type]
      }`}
    >
      {icons[item.type]}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-white">{item.title}</p>
        {item.description && (
          <p className="mt-0.5 text-xs text-slate-300 break-words">{item.description}</p>
        )}
      </div>
      <button
        type="button"
        aria-label="Dismiss toast"
        onClick={onDismiss}
        className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
