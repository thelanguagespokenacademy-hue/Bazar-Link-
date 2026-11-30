import { FormEvent, useEffect, useState } from 'react';
import {
  ClipboardList,
  Clock,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  ShieldAlert,
  Store,
  UserCog,
  Wallet,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../../shared/firebase';
import {
  DEFAULT_GLOBAL_SETTINGS,
  STUDIO_IMAGES,
  type CategoryDoc,
  type ComplaintDoc,
  type GlobalSettingsDoc,
  type OrderDoc,
  type PayoutDoc,
  type ProductDoc,
  type SellerProfile,
  type UserProfile,
} from '../../shared/types';
import { formatPercent, normalizeProductDoc, normalizeSellerDoc, resolveDate } from '../../shared/utils';
import { ErrorBoundary } from '../../shared/components/ErrorBoundary';
import { PortalAuthGate } from '../../shared/components/PortalAuthGate';
import { ToastBanner, type ToastMessage } from '../../shared/components/ToastBanner';
import {
  SellerDashboardPage,
  type SellerTabKey,
} from './pages/SellerDashboardPage';
import { SellerProductsPage } from './pages/SellerProductsPage';
import { SellerOrdersPage } from './pages/SellerOrdersPage';
import { SellerPayoutsPage } from './pages/SellerPayoutsPage';
import { SellerComplaintsPage } from './pages/SellerComplaintsPage';
import { SellerProfilePage } from './pages/SellerProfilePage';

interface SellerPortalProps {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onRefreshAuth?: () => Promise<void>;
  onBackToGateway: () => void;
}

const SELLER_NAV: { key: SellerTabKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'products', label: 'My Products', icon: Package },
  { key: 'orders', label: 'Orders', icon: ClipboardList },
  { key: 'payouts', label: 'Payouts', icon: Wallet },
  { key: 'complaints', label: 'Complaints', icon: MessageSquare },
  { key: 'profile', label: 'Shop Profile', icon: UserCog },
];

