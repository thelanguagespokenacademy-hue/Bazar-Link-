import { FormEvent, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Wallet } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../shared/firebase';
import type { OrderDoc, PayoutDoc, SellerProfile } from '../../../shared/types';
import { formatDateTime, formatPKR, generateSafeId } from '../../../shared/utils';

interface SellerPayoutsPageProps {
  seller: SellerProfile;
  orders: OrderDoc[];
  payouts: PayoutDoc[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function SellerPayoutsPage({
  seller,
  orders,
  payouts,
  onNotify,
}: SellerPayoutsPageProps) {
  const [amount, setAmount] = useState('');
  const [accountNote, setAccountNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const summary = useMemo(() => {
    const deliveredNet = orders
      .filter((o) => o.status === 'Delivered')
      .reduce((acc, o) => acc + (o.sellerEarning || 0), 0);
    const pendingRequested = payouts
      .filter((p) => p.status === 'requested')
      .reduce((acc, p) => acc + p.amount, 0);
    const totalPaid = payouts
      .filter((p) => p.status === 'paid')
      .reduce((acc, p) => acc + p.amount, 0);
    return { deliveredNet, pendingRequested, totalPaid };
  }, [orders, payouts]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (Number.isNaN(numericAmount) || numericAmount < 100) {
      onNotify('error', 'Minimum payout request is Rs. 100.');
      return;
    }

    const id = generateSafeId('pay');
    setSubmitting(true);
    try {
      await setDoc(doc(db, 'payouts', id), {
        id,
        sellerId: seller.uid,
        sellerShopName: seller.shopName,
        amount: Math.round(numericAmount),
        status: 'requested',
        accountNote: accountNote.trim() || 'JazzCash / Bank IBAN settlement',
        requestedAt: serverTimestamp(),
      });
      setAmount('');
      setAccountNote('');
      onNotify('success', `Payout request for ${formatPKR(numericAmount)} submitted.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `payouts/${id}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Payouts &amp; Wallet</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Track commission-deducted earnings and request bank, JazzCash, or EasyPaisa settlements.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500 uppercase">Admin-Cleared Wallet</p>
          <p className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">
            {formatPKR(seller.balance || 0)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500 uppercase">Delivered Net Earnings</p>
          <p className="text-2xl font-semibold text-teal-700 tabular-nums mt-1">
            {formatPKR(summary.deliveredNet)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500 uppercase">Pending Requests</p>
          <p className="text-2xl font-semibold text-amber-600 tabular-nums mt-1">
            {formatPKR(summary.pendingRequested)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500 uppercase">Total Paid Out</p>
          <p className="text-2xl font-semibold text-emerald-700 tabular-nums mt-1">
            {formatPKR(summary.totalPaid)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Request Withdrawal</h3>
              <p className="text-xs text-slate-500">Reviewed and paid by Marketplace Admin</p>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Amount (PKR)</label>
              <input
                type="number"
                min="100"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g., 5000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 tabular-nums focus:outline-none focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Account Details (JazzCash / EasyPaisa / Bank IBAN)
              </label>
              <input
                type="text"
                required
                value={accountNote}
                onChange={(e) => setAccountNote(e.target.value)}
                placeholder="Account title + number / IBAN"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            {submitting ? 'Submitting...' : 'Submit Payout Request'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {payouts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              No payout requests submitted yet.
            </div>
          ) : (
            payouts.map((pay) => (
              <div
                key={pay.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="font-semibold text-slate-900 tabular-nums">
                    {formatPKR(pay.amount)}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {pay.accountNote} · Requested {formatDateTime(pay.requestedAt)}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium capitalize ${
                    pay.status === 'paid'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {pay.status === 'paid' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                  {pay.status}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
