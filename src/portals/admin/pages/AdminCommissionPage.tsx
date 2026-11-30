import { useState } from 'react';
import { Percent, RotateCcw, Save } from 'lucide-react';
import {
  deleteField,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../shared/firebase';
import type { GlobalSettingsDoc, SellerProfile } from '../../../shared/types';
import {
  calculateCommissionSplit,
  formatPKR,
  formatPercent,
} from '../../../shared/utils';

interface AdminCommissionPageProps {
  settings: GlobalSettingsDoc;
  sellers: SellerProfile[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function AdminCommissionPage({
  settings,
  sellers,
  onNotify,
}: AdminCommissionPageProps) {
  const [globalPct, setGlobalPct] = useState(
    String(Number((settings.defaultCommission * 100).toFixed(2))),
  );
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [sellerDrafts, setSellerDrafts] = useState<Record<string, string>>({});
  const [busySellerId, setBusySellerId] = useState<string | null>(null);

  const previewRate = Math.min(0.5, Math.max(0, (Number(globalPct) || 0) / 100));
  const sampleSplit = calculateCommissionSplit(10000, previewRate);

  async function saveGlobalCommission() {
    const pct = Number(globalPct);
    if (Number.isNaN(pct) || pct < 0 || pct > 50) {
      onNotify('error', 'Commission percentage must be between 0% and 50%.');
      return;
    }

    const rate = Number((pct / 100).toFixed(4));
    setSavingGlobal(true);
    try {
      await setDoc(doc(db, 'settings', 'global'), {
        id: 'global',
        defaultCommission: rate,
        whatsappNumber: settings.whatsappNumber,
        storeName: settings.storeName,
        banners: settings.banners,
        updatedAt: serverTimestamp(),
      });
      onNotify('success', `Global commission updated to ${pct}%.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/global');
    } finally {
      setSavingGlobal(false);
    }
  }

  async function saveSellerRate(seller: SellerProfile) {
    const raw = sellerDrafts[seller.uid];
    const pct = Number(raw);
    if (raw === undefined || raw.trim() === '' || Number.isNaN(pct) || pct < 0 || pct > 50) {
      onNotify('error', 'Enter a valid override percentage between 0 and 50.');
      return;
    }

    const rate = Number((pct / 100).toFixed(4));
    setBusySellerId(seller.uid);
    try {
      await updateDoc(doc(db, 'sellers', seller.uid), {
        commissionRate: rate,
        updatedAt: serverTimestamp(),
      });
      onNotify('success', `${seller.shopName} commission set to ${pct}%.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sellers/${seller.uid}`);
    } finally {
      setBusySellerId(null);
    }
  }

  async function clearSellerOverride(seller: SellerProfile) {
    setBusySellerId(seller.uid);
    try {
      await updateDoc(doc(db, 'sellers', seller.uid), {
        commissionRate: deleteField(),
        updatedAt: serverTimestamp(),
      });
      setSellerDrafts((prev) => {
        const next = { ...prev };
        delete next[seller.uid];
        return next;
      });
      onNotify('success', `${seller.shopName} reset to global default.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sellers/${seller.uid}`);
    } finally {
      setBusySellerId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-white">Commission Governance</h2>
        <p className="text-sm text-zinc-400 mt-0.5">
          Configure the marketplace default commission (2% baseline) and per-seller overrides.
        </p>
      </div>

      {/* Global Commission Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Global Default Commission</h3>
              <p className="text-xs text-zinc-400">
                Applies automatically to all sellers without a custom override.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[1, 2, 3, 5, 8].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setGlobalPct(String(preset))}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  Number(globalPct) === preset
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                {preset}%
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <input
                type="number"
                min="0"
                max="50"
                step="0.1"
                value={globalPct}
                onChange={(e) => setGlobalPct(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white tabular-nums focus:outline-none focus:border-indigo-500"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-zinc-500">
                % of order total
              </span>
            </div>
            <button
              type="button"
              disabled={savingGlobal}
              onClick={saveGlobalCommission}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingGlobal ? 'Saving...' : 'Update Global Rate'}
            </button>
          </div>
        </div>

        {/* Live Calculation Preview */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Sample Order Split
            </p>
            <p className="text-2xl font-semibold text-white tabular-nums mt-2">
              {formatPKR(sampleSplit.total)}
            </p>
            <p className="text-xs text-zinc-500 mt-0.5">Hypothetical checkout total</p>
          </div>

          <div className="space-y-2.5 pt-5 border-t border-zinc-800 mt-5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Platform Cut ({formatPercent(previewRate)})</span>
              <span className="font-semibold text-indigo-300 tabular-nums">
                {formatPKR(sampleSplit.commissionAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Seller Net Earning</span>
              <span className="font-semibold text-emerald-300 tabular-nums">
                {formatPKR(sampleSplit.sellerEarning)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Per-Seller Overrides */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800">
          <h3 className="text-base font-semibold text-white">Per-Seller Overrides</h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Set custom commission tiers for VIP or high-volume merchants.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                <th className="py-3 px-4">Shop</th>
                <th className="py-3 px-4">Current Effective Rate</th>
                <th className="py-3 px-4">Custom Rate (%)</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80 text-sm">
              {sellers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-zinc-500">
                    No sellers registered yet.
                  </td>
                </tr>
              ) : (
                sellers.map((seller) => {
                  const hasOverride = seller.commissionRate !== undefined;
                  const effective = hasOverride
                    ? seller.commissionRate!
                    : settings.defaultCommission;
                  const draftVal =
                    sellerDrafts[seller.uid] ??
                    (hasOverride
                      ? String(Number((seller.commissionRate! * 100).toFixed(2)))
                      : '');

                  return (
                    <tr key={seller.uid} className="hover:bg-zinc-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-medium text-white">{seller.shopName}</p>
                        <p className="text-xs text-zinc-500">{seller.city}</p>
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <span
                          className={`font-medium ${
                            hasOverride ? 'text-indigo-300' : 'text-zinc-300'
                          }`}
                        >
                          {formatPercent(effective)}
                        </span>
                        <span className="text-xs text-zinc-500 ml-1.5">
                          {hasOverride ? '(Override)' : '(Global)'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          min="0"
                          max="50"
                          step="0.1"
                          value={draftVal}
                          placeholder={String(Number((settings.defaultCommission * 100).toFixed(2)))}
                          onChange={(e) =>
                            setSellerDrafts((prev) => ({ ...prev, [seller.uid]: e.target.value }))
                          }
                          className="w-28 px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white tabular-nums focus:outline-none focus:border-indigo-500"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busySellerId === seller.uid}
                            onClick={() => saveSellerRate(seller)}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
                          >
                            Apply
                          </button>
                          {hasOverride && (
                            <button
                              type="button"
                              disabled={busySellerId === seller.uid}
                              onClick={() => clearSellerOverride(seller)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Reset
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
