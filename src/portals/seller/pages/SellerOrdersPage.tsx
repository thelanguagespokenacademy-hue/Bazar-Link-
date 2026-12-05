import { useMemo, useState } from 'react';
import { CheckCircle2, Eye, Search, Truck, X } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../shared/firebase';
import type { OrderDoc, OrderStatus } from '../../../shared/types';
import { formatDateTime, formatPKR, formatPercent } from '../../../shared/utils';

interface SellerOrdersPageProps {
  orders: OrderDoc[];
  shopName: string;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const NEXT_STAGE: Partial<Record<OrderStatus, OrderStatus>> = {
  Pending: 'Confirmed',
  Confirmed: 'Packed',
  Packed: 'Shipped',
  Shipped: 'Delivered',
};

const SELLER_ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['Confirmed', 'Packed', 'Shipped', 'Delivered'],
  Confirmed: ['Packed', 'Shipped', 'Delivered'],
  Packed: ['Shipped', 'Delivered'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

export function SellerOrdersPage({ orders, shopName, onNotify }: SellerOrdersPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderDoc | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.trackingCode.toLowerCase().includes(q) ||
        o.buyerName.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  async function updateOrderStage(order: OrderDoc, nextStatus: OrderStatus) {
    if (order.status === nextStatus) return;
    if (order.status === 'Delivered' || order.status === 'Cancelled') return;

    setBusyId(order.id);
    try {
      const nextTracking = [
        ...order.tracking,
        {
          status: nextStatus,
          timestamp: new Date().toISOString(),
          note: `Marked ${nextStatus} by ${shopName}.`,
        },
      ];
      await updateDoc(doc(db, 'orders', order.id), {
        status: nextStatus,
        tracking: nextTracking,
        updatedAt: serverTimestamp(),
      });
      if (selectedOrder?.id === order.id) {
        setSelectedOrder({ ...order, status: nextStatus, tracking: nextTracking });
      }
      onNotify('success', `Order ${order.id} updated to ${nextStatus}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Order Fulfillment</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Advance orders through Confirmed, Packed, Shipped, and Delivered to update buyer live tracking.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, tracking code, buyer, or city..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
          />
        </div>
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1 overflow-x-auto">
          {(['all', 'Pending', 'Confirmed', 'Packed', 'Shipped', 'Delivered'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {st === 'all' ? 'All' : st}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No orders match the selected filter.
          </div>
        ) : (
          filtered.map((order) => {
            const nextStage = NEXT_STAGE[order.status];
            const availableTransitions = SELLER_ALLOWED_TRANSITIONS[order.status] || [];
            const hasTryOnDelivery =
              Boolean(order.tryOnDelivery) ||
              order.items.some((i) => Boolean(i.tryOnOnDelivery));

            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900">{order.id}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-slate-500">{order.trackingCode}</span>
                    <span className="text-slate-400">·</span>
                    <span
                      className={`font-medium ${
                        order.whatsappConfirmed ? 'text-teal-700' : 'text-amber-600'
                      }`}
                    >
                      {order.whatsappConfirmed ? 'WhatsApp Verified' : 'Awaiting WA Verification'}
                    </span>
                    {hasTryOnDelivery && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                        <Truck className="w-3 h-3 shrink-0" />
                        <span>Try on Delivery Time</span>
                      </span>
                    )}
                  </div>
                  <p className="font-semibold text-slate-900">
                    {order.buyerName} · {order.city} ({order.items.length}{' '}
                    {order.items.length === 1 ? 'item' : 'items'})
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Total: {formatPKR(order.total)} ·{' '}
                    {order.commissionAmount === 0 && order.sellerEarning === 0 && !order.commissionSettled ? (
                      <span className="text-amber-700 font-medium">
                        Net Earning: Pending Admin Settlement
                      </span>
                    ) : (
                      <>
                        Fee ({formatPercent(order.commissionRate)}):{' '}
                        {formatPKR(order.commissionAmount)} · Net Earning:{' '}
                        <strong className="text-teal-700">{formatPKR(order.sellerEarning)}</strong>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      order.status === 'Delivered'
                        ? 'bg-emerald-100 text-emerald-800'
                        : order.status === 'Cancelled'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-sky-50 text-sky-800'
                    }`}
                  >
                    {order.status}
                  </span>

                  {availableTransitions.length > 0 && (
                    <select
                      aria-label={`Set status for ${order.id}`}
                      value={order.status}
                      disabled={busyId === order.id}
                      onChange={(e) => updateOrderStage(order, e.target.value as OrderStatus)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white focus:outline-none focus:border-sky-500"
                    >
                      <option value={order.status}>{order.status}</option>
                      {availableTransitions.map((st) => (
                        <option key={st} value={st}>
                          Move to {st}
                        </option>
                      ))}
                    </select>
                  )}

                  {nextStage && (
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => updateOrderStage(order, nextStage)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      {nextStage === 'Delivered' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Truck className="w-3.5 h-3.5" />
                      )}
                      Mark {nextStage}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedOrder(order)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Details
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Order {selectedOrder.id}</h3>
                <p className="text-xs text-slate-500 font-mono">
                  Tracking: {selectedOrder.trackingCode} · {selectedOrder.paymentMethod}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm space-y-1">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Shipping Address
              </p>
              <p className="font-semibold text-slate-900">
                {selectedOrder.buyerName} · {selectedOrder.phone}
              </p>
              <p className="text-slate-600">
                {selectedOrder.address}, {selectedOrder.city}
              </p>
              {(Boolean(selectedOrder.tryOnDelivery) ||
                selectedOrder.items.some((i) => Boolean(i.tryOnOnDelivery))) && (
                <span className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                  <Truck className="w-3.5 h-3.5 shrink-0" />
                  <span>Try on Delivery Time Requested</span>
                </span>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-sm">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Items</p>
              {selectedOrder.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-800">
                      {item.title} × {item.qty}
                    </span>
                    {item.tryOnOnDelivery && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                        <Truck className="w-3 h-3 shrink-0" />
                        <span>Try on Delivery Time</span>
                      </span>
                    )}
                  </div>
                  <span className="tabular-nums font-medium text-slate-900 shrink-0">
                    {formatPKR(item.lineTotal)}
                  </span>
                </div>
              ))}
              <div className="pt-2 border-t border-slate-100 flex justify-between text-xs font-semibold">
                <span className="text-slate-600">Your Net Earning</span>
                <span className="text-teal-700 tabular-nums">
                  {formatPKR(selectedOrder.sellerEarning)}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Tracking History
              </p>
              {selectedOrder.tracking.map((step, i) => (
                <div key={i} className="flex items-start justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{step.status}</p>
                    <p className="text-slate-500">{step.note}</p>
                  </div>
                  <span className="text-slate-400 tabular-nums whitespace-nowrap">
                    {formatDateTime(step.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
