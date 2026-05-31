'use client';
import { createContext, useContext, useState, useCallback, type ReactNode, createElement } from 'react';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const icons = {
  success: <CheckCircle size={16} className="text-green-500 shrink-0" />,
  error: <AlertCircle size={16} className="text-red-500 shrink-0" />,
  info: <Info size={16} className="text-blue-500 shrink-0" />,
  warning: <AlertCircle size={16} className="text-amber-500 shrink-0" />,
};

const bgMap: Record<ToastType, string> = {
  success: 'border-green-200 bg-green-50',
  error: 'border-red-200 bg-red-50',
  info: 'border-blue-200 bg-blue-50',
  warning: 'border-amber-200 bg-amber-50',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((message: string, type: ToastType = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  const remove = (id: string) => setToasts(prev => prev.filter(t => t.id !== id));

  return createElement(
    ToastContext.Provider,
    { value: { toast } },
    children,
    createElement(
      'div',
      { className: 'fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none' },
      toasts.map(t =>
        createElement(
          'div',
          {
            key: t.id,
            className: cn(
              'flex items-center gap-3 px-4 py-3 rounded-lg border shadow-lg pointer-events-auto max-w-sm animate-slide-in',
              bgMap[t.type]
            ),
          },
          icons[t.type],
          createElement('span', { className: 'text-sm font-medium text-[#0F172A] flex-1' }, t.message),
          createElement(
            'button',
            { onClick: () => remove(t.id), className: 'text-[#64748B] hover:text-[#0F172A]' },
            createElement(X, { size: 14 })
          )
        )
      )
    )
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be inside ToastProvider');
  return ctx.toast;
}
