import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Search,
  ShieldBan,
  Store,
  X,
} from 'lucide-react';
import {
  deleteField,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../shared/firebase';
import type { ProductDoc, SellerProfile, SellerStatus } from '../../../shared/types';
import { formatPKR, formatPercent, formatShortDate } from '../../../shared/utils';

interface AdminSellersPageProps {
  sellers: SellerProfile[];
  products: ProductDoc[];
  defaultCommission: number;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function AdminSellersPage({
  sellers,
  products,
  defaultCommission,
  onNotify,
}: AdminSellersPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SellerStatus>('all');
  const [selectedSeller, setSelectedSeller] = useState<SellerProfile | null>(null);
  const [commissionInput, setCommissionInput] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const productCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.sellerId, (map.get(p.sellerId) || 0) + 1);
    }
    return map;
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sellers.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (s.shopName || '').toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q) ||
        (s.uid || '').toLowerCase().includes(q)
      );
    });
  }, [sellers, search, statusFilter]);

  async function updateSellerStatus(seller: SellerProfile, nextStatus: SellerStatus) {
    setSavingId(seller.uid);
    try {
      const batch = writeBatch(db);
      const sellerRef = doc(db, 'sellers', seller.uid);
      batch.update(sellerRef, {
        approved: nextStatus === 'approved',
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      const userRef = doc(db, 'users', seller.uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        batch.update(userRef, {
          status: nextStatus === 'approved' ? 'active' : nextStatus === 'blocked' ? 'blocked' : 'pending',
        });
      }

      await batch.commit();
      onNotify(
        'success',
        nextStatus === 'approved'
          ? `${seller.shopName} approved and activated.`
          : `${seller.shopName} marked as ${nextStatus}.`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sellers/${seller.uid}`);
    } finally {
      setSavingId(null);
    }
  }

  function openDetails(seller: SellerProfile) {
    setSelectedSeller(seller);
    setCommissionInput(
      seller.commissionRate !== undefined ? String(Number((seller.commissionRate * 100).toFixed(2))) : '',
    );
  }

  async function saveCommissionOverride(clearOverride = false) {
    if (!selectedSeller) return;
    setSavingId(selectedSeller.uid);
    try {
      const batch = writeBatch(db);
      const sellerRef = doc(db, 'sellers', selectedSeller.uid);

      if (clearOverride || commissionInput.trim() === '') {
        batch.update(sellerRef, {
          commissionRate: deleteField(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setSelectedSeller({ ...selectedSeller, commissionRate: undefined });
        setCommissionInput('');
        onNotify('success', `${selectedSeller.shopName} now uses the global rate.`);
      } else {
        const pct = Number(commissionInput);
        if (Number.isNaN(pct) || pct < 0 || pct > 50) {
          onNotify('error', 'Commission rate must be between 0% and 50%.');
          return;
        }
        const rate = Number((pct / 100).toFixed(4));
        batch.update(sellerRef, {
          commissionRate: rate,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setSelectedSeller({ ...selectedSeller, commissionRate: rate });
        onNotify('success', `${selectedSeller.shopName} commission set to ${pct}%.`);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sellers/${selectedSeller.uid}`);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Seller Directory</h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Approve onboarding shops, suspend policy violators, and set custom commission rates.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shop name, city, or seller UID..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
        <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl p-1">
          {(['all', 'pending', 'approved', 'blocked'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                statusFilter === tab
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                <th className="py-3.5 px-4">Shop</th>
                <th className="py-3.5 px-4">City</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Commission</th>
                <th className="py-3.5 px-4 text-right">SKUs</th>
                <th className="py-3.5 px-4 text-right">Balance</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    No sellers match the selected filter.
                  </td>
                </tr>
              ) : (
                filtered.map((seller) => (
                  <tr key={seller.uid} className="hover:bg-zinc-800/40 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-zinc-800 border border-zinc-700 overflow-hidden flex items-center justify-center shrink-0">
                          {seller.logo ? (
                            <img
                              src={seller.logo}
                              alt={seller.shopName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Store className="w-4 h-4 text-zinc-400" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-white">{seller.shopName}</p>
                          <p className="text-xs text-zinc-500 font-mono">{seller.uid}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-300">{seller.city}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium capitalize ${
                          seller.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : seller.status === 'blocked'
                              ? 'bg-red-500/15 text-red-300'
                              : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {seller.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 tabular-nums text-zinc-300">
                      {seller.commissionRate !== undefined ? (
                        <span className="text-indigo-300 font-medium">
                          {formatPercent(seller.commissionRate)} (Custom)
                        </span>
                      ) : (
                        <span className="text-zinc-500">
                          {formatPercent(defaultCommission)} (Global)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-zinc-300">
                      {productCounts.get(seller.uid) || 0}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-medium text-white">
                      {formatPKR(seller.balance || 0)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-2">
                        {seller.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={savingId === seller.uid}
                            onClick={() => updateSellerStatus(seller, 'approved')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-xs font-medium cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}
                        {seller.status !== 'blocked' && (
                          <button
                            type="button"
                            disabled={savingId === seller.uid}
                            onClick={() => updateSellerStatus(seller, 'blocked')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-300 text-xs font-medium cursor-pointer"
                          >
                            <ShieldBan className="w-3.5 h-3.5" />
                            Block
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openDetails(seller)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Seller Detail & Commission Override Modal */}
      {selectedSeller && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 className="text-lg font-semibold text-white">{selectedSeller.shopName}</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {selectedSeller.city} · Joined {formatShortDate(selectedSeller.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSeller(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-4">
                <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider mb-1">
                  Shop Description
                </p>
                <p className="text-zinc-300 leading-relaxed">{selectedSeller.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3.5">
                  <p className="text-xs text-zinc-500">Current Balance</p>
                  <p className="text-lg font-semibold text-white tabular-nums mt-0.5">
                    {formatPKR(selectedSeller.balance || 0)}
                  </p>
                </div>
                <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3.5">
                  <p className="text-xs text-zinc-500">Listed Products</p>
                  <p className="text-lg font-semibold text-white tabular-nums mt-0.5">
                    {productCounts.get(selectedSeller.uid) || 0}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 p-4 space-y-3">
                <label className="block text-xs font-medium text-zinc-300 uppercase tracking-wider">
                  Per-Seller Commission Override (%)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    max="50"
                    step="0.1"
                    value={commissionInput}
                    onChange={(e) => setCommissionInput(e.target.value)}
                    placeholder={`Global default (${formatPercent(defaultCommission)})`}
                    className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    disabled={savingId === selectedSeller.uid}
                    onClick={() => saveCommissionOverride(false)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Rate
                  </button>
                  {selectedSeller.commissionRate !== undefined && (
                    <button
                      type="button"
                      disabled={savingId === selectedSeller.uid}
                      onClick={() => saveCommissionOverride(true)}
                      className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium cursor-pointer"
                    >
                      Use Global
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