export function SellerPortal({
  firebaseUser,
  profile,
  authLoading,
  authError,
  onSignIn,
  onSignOut,
  onRefreshAuth,
  onBackToGateway,
}: SellerPortalProps) {
  const [activeTab, setActiveTab] = useState<SellerTabKey>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [seller, setSeller] = useState<SellerProfile | null | undefined>(undefined);
  const [categories, setCategories] = useState<CategoryDoc[]>([]);
  const [products, setProducts] = useState<ProductDoc[]>([]);
  const [orders, setOrders] = useState<OrderDoc[]>([]);
  const [payouts, setPayouts] = useState<PayoutDoc[]>([]);
  const [complaints, setComplaints] = useState<ComplaintDoc[]>([]);
  const [settings, setSettings] = useState<GlobalSettingsDoc>(DEFAULT_GLOBAL_SETTINGS);

  // Onboarding shop form
  const [shopName, setShopName] = useState('');
  const [shopCity, setShopCity] = useState('Lahore');
  const [shopDesc, setShopDesc] = useState('');
  const [registeringShop, setRegisteringShop] = useState(false);

  const isSellerAccount = Boolean(
    firebaseUser && profile && profile.role === 'seller' && profile.status !== 'blocked',
  );

  useEffect(() => {
    if (!isSellerAccount || !firebaseUser) return;

    const uid = firebaseUser.uid;
    const unsubSeller = onSnapshot(
      doc(db, 'sellers', uid),
      (snap) => {
        setSeller(
          snap.exists() ? normalizeSellerDoc(snap.id, snap.data() as Record<string, unknown>) : null,
        );
      },
      (err) => handleFirestoreError(err, OperationType.GET, `sellers/${uid}`),
    );

    const unsubCategories = onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as CategoryDoc)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setCategories(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'categories'),
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'global'),
      (snap) => {
        if (snap.exists()) setSettings(snap.data() as GlobalSettingsDoc);
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/global'),
    );

    const unsubProducts = onSnapshot(
      query(collection(db, 'products'), where('sellerId', '==', uid)),
      (snap) =>
        setProducts(
          snap.docs.map((d) => normalizeProductDoc(d.id, d.data() as Record<string, unknown>)),
        ),
      (err) => handleFirestoreError(err, OperationType.LIST, 'products'),
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), where('sellerId', '==', uid)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as OrderDoc)
          .sort((a, b) => resolveDate(b.createdAt).getTime() - resolveDate(a.createdAt).getTime());
        setOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders'),
    );

    const unsubPayouts = onSnapshot(
      query(collection(db, 'payouts'), where('sellerId', '==', uid)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PayoutDoc)
          .sort((a, b) => resolveDate(b.requestedAt).getTime() - resolveDate(a.requestedAt).getTime());
        setPayouts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'payouts'),
    );

    const unsubComplaints = onSnapshot(
      query(
        collection(db, 'complaints'),
        where('sellerId', '==', uid),
        where('assignedToSeller', '==', true),
      ),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ComplaintDoc)
          .sort((a, b) => resolveDate(b.createdAt).getTime() - resolveDate(a.createdAt).getTime());
        setComplaints(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'complaints'),
    );

    return () => {
      unsubSeller();
      unsubCategories();
      unsubSettings();
      unsubProducts();
      unsubOrders();
      unsubPayouts();
      unsubComplaints();
    };
  }, [isSellerAccount, firebaseUser]);

  function notify(type: 'success' | 'error', text: string) {
    const id = `${Date.now()}`;
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }

  async function handleRegisterShop(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;
    if (shopName.trim().length < 2 || shopDesc.trim().length < 4) {
      notify('error', 'Enter a valid shop name and short description.');
      return;
    }

    setRegisteringShop(true);
    try {
      await setDoc(doc(db, 'sellers', firebaseUser.uid), {
        uid: firebaseUser.uid,
        shopName: shopName.trim(),
        logo: STUDIO_IMAGES.mobileFlagship,
        description: shopDesc.trim(),
        city: shopCity.trim() || 'Lahore',
        approved: false,
        status: 'pending',
        balance: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify('success', 'Shop application submitted for Admin approval.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `sellers/${firebaseUser.uid}`);
    } finally {
      setRegisteringShop(false);
    }
  }

  const effectiveRate = seller?.commissionRate ?? settings.defaultCommission;
  const openOrdersCount = orders.filter((o) => !['Delivered', 'Cancelled'].includes(o.status)).length;
  const openComplaintsCount = complaints.filter((c) => c.status !== 'resolved').length;

  function badgeForTab(key: SellerTabKey): number {
    if (key === 'orders') return openOrdersCount;
    if (key === 'complaints') return openComplaintsCount;
    return 0;
  }

  const isApprovedWorkspace = Boolean(
    seller && seller.approved && seller.status === 'approved',
  );

  return (
    <ErrorBoundary>
      <PortalAuthGate
        portalRole="seller"
        portalTitle="Seller Hub"
        portalSubtitle="Manage your local storefront inventory, fulfill WhatsApp orders, and track commission-deducted earnings."
        firebaseUser={firebaseUser}
        profile={profile}
        authLoading={authLoading}
        authError={authError}
        onSignIn={onSignIn}
        onSignOut={onSignOut}
        onRefreshAuth={onRefreshAuth}
        onBackToGateway={onBackToGateway}
      >
        {!isApprovedWorkspace ? (
          <div className="min-h-screen bg-slate-50 text-slate-900">
            <header className="bg-white border-b border-slate-200">
              <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center">
                    <Store className="w-5 h-5" />
                  </div>
                  <span className="text-sm font-semibold text-slate-900">
                    {settings.storeName} Seller Hub
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onBackToGateway}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    All Portals
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            </header>

            {seller === undefined ? (
              <div className="max-w-xl mx-auto p-6 mt-8">
                <div className="h-44 rounded-2xl bg-slate-200/70 animate-pulse" />
              </div>
            ) : seller === null ? (
              <div className="max-w-lg mx-auto p-6 mt-8">
                <form
                  onSubmit={handleRegisterShop}
                  className="bg-white rounded-2xl border border-slate-200 p-7 shadow-sm space-y-4"
                >
                  <h1 className="text-xl font-semibold text-slate-900">
                    Register Your Seller Shop
                  </h1>
                  <p className="text-sm text-slate-600">
                    Submit your shop profile to begin listing Mobiles, Cloths, and Airbuds on{' '}
                    {settings.storeName}.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Shop Name
                    </label>
                    <input
                      type="text"
                      required
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="e.g., Gulberg Mobile Traders"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">City</label>
                    <input
                      type="text"
                      required
                      value={shopCity}
                      onChange={(e) => setShopCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Shop Description &amp; Warranty Policy
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={shopDesc}
                      onChange={(e) => setShopDesc(e.target.value)}
                      placeholder="What products do you stock and what warranty do you offer?"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={registeringShop}
                    className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold cursor-pointer"
                  >
                    {registeringShop ? 'Submitting...' : 'Submit Shop for Approval'}
                  </button>
                </form>
              </div>
            ) : seller.status === 'blocked' ? (
              <div className="max-w-lg mx-auto p-6 mt-10">
                <div className="bg-white rounded-2xl border border-red-200 p-8 text-center">
                  <ShieldAlert className="w-10 h-10 text-red-500 mx-auto mb-3" />
                  <h1 className="text-xl font-semibold text-slate-900">Shop Suspended</h1>
                  <p className="text-sm text-slate-600 mt-2">
                    Your seller account ({seller.shopName}) is currently blocked by the Marketplace
                    Admin.
                  </p>
                </div>
              </div>
            ) : (
              <div className="max-w-lg mx-auto p-6 mt-10">
                <div className="bg-white rounded-2xl border border-sky-200 p-8 text-center shadow-sm">
                  <Clock className="w-10 h-10 text-sky-600 mx-auto mb-3" />
                  <h1 className="text-xl font-semibold text-slate-900">Pending Admin Approval</h1>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    <strong>{seller.shopName}</strong> ({seller.city}) is awaiting review. As soon
                    as the Marketplace Admin approves your shop, your Seller Hub unlocks
                    automatically.
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="min-h-screen bg-slate-50 text-slate-900 flex">
            {/* Desktop Sidebar */}
            <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
              <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-600 to-teal-600 text-white flex items-center justify-center">
                  <Store className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate leading-none">
                    {seller!.shopName}
                  </p>
                  <p className="text-[11px] text-teal-700 font-medium mt-1">
                    {formatPercent(effectiveRate)} commission
                  </p>
                </div>
              </div>

              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {SELLER_NAV.map((item) => {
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
                          ? 'bg-sky-600 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4" />
                        {item.label}
                      </span>
                      {count > 0 && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums ${
                            active ? 'bg-white/20 text-white' : 'bg-sky-100 text-sky-700'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-slate-200 space-y-3">
                <div className="text-xs">
                  <p className="font-medium text-slate-900 truncate">{profile?.name}</p>
                  <p className="text-slate-500 truncate">{profile?.email}</p>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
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
                  className="fixed inset-0 bg-slate-900/50"
                  onClick={() => setMobileNavOpen(false)}
                />
                <div className="relative w-72 max-w-[85vw] bg-white border-r border-slate-200 flex flex-col z-10">
                  <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {seller!.shopName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMobileNavOpen(false)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                    {SELLER_NAV.map((item) => {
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
                              ? 'bg-sky-600 text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <Icon className="w-4 h-4" />
                            {item.label}
                          </span>
                          {count > 0 && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-100 text-sky-700 tabular-nums">
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </nav>
                  <div className="p-4 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium cursor-pointer"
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
              <header className="h-16 border-b border-slate-200 bg-white/95 backdrop-blur-md sticky top-0 z-30 px-4 sm:px-8 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(true)}
                    aria-label="Open seller navigation"
                    className="lg:hidden p-2 rounded-xl bg-slate-100 text-slate-700 cursor-pointer"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                  <span className="text-sm font-semibold text-slate-800">
                    {SELLER_NAV.find((n) => n.key === activeTab)?.label}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className="hidden sm:inline text-slate-500">
                    Support Desk: <strong className="text-slate-800">{settings.whatsappNumber}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={onBackToGateway}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                  >
                    Switch Portal
                  </button>
                </div>
              </header>

              <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
                {activeTab === 'dashboard' && (
                  <SellerDashboardPage
                    seller={seller!}
                    products={products}
                    orders={orders}
                    assignedComplaintsCount={openComplaintsCount}
                    effectiveRate={effectiveRate}
                    onNavigate={setActiveTab}
                  />
                )}
                {activeTab === 'products' && (
                  <SellerProductsPage
                    seller={seller!}
                    products={products}
                    categories={categories}
                    onNotify={notify}
                  />
                )}
                {activeTab === 'orders' && (
                  <SellerOrdersPage
                    orders={orders}
                    shopName={seller!.shopName}
                    onNotify={notify}
                  />
                )}
                {activeTab === 'payouts' && (
                  <SellerPayoutsPage
                    seller={seller!}
                    orders={orders}
                    payouts={payouts}
                    onNotify={notify}
                  />
                )}
                {activeTab === 'complaints' && (
                  <SellerComplaintsPage
                    seller={seller!}
                    complaints={complaints}
                    onNotify={notify}
                  />
                )}
                {activeTab === 'profile' && (
                  <SellerProfilePage
                    seller={seller!}
                    effectiveRate={effectiveRate}
                    onNotify={notify}
                  />
                )}
              </main>
            </div>
          </div>
        )}
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </PortalAuthGate>
    </ErrorBoundary>
  );
}
