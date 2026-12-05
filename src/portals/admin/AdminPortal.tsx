import { useEffect, useState } from 'react';
import {
  ClipboardList,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  Package,
  Percent,
  Settings,
  ShieldCheck,
  Store,
  Wallet,
  X,
} from 'lucide-react';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { db } from '../../shared/firebase';
import { seedMarketplaceDefaults } from '../../shared/seed';
import { formatFirestoreActionError, normalizeProductDoc, normalizeSellerDoc } from '../../shared/utils';
import {
  DEFAULT_GLOBAL_SETTINGS,
  type CategoryDoc,
  type ComplaintDoc,
  type GlobalSettingsDoc,
  type OrderDoc,
  type PayoutDoc,
  type ProductDoc,
  type SellerProfile,
  type UserProfile,
} from '../../shared/types';
import { ErrorBoundary } from '../../shared/components/ErrorBoundary';
import { PortalAuthGate } from '../../shared/components/PortalAuthGate';
import { ToastBanner, type ToastMessage } from '../../shared/components/ToastBanner';
import { AdminDashboardPage, type AdminTabKey } from './pages/AdminDashboardPage';
import { AdminSellersPage } from './pages/AdminSellersPage';
import { AdminProductsPage } from './pages/AdminProductsPage';
import { AdminCategoriesPage } from './pages/AdminCategoriesPage';
import { AdminOrdersPage } from './pages/AdminOrdersPage';
import { AdminCommissionPage } from './pages/AdminCommissionPage';
import { AdminComplaintsPage } from './pages/AdminComplaintsPage';
import { AdminPayoutsPage } from './pages/AdminPayoutsPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';

interface AdminPortalProps {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onRefreshAuth?: () => Promise<void>;
  onBackToGateway: () => void;
}

const NAV_ITEMS: { key: AdminTabKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'sellers', label: 'Sellers', icon: Store },
  { key: 'products', label: 'Products', icon: Package },
  { key: 'categories', label: 'Categories', icon: FolderTree },
  { key: 'orders', label: 'Orders', icon: ClipboardList },
  { key: 'commission', label: 'Commission', icon: Percent },
  { key: 'complaints', label: 'Complaints', icon: MessageSquareWarning },
  { key: 'payouts', label: 'Payouts', icon: Wallet },
  { key: 'settings', label: 'Settings', icon: Settings },
];

