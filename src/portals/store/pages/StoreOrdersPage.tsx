import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  MessageCircle,
  MessageSquareWarning,
  Package,
  Truck,
  XCircle,
} from 'lucide-react';
import type { GlobalSettingsDoc, OrderDoc, OrderStatus } from '../../../shared/types';
import {
  buildWhatsAppOrderUrl,
  formatDateTime,
  formatPKR,
} from '../../../shared/utils';

interface StoreOrdersPageProps {
  orders: OrderDoc[];
  settings: GlobalSettingsDoc;
  isVerifiedBuyer: boolean;
  onRequireAuth: () => void;
  onBrowseCatalog: () => void;
  onReportOrder: (orderId: string) => void;
}

const TIMELINE_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'Pending', label: 'Placed' },
  { key: 'Confirmed', label: 'Confirmed' },
  { key: 'Packed', label: 'Packed' },
  { key: 'Shipped', label: 'Shipped' },
  { key: 'Delivered', label: 'Delivered' },
];

export function StoreOrdersPage({
  orders,
  settings,
  isVerifiedBuyer,
  onRequireAuth,
  onBrowseCatalog,
  onReportOrder,
}: StoreOrdersPageProps) {
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || orders[0] || null,
    [orders, selectedOrderId],
  );

  if (!isVerifiedBuyer) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-10 sm:p-14 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#F1F2EE] dark:bg-zinc-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
          <ClipboardList className="w-6 h-6" />
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
            Sign in to Track Your Orders
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            View real-time parcel milestones from Placed to Delivered.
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

  if (orders.length === 0) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-10 sm:p-14 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#F1F2EE] dark:bg-zinc-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
          <Package className="w-6 h-6" />
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">No orders yet</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Once you place a WhatsApp order, live tracking updates appear here automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={onBrowseCatalog}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-emerald-700 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer transition-colors"
        >
          Start Shopping
        </button>
      </div>
    );
  }

  const currentStepIdx = selectedOrder
    ? TIMELINE_STEPS.findIndex((s) => s.key === selectedOrder.status)
    : -1;
  const selectedHasTryOn = selectedOrder
    ? Boolean(selectedOrder.tryOnDelivery) ||
      selectedOrder.items.some((item) => Boolean(item.tryOnOnDelivery))
    : false;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">
          My Orders &amp; Tracking
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Updates stream live as sellers pack, ship, and deliver your parcel.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Order List — horizontal chips on mobile, vertical list on desktop */}
        <div className="lg:col-span-5 flex lg:flex-col gap-3 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
          {orders.map((order) => {
            const active = selectedOrder?.id === order.id;
            const orderHasTryOn =
              Boolean(order.tryOnDelivery) || order.items.some((i) => Boolean(i.tryOnOnDelivery));
            return (
              <button
                key={order.id}
                type="button"
                onClick={() => setSelectedOrderId(order.id)}
                className={`min-w-[240px] lg:min-w-0 lg:w-full text-left rounded-xl border p-4 transition-all cursor-pointer shrink-0 ${
                  active
                    ? 'bg-white dark:bg-zinc-900 border-emerald-600 shadow-sm'
                    : 'bg-white/80 dark:bg-zinc-900/70 border-stone-200 dark:border-zinc-800 hover:border-emerald-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{order.id}</span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                      order.status === 'Delivered'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : order.status === 'Cancelled'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                          : 'bg-teal-50 text-teal-800 border border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800'
                    }`}
                  >
                    {order.status}
                  </span>
                </div>
                <p className="font-semibold text-sm text-zinc-900 dark:text-white truncate">
                  {order.sellerShopName}
                </p>
                {orderHasTryOn && (
                  <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[10px] font-semibold">
                    <Truck className="w-3 h-3 shrink-0" />
                    <span>Try on Delivery Time</span>
                  </span>
                )}
                <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">
                  <span>
                    {order.items.length} {order.items.length === 1 ? 'item' : 'items'} ·{' '}
                    {order.trackingCode}
                  </span>
                  <span className="font-bold text-zinc-900 dark:text-white tabular-nums">
                    {formatPKR(order.total)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Tracking Detail */}
        {selectedOrder && (
          <div className="lg:col-span-7 bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-5 sm:p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-stone-100 dark:border-zinc-800">
              <div>
                <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                  {selectedOrder.id} · Tracking {selectedOrder.trackingCode}
                </p>
                <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white mt-0.5">
                  {selectedOrder.sellerShopName}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {selectedOrder.address}, {selectedOrder.city} · {selectedOrder.paymentMethod}
                </p>
                {selectedHasTryOn && (
                  <span className="inline-flex items-center gap-1 mt-2 px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold">
                    <Truck className="w-3.5 h-3.5 shrink-0" />
                    <span>Try on Delivery Time</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={buildWhatsAppOrderUrl({
                    whatsappNumber: settings.whatsappNumber,
                    orderId: selectedOrder.id,
                    trackingCode: selectedOrder.trackingCode,
                    buyerName: selectedOrder.buyerName,
                    phone: selectedOrder.phone,
                    address: selectedOrder.address,
                    city: selectedOrder.city,
                    sellerShopName: selectedOrder.sellerShopName,
                    items: selectedOrder.items,
                    total: selectedOrder.total,
                    commissionRate: selectedOrder.commissionRate,
                    commissionAmount: selectedOrder.commissionAmount,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => onReportOrder(selectedOrder.id)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 hover:bg-stone-50 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  <MessageSquareWarning className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  Report Issue
                </button>
              </div>
            </div>

            {/* 5-Step Progress Timeline */}
            {selectedOrder.status === 'Cancelled' ? (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-4 flex items-center gap-3 text-red-800 dark:text-red-300 text-sm">
                <XCircle className="w-5 h-5 shrink-0" />
                <span>This order was cancelled.</span>
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
                {TIMELINE_STEPS.map((step, idx) => {
                  const completed = idx <= currentStepIdx;
                  const current = idx === currentStepIdx;
                  return (
                    <div key={step.key} className="text-center space-y-2">
                      <div
                        className={`h-1.5 rounded-full transition-colors ${
                          completed ? 'bg-emerald-600' : 'bg-stone-200 dark:bg-zinc-700'
                        }`}
                      />
                      <div className="flex flex-col items-center gap-0.5">
                        {completed ? (
                          <CheckCircle2
                            className={`w-4 h-4 ${
                              current ? 'text-emerald-700 dark:text-emerald-400' : 'text-emerald-500'
                            }`}
                          />
                        ) : (
                          <Truck className="w-4 h-4 text-zinc-300 dark:text-zinc-600" />
                        )}
                        <span
                          className={`text-[10px] sm:text-xs font-semibold leading-tight ${
                            completed ? 'text-zinc-900 dark:text-white' : 'text-zinc-400 dark:text-zinc-500'
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Items */}
            <div className="rounded-xl bg-[#F1F2EE] dark:bg-zinc-800/60 border border-stone-200/80 dark:border-zinc-700 p-4 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Items
              </p>
              {selectedOrder.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="text-zinc-800 dark:text-zinc-200">
                      {item.title} × {item.qty}
                    </span>
                    {item.tryOnOnDelivery && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[10px] font-semibold">
                        <Truck className="w-3 h-3 shrink-0" />
                        <span>Try on Delivery Time</span>
                      </span>
                    )}
                  </div>
                  <span className="font-semibold text-zinc-900 dark:text-white tabular-nums shrink-0">
                    {formatPKR(item.lineTotal)}
                  </span>
                </div>
              ))}
              <div className="pt-2.5 border-t border-stone-200 dark:border-zinc-700 flex justify-between text-sm font-bold">
                <span>Total</span>
                <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatPKR(selectedOrder.total)}
                </span>
              </div>
            </div>

            {/* Event Log */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Live Tracking Updates
              </p>
              <div className="space-y-3">
                {[...selectedOrder.tracking].reverse().map((ev, i) => (
                  <div key={i} className="flex items-start justify-between gap-4 text-xs">
                    <div>
                      <p className="font-semibold text-zinc-900 dark:text-white">{ev.status}</p>
                      <p className="text-zinc-500 dark:text-zinc-400">{ev.note}</p>
                    </div>
                    <span className="text-zinc-400 tabular-nums whitespace-nowrap">
                      {formatDateTime(ev.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
