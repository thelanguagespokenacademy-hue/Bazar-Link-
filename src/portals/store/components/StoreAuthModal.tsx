import { FormEvent, useState } from 'react';
import { MailCheck, ShoppingBag, X } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  resendVerificationEmail,
  signInWithEmail,
  signUpWithEmail,
} from '../../../shared/firebase';

interface StoreAuthModalProps {
  open: boolean;
  firebaseUser: FirebaseUser | null;
  authError: string | null;
  onClose: () => void;
  onGoogleSignIn: () => void;
  onRefreshVerified: () => Promise<void>;
  onSignOut: () => void;
}

export function StoreAuthModal({
  open,
  firebaseUser,
  authError,
  onClose,
  onGoogleSignIn,
  onRefreshVerified,
  onSignOut,
}: StoreAuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [localMsg, setLocalMsg] = useState<string | null>(null);

  if (!open) return null;

  const needsEmailVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalMsg(null);
    setBusy(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(name, email, password);
        setLocalMsg('Verification link sent to your email. Verify your inbox, then click I Have Verified.');
      } else {
        await signInWithEmail(email, password);
        onClose();
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Authentication failed.';
      if (msg.includes('operation-not-allowed')) {
        setLocalMsg(
          'Email/Password sign-in is not yet enabled in Firebase Console. Use Continue with Google below for instant access.',
        );
      } else {
        setLocalMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-zinc-900/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-6 sm:p-7 shadow-2xl relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in"
          className="w-9 h-9 rounded-lg text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800 hover:text-zinc-700 dark:hover:text-white flex items-center justify-center absolute right-4 top-4 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-11 h-11 rounded-xl bg-[#F1F2EE] dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-4">
          {needsEmailVerification ? (
            <MailCheck className="w-5 h-5" />
          ) : (
            <ShoppingBag className="w-5 h-5" />
          )}
        </div>

        {needsEmailVerification && firebaseUser ? (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
              Verify Your Email
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
              We sent a verification link to <strong>{firebaseUser.email}</strong>. Click the link
              in your inbox to activate checkout and live order tracking.
            </p>
            {localMsg && (
              <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3">
                {localMsg}
              </p>
            )}
            <div className="space-y-2">
              <button
                type="button"
                onClick={onRefreshVerified}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold cursor-pointer"
              >
                I Have Verified My Email
              </button>
              <button
                type="button"
                onClick={async () => {
                  await resendVerificationEmail(firebaseUser);
                  setLocalMsg('Verification email re-sent.');
                }}
                className="w-full min-h-[42px] py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-semibold cursor-pointer"
              >
                Resend Verification Email
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full py-2 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-white cursor-pointer"
              >
                Sign Out / Use Google Instead
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                Buyer Account
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Sign in to place WhatsApp orders, track deliveries live, and manage complaints.
              </p>
            </div>

            {(authError || localMsg) && (
              <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300">
                {localMsg || authError}
              </div>
            )}

            <button
              type="button"
              onClick={onGoogleSignIn}
              className="w-full min-h-[46px] py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold shadow-sm cursor-pointer transition-colors"
            >
              Continue with Google (Instant)
            </button>

            <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-zinc-400">
              <span className="h-px flex-1 bg-stone-200 dark:bg-zinc-800" />
              <span>or email</span>
              <span className="h-px flex-1 bg-stone-200 dark:bg-zinc-800" />
            </div>

            <div className="flex rounded-xl bg-[#F1F2EE] dark:bg-zinc-800 p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 py-2 rounded-lg cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-xs font-semibold'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`flex-1 py-2 rounded-lg cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-xs font-semibold'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3 text-sm">
              {mode === 'signup' && (
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full h-11 px-3.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full h-11 px-3.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="w-full h-11 px-3.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-zinc-900 dark:bg-emerald-700 hover:bg-zinc-800 dark:hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                {busy
                  ? 'Please wait...'
                  : mode === 'signup'
                    ? 'Create Buyer Account'
                    : 'Sign In with Email'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