export function AdminPortal({
  firebaseUser,
  profile,
  authLoading,
  authError,
  onSignIn,
  onSignOut,
  onRefreshAuth,
  onBackToGateway,
}: AdminPortalProps) {
  const [activeTab, setActiveTab] = useState<AdminTabKey>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [sellers, setSellers] = useState<SellerProfile[]>([]);
  const [products, setProducts] = useState<ProductDoc[]>([]);
  const [categories, setCategories] = useState<CategoryDoc[]>([]);
  const [orders, setOrders] = useState<OrderDoc[]>([]);
  const [complaints, setComplaints] = useState<ComplaintDoc[]>([]);
  const [payouts, setPayouts] = useState<PayoutDoc[]>([]);
  const [settings, setSettings] = useState<GlobalSettingsDoc>(DEFAULT_GLOBAL_SETTINGS);

  // Inject <meta name="robots" content="noindex"> while Admin Portal is active
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  const isAuthorizedAdmin = Boolean(
    firebaseUser && profile && profile.role === 'admin' && profile.status !== 'blocked',
  );

  // Live Firestore subscriptions for Admin once role verified
  useEffect(() => {
    if (!isAuthorizedAdmin) return;

    void seedMarketplaceDefaults().catch((err) => {
      console.warn('Background catalog default sync skipped:', err);
    });

    const unsubSellers = onSnapshot(
      collection(db, 'sellers'),
      (snap) => setSellers(snap.docs.map((d) => normalizeSellerDoc(d.id, d.data() as Record<string, unknown>))),
      (err) => {
        console.error('Admin sellers snapshot error:', err);
        notify('error', formatFirestoreActionError(err));
      },
    );

    const unsubProducts = onSnapshot(
      collection(db, 'products'),
      (snap) => setProducts(snap.docs.map((d) => normalizeProductDoc(d.id, d.data() as Record<string, unknown>))),
      (err) => {
        console.error('Admin products snapshot error:', err);
        notify('error', formatFirestoreActionError(err));
      },
    );

    const unsubCategories = onSnapshot(
      query(collection(db, 'categories'), orderBy('order', 'asc')),
      (snap) =>
        setCategories(
          snap.docs.map((d) => {
            const raw = d.data() as Partial<CategoryDoc>;
            return {
              id: raw.id || d.id,
              name: raw.name || 'Category',
              icon: raw.icon || 'Package',
              image: raw.image || '',
              order: typeof raw.order === 'number' ? raw.order : 0,
              active: raw.active !== false,
              createdAt: raw.createdAt,
              updatedAt: raw.updatedAt,
            };
          }),
        ),
      (err) => {
        console.error('Admin categories snapshot error:', err);
        notify('error', formatFirestoreActionError(err));
      },
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc')),
      (snap) => setOrders(snap.docs.map((d) => d.data() as OrderDoc)),
      (err) => {
        console.error('Admin orders snapshot error:', err);
        notify('error', formatFirestoreActionError(err));
      },
    );

    const unsubComplaints = onSnapshot(
      query(collection(db, 'complaints'), orderBy('createdAt', 'desc')),
      (snap) => setComplaints(snap.docs.map((d) => d.data() as ComplaintDoc)),
      (err) => {
        console.error('Admin complaints snapshot error:', err);
        notify('error', formatFirestoreActionError(err));
      },
    );

    const unsubPayouts = onSnapshot(
      query(collection(db, 'payouts'), orderBy('requestedAt', 'desc')),
      (snap) => setPayouts(snap.docs.map((d) => d.data() as PayoutDoc)),
      (err) => {
        console.error('Admin payouts snapshot error:', err);
        notify('error', formatFirestoreActionError(err));
      },
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'global'),
      (snap) => {
        if (snap.exists()) {
          setSettings(snap.data() as GlobalSettingsDoc);
        }
      },
      (err) => {
        console.error('Admin settings snapshot error:', err);
        notify('error', formatFirestoreActionError(err));
      },
    );

    return () => {
      unsubSellers();
      unsubProducts();
      unsubCategories();
      unsubOrders();
      unsubComplaints();
      unsubPayouts();
      unsubSettings();
    };
  }, [isAuthorizedAdmin]);

  function notify(type: 'success' | 'error', text: string) {
    const id = `${Date.now()}`;
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }

  async function handleSeedDefaults() {
    const res = await seedMarketplaceDefaults();
    if (res.seededDocs === 0) {
      notify('success', 'Default marketplace catalog and settings are already seeded.');
    } else {
      notify('success', `Seeded ${res.seededDocs} default marketplace records.`);
    }
  }

  const pendingSellersCount = sellers.filter((s) => s.status === 'pending').length;
  const pendingProductsCount = products.filter((p) => p.status === 'pending').length;
  const openComplaintsCount = complaints.filter((c) => c.status !== 'resolved').length;
  const pendingPayoutsCount = payouts.filter((p) => p.status === 'requested').length;

  function badgeForTab(key: AdminTabKey): number {
    if (key === 'sellers') return pendingSellersCount;
    if (key === 'products') return pendingProductsCount;
    if (key === 'complaints') return openComplaintsCount;
    if (key === 'payouts') return pendingPayoutsCount;
    return 0;
  }

  return (
    <ErrorBoundary dark>
      <PortalAuthGate
        portalRole="admin"
        portalTitle="Admin Control Center"
        portalSubtitle="Owner-only console for seller approvals, product moderation, commission rules, and WhatsApp order oversight."
        firebaseUser={firebaseUser}
        profile={profile}
        authLoading={authLoading}
        authError={authError}
        onSignIn={onSignIn}
        onSignOut={onSignOut}
        onRefreshAuth={onRefreshAuth}
        onBackToGateway={onBackToGateway}
      >
        <div className="min-h-screen bg-zinc-950 text-zinc-100 flex">
          {/* Desktop Fixed Sidebar */}
          <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-zinc-800/90 bg-zinc-900/60 backdrop-blur-xl">
            <div className="h-16 px-5 border-b border-zinc-800 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-400 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white leading-none">
                  {settings.storeName} Admin
                </p>
                <p className="text-[11px] text-zinc-400 mt-1">Owner Governance</p>
              </div>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                const count = badgeForTab(item.key);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-950/60'
                        : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {count > 0 && (
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums ${
                          active ? 'bg-white/20 text-white' : 'bg-indigo-500/20 text-indigo-300'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-zinc-800 space-y-3">
              <div className="text-xs">
                <p className="font-medium text-white truncate">{profile?.name}</p>
                <p className="text-zinc-500 truncate">{profile?.email}</p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </aside>

          {/* Mobile Drawer */}
          {mobileNavOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <div
                className="fixed inset-0 bg-black/70"
                onClick={() => setMobileNavOpen(false)}
              />
              <div className="relative w-72 max-w-[85vw] bg-zinc-900 border-r border-zinc-800 flex flex-col z-10">
                <div className="h-16 px-5 border-b border-zinc-800 flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">
                    {settings.storeName} Admin
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    className="p-1.5 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.key;
                    const count = badgeForTab(item.key);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.key);
                          setMobileNavOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer ${
                          active
                            ? 'bg-indigo-600 text-white'
                            : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="w-4 h-4" />
                          {item.label}
                        </span>
                        {count > 0 && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-500/20 text-indigo-300 tabular-nums">
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
                <div className="p-4 border-t border-zinc-800">
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-zinc-800 text-zinc-200 text-xs font-medium cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Main Content */}
          <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
            <header className="h-16 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md sticky top-0 z-30 px-4 sm:px-8 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Open navigation"
                  className="lg:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 cursor-pointer"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <span className="text-sm font-medium text-zinc-300 capitalize">
                  {NAV_ITEMS.find((n) => n.key === activeTab)?.label}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs text-zinc-400">
                <span className="hidden sm:inline tabular-nums">
                  WhatsApp Desk: <strong className="text-zinc-200">{settings.whatsappNumber}</strong>
                </span>
                <button
                  type="button"
                  onClick={onBackToGateway}
                  className="px-3 py-1.5 rounded-lg border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  Switch Portal
                </button>
              </div>
            </header>

            <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
              {activeTab === 'dashboard' && (
                <AdminDashboardPage
                  sellers={sellers}
                  products={products}
                  categories={categories}
                  orders={orders}
                  payouts={payouts}
                  openComplaintsCount={openComplaintsCount}
                  onNavigate={setActiveTab}
                  onSeedDefaults={handleSeedDefaults}
                />
              )}
              {activeTab === 'sellers' && (
                <AdminSellersPage
                  sellers={sellers}
                  products={products}
                  defaultCommission={settings.defaultCommission}
                  onNotify={notify}
                />
              )}
              {activeTab === 'products' && (
                <AdminProductsPage
                  products={products}
                  categories={categories}
                  sellers={sellers}
                  onNotify={notify}
                />
              )}
              {activeTab === 'categories' && (
                <AdminCategoriesPage categories={categories} onNotify={notify} />
              )}
              {activeTab === 'orders' && (
                <AdminOrdersPage
                  orders={orders}
                  sellers={sellers}
                  defaultCommission={settings.defaultCommission}
                  onNotify={notify}
                />
              )}
              {activeTab === 'commission' && (
                <AdminCommissionPage
                  settings={settings}
                  sellers={sellers}
                  onNotify={notify}
                />
              )}
              {activeTab === 'complaints' && (
                <AdminComplaintsPage
                  complaints={complaints}
                  adminName={profile?.name || 'Admin'}
                  onNotify={notify}
                />
              )}
              {activeTab === 'payouts' && (
                <AdminPayoutsPage payouts={payouts} onNotify={notify} />
              )}
              {activeTab === 'settings' && (
                <AdminSettingsPage settings={settings} onNotify={notify} />
              )}
            </main>
          </div>
        </div>
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} dark />
      </PortalAuthGate>
    </ErrorBoundary>
  );
}
