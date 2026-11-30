import { useMemo, useState } from 'react';
import { CheckCircle2, Wallet } from 'lucide-react';
import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../shared/firebase';
import type { PayoutDoc, PayoutStatus } from '../../../shared/types';
import { formatDateTime, formatPKR } from '../../../shared/utils';

interface AdminPayoutsPageProps {
  payouts: PayoutDoc[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function AdminPayoutsPage({ payouts, onNotify }: AdminPayoutsPageProps) {
  const [filter, setFilter] = useState<'all' | PayoutStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return payouts.filter((p) => filter === 'all' || p.status === filter);
  }, [payouts, filter]);

  const totals = useMemo(() => {
    const requested = payouts
      .filter((p) => p.status === 'requested')
      .reduce((acc, p) => acc + p.amount, 0);
    const paid = payouts
      .filter((p) => p.status === 'paid')
      .reduce((acc, p) => acc + p.amount, 0);
    return { requested, paid };
  }, [payouts]);

  async function markPayoutPaid(payout: PayoutDoc) {
    if (payout.status === 'paid') return;
    setBusyId(payout.id);
    try {
      const batch = writeBatch(db);
      const payoutRef = doc(db, 'payouts', payout.id);
      batch.update(payoutRef, {
        status: 'paid',
        paidAt: serverTimestamp(),
      });

      const sellerRef = doc(db, 'sellers', payout.sellerId);
      const sellerSnap = await getDoc(sellerRef);
      if (sellerSnap.exists()) {
        const currentBalance = Number(sellerSnap.data().balance || 0);
        const nextBalance = Math.max(0, currentBalance - payout.amount);
        batch.update(sellerRef, {
          balance: nextBalance,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      onNotify(
        'success',
        `Payout of ${formatPKR(payout.amount)} to ${payout.sellerShopName} marked paid.`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `payouts/${payout.id}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Seller Payouts</h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Settle seller earnings withdrawals and update merchant balances.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-xl p-1 self-start">
          {(['all', 'requested', 'paid'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                filter === tab ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
              Pending Requests
            </p>
            <p className="text-2xl font-semibold text-amber-300 tabular-nums mt-1">
              {formatPKR(totals.requested)}
            </p>
          </div>
          <Wallet className="w-6 h-6 text-amber-400" />
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
              Total Settled
            </p>
            <p className="text-2xl font-semibold text-emerald-300 tabular-nums mt-1">
              {formatPKR(totals.paid)}
            </p>
          </div>
          <CheckCircle2 className="w-6 h-6 text-emerald-400" />
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                <th className="py-3.5 px-4">Payout ID</th>
                <th className="py-3.5 px-4">Seller</th>
                <th className="py-3.5 px-4">Account Note</th>
                <th className="py-3.5 px-4 text-right">Amount</th>
                <th className="py-3.5 px-4">Requested</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    No payout requests found.
                  </td>
                </tr>
              ) : (
                filtered.map((payout) => (
                  <tr key={payout.id} className="hover:bg-zinc-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs text-zinc-300">{payout.id}</td>
                    <td className="py-3.5 px-4 font-medium text-white">{payout.sellerShopName}</td>
                    <td className="py-3.5 px-4 text-zinc-400 text-xs">{payout.accountNote || '—'}</td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-white">
                      {formatPKR(payout.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-400 tabular-nums">
                      {formatDateTime(payout.requestedAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium capitalize ${
                          payout.status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {payout.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {payout.status === 'requested' ? (
                        <button
                          type="button"
                          disabled={busyId === payout.id}
                          onClick={() => markPayoutPaid(payout)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Paid
                        </button>
                      ) : (
                        <span className="text-xs text-zinc-500">
                          Paid {formatDateTime(payout.paidAt)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
