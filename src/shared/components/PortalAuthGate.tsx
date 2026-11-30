import { FormEvent, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  LogOut,
  MailCheck,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Store,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  resendVerificationEmail,
  signInWithEmail,
  signUpWithEmail,
} from '../firebase';
import type { UserProfile, UserRole } from '../types';

interface PortalAuthGateProps {
  portalRole: UserRole;
  portalTitle: string;
  portalSubtitle: string;
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onRefreshAuth?: () => Promise<void>;
  onBackToGateway: () => void;
  children: ReactNode;
}

export function PortalAuthGate({
  portalRole,
  portalTitle,
  portalSubtitle,
  firebaseUser,
  profile,
  authLoading,
  authError,
  onSignIn,
  onSignOut,
  onRefreshAuth,
  onBackToGateway,
  children,
}: PortalAuthGateProps) {
  const isDark = portalRole === 'admin';
  const allowSignup = portalRole === 'seller';

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [localMsg, setLocalMsg] = useState<string | null>(null);

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalMsg(null);
    setBusy(true);
    try {
      if (allowSignup && mode === 'signup') {
        await signUpWithEmail(name, email, password);
        setLocalMsg(
          'Verification email sent. Verify your inbox, then click I Have Verified My Email.',
        );
      } else {
        await signInWithEmail(email, password);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Authentication failed.';
      if (msg.includes('operation-not-allowed')) {
        setLocalMsg(
          'Email/Password sign-in is disabled in Firebase Console. Enable Authentication → Sign-in method → Email/Password or use Continue with Google.',
        );
      } else {
        setLocalMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  }

  if (authLoading) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center p-6 ${
          isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-[#FAFAFA] text-zinc-900'
        }`}
      >
        <div className="w-full max-w-md space-y-4">
          <div className={`h-8 w-40 rounded-lg animate-pulse ${isDark ? 'bg-zinc-800' : 'bg-zinc-200'}`} />
          <div className={`h-44 w-full rounded-2xl animate-pulse ${isDark ? 'bg-zinc-900' : 'bg-zinc-100'}`} />
        </div>
      </div>
    );
  }

  // Not signed in -> Portal-specific Sign In screen
  if (!firebaseUser) {
    return (
      <div
        className={`min-h-screen flex flex-col items-center justify-center p-6 ${
          isDark
            ? 'bg-zinc-950 text-zinc-100 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.14),_transparent_55%)]'
            : portalRole === 'seller'
              ? 'bg-slate-50 text-slate-900 bg-[radial-gradient(ellipse_at_top,_rgba(14,165,233,0.10),_transparent_55%)]'
              : 'bg-[#FFFBF7] text-zinc-900 bg-[radial-gradient(ellipse_at_top,_rgba(249,115,22,0.10),_transparent_55%)]'
        }`}
      >
        <div
          className={`w-full max-w-md rounded-2xl border p-8 ${
            isDark
              ? 'bg-zinc-900/90 border-zinc-800 shadow-2xl shadow-black/40 backdrop-blur-md'
              : 'bg-white border-zinc-200/80 shadow-xl shadow-zinc-200/50'
          }`}
        >
          <div className="flex items-center justify-between mb-6">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                isDark
                  ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30'
                  : portalRole === 'seller'
                    ? 'bg-sky-500/10 text-sky-600 border border-sky-200'
                    : 'bg-orange-500/10 text-orange-600 border border-orange-200'
              }`}
            >
              {portalRole === 'admin' ? (
                <ShieldCheck className="w-5 h-5" />
              ) : portalRole === 'seller' ? (
                <Store className="w-5 h-5" />
              ) : (
                <ShoppingBag className="w-5 h-5" />
              )}
            </div>
            <button
              type="button"
              onClick={onBackToGateway}
              className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Portals
            </button>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight mb-2">{portalTitle}</h1>
          <p className={`text-sm leading-relaxed mb-6 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
            {portalSubtitle}
          </p>

          {(authError || localMsg) && (
            <div
              className={`mb-5 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                isDark
                  ? 'bg-red-950/60 border-red-800/70 text-red-200'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {localMsg || authError}
            </div>
          )}

          <button
            type="button"
            onClick={onSignIn}
            className={`w-full py-3 px-4 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
              isDark
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-950/50'
                : portalRole === 'seller'
                  ? 'bg-sky-600 hover:bg-sky-500 text-white shadow-md shadow-sky-200'
                  : 'bg-orange-600 hover:bg-orange-500 text-white shadow-md shadow-orange-200'
            }`}
          >
            Continue with Google
          </button>

          <div
            className={`my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider ${
              isDark ? 'text-zinc-500' : 'text-zinc-400'
            }`}
          >
            <span className={`h-px flex-1 ${isDark ? 'bg-zinc-800' : 'bg-zinc-200'}`} />
            <span>or use email</span>
            <span className={`h-px flex-1 ${isDark ? 'bg-zinc-800' : 'bg-zinc-200'}`} />
          </div>

          {allowSignup && (
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-medium mb-4">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setLocalMsg(null);
                }}
                className={`flex-1 py-1.5 rounded-lg cursor-pointer ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                Seller Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setLocalMsg(null);
                }}
                className={`flex-1 py-1.5 rounded-lg cursor-pointer ${
                  mode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                Register Seller
              </button>
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-3 text-sm">
            {allowSignup && mode === 'signup' && (
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Full Name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-sky-500"
              />
            )}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={portalRole === 'admin' ? 'Owner email address' : 'Seller email address'}
              className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none ${
                isDark
                  ? 'bg-zinc-950 border-zinc-800 text-white placeholder:text-zinc-500 focus:border-indigo-500'
                  : 'bg-white border-slate-200 text-slate-900 focus:border-sky-500'
              }`}
            />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none ${
                isDark
                  ? 'bg-zinc-950 border-zinc-800 text-white placeholder:text-zinc-500 focus:border-indigo-500'
                  : 'bg-white border-slate-200 text-slate-900 focus:border-sky-500'
              }`}
            />
            <button
              type="submit"
              disabled={busy}
              className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                isDark
                  ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              {busy
                ? 'Authenticating...'
                : allowSignup && mode === 'signup'
                  ? 'Create Pending Seller Account'
                  : 'Sign In with Email'}
            </button>
          </form>

          <p className={`mt-4 text-xs leading-relaxed ${isDark ? 'text-zinc-500' : 'text-zinc-500'}`}>
            {portalRole === 'admin'
              ? 'Restricted to marketplace owner credentials. Self-signup is disabled and unauthorized accounts see Access Denied.'
              : portalRole === 'seller'
                ? 'New seller accounts start in pending status until approved by the marketplace owner.'
                : 'Sign in once to checkout via WhatsApp 03494300060, track orders live, and file tickets.'}
          </p>
        </div>
      </div>
    );
  }

  // Email/password sign-up awaiting inbox verification
  if (!firebaseUser.emailVerified) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center p-6 ${
          isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-slate-50 text-slate-900'
        }`}
      >
        <div
          className={`w-full max-w-md rounded-2xl border p-8 space-y-4 ${
            isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200 shadow-lg'
          }`}
        >
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center ${
              isDark
                ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30'
                : 'bg-sky-50 text-sky-600 border border-sky-200'
            }`}
          >
            <MailCheck className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold">Verify Your Email</h1>
          <p className={`text-sm leading-relaxed ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
            We sent a verification link to <strong>{firebaseUser.email}</strong>. Click the link
            in your inbox, then continue below.
          </p>
          {localMsg && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                isDark
                  ? 'bg-emerald-950/50 border-emerald-800 text-emerald-200'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              {localMsg}
            </div>
          )}
          <div className="space-y-2.5 pt-1">
            {onRefreshAuth && (
              <button
                type="button"
                onClick={onRefreshAuth}
                className={`w-full py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer ${
                  isDark ? 'bg-indigo-600 hover:bg-indigo-500' : 'bg-sky-600 hover:bg-sky-500'
                }`}
              >
                I Have Verified My Email
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await resendVerificationEmail(firebaseUser);
                setLocalMsg('Verification link re-sent.');
              }}
              className={`w-full py-2.5 rounded-xl border text-xs font-medium cursor-pointer ${
                isDark
                  ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-800'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className={`w-full py-2 text-xs cursor-pointer ${
                isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign Out / Use Google Instead
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Signed in, check exact role match
  const hasValidRole = profile && profile.role === portalRole && profile.status !== 'blocked';

  if (!hasValidRole) {
    const reason =
      profile?.status === 'blocked'
        ? 'Your account has been suspended by the marketplace administrator.'
        : `Signed in as ${firebaseUser.email || 'user'} (${profile?.role || 'unauthorized'}). This portal requires a ${portalRole} account.`;

    return (
      <div
        className={`min-h-screen flex items-center justify-center p-6 ${
          isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-[#FAFAFA] text-zinc-900'
        }`}
      >
        <div
          className={`w-full max-w-md rounded-2xl border p-8 ${
            isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200 shadow-lg'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 flex items-center justify-center mb-5">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold mb-2">Access Denied</h1>
          <p className={`text-sm leading-relaxed mb-6 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
            {reason}
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onSignOut}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
            <button
              type="button"
              onClick={onBackToGateway}
              className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                isDark
                  ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-800'
                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              Portal Gateway
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
