import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Eye,
  MessageCircle,
  Search,
  Truck,
  X,
} from 'lucide-react';
import {
  doc,
  getDoc,
  increment,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../shared/firebase';
import type { OrderDoc, OrderStatus, SellerProfile } from '../../../shared/types';
import {
  calculateCommissionSplit,
  formatDateTime,
  formatPKR,
  formatPercent,
} from '../../../shared/utils';

interface AdminOrdersPageProps {
  orders: OrderDoc[];
  sellers: SellerProfile[];
  defaultCommission: number;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export function AdminOrdersPage({
  orders,
  sellers,
  defaultCommission,
  onNotify,
}: AdminOrdersPageProps) {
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
        o.sellerShopName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  function getOrderCommissionSplit(order: OrderDoc) {
    const sellerObj = sellers.find((s) => s.uid === order.sellerId);
    const rate = sellerObj?.commissionRate ?? defaultCommission;
    return calculateCommissionSplit(order.total, rate);
  }

  async function toggleWhatsAppConfirmed(order: OrderDoc) {
    setBusyId(order.id);
    const nextConfirmed = !order.whatsappConfirmed;
    try {
      const nextStatus: OrderStatus =
        nextConfirmed && order.status === 'Pending' ? 'Confirmed' : order.status;
      const nextTracking =
        nextConfirmed && order.status === 'Pending'
          ? [
              ...order.tracking,
              {
                status: 'Confirmed' as OrderStatus,
                timestamp: new Date().toISOString(),
                note: 'WhatsApp confirmation verified by marketplace admin.',
              },
            ]
          : order.tracking;

      const split = !order.commissionSettled
        ? getOrderCommissionSplit(order)
        : {
            commissionRate: order.commissionRate,
            commissionAmount: order.commissionAmount,
            sellerEarning: order.sellerEarning,
          };

      await updateDoc(doc(db, 'orders', order.id), {
        whatsappConfirmed: nextConfirmed,
        status: nextStatus,
        tracking: nextTracking,
        commissionRate: split.commissionRate,
        commissionAmount: split.commissionAmount,
        sellerEarning: split.sellerEarning,
        updatedAt: serverTimestamp(),
      });

      if (selectedOrder?.id === order.id) {
        setSelectedOrder({
          ...order,
          whatsappConfirmed: nextConfirmed,
          status: nextStatus,
          tracking: nextTracking,
          commissionRate: split.commissionRate,
          commissionAmount: split.commissionAmount,
          sellerEarning: split.sellerEarning,
        });
      }
      onNotify(
        'success',
        nextConfirmed ? `Order ${order.id} WhatsApp verified & commission locked.` : `WhatsApp mark cleared for ${order.id}.`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function overrideOrderStatus(order: OrderDoc, nextStatus: OrderStatus) {
    if (order.status === nextStatus) return;
    setBusyId(order.id);
    try {
      const batch = writeBatch(db);
      const orderRef = doc(db, 'orders', order.id);
      const nextTracking = [
        ...order.tracking,
        {
          status: nextStatus,
          timestamp: new Date().toISOString(),
          note: `Status updated to ${nextStatus} by Admin.`,
        },
      ];

      const split = !order.commissionSettled
        ? getOrderCommissionSplit(order)
        : {
            commissionRate: order.commissionRate,
            commissionAmount: order.commissionAmount,
            sellerEarning: order.sellerEarning,
          };

      const shouldSettleWallet = nextStatus === 'Delivered' && !order.commissionSettled;

      batch.update(orderRef, {
        status: nextStatus,
        tracking: nextTracking,
        commissionRate: split.commissionRate,
        commissionAmount: split.commissionAmount,
        sellerEarning: split.sellerEarning,
        commissionSettled: order.commissionSettled || shouldSettleWallet,
        updatedAt: serverTimestamp(),
      });

      // Credit seller balance once when transitioning into Delivered
      if (shouldSettleWallet) {
        const sellerRef = doc(db, 'sellers', order.sellerId);
        const sellerSnap = await getDoc(sellerRef);
        if (sellerSnap.exists()) {
          batch.update(sellerRef, {
            balance: increment(split.sellerEarning),
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();

      if (selectedOrder?.id === order.id) {
        setSelectedOrder({
          ...order,
          status: nextStatus,
          tracking: nextTracking,
          commissionRate: split.commissionRate,
          commissionAmount: split.commissionAmount,
          sellerEarning: split.sellerEarning,
          commissionSettled: order.commissionSettled || shouldSettleWallet,
        });
      }
      onNotify(
        'success',
        shouldSettleWallet
          ? `Order ${order.id} delivered — commission & seller balance settled.`
          : `Order ${order.id} updated to ${nextStatus}.`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function settleOrderCommission(order: OrderDoc) {
    if (order.commissionSettled) return;
    setBusyId(order.id);
    try {
      const batch = writeBatch(db);
      const orderRef = doc(db, 'orders', order.id);
      const split = getOrderCommissionSplit(order);
      const shouldCreditSeller = order.status === 'Delivered';

      batch.update(orderRef, {
        commissionRate: split.commissionRate,
        commissionAmount: split.commissionAmount,
        sellerEarning: split.sellerEarning,
        commissionSettled: shouldCreditSeller,
        updatedAt: serverTimestamp(),
      });

      if (shouldCreditSeller) {
        const sellerRef = doc(db, 'sellers', order.sellerId);
        const sellerSnap = await getDoc(sellerRef);
        if (sellerSnap.exists()) {
          batch.update(sellerRef, {
            balance: increment(split.sellerEarning),
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();

      if (selectedOrder?.id === order.id) {
        setSelectedOrder({
          ...order,
          commissionRate: split.commissionRate,
          commissionAmount: split.commissionAmount,
          sellerEarning: split.sellerEarning,
          commissionSettled: shouldCreditSeller,
        });
      }
      onNotify(
        'success',
        shouldCreditSeller
          ? `Settled ${formatPKR(split.commissionAmount)} commission and credited ${formatPKR(split.sellerEarning)} to seller.`
          : `Calculated ${formatPKR(split.commissionAmount)} commission (${formatPercent(split.commissionRate)}).`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-white">Order Ledger</h2>
        <p className="text-sm text-zinc-400 mt-0.5">
          Monitor every WhatsApp order, compute Admin-side commission, and settle seller balances on delivery.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, tracking code, buyer, seller, or phone..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-xl p-1 overflow-x-auto">
          {(['all', ...ORDER_STATUSES] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === tab
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab === 'all' ? 'All' : tab}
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
                <th className="py-3.5 px-4">Order</th>
                <th className="py-3.5 px-4">Buyer &amp; Seller</th>
                <th className="py-3.5 px-4 text-right">Total</th>
                <th className="py-3.5 px-4 text-right">Commission</th>
                <th className="py-3.5 px-4">WhatsApp</th>
                <th className="py-3.5 px-4">Status Override</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    No orders match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((order) => {
                  const needsSettlement = !order.commissionSettled && order.status === 'Delivered';
                  const isUncomputed = order.commissionAmount === 0 && order.sellerEarning === 0;
                  const hasTryOnDelivery =
                    Boolean(order.tryOnDelivery) ||
                    order.items.some((i) => Boolean(i.tryOnOnDelivery));
                  return (
                    <tr key={order.id} className="hover:bg-zinc-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-mono font-medium text-white text-xs">{order.id}</p>
                        <p className="text-[11px] text-zinc-500 font-mono">{order.trackingCode}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-zinc-200 font-medium">{order.buyerName}</p>
                        <p className="text-xs text-zinc-500">
                          {order.sellerShopName} · {order.city}
                        </p>
                        {hasTryOnDelivery && (
                          <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-semibold">
                            <Truck className="w-3 h-3 shrink-0" />
                            <span>Try on Delivery Time</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums font-medium text-white">
                        {formatPKR(order.total)}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-indigo-300">
                        {isUncomputed ? (
                          <span className="text-xs text-amber-300">Unsettled</span>
                        ) : (
                          <>
                            {formatPKR(order.commissionAmount)}
                            <span className="block text-[11px] text-zinc-500">
                              {formatPercent(order.commissionRate)}
                              {order.commissionSettled ? ' · Credited' : ''}
                            </span>
                          </>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => toggleWhatsAppConfirmed(order)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                            order.whatsappConfirmed
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                          }`}
                        >
                          {order.whatsappConfirmed ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <MessageCircle className="w-3.5 h-3.5" />
                          )}
                          {order.whatsappConfirmed ? 'Verified' : 'Verify WA'}
                        </button>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={order.status}
                          disabled={busyId === order.id}
                          onChange={(e) => overrideOrderStatus(order, e.target.value as OrderStatus)}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {(needsSettlement || (isUncomputed && order.status !== 'Cancelled')) && (
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() => settleOrderCommission(order)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
                            >
                              <Coins className="w-3.5 h-3.5" />
                              {needsSettlement ? 'Settle' : 'Calc Fee'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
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

      {/* Order Inspection Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-5">
              <div>
                <h3 className="text-lg font-semibold text-white">
                  Order {selectedOrder.id}
                </h3>
                <p className="text-xs text-zinc-400 font-mono mt-0.5">
                  Tracking: {selectedOrder.trackingCode} · {selectedOrder.paymentMethod}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3.5">
                  <p className="text-xs text-zinc-500">Order Total</p>
                  <p className="text-base font-semibold text-white tabular-nums mt-0.5">
                    {formatPKR(selectedOrder.total)}
                  </p>
                </div>
                <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3.5">
                  <p className="text-xs text-zinc-500">
                    Platform Cut ({formatPercent(selectedOrder.commissionRate)})
                  </p>
                  <p className="text-base font-semibold text-indigo-300 tabular-nums mt-0.5">
                    {formatPKR(selectedOrder.commissionAmount)}
                  </p>
                </div>
                <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3.5">
                  <p className="text-xs text-zinc-500">Seller Earning</p>
                  <p className="text-base font-semibold text-emerald-300 tabular-nums mt-0.5">
                    {formatPKR(selectedOrder.sellerEarning)}
                  </p>
                </div>
              </div>

              {!selectedOrder.commissionSettled && selectedOrder.status !== 'Cancelled' && (
                <div className="rounded-xl bg-indigo-950/40 border border-indigo-500/30 p-3.5 flex items-center justify-between gap-3">
                  <p className="text-xs text-indigo-200">
                    {selectedOrder.status === 'Delivered'
                      ? 'Delivered by seller — click Settle to lock commission and credit seller wallet balance.'
                      : 'Commission can be locked now or automatically when marked Delivered.'}
                  </p>
                  <button
                    type="button"
                    disabled={busyId === selectedOrder.id}
                    onClick={() => settleOrderCommission(selectedOrder)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    {selectedOrder.status === 'Delivered' ? 'Settle Wallet' : 'Calculate Fee'}
                  </button>
                </div>
              )}

              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-4 space-y-1">
                <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Delivery Info</p>
                <p className="text-zinc-200 font-medium">
                  {selectedOrder.buyerName} · {selectedOrder.phone}
                </p>
                <p className="text-zinc-400">
                  {selectedOrder.address}, {selectedOrder.city}
                </p>
                {(Boolean(selectedOrder.tryOnDelivery) ||
                  selectedOrder.items.some((i) => Boolean(i.tryOnOnDelivery))) && (
                  <span className="inline-flex items-center gap-1.5 mt-1.5 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                    <Truck className="w-3.5 h-3.5 shrink-0" />
                    <span>Try on Delivery Time Requested</span>
                  </span>
                )}
              </div>

              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-4">
                <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider mb-2.5">
                  Items Ordered
                </p>
                <div className="space-y-2">
                  {selectedOrder.items.map((item, idx) => (
                    <div key={`${item.productId}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-zinc-200">
                          {item.title} × {item.qty}
                        </span>
                        {item.tryOnOnDelivery && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-semibold">
                            <Truck className="w-3 h-3 shrink-0" />
                            <span>Try on Delivery Time</span>
                          </span>
                        )}
                      </div>
                      <span className="text-zinc-300 tabular-nums font-medium shrink-0">
                        {formatPKR(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-4">
                <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider mb-3">
                  Live Tracking Timeline
                </p>
                <div className="space-y-3">
                  {selectedOrder.tracking.map((step, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-4 text-xs">
                      <div>
                        <p className="font-semibold text-white">{step.status}</p>
                        <p className="text-zinc-400 mt-0.5">{step.note}</p>
                      </div>
                      <span className="text-zinc-500 whitespace-nowrap tabular-nums">
                        {formatDateTime(step.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
