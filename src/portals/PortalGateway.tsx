import { ArrowRight, ShieldCheck, ShoppingBag, Store } from 'lucide-react';
import type { PortalKey } from '../shared/types';

interface PortalGatewayProps {
  onSelectPortal: (portal: Exclude<PortalKey, 'gateway'>) => void;
}

export function PortalGateway({ onSelectPortal }: PortalGatewayProps) {
  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col justify-center px-4 py-12 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.16),_transparent_55%)]">
      <div className="max-w-5xl w-full mx-auto space-y-10">
        <div className="max-w-2xl space-y-3">
          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/bazaarlink_emerald_logo_1796054067505.jpg"
              alt="BazaarLink Logo"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-cover ring-1 ring-emerald-500/30 shrink-0"
            />
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              BazaarLink Multi-Portal Architecture
            </p>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
            Three Isolated Marketplace Portals. One Shared Backend.
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
            Select a portal to launch its dedicated login, role guard, and workspace. Each site
            operates independently with zero shared navigation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Buyer Store */}
          <button
            type="button"
            onClick={() => onSelectPortal('store')}
            className="group text-left rounded-2xl border border-zinc-800 bg-zinc-900/80 hover:border-emerald-500/60 p-6 transition-all flex flex-col justify-between space-y-6 cursor-pointer"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-mono text-emerald-400">/store</p>
                <h2 className="text-xl font-semibold text-white mt-1">Buyer Store</h2>
                <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
                  Modern emerald storefront for Mobiles, Cloths &amp; Airbuds with WhatsApp
                  03494300060 checkout and live tracking.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-400 group-hover:translate-x-1 transition-transform">
              Open Buyer Store <ArrowRight className="w-4 h-4" />
            </span>
          </button>

          {/* Seller Hub */}
          <button
            type="button"
            onClick={() => onSelectPortal('seller')}
            className="group text-left rounded-2xl border border-zinc-800 bg-zinc-900/80 hover:border-sky-500/60 p-6 transition-all flex flex-col justify-between space-y-6 cursor-pointer"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center">
                <Store className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-mono text-sky-400">/seller</p>
                <h2 className="text-xl font-semibold text-white mt-1">Seller Hub</h2>
                <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
                  Blue &amp; teal vendor center with approval gating, SKU submissions, fulfillment
                  steps, payouts, and Recharts earnings analytics.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-sky-400 group-hover:translate-x-1 transition-transform">
              Open Seller Hub <ArrowRight className="w-4 h-4" />
            </span>
          </button>

          {/* Admin Panel */}
          <button
            type="button"
            onClick={() => onSelectPortal('admin')}
            className="group text-left rounded-2xl border border-indigo-500/40 bg-zinc-900/95 hover:border-indigo-400 p-6 transition-all flex flex-col justify-between space-y-6 cursor-pointer shadow-xl shadow-indigo-950/30"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-500/20 border border-indigo-500/40 text-indigo-400 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-mono text-indigo-400">/admin</p>
                <h2 className="text-xl font-semibold text-white mt-1">Admin Panel</h2>
                <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
                  Owner-only dark control desk covering all 9 modules: approvals, moderation,
                  categories, orders, commission overrides, complaints, payouts &amp; settings.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-300 group-hover:translate-x-1 transition-transform">
              Open Admin Panel <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
