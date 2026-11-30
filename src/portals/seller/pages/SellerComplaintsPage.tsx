import { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../shared/firebase';
import type { ComplaintDoc, SellerProfile } from '../../../shared/types';
import { formatDateTime, generateSafeId } from '../../../shared/utils';

interface SellerComplaintsPageProps {
  seller: SellerProfile;
  complaints: ComplaintDoc[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function SellerComplaintsPage({
  seller,
  complaints,
  onNotify,
}: SellerComplaintsPageProps) {
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleSendReply(ticket: ComplaintDoc) {
    const message = (replyDrafts[ticket.id] || '').trim();
    if (!message) return;

    setBusyId(ticket.id);
    try {
      const nextReplies = [
        ...(ticket.replies || []),
        {
          id: generateSafeId('rep'),
          authorRole: 'seller' as const,
          authorName: seller.shopName,
          message,
          timestamp: new Date().toISOString(),
        },
      ];
      await updateDoc(doc(db, 'complaints', ticket.id), {
        replies: nextReplies,
        updatedAt: serverTimestamp(),
      });
      setReplyDrafts((prev) => ({ ...prev, [ticket.id]: '' }));
      onNotify('success', 'Response added to complaint thread.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `complaints/${ticket.id}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Assigned Complaints
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Disputes forwarded by the Marketplace Admin for your response and resolution support.
        </p>
      </div>

      {complaints.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          No complaint tickets have been forwarded to your shop.
        </div>
      ) : (
        <div className="space-y-4">
          {complaints.map((ticket) => (
            <div
              key={ticket.id}
              className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-sky-600" />
                  <p className="font-semibold text-slate-900">
                    Order {ticket.orderId} · {ticket.buyerName}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-xs font-medium capitalize ${
                    ticket.status === 'resolved'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {ticket.status.replace('_', ' ')}
                </span>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-800">
                <p className="text-xs text-slate-500 mb-1">
                  Buyer Statement · {formatDateTime(ticket.createdAt)}
                </p>
                <p>{ticket.message}</p>
              </div>

              {(ticket.replies || []).length > 0 && (
                <div className="space-y-2">
                  {ticket.replies.map((rep) => (
                    <div
                      key={rep.id}
                      className={`rounded-xl border p-3 text-xs ${
                        rep.authorRole === 'seller'
                          ? 'bg-sky-50/70 border-sky-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-slate-900 capitalize">
                          {rep.authorName} ({rep.authorRole})
                        </span>
                        <span className="text-slate-400">{formatDateTime(rep.timestamp)}</span>
                      </div>
                      <p className="text-slate-700">{rep.message}</p>
                    </div>
                  ))}
                </div>
              )}

              {ticket.status !== 'resolved' && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={replyDrafts[ticket.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                    }
                    placeholder="Write an update for the buyer and admin..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
                  />
                  <button
                    type="button"
                    disabled={busyId === ticket.id || !(replyDrafts[ticket.id] || '').trim()}
                    onClick={() => handleSendReply(ticket)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send Reply
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
