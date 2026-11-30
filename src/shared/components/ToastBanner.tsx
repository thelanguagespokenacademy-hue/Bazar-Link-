import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error';
  text: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
  dark?: boolean;
}

export function ToastBanner({ toast, onDismiss, dark = false }: ToastBannerProps) {
  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border px-4 py-3 shadow-xl flex items-start gap-3 transition-all ${
        dark
          ? isError
            ? 'bg-red-950/90 border-red-800/80 text-red-100 backdrop-blur-md'
            : 'bg-zinc-900/95 border-indigo-500/40 text-zinc-100 backdrop-blur-md'
          : isError
            ? 'bg-red-50 border-red-200 text-red-900'
            : 'bg-white border-zinc-200 text-zinc-900'
      }`}
    >
      {isError ? (
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-500" />
      ) : (
        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-500" />
      )}
      <p className="text-sm font-medium leading-snug flex-1">{toast.text}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className={`p-0.5 rounded-lg transition-colors ${
          dark ? 'hover:bg-white/10 text-zinc-400' : 'hover:bg-zinc-100 text-zinc-500'
        }`}
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
