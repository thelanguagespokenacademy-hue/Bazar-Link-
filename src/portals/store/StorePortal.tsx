import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardList,
  Clock,
  Compass,
  Globe,
  Home,
  MessageCircle,
  Moon,
  Search,
  ShieldAlert,
  ShoppingCart,
  Sun,
  User,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../../shared/firebase';
import { CURATED_WHATSAPP_MOBILE_PRODUCTS } from '../../shared/seed';
import {
  DEFAULT_GLOBAL_SETTINGS,
  STUDIO_IMAGES,
  type CartItem,
  type CategoryDoc,
  type ComplaintDoc,
  type FashionGender,
  type GlobalSettingsDoc,
  type OrderDoc,
  type ProductDoc,
  type SellerProfile,
  type UserProfile,
} from '../../shared/types';
import {
  formatPKR,
  fuzzyMatchScore,
  getDiscountedPrice,
  normalizeProductDoc,
  normalizeSellerDoc,
  resolveDate,
  toIntlWhatsapp,
} from '../../shared/utils';
import { ErrorBoundary } from '../../shared/components/ErrorBoundary';
import { ToastBanner, type ToastMessage } from '../../shared/components/ToastBanner';
import { PWAInstallButton } from '../../shared/components/PWAInstallButton';
import { OfflineIndicator } from '../../shared/components/OfflineIndicator';
import { ProductImage } from '../../shared/components/ProductImage';
import { useStoreState } from '../../store/useStoreState';
import { STORE_STRINGS } from '../../shared/i18n/storeStrings';
import { StoreHomePage } from './pages/StoreHomePage';
import { StoreCatalogPage, type SortOption } from './pages/StoreCatalogPage';
import { StoreProductDetail } from './components/StoreProductModal';
import { StoreQuickViewModal } from './components/StoreQuickViewModal';
import { StoreAuthModal } from './components/StoreAuthModal';
import { StoreCartCheckoutPage } from './pages/StoreCartCheckoutPage';
import { StoreOrdersPage } from './pages/StoreOrdersPage';
import { StoreComplaintsPage } from './pages/StoreComplaintsPage';
import { StoreProfilePage } from './pages/StoreProfilePage';

interface StorePortalProps {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onRefreshAuth: () => Promise<void>;
}

type StoreTab = 'home' | 'browse' | 'cart' | 'orders' | 'complaints' | 'profile';

const CART_STORAGE_KEY = 'bazaarlink_cart_v1';

interface ParsedStoreRoute {
  tab: StoreTab;
  productId: string | null;
}

function parseStoreRoute(pathname: string): ParsedStoreRoute {
  const clean = pathname.replace(/\/+$/, '');
  const prodMatch = clean.match(/^\/store\/product\/([^/]+)$/i);
  if (prodMatch) {
    return {
      tab: 'browse',
      productId: decodeURIComponent(prodMatch[1]),
    };
  }
  return { tab: 'home', productId: null };
}

function pushStorePath(path: string) {
  try {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  } catch {
    // Ignore history push errors in constrained contexts
  }
}

function loadSavedCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function StorePortal({
  firebaseUser,
  profile,
  authLoading,
  authError,
  onSignIn,
  onSignOut,
  onRefreshAuth,
}: StorePortalProps) {
  const {
    theme,
    toggleTheme,
    lang,
    toggleLang,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
    trackEvent,
  } = useStoreState();
  const t = STORE_STRINGS[lang];

  const initialRoute = useMemo(() => parseStoreRoute(window.location.pathname), []);
  const [tab, setTab] = useState<StoreTab>(initialRoute.tab);
  const [pendingProductId, setPendingProductId] = useState<string | null>(initialRoute.productId);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategoryDoc[]>([]);
  const [products, setProducts] = useState<ProductDoc[]>([]);
  const [sellers, setSellers] = useState<SellerProfile[]>([]);
  const [settings, setSettings] = useState<GlobalSettingsDoc>(DEFAULT_GLOBAL_SETTINGS);

  const [myOrders, setMyOrders] = useState<OrderDoc[]>([]);
  const [myComplaints, setMyComplaints] = useState<ComplaintDoc[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSeller, setSelectedSeller] = useState<string>('all');
  const [presetGender, setPresetGender] = useState<FashionGender | 'all'>('all');
  const [presetMinDiscount, setPresetMinDiscount] = useState<number>(0);
  const [presetSort, setPresetSort] = useState<SortOption>('relevance');
  const [presetTryOnOnly, setPresetTryOnOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [activeProduct, setActiveProduct] = useState<ProductDoc | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<ProductDoc | null>(null);
  const [complaintOrderId, setComplaintOrderId] = useState('');

  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);

  // Address saved locally per buyer
  const addrKey = `bazaarlink_addr_${firebaseUser?.uid || 'guest'}`;
  const [savedAddress, setSavedAddress] = useState('');
  const [savedCity, setSavedCity] = useState('Lahore');

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(addrKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        setSavedAddress(parsed.address || '');
        setSavedCity(parsed.city || 'Lahore');
      }
    } catch {
      // Ignore parse errors
    }
  }, [addrKey]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function saveLocalAddress(address: string, city: string) {
    setSavedAddress(address);
    setSavedCity(city);
    try {
      localStorage.setItem(addrKey, JSON.stringify({ address, city }));
    } catch {
      // Ignore storage errors
    }
  }

  // Public storefront listeners (approved products, active categories, sellers, banners)
  useEffect(() => {
    const unsubCategories = onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as CategoryDoc)
          .filter((c) => c.active)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setCategories(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'categories'),
    );

    const unsubProducts = onSnapshot(
      query(collection(db, 'products'), where('status', '==', 'approved')),
      (snap) => {
        setProducts(
          snap.docs.map((d) => normalizeProductDoc(d.id, d.data() as Record<string, unknown>)),
        );
        setCatalogLoading(false);
        setCatalogError(null);
      },
      (err) => {
        setCatalogLoading(false);
        setCatalogError(err instanceof Error ? err.message : 'Unable to load store catalog.');
        handleFirestoreError(err, OperationType.LIST, 'products');
      },
    );

    const unsubSellers = onSnapshot(
      collection(db, 'sellers'),
      (snap) =>
        setSellers(
          snap.docs.map((d) => normalizeSellerDoc(d.id, d.data() as Record<string, unknown>)),
        ),
      (err) => handleFirestoreError(err, OperationType.LIST, 'sellers'),
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'global'),
      (snap) => {
        if (snap.exists()) setSettings(snap.data() as GlobalSettingsDoc);
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/global'),
    );

    return () => {
      unsubCategories();
      unsubProducts();
      unsubSellers();
      unsubSettings();
    };
  }, []);

  const mergedProducts = useMemo(() => {
    if (catalogLoading) return products;
    const existingIds = new Set(products.map((p) => p.id));
    const missing = CURATED_WHATSAPP_MOBILE_PRODUCTS.filter((p) => !existingIds.has(p.id)).map(
      (p, idx) =>
        normalizeProductDoc(p.id, {
          ...p,
          images: [...p.images],
          colors: [...p.colors],
          createdAt: new Date(Date.UTC(2026, 11, 5, 16, 10 - idx, 0)).toISOString(),
        }),
    );
    return missing.length > 0 ? [...missing, ...products] : products;
  }, [catalogLoading, products]);

  const mergedCategories = useMemo(() => {
    if (categories.some((c) => c.id === 'cat-mobiles' || c.name.toLowerCase() === 'mobiles')) {
      return categories;
    }
    return [
      ...categories,
      {
        id: 'cat-mobiles',
        name: 'Mobiles',
        icon: 'Smartphone',
        image: STUDIO_IMAGES.mobileFlagship,
        order: categories.length + 1,
        active: true,
      },
    ];
  }, [categories]);

  // Resolve deep-linked /store/product/:id once products load
  useEffect(() => {
    if (!pendingProductId || mergedProducts.length === 0) return;
    const found = mergedProducts.find((p) => p.id === pendingProductId);
    if (found) {
      setActiveProduct(found);
      setPendingProductId(null);
    }
  }, [pendingProductId, mergedProducts]);

  // Sync browser Back/Forward navigation (/store, /store/product/:id)
  useEffect(() => {
    function handlePopState() {
      const parsed = parseStoreRoute(window.location.pathname);
      setTab(parsed.tab);
      if (parsed.productId) {
        const match = mergedProducts.find((p) => p.id === parsed.productId) || null;
        setActiveProduct(match);
        if (!match) setPendingProductId(parsed.productId);
      } else {
        setActiveProduct(null);
        setPendingProductId(null);
      }
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [mergedProducts]);

  const isVerifiedBuyer = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      profile &&
      profile.role === 'buyer' &&
      profile.status !== 'blocked',
  );

  useEffect(() => {
    if (isVerifiedBuyer) {
      setAuthModalOpen(false);
    }
  }, [isVerifiedBuyer]);

  // Buyer private live listeners
  useEffect(() => {
    if (!isVerifiedBuyer || !firebaseUser) {
      setMyOrders([]);
      setMyComplaints([]);
      return;
    }

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), where('buyerId', '==', firebaseUser.uid)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as OrderDoc)
          .sort((a, b) => resolveDate(b.createdAt).getTime() - resolveDate(a.createdAt).getTime());
        setMyOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders'),
    );

    const unsubComplaints = onSnapshot(
      query(collection(db, 'complaints'), where('buyerId', '==', firebaseUser.uid)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ComplaintDoc)
          .sort((a, b) => resolveDate(b.createdAt).getTime() - resolveDate(a.createdAt).getTime());
        setMyComplaints(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'complaints'),
    );

    return () => {
      unsubOrders();
      unsubComplaints();
    };
  }, [isVerifiedBuyer, firebaseUser]);

  const liveSuggestions = useMemo(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return [];
    return mergedProducts
      .map((p) => ({
        product: p,
        score: fuzzyMatchScore(q, [
          p.title,
          p.brand || '',
          p.categoryName,
          p.subCategory || '',
          p.fabric || '',
          p.sellerShopName,
        ]),
      }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((entry) => entry.product);
  }, [mergedProducts, searchQuery]);

  function notify(type: 'success' | 'error', text: string) {
    const id = `${Date.now()}`;
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }

  function navigateTab(nextTab: StoreTab) {
    setActiveProduct(null);
    setPendingProductId(null);
    setMobileSearchOpen(false);
    setSearchDropdownOpen(false);
    pushStorePath('/store');
    setTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openProductDetail(product: ProductDoc) {
    setActiveProduct(product);
    setPendingProductId(null);
    setMobileSearchOpen(false);
    setSearchDropdownOpen(false);
    pushStorePath(`/store/product/${encodeURIComponent(product.id)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleCloseProductDetail() {
    setActiveProduct(null);
    pushStorePath('/store');
  }

  function addToCart(
    product: ProductDoc,
    quantity = 1,
    selectedSize?: string,
    selectedColor?: string,
    tryOnOnDelivery = false,
  ) {
    if (product.stock <= 0) {
      notify('error', `${product.title} is currently out of stock.`);
      return;
    }
    const size = selectedSize || product.sizes?.[0];
    const color = selectedColor || product.colors?.[0];
    const tryOnFlag = Boolean(tryOnOnDelivery && product.tryOnDelivery !== false);

    setCart((prev) => {
      const idx = prev.findIndex(
        (i) =>
          i.product.id === product.id &&
          (i.selectedSize || '') === (size || '') &&
          (i.selectedColor || '') === (color || '') &&
          Boolean(i.tryOnOnDelivery) === tryOnFlag,
      );
      if (idx >= 0) {
        return prev.map((i, pos) =>
          pos === idx
            ? { ...i, quantity: Math.min(product.stock, i.quantity + quantity) }
            : i,
        );
      }
      return [
        ...prev,
        {
          product,
          quantity: Math.min(product.stock, quantity),
          selectedSize: size,
          selectedColor: color,
          ...(tryOnFlag ? { tryOnOnDelivery: true } : {}),
        },
      ];
    });

    trackEvent('add_to_cart', {
      productId: product.id,
      qty: quantity,
      size: size || 'none',
      color: color || 'none',
      tryOnOnDelivery: tryOnFlag,
    });
    if (tryOnFlag) {
      trackEvent('try_on_delivery_selected', {
        productId: product.id,
        title: product.title,
      });
    }
    const variantLabel = [size, color].filter(Boolean).join(' · ');
    notify(
      'success',
      `${product.title}${variantLabel ? ` (${variantLabel})` : ''}${tryOnFlag ? ' [Try on Delivery Time]' : ''} added to Shopping Bag.`,
    );
  }

  function updateCartQty(
    productId: string,
    delta: number,
    selectedSize?: string,
    selectedColor?: string,
    tryOnOnDelivery = false,
  ) {
    setCart((prev) =>
      prev
        .map((item) => {
          const matches =
            item.product.id === productId &&
            (item.selectedSize || '') === (selectedSize || '') &&
            (item.selectedColor || '') === (selectedColor || '') &&
            Boolean(item.tryOnOnDelivery) === Boolean(tryOnOnDelivery);
          if (!matches) return item;
          const next = item.quantity + delta;
          if (next <= 0) return null;
          return { ...item, quantity: Math.min(item.product.stock || 99, next) };
        })
        .filter(Boolean) as CartItem[],
    );
  }

  function removeFromCart(
    productId: string,
    selectedSize?: string,
    selectedColor?: string,
    tryOnOnDelivery = false,
  ) {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.product.id === productId &&
            (item.selectedSize || '') === (selectedSize || '') &&
            (item.selectedColor || '') === (selectedColor || '') &&
            Boolean(item.tryOnOnDelivery) === Boolean(tryOnOnDelivery)
          ),
      ),
    );
  }

  function toggleCartTryOnDelivery(
    productId: string,
    selectedSize?: string,
    selectedColor?: string,
    currentTryOn = false,
  ) {
    const nextTryOn = !currentTryOn;
    setCart((prev) => {
      const targetIdx = prev.findIndex(
        (item) =>
          item.product.id === productId &&
          (item.selectedSize || '') === (selectedSize || '') &&
          (item.selectedColor || '') === (selectedColor || '') &&
          Boolean(item.tryOnOnDelivery) === Boolean(currentTryOn),
      );
      if (targetIdx < 0) return prev;
      const targetItem = prev[targetIdx];
      const dupIdx = prev.findIndex(
        (item, idx) =>
          idx !== targetIdx &&
          item.product.id === productId &&
          (item.selectedSize || '') === (selectedSize || '') &&
          (item.selectedColor || '') === (selectedColor || '') &&
          Boolean(item.tryOnOnDelivery) === nextTryOn,
      );
      if (dupIdx >= 0) {
        return prev
          .map((item, idx) => {
            if (idx === dupIdx) {
              return {
                ...item,
                quantity: Math.min(item.product.stock || 99, item.quantity + targetItem.quantity),
              };
            }
            if (idx === targetIdx) return null;
            return item;
          })
          .filter(Boolean) as CartItem[];
      }
      return prev.map((item, idx) =>
        idx === targetIdx ? { ...item, tryOnOnDelivery: nextTryOn } : item,
      );
    });
    trackEvent('try_on_delivery_toggled', {
      productId,
      enabled: nextTryOn,
    });
  }

  function handleSearchSubmit(queryText: string) {
    const trimmed = queryText.trim();
    if (trimmed.length >= 2) {
      addRecentSearch(trimmed);
      trackEvent('search', { query: trimmed });
    }
    setSearchDropdownOpen(false);
    setMobileSearchOpen(false);
    navigateTab('browse');
  }

  // Block sellers/admins from using Buyer Store under wrong role (no portal gateway navigation)
  if (firebaseUser && profile && profile.role !== 'buyer') {
    return (
      <div
        className={`store-theme min-h-screen flex items-center justify-center p-5 ${
          theme === 'dark' ? 'store-dark bg-zinc-950 text-zinc-100' : 'bg-[#F7F7F5] text-zinc-900'
        }`}
      >
        <div className="max-w-md w-full bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-7 sm:p-8 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center mb-4">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">Access Denied</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mb-6">
            You are currently signed in with a <strong>{profile.role}</strong> account (
            {profile.email}). Please sign out to continue shopping with a Buyer account.
          </p>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-zinc-900 dark:bg-emerald-700 hover:bg-zinc-800 text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const whatsappLink = `https://wa.me/${toIntlWhatsapp(settings.whatsappNumber)}`;
  const showDropdown =
    searchDropdownOpen && (liveSuggestions.length > 0 || recentSearches.length > 0);

  return (
    <ErrorBoundary>
        <div
        dir={t.dir}
        className={`store-theme min-h-screen flex flex-col pb-16 md:pb-0 transition-colors ${
          theme === 'dark'
            ? 'store-dark bg-zinc-950 text-zinc-100'
            : 'bg-[#F7F7F5] text-zinc-900'
        } ${lang === 'ur' ? 'font-urdu' : ''}`}
      >
        {/* Clean Sticky Storefront Header */}
        <header className="bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-b border-stone-200/90 dark:border-zinc-800 sticky top-0 z-30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
            {/* Left: Store Wordmark */}
            <button
              type="button"
              onClick={() => navigateTab('home')}
              className="flex items-center gap-2.5 text-left cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 rounded-lg"
            >
              <img
                src="/src/assets/images/bazaarlink_emerald_logo_1796054067505.jpg"
                alt={settings.storeName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover shrink-0 ring-1 ring-black/10"
              />
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
                {settings.storeName}
              </span>
            </button>

            {/* Center: Desktop Navigation + Smart Search with Live Suggestions */}
            <div className="hidden md:flex items-center gap-5 flex-1 justify-center max-w-2xl">
              <nav aria-label="Store navigation" className="flex items-center gap-4 lg:gap-5 shrink-0">
                {(
                  [
                    { key: 'home', label: t.nav.home },
                    { key: 'browse', label: t.nav.shop },
                    { key: 'orders', label: t.nav.orders },
                    { key: 'complaints', label: t.nav.support },
                  ] as const
                ).map((item) => {
                  const active = tab === item.key && !activeProduct;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => navigateTab(item.key)}
                      className={`py-1 text-sm font-medium cursor-pointer transition-colors relative whitespace-nowrap ${
                        active
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                      }`}
                    >
                      {item.label}
                      {active && (
                        <span className="absolute inset-x-0 -bottom-1 h-0.5 bg-emerald-700 dark:bg-emerald-400 rounded-full" />
                      )}
                    </button>
                  );
                })}
              </nav>

              <div ref={searchBoxRef} className="flex-1 max-w-xs lg:max-w-sm relative">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSearchSubmit(searchQuery);
                  }}
                >
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onFocus={() => setSearchDropdownOpen(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchDropdownOpen(true);
                    }}
                    placeholder={t.nav.searchPlaceholder}
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#F1F2EE] dark:bg-zinc-900 border border-transparent dark:border-zinc-800 focus:bg-white dark:focus:bg-zinc-950 focus:border-emerald-600 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none transition-colors"
                  />
                </form>

                {showDropdown && (
                  <div className="absolute left-0 right-0 top-11 z-40 rounded-2xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 shadow-xl p-2 space-y-2">
                    {liveSuggestions.length > 0 && (
                      <div className="space-y-1">
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          {t.nav.suggestions}
                        </p>
                        {liveSuggestions.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              addRecentSearch(p.title);
                              openProductDetail(p);
                            }}
                            className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-stone-100 dark:hover:bg-zinc-800 text-left cursor-pointer"
                          >
                            <ProductImage
                              src={p.images[0] || ''}
                              alt={p.title}
                              className="w-9 h-9 rounded-lg object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                                {p.title}
                              </p>
                              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold tabular-nums">
                                {formatPKR(getDiscountedPrice(p.price, p.discount))}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {recentSearches.length > 0 && (
                      <div className="space-y-1 border-t border-stone-100 dark:border-zinc-800 pt-1.5">
                        <div className="flex items-center justify-between px-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            {t.nav.recentSearches}
                          </span>
                          <button
                            type="button"
                            onClick={clearRecentSearches}
                            className="text-[10px] font-semibold text-zinc-400 hover:text-red-500 cursor-pointer"
                          >
                            {t.nav.clear}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5 px-2 pb-1">
                          {recentSearches.slice(0, 5).map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => {
                                setSearchQuery(q);
                                handleSearchSubmit(q);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-stone-100 dark:bg-zinc-800 text-[11px] text-zinc-700 dark:text-zinc-300 hover:text-emerald-700 cursor-pointer"
                            >
                              <Clock className="w-3 h-3 text-zinc-400" />
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Language, Theme, PWA Install, Mobile Search, Cart, Buyer Account */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleLang}
                aria-label="Toggle English / Urdu language"
                className="min-h-[40px] px-2.5 rounded-lg border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-emerald-500 text-xs font-bold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>{lang === 'en' ? 'اردو' : 'EN'}</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="w-10 h-10 rounded-lg border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-emerald-500 text-zinc-700 dark:text-zinc-200 flex items-center justify-center cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>

              <div className="hidden sm:block">
                <PWAInstallButton />
              </div>

              <button
                type="button"
                aria-label="Toggle search"
                onClick={() => setMobileSearchOpen((v) => !v)}
                className="md:hidden w-10 h-10 rounded-lg text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
              >
                {mobileSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
              </button>

              <button
                type="button"
                aria-label={`Shopping bag with ${cartCount} items`}
                onClick={() => navigateTab('cart')}
                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-emerald-400 text-zinc-900 dark:text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              >
                <ShoppingCart className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span className="tabular-nums">{cartCount}</span>
              </button>

              {isVerifiedBuyer ? (
                <button
                  type="button"
                  onClick={() => navigateTab('profile')}
                  className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-zinc-900 dark:bg-zinc-800 hover:bg-emerald-800 text-white text-xs sm:text-sm font-medium cursor-pointer transition-colors"
                >
                  <User className="w-4 h-4" />
                  <span className="hidden sm:inline max-w-[96px] truncate">
                    {profile?.name || t.nav.account}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => setAuthModalOpen(true)}
                  className="h-10 px-3.5 sm:px-4 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap"
                >
                  {firebaseUser && !firebaseUser.emailVerified ? t.nav.verify : t.nav.signIn}
                </button>
              )}
            </div>
          </div>

          {/* Expandable Mobile Search Bar */}
          {mobileSearchOpen && (
            <div className="md:hidden border-t border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-2.5 space-y-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSearchSubmit(searchQuery);
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.nav.searchPlaceholder}
                    className="w-full h-11 pl-9 pr-3 rounded-lg bg-[#F1F2EE] dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-sm dark:text-white focus:bg-white dark:focus:bg-zinc-950 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="h-11 px-4 rounded-lg bg-emerald-700 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  Search
                </button>
              </form>
              {liveSuggestions.length > 0 && (
                <div className="space-y-1 pt-1">
                  {liveSuggestions.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => openProductDetail(p)}
                      className="w-full flex items-center gap-2.5 p-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-900 text-left cursor-pointer"
                    >
                      <ProductImage
                        src={p.images[0] || ''}
                        alt={p.title}
                        className="w-8 h-8 rounded object-cover"
                      />
                      <span className="text-xs font-medium flex-1 truncate">{p.title}</span>
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatPKR(getDiscountedPrice(p.price, p.discount))}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </header>

        {/* Main Storefront Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
          {activeProduct ? (
            <StoreProductDetail
              product={activeProduct}
              allProducts={mergedProducts}
              onBack={handleCloseProductDetail}
              onSelectSeller={(sellerId) => {
                setSelectedSeller(sellerId);
                setSelectedCategory('all');
                setPresetGender('all');
                setPresetTryOnOnly(false);
                navigateTab('browse');
              }}
              onOpenProduct={openProductDetail}
              onAddToCart={(p, qty, size, color, tryOnOnDelivery) =>
                addToCart(p, qty, size, color, Boolean(tryOnOnDelivery))
              }
              onBuyNow={(p, qty, size, color, tryOnOnDelivery) => {
                addToCart(p, qty, size, color, Boolean(tryOnOnDelivery));
                navigateTab('cart');
              }}
            />
          ) : tab === 'home' ? (
            <StoreHomePage
              loading={catalogLoading}
              banners={settings.banners}
              categories={mergedCategories}
              products={mergedProducts}
              sellers={sellers}
              onSelectCategory={(catId) => {
                setSelectedCategory(catId);
                setSelectedSeller('all');
                setPresetGender('all');
                setPresetMinDiscount(0);
                setPresetSort('relevance');
                setPresetTryOnOnly(false);
                navigateTab('browse');
              }}
              onSelectGender={(g) => {
                setSelectedCategory('all');
                setSelectedSeller('all');
                setPresetGender(g);
                setPresetMinDiscount(0);
                setPresetSort('relevance');
                setPresetTryOnOnly(false);
                navigateTab('browse');
              }}
              onSelectSeller={(sellerId) => {
                setSelectedSeller(sellerId);
                setSelectedCategory('all');
                setPresetGender('all');
                setPresetTryOnOnly(false);
                navigateTab('browse');
              }}
              onOpenProduct={openProductDetail}
              onQuickView={(p) => setQuickViewProduct(p)}
              onTryOnDelivery={(p) => addToCart(p, 1, undefined, undefined, true)}
              onAddToCart={(p) => addToCart(p, 1)}
              onExploreCatalog={(preset) => {
                setSelectedCategory('all');
                setSelectedSeller('all');
                setPresetGender('all');
                setPresetMinDiscount(preset === 'sale' ? 1 : 0);
                setPresetSort(
                  preset === 'newest' ? 'newest' : preset === 'trending' ? 'popular' : 'relevance',
                );
                setPresetTryOnOnly(preset === 'tryon_delivery');
                navigateTab('browse');
              }}
              onOpenProfile={() => navigateTab('profile')}
            />
          ) : tab === 'browse' ? (
            <StoreCatalogPage
              loading={catalogLoading}
              error={catalogError}
              categories={mergedCategories}
              products={mergedProducts}
              sellers={sellers}
              selectedCategoryId={selectedCategory}
              selectedSellerId={selectedSeller}
              initialGender={presetGender}
              initialMinDiscount={presetMinDiscount}
              initialSort={presetSort}
              initialTryOnOnly={presetTryOnOnly}
              searchQuery={searchQuery}
              onChangeCategory={setSelectedCategory}
              onChangeSeller={setSelectedSeller}
              onChangeSearch={setSearchQuery}
              onOpenProduct={openProductDetail}
              onQuickView={(p) => setQuickViewProduct(p)}
              onTryOnDelivery={(p) => addToCart(p, 1, undefined, undefined, true)}
              onAddToCart={(p) => addToCart(p, 1)}
            />
          ) : tab === 'cart' ? (
            <StoreCartCheckoutPage
              cart={cart}
              settings={settings}
              firebaseUser={firebaseUser}
              isVerifiedBuyer={isVerifiedBuyer}
              defaultName={profile?.name || firebaseUser?.displayName || ''}
              defaultPhone={profile?.phone || ''}
              defaultAddress={savedAddress}
              defaultCity={savedCity}
              onUpdateQty={updateCartQty}
              onRemoveItem={removeFromCart}
              onToggleTryOnDelivery={toggleCartTryOnDelivery}
              onClearCart={() => setCart([])}
              onRequireAuth={() => setAuthModalOpen(true)}
              onBrowseCatalog={() => navigateTab('browse')}
              onGoToOrders={() => navigateTab('orders')}
              onNotify={notify}
            />
          ) : tab === 'orders' ? (
            <StoreOrdersPage
              orders={myOrders}
              settings={settings}
              isVerifiedBuyer={isVerifiedBuyer}
              onRequireAuth={() => setAuthModalOpen(true)}
              onBrowseCatalog={() => navigateTab('browse')}
              onReportOrder={(orderId) => {
                setComplaintOrderId(orderId);
                navigateTab('complaints');
              }}
            />
          ) : tab === 'complaints' ? (
            <StoreComplaintsPage
              firebaseUser={firebaseUser}
              buyerName={profile?.name || firebaseUser?.displayName || 'Buyer'}
              isVerifiedBuyer={isVerifiedBuyer}
              orders={myOrders}
              complaints={myComplaints}
              settings={settings}
              preselectedOrderId={complaintOrderId}
              onRequireAuth={() => setAuthModalOpen(true)}
              onNotify={notify}
            />
          ) : (
            <StoreProfilePage
              profile={profile}
              isVerifiedBuyer={isVerifiedBuyer}
              savedAddress={savedAddress}
              savedCity={savedCity}
              onSaveLocalAddress={saveLocalAddress}
              onRequireAuth={() => setAuthModalOpen(true)}
              onSignOut={onSignOut}
              onNotify={notify}
            />
          )}
        </main>

        {/* Clean Minimalist Storefront Footer (No Portal Navigation) */}
        <footer className="bg-white dark:bg-zinc-900 border-t border-stone-200 dark:border-zinc-800 mt-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8 items-start">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <img
                    src="/src/assets/images/bazaarlink_emerald_logo_1796054067505.jpg"
                    alt={settings.storeName}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-md object-cover shrink-0"
                  />
                  <span className="font-display font-bold text-zinc-900 dark:text-white">
                    {settings.storeName}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed max-w-xs">
                  Verified neighborhood fashion &amp; electronics sellers with Try on Delivery Time,
                  live parcel tracking, and Cash on Delivery across Pakistan.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Customer Care
                </p>
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  <button
                    type="button"
                    onClick={() => navigateTab('browse')}
                    className="hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  >
                    Shop Catalog
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTab('orders')}
                    className="hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  >
                    Track Orders
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTab('complaints')}
                    className="hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  >
                    Complaint Station
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTab('profile')}
                    className="hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  >
                    My Profile
                  </button>
                </div>
              </div>

              <div className="space-y-2 sm:text-right">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  WhatsApp Order Desk
                </p>
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-600 tabular-nums"
                >
                  <MessageCircle className="w-4 h-4" />
                  {settings.whatsappNumber}
                </a>
                <div className="sm:hidden pt-2">
                  <PWAInstallButton compact />
                </div>
              </div>
            </div>
          </div>
        </footer>

        {/* Compact Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-stone-200 dark:border-zinc-800 grid grid-cols-5 h-15 pb-[env(safe-area-inset-bottom)]"
        >
          {(
            [
              { key: 'home', label: t.nav.home, icon: Home },
              { key: 'browse', label: t.nav.shop, icon: Compass },
              { key: 'cart', label: t.nav.cart, icon: ShoppingCart, badge: cartCount },
              { key: 'orders', label: t.nav.orders, icon: ClipboardList },
              { key: 'profile', label: t.nav.account, icon: User },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key && !activeProduct;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateTab(item.key)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold relative cursor-pointer transition-colors ${
                  active
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {'badge' in item && item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-700 text-white text-[10px] leading-none flex items-center justify-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <StoreQuickViewModal
          product={quickViewProduct}
          onClose={() => setQuickViewProduct(null)}
          onOpenFull={openProductDetail}
          onAddToCart={(p, size, color, tryOnOnDelivery) =>
            addToCart(p, 1, size, color, Boolean(tryOnOnDelivery))
          }
        />

        <StoreAuthModal
          open={authModalOpen}
          firebaseUser={firebaseUser}
          authError={authError}
          onClose={() => setAuthModalOpen(false)}
          onGoogleSignIn={onSignIn}
          onRefreshVerified={onRefreshAuth}
          onSignOut={onSignOut}
        />

        <OfflineIndicator />
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </div>
    </ErrorBoundary>
  );
}
