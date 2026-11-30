import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Forward,
  MessageSquare,
  Send,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../shared/firebase';
import type { ComplaintDoc, ComplaintStatus } from '../../../shared/types';
import { formatDateTime, generateSafeId } from '../../../shared/utils';

interface AdminComplaintsPageProps {
  complaints: ComplaintDoc[];
  adminName: string;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function AdminComplaintsPage({
  complaints,
  adminName,
  onNotify,
}: AdminComplaintsPageProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ComplaintStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return complaints.filter((c) => statusFilter === 'all' || c.status === statusFilter);
  }, [complaints, statusFilter]);

  const activeTicket = useMemo(
    () => filtered.find((c) => c.id === selectedId) || filtered[0] || null,
    [filtered, selectedId],
  );

  async function updateTicketStatus(ticket: ComplaintDoc, status: ComplaintStatus) {
    setBusyId(ticket.id);
    try {
      await updateDoc(doc(db, 'complaints', ticket.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      onNotify('success', `Ticket ${ticket.id} marked ${status.replace('_', ' ')}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `complaints/${ticket.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function toggleAssignToSeller(ticket: ComplaintDoc) {
    setBusyId(ticket.id);
    const next = !ticket.assignedToSeller;
    try {
      await updateDoc(doc(db, 'complaints', ticket.id), {
        assignedToSeller: next,
        status: next && ticket.status === 'open' ? 'in_progress' : ticket.status,
        updatedAt: serverTimestamp(),
      });
      onNotify(
        'success',
        next
          ? `Ticket forwarded to ${ticket.sellerShopName || 'seller'}.`
          : 'Seller assignment removed.',
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `complaints/${ticket.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function sendAdminReply(ticket: ComplaintDoc) {
    if (!replyText.trim()) return;
    setBusyId(ticket.id);
    try {
      const nextReplies = [
        ...(ticket.replies || []),
        {
          id: generateSafeId('rep'),
          authorRole: 'admin' as const,
          authorName: adminName || 'Marketplace Admin',
          message: replyText.trim(),
          timestamp: new Date().toISOString(),
        },
      ];
      await updateDoc(doc(db, 'complaints', ticket.id), {
        replies: nextReplies,
        status: ticket.status === 'open' ? 'in_progress' : ticket.status,
        updatedAt: serverTimestamp(),
      });
      setReplyText('');
      onNotify('success', 'Reply posted to Complaint Station thread.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `complaints/${ticket.id}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Complaint Station</h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Respond to buyer disputes, forward cases to sellers, and mark resolutions.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-xl p-1 self-start">
          {(['all', 'open', 'in_progress', 'resolved'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer transition-colors ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Ticket List */}
        <div className="lg:col-span-5 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-8 text-center text-sm text-zinc-500">
              No complaints in this view.
            </div>
          ) : (
            filtered.map((ticket) => {
              const selected = activeTicket?.id === ticket.id;
              return (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => setSelectedId(ticket.id)}
                  className={`w-full text-left rounded-2xl border p-4 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-zinc-900 border-indigo-500/70'
                      : 'bg-zinc-900/60 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-mono text-xs text-zinc-400">{ticket.id}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium capitalize ${
                        ticket.status === 'resolved'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : ticket.status === 'in_progress'
                            ? 'bg-indigo-500/15 text-indigo-300'
                            : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {ticket.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-white line-clamp-2">{ticket.message}</p>
                  <p className="text-xs text-zinc-500 mt-2">
                    {ticket.buyerName} · Order {ticket.orderId} · {ticket.sellerShopName}
                  </p>
                </button>
              );
            })
          )}
        </div>

        {/* Active Ticket Thread */}
        <div className="lg:col-span-7">
          {!activeTicket ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-10 text-center text-sm text-zinc-500">
              Select a complaint ticket to view details and reply.
            </div>
          ) : (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-zinc-800">
                <div>
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-indigo-400" />
                    <h3 className="text-base font-semibold text-white">
                      Order {activeTicket.orderId}
                    </h3>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">
                    Filed by <strong className="text-zinc-200">{activeTicket.buyerName}</strong> ·
                    Seller: <strong className="text-zinc-200">{activeTicket.sellerShopName}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === activeTicket.id}
                    onClick={() => toggleAssignToSeller(activeTicket)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                      activeTicket.assignedToSeller
                        ? 'bg-indigo-600/25 border border-indigo-500/40 text-indigo-300'
                        : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                    }`}
                  >
                    <Forward className="w-3.5 h-3.5" />
                    {activeTicket.assignedToSeller ? 'Forwarded to Seller' : 'Forward to Seller'}
                  </button>

                  {activeTicket.status !== 'resolved' && (
                    <button
                      type="button"
                      disabled={busyId === activeTicket.id}
                      onClick={() => updateTicketStatus(activeTicket, 'resolved')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-xs font-medium cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>

              {/* Original Complaint */}
              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-4">
                <div className="flex items-center justify-between text-xs text-zinc-500 mb-1.5">
                  <span>Buyer Statement</span>
                  <span>{formatDateTime(activeTicket.createdAt)}</span>
                </div>
                <p className="text-sm text-zinc-200 leading-relaxed">{activeTicket.message}</p>
              </div>

              {/* Replies */}
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {(activeTicket.replies || []).map((rep) => (
                  <div
                    key={rep.id}
                    className={`rounded-xl border p-3.5 text-sm ${
                      rep.authorRole === 'admin'
                        ? 'bg-indigo-950/30 border-indigo-500/30'
                        : 'bg-zinc-950/70 border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-white capitalize">
                        {rep.authorName} · {rep.authorRole}
                      </span>
                      <span className="text-zinc-500">{formatDateTime(rep.timestamp)}</span>
                    </div>
                    <p className="text-zinc-300 text-xs leading-relaxed">{rep.message}</p>
                  </div>
                ))}
              </div>

              {/* Reply Composer */}
              <div className="flex gap-2 pt-2 border-t border-zinc-800">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write an official admin response..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  disabled={!replyText.trim() || busyId === activeTicket.id}
                  onClick={() => sendAdminReply(activeTicket)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Reply
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
