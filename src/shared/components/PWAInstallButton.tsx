import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        aria-label="Install BazaarLink App"
        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-emerald-600/30 bg-emerald-700/10 hover:bg-emerald-700 hover:text-white text-emerald-700 dark:text-emerald-400 dark:border-emerald-500/40 text-xs font-semibold cursor-pointer transition-colors"
      >
        <Download className="w-3.5 h-3.5" />
        {!compact && <span className="hidden xl:inline">Install App</span>}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install App on iOS"
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-emerald-600" />
          {!compact && <span className="hidden xl:inline">Install</span>}
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                  Install BazaarLink on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-zinc-600 dark:text-zinc-300 space-y-2 list-decimal list-inside">
                <li>
                  Tap the <strong>Share</strong> icon in your Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
