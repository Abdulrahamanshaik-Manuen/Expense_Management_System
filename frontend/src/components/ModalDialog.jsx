import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

let enqueueDialog = null;
const pendingQueue = [];

const normalizeOptions = (input, extra = {}, mode = 'alert') => {
  const opts = typeof input === 'string' ? { message: input, ...extra } : { ...input, ...extra };
  const defaultTitle = mode === 'confirm' ? 'Confirm Action' : opts.variant === 'success' ? 'Success' : 'Notice';
  return {
    mode,
    title: opts.title || defaultTitle,
    message: opts.message || '',
    variant: opts.variant || (mode === 'confirm' ? 'warning' : 'error'),
    confirmText: opts.confirmText || (mode === 'confirm' ? 'Confirm' : 'OK'),
    cancelText: opts.cancelText || 'Cancel',
  };
};

const openDialog = (payload) =>
  new Promise((resolve) => {
    const item = { ...payload, resolve };
    if (enqueueDialog) {
      enqueueDialog(item);
    } else {
      pendingQueue.push(item);
    }
  });

/**
 * Display a styled modal alert replacing window.alert().
 */
export const showAlert = (messageOrOptions, options = {}) =>
  openDialog(normalizeOptions(messageOrOptions, options, 'alert'));

/**
 * Display a styled modal confirmation dialog replacing window.confirm().
 */
export const showConfirm = (messageOrOptions, options = {}) =>
  openDialog(normalizeOptions(messageOrOptions, options, 'confirm'));

const VARIANT_STYLES = {
  error: {
    badgeBg: 'bg-red-50 text-red-600 border-red-200',
    buttonBg: 'bg-red-600 hover:bg-red-500 text-white shadow-red-500/20',
    Icon: AlertTriangle,
  },
  danger: {
    badgeBg: 'bg-red-50 text-red-600 border-red-200',
    buttonBg: 'bg-red-600 hover:bg-red-500 text-white shadow-red-500/20',
    Icon: AlertTriangle,
  },
  warning: {
    badgeBg: 'bg-amber-50 text-amber-600 border-amber-200',
    buttonBg: 'bg-red-600 hover:bg-red-500 text-white shadow-red-500/20',
    Icon: AlertTriangle,
  },
  success: {
    badgeBg: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    buttonBg: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/20',
    Icon: CheckCircle2,
  },
  info: {
    badgeBg: 'bg-blue-50 text-blue-600 border-blue-200',
    buttonBg: 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20',
    Icon: Info,
  },
};

export const ModalDialogProvider = ({ children }) => {
  const [queue, setQueue] = useState([]);

  useEffect(() => {
    enqueueDialog = (item) => setQueue((prev) => [...prev, item]);
    if (pendingQueue.length > 0) {
      const drained = pendingQueue.splice(0, pendingQueue.length);
      setQueue((prev) => [...prev, ...drained]);
    }
    return () => {
      enqueueDialog = null;
    };
  }, []);

  const current = queue[0] || null;

  const closeCurrent = (result) => {
    if (!current) return;
    current.resolve(current.mode === 'confirm' ? Boolean(result) : undefined);
    setQueue((prev) => prev.slice(1));
  };

  useEffect(() => {
    if (!current) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeCurrent(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const style = current ? VARIANT_STYLES[current.variant] || VARIANT_STYLES.info : VARIANT_STYLES.info;
  const Icon = style.Icon;

  return (
    <>
      {children}
      {current && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={() => closeCurrent(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden text-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${style.badgeBg}`}>
                  <Icon size={20} />
                </div>
                <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
                  {current.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => closeCurrent(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="px-6 pb-6">
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pl-[52px]">
                {current.message}
              </p>
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 bg-slate-50 border-t border-slate-100">
              {current.mode === 'confirm' && (
                <button
                  type="button"
                  onClick={() => closeCurrent(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-xs font-bold transition-colors cursor-pointer"
                >
                  {current.cancelText}
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => closeCurrent(true)}
                className={`px-5 py-2 rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer ${style.buttonBg}`}
              >
                {current.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
