import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Coins,
  Package,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { OrderDoc, ProductDoc, SellerProfile } from '../../../shared/types';
import { formatPKR, formatPercent, resolveDate } from '../../../shared/utils';

export type SellerTabKey =
  | 'dashboard'
  | 'products'
  | 'orders'
  | 'payouts'
  | 'complaints'
  | 'profile';

interface SellerDashboardPageProps {
  seller: SellerProfile;
  products: ProductDoc[];
  orders: OrderDoc[];
  assignedComplaintsCount: number;
  effectiveRate: number;
  onNavigate: (tab: SellerTabKey) => void;
}

export function SellerDashboardPage({
  seller,
  products,
  orders,
  assignedComplaintsCount,
  effectiveRate,
  onNavigate,
}: SellerDashboardPageProps) {
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'Cancelled');
    const grossSales = activeOrders.reduce((acc, o) => acc + (o.total || 0), 0);
    const totalCommission = activeOrders.reduce((acc, o) => acc + (o.commissionAmount || 0), 0);
    const netEarnings = activeOrders.reduce((acc, o) => acc + (o.sellerEarning || 0), 0);
    const deliveredEarnings = activeOrders
      .filter((o) => o.status === 'Delivered')
      .reduce((acc, o) => acc + (o.sellerEarning || 0), 0);

    const openOrdersCount = orders.filter(
      (o) => !['Delivered', 'Cancelled'].includes(o.status),
    ).length;
    const liveProductsCount = products.filter((p) => p.status === 'approved').length;
    const rejectedProductsCount = products.filter((p) => p.status === 'rejected').length;

    return {
      grossSales,
      totalCommission,
      netEarnings,
      deliveredEarnings,
      openOrdersCount,
      liveProductsCount,
      rejectedProductsCount,
    };
  }, [orders, products]);

  const earningsSeries = useMemo(() => {
    const map = new Map<
      string,
      { label: string; gross: number; net: number; commission: number }
    >();

    for (let i = rangeDays - 1; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      map.set(key, {
        label: d.toLocaleDateString('en-PK', { month: 'short', day: 'numeric' }),
        gross: 0,
        net: 0,
        commission: 0,
      });
    }

    for (const o of orders) {
      if (o.status === 'Cancelled') continue;
      const d = resolveDate(o.createdAt);
      if (d.getTime() === 0) continue;
      const key = d.toISOString().slice(0, 10);
      if (!map.has(key)) continue;
      const entry = map.get(key)!;
      entry.gross += o.total || 0;
      entry.net += o.sellerEarning || 0;
      entry.commission += o.commissionAmount || 0;
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);
  }, [orders, rangeDays]);

  const statusBreakdown = useMemo(() => {
    const counts = new Map<string, number>([
      ['Pending', 0],
      ['Confirmed', 0],
      ['Packed', 0],
      ['Shipped', 0],
      ['Delivered', 0],
    ]);
    for (const o of orders) {
      if (counts.has(o.status)) {
        counts.set(o.status, (counts.get(o.status) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).map(([status, count]) => ({ status, count }));
  }, [orders]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Seller Performance
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {seller.shopName} · {seller.city} · Commission Rate {formatPercent(effectiveRate)}
          </p>
        </div>

        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1 self-start">
          {([7, 30] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setRangeDays(days)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                rangeDays === days
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Last {days} Days
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500 mb-2.5">
            <span>Gross Order Volume</span>
            <TrendingUp className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-semibold text-slate-900 tabular-nums">
            {formatPKR(metrics.grossSales)}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {orders.length} total orders received
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500 mb-2.5">
            <span>Net Earnings (After Fee)</span>
            <Coins className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-2xl font-semibold text-teal-700 tabular-nums">
            {formatPKR(metrics.netEarnings)}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Fee deducted: {formatPKR(metrics.totalCommission)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500 mb-2.5">
            <span>Available Wallet</span>
            <Wallet className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-semibold text-slate-900 tabular-nums">
            {formatPKR(seller.balance || 0)}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Delivered total: {formatPKR(metrics.deliveredEarnings)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500 mb-2.5">
            <span>Active Catalog</span>
            <Package className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.liveProductsCount} live
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {products.length} total listings
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Daily Sales Volume &amp; Commission-Deducted Earnings
              </h3>
              <p className="text-xs text-slate-500">
                Comparing gross customer order totals against your net seller payout
              </p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={earningsSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="sellerGrossFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="sellerNetFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#64748b"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [
                    formatPKR(Number(value ?? 0)),
                    name === 'gross' ? 'Gross Sales' : 'Net Earnings',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="gross"
                  stroke="#0284c7"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#sellerGrossFill)"
                />
                <Area
                  type="monotone"
                  dataKey="net"
                  stroke="#0d9488"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#sellerNetFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">Fulfillment Pipeline</h3>
            <p className="text-xs text-slate-500">Order volume across delivery stages</p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusBreakdown} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="status" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#64748b"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Orders" fill="#0284c7" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Action Shortcuts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left bg-white rounded-2xl border border-slate-200 hover:border-sky-400 p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Pending Fulfillment
            </span>
            <ClipboardList className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
            {metrics.openOrdersCount} open orders
          </p>
          <span className="text-xs text-sky-600 font-medium mt-2 inline-flex items-center gap-1">
            Update tracking <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="text-left bg-white rounded-2xl border border-slate-200 hover:border-sky-400 p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Catalog Alerts
            </span>
            {metrics.rejectedProductsCount > 0 ? (
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-teal-600" />
            )}
          </div>
          <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
            {metrics.rejectedProductsCount} rejected · {products.filter((p) => p.status === 'pending').length} pending
          </p>
          <span className="text-xs text-sky-600 font-medium mt-2 inline-flex items-center gap-1">
            Manage products <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('complaints')}
          className="text-left bg-white rounded-2xl border border-slate-200 hover:border-sky-400 p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Forwarded Complaints
            </span>
            <Wallet className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
            {assignedComplaintsCount} assigned tickets
          </p>
          <span className="text-xs text-sky-600 font-medium mt-2 inline-flex items-center gap-1">
            Respond now <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </button>
      </div>
    </div>
  );
}
