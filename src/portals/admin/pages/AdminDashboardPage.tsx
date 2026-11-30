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
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Database,
  PackageCheck,
  ShoppingBag,
  Store,
  TrendingUp,
} from 'lucide-react';
import type {
  CategoryDoc,
  OrderDoc,
  PayoutDoc,
  ProductDoc,
  SellerProfile,
} from '../../../shared/types';
import { formatPKR, resolveDate } from '../../../shared/utils';

export type AdminTabKey =
  | 'dashboard'
  | 'sellers'
  | 'products'
  | 'categories'
  | 'orders'
  | 'commission'
  | 'complaints'
  | 'payouts'
  | 'settings';

interface AdminDashboardPageProps {
  sellers: SellerProfile[];
  products: ProductDoc[];
  categories: CategoryDoc[];
  orders: OrderDoc[];
  payouts: PayoutDoc[];
  openComplaintsCount: number;
  onNavigate: (tab: AdminTabKey) => void;
  onSeedDefaults: () => Promise<void>;
}

export function AdminDashboardPage({
  sellers,
  products,
  categories,
  orders,
  payouts,
  openComplaintsCount,
  onNavigate,
  onSeedDefaults,
}: AdminDashboardPageProps) {
  const [seeding, setSeeding] = useState(false);

  const stats = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Cancelled');
    const totalSales = validOrders.reduce((acc, o) => acc + (o.total || 0), 0);
    const totalCommission = validOrders.reduce((acc, o) => acc + (o.commissionAmount || 0), 0);
    const deliveredSales = validOrders
      .filter((o) => o.status === 'Delivered')
      .reduce((acc, o) => acc + (o.total || 0), 0);

    const activeSellers = sellers.filter((s) => s.approved && s.status === 'approved').length;
    const pendingSellers = sellers.filter((s) => s.status === 'pending').length;
    const pendingProducts = products.filter((p) => p.status === 'pending').length;
    const pendingPayouts = payouts.filter((p) => p.status === 'requested').length;

    return {
      totalSales,
      totalCommission,
      deliveredSales,
      totalOrders: orders.length,
      activeSellers,
      pendingSellers,
      pendingProducts,
      pendingPayouts,
    };
  }, [sellers, products, orders, payouts]);

  const dailySeries = useMemo(() => {
    const map = new Map<string, { label: string; sales: number; commission: number; orders: number }>();

    // Populate last 7 days as baseline so chart always renders smoothly
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-PK', { month: 'short', day: 'numeric' });
      map.set(key, { label, sales: 0, commission: 0, orders: 0 });
    }

    for (const order of orders) {
      if (order.status === 'Cancelled') continue;
      const d = resolveDate(order.createdAt);
      if (d.getTime() === 0) continue;
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-PK', { month: 'short', day: 'numeric' });
      const prev = map.get(key) || { label, sales: 0, commission: 0, orders: 0 };
      prev.sales += order.total || 0;
      prev.commission += order.commissionAmount || 0;
      prev.orders += 1;
      map.set(key, prev);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);
  }, [orders]);

  const categorySeries = useMemo(() => {
    const counts = new Map<string, { name: string; products: number; stockValue: number }>();
    for (const cat of categories) {
      counts.set(cat.name, { name: cat.name, products: 0, stockValue: 0 });
    }
    for (const prod of products) {
      const key = prod.categoryName || 'Other';
      const entry = counts.get(key) || { name: key, products: 0, stockValue: 0 };
      entry.products += 1;
      entry.stockValue += (prod.price || 0) * Math.max(0, prod.stock || 0);
      counts.set(key, entry);
    }
    return Array.from(counts.values());
  }, [categories, products]);

  async function handleSeed() {
    setSeeding(true);
    try {
      await onSeedDefaults();
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Seed CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Marketplace Overview</h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Live multi-vendor GMV, 2% commission ledger, and moderation queues.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSeed}
          disabled={seeding}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Database className="w-4 h-4" />
          {seeding ? 'Seeding Defaults...' : 'Seed Default Catalog & Settings'}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-medium uppercase tracking-wider mb-3">
            <span>Total Sales</span>
            <TrendingUp className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-semibold text-white tabular-nums">{formatPKR(stats.totalSales)}</p>
          <p className="text-xs text-zinc-500 mt-1 tabular-nums">
            Delivered: {formatPKR(stats.deliveredSales)}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-medium uppercase tracking-wider mb-3">
            <span>Total Commission</span>
            <Coins className="w-4 h-4 text-violet-400" />
          </div>
          <p className="text-2xl font-semibold text-indigo-300 tabular-nums">
            {formatPKR(stats.totalCommission)}
          </p>
          <p className="text-xs text-zinc-500 mt-1">Platform earnings across active orders</p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-medium uppercase tracking-wider mb-3">
            <span>Orders</span>
            <ShoppingBag className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-semibold text-white tabular-nums">{stats.totalOrders}</p>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="text-xs text-indigo-400 hover:text-indigo-300 mt-1 inline-flex items-center gap-1 cursor-pointer"
          >
            Manage orders <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-medium uppercase tracking-wider mb-3">
            <span>Active Sellers</span>
            <Store className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-semibold text-white tabular-nums">{stats.activeSellers}</p>
          <p className="text-xs text-zinc-500 mt-1 tabular-nums">
            {sellers.length} total registered shops
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-5">
          <div className="flex items-center justify-between text-amber-300 text-xs font-medium uppercase tracking-wider mb-3">
            <span>Pending Approvals</span>
            <PackageCheck className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-semibold text-white tabular-nums">
            {stats.pendingSellers + stats.pendingProducts + stats.pendingPayouts}
          </p>
          <p className="text-xs text-amber-200/80 mt-1 tabular-nums">
            {stats.pendingSellers} sellers · {stats.pendingProducts} products · {stats.pendingPayouts} payouts
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">Sales &amp; Commission Trend</h3>
              <p className="text-xs text-zinc-400">7-day gross order volume and platform cut</p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailySeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="adminSalesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="adminCommFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis dataKey="label" stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#71717a"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181b',
                    borderColor: '#3f3f46',
                    borderRadius: '12px',
                    color: '#f4f4f5',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [
                    formatPKR(Number(value ?? 0)),
                    name === 'sales' ? 'Gross Sales' : 'Commission',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#6366f1"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#adminSalesFill)"
                />
                <Area
                  type="monotone"
                  dataKey="commission"
                  stroke="#a855f7"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#adminCommFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-white">Catalog by Category</h3>
            <p className="text-xs text-zinc-400">Listed SKU count across marketplace categories</p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categorySeries} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis dataKey="name" stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181b',
                    borderColor: '#3f3f46',
                    borderRadius: '12px',
                    color: '#f4f4f5',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="products" name="Products" fill="#818cf8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Actionable Queues */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('sellers')}
          className="text-left rounded-2xl border border-zinc-800 bg-zinc-900/70 hover:border-indigo-500/50 p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-zinc-400 uppercase tracking-wider">Seller Applications</p>
          <p className="text-xl font-semibold text-white mt-1 tabular-nums">
            {stats.pendingSellers} awaiting approval
          </p>
          <p className="text-xs text-indigo-400 mt-2 inline-flex items-center gap-1">
            Review sellers <ArrowUpRight className="w-3.5 h-3.5" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="text-left rounded-2xl border border-zinc-800 bg-zinc-900/70 hover:border-indigo-500/50 p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-zinc-400 uppercase tracking-wider">Product Moderation</p>
          <p className="text-xl font-semibold text-white mt-1 tabular-nums">
            {stats.pendingProducts} pending review
          </p>
          <p className="text-xs text-indigo-400 mt-2 inline-flex items-center gap-1">
            Open queue <ArrowUpRight className="w-3.5 h-3.5" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('complaints')}
          className="text-left rounded-2xl border border-zinc-800 bg-zinc-900/70 hover:border-indigo-500/50 p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-zinc-400 uppercase tracking-wider">Complaint Station</p>
          <p className="text-xl font-semibold text-white mt-1 tabular-nums">
            {openComplaintsCount} open tickets
          </p>
          <p className="text-xs text-indigo-400 mt-2 inline-flex items-center gap-1">
            Resolve tickets <ArrowUpRight className="w-3.5 h-3.5" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('payouts')}
          className="text-left rounded-2xl border border-zinc-800 bg-zinc-900/70 hover:border-indigo-500/50 p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-zinc-400 uppercase tracking-wider">Seller Payouts</p>
          <p className="text-xl font-semibold text-white mt-1 tabular-nums">
            {stats.pendingPayouts} requested
          </p>
          <p className="text-xs text-indigo-400 mt-2 inline-flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Process settlements
          </p>
        </button>
      </div>
    </div>
  );
}
