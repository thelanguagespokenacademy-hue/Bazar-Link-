import { FormEvent, useEffect, useState } from 'react';
import { MessageCircle, MessageSquareWarning } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { db } from '../../../shared/firebase';
import type {
  ComplaintDoc,
  GlobalSettingsDoc,
  OrderDoc,
} from '../../../shared/types';
import {
  buildWhatsAppComplaintUrl,
  formatDateTime,
  formatFirestoreActionError,
  generateSafeId,
} from '../../../shared/utils';

interface StoreComplaintsPageProps {
  firebaseUser: FirebaseUser | null;
  buyerName: string;
  isVerifiedBuyer: boolean;
  orders: OrderDoc[];
  complaints: ComplaintDoc[];
  settings: GlobalSettingsDoc;
  preselectedOrderId: string;
  onRequireAuth: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function StoreComplaintsPage({
  firebaseUser,
  buyerName,
  isVerifiedBuyer,
  orders,
  complaints,
  settings,
  preselectedOrderId,
  onRequireAuth,
  onNotify,
}: StoreComplaintsPageProps) {
  const [orderId, setOrderId] = useState(preselectedOrderId || orders[0]?.id || '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (preselectedOrderId) {
      setOrderId(preselectedOrderId);
    } else if (!orderId && orders[0]?.id) {
      setOrderId(orders[0].id);
    }
  }, [preselectedOrderId, orders, orderId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser || !isVerifiedBuyer) {
      onRequireAuth();
      return;
    }

    const order = orders.find((o) => o.id === orderId) || orders[0];
    if (!order) {
      onNotify('error', 'Place or select an order to submit a complaint.');
      return;
    }
    if (message.trim().length < 6) {
      onNotify('error', 'Please describe your issue in at least 6 characters.');
      return;
    }

    const id = generateSafeId('cmp');
    setSubmitting(true);
    try {
      await setDoc(doc(db, 'complaints', id), {
        id,
        orderId: order.id,
        buyerId: firebaseUser.uid,
        buyerName: buyerName || 'Buyer',
        sellerId: order.sellerId,
        sellerShopName: order.sellerShopName,
        message: message.trim(),
        status: 'open',
        assignedToSeller: false,
        replies: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMessage('');
      onNotify('success', `Complaint ticket ${id} submitted to Complaint Station.`);
    } catch (error) {
      onNotify('error', formatFirestoreActionError(error));
    } finally {
      setSubmitting(false);
    }
  }

  if (!isVerifiedBuyer) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-10 sm:p-14 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#F1F2EE] dark:bg-zinc-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
          <MessageSquareWarning className="w-6 h-6" />
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
            Complaint Station
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Sign in to file order complaints and read Admin responses.
          </p>
        </div>
        <button
          type="button"
          onClick={onRequireAuth}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-emerald-700 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer transition-colors"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">
          Complaint Station
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Raise a dispute on any order. Admin replies and seller updates appear live here.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-5 sm:p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-zinc-900 dark:text-white">
            File a New Complaint
          </h2>
          <div className="space-y-3 text-sm">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                Select Order
              </label>
              <select
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
              >
                {orders.length === 0 ? (
                  <option value="">No orders placed yet</option>
                ) : (
                  orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.id} — {o.sellerShopName} ({o.status})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                Issue Details
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe missing items, wrong variant, parcel delay, or refund request..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || orders.length === 0}
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-zinc-900 dark:bg-emerald-700 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            {submitting ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {complaints.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No complaints filed yet.
            </div>
          ) : (
            complaints.map((c) => (
              <div
                key={c.id}
                className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      {c.id} · Order {c.orderId}
                    </span>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Seller: {c.sellerShopName}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-semibold capitalize ${
                        c.status === 'resolved'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : c.status === 'in_progress'
                            ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {c.status.replace('_', ' ')}
                    </span>
                    <a
                      href={buildWhatsAppComplaintUrl({
                        whatsappNumber: settings.whatsappNumber,
                        complaintId: c.id,
                        orderId: c.orderId,
                        buyerName: c.buyerName,
                        message: c.message,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-medium hover:bg-emerald-100"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                  </div>
                </div>

                <p className="text-sm text-zinc-800 dark:text-zinc-200">{c.message}</p>
                <p className="text-[11px] text-zinc-400">
                  Filed {formatDateTime(c.createdAt)}
                </p>

                {(c.replies || []).length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-zinc-800">
                    {c.replies.map((rep) => (
                      <div
                        key={rep.id}
                        className={`rounded-xl p-3 text-xs ${
                          rep.authorRole === 'admin'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60'
                            : 'bg-[#F1F2EE] dark:bg-zinc-800 border border-stone-200/80 dark:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold text-zinc-900 dark:text-white capitalize">
                            {rep.authorName} ({rep.authorRole})
                          </span>
                          <span className="text-zinc-400">{formatDateTime(rep.timestamp)}</span>
                        </div>
                        <p className="text-zinc-700 dark:text-zinc-300">{rep.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
