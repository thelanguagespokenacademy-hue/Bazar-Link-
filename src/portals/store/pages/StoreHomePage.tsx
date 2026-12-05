import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Headphones,
  MapPin,
  Package,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  TrendingUp,
  Truck,
} from 'lucide-react';
import {
  DEFAULT_GLOBAL_SETTINGS,
  STUDIO_IMAGES,
  type BannerItem,
  type CategoryDoc,
  type FashionGender,
  type ProductDoc,
  type SellerProfile,
} from '../../../shared/types';
import { resolveDate } from '../../../shared/utils';
import { useStoreState } from '../../../store/useStoreState';
import { STORE_STRINGS } from '../../../shared/i18n/storeStrings';
import { StoreProductCard } from '../components/StoreProductCard';

interface StoreHomePageProps {
  loading: boolean;
  banners: BannerItem[];
  categories: CategoryDoc[];
  products: ProductDoc[];
  sellers: SellerProfile[];
  onSelectCategory: (categoryId: string) => void;
  onSelectGender: (gender: FashionGender) => void;
  onSelectSeller: (sellerId: string) => void;
  onOpenProduct: (product: ProductDoc) => void;
  onQuickView: (product: ProductDoc) => void;
  onTryOnDelivery: (product: ProductDoc) => void;
  onAddToCart: (product: ProductDoc) => void;
  onExploreCatalog: (preset?: 'sale' | 'trending' | 'newest' | 'tryon_delivery') => void;
  onOpenProfile: () => void;
}

function renderCategoryIcon(iconName: string) {
  const lower = iconName.toLowerCase();
  if (lower.includes('smartphone') || lower.includes('mobile')) {
    return <Smartphone className="w-5 h-5" />;
  }
  if (
    lower.includes('shirt') ||
    lower.includes('cloth') ||
    lower.includes('kurta') ||
    lower.includes('jacket') ||
    lower.includes('hoodie')
  ) {
    return <Shirt className="w-5 h-5" />;
  }
  if (lower.includes('headphone') || lower.includes('airbud')) {
    return <Headphones className="w-5 h-5" />;
  }
  if (lower.includes('bag') || lower.includes('jean')) {
    return <ShoppingBag className="w-5 h-5" />;
  }
  return <Package className="w-5 h-5" />;
}

export function StoreHomePage({
  loading,
  banners,
  categories,
  products,
  sellers,
  onSelectCategory,
  onSelectGender,
  onSelectSeller,
  onOpenProduct,
  onQuickView,
  onTryOnDelivery,
  onAddToCart,
  onExploreCatalog,
  onOpenProfile,
}: StoreHomePageProps) {
  const { lang, buyerPreferences } = useStoreState();
  const t = STORE_STRINGS[lang].home;

  const activeBanners =
    banners.length > 0 ? banners : DEFAULT_GLOBAL_SETTINGS.banners;
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % activeBanners.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [activeBanners.length]);

  const safeSlide = slideIdx % activeBanners.length;
  const currentBanner = activeBanners[safeSlide];

  const hasTryOnDeliveryCatalog = useMemo(
    () => products.some((p) => Boolean(p.tryOnDelivery)),
    [products],
  );

  const newArrivals = useMemo(
    () =>
      [...products]
        .sort((a, b) => resolveDate(b.createdAt).getTime() - resolveDate(a.createdAt).getTime())
        .slice(0, 4),
    [products],
  );

  const trendingProducts = useMemo(() => {
    const flagged = products.filter((p) => p.isTrending || (p.rating ?? 0) >= 4.8);
    return (flagged.length > 0 ? flagged : products).slice(0, 4);
  }, [products]);

  const onSaleProducts = useMemo(
    () => products.filter((p) => (p.discount ?? 0) > 0).slice(0, 4),
    [products],
  );

  const recommendedProducts = useMemo(() => {
    const { gender, ageGroup, preferredSize } = buyerPreferences;
    if (!gender && !ageGroup && !preferredSize) return [];
    return products
      .filter((p) => {
        if (gender && p.gender && p.gender !== gender && p.gender !== 'unisex') return false;
        if (ageGroup && p.ageGroup && p.ageGroup !== ageGroup) return false;
        if (preferredSize && p.sizes && p.sizes.length > 0 && !p.sizes.includes(preferredSize)) {
          return false;
        }
        return true;
      })
      .slice(0, 4);
  }, [products, buyerPreferences]);

  const topSellers = useMemo(
    () => sellers.filter((s) => s.approved && s.status === 'approved').slice(0, 6),
    [sellers],
  );

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="h-72 sm:h-96 rounded-2xl bg-stone-200/70 dark:bg-zinc-800 animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-20 rounded-xl bg-stone-200/70 dark:bg-zinc-800 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="h-80 rounded-2xl bg-stone-200/70 dark:bg-zinc-800 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10 sm:space-y-14">
      {/* Section 1: Deep Forest & Obsidian Editorial Hero */}
      <section className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#0A1914] via-[#0F241D] to-[#111827] text-white shadow-[0_20px_50px_-20px_rgba(6,78,59,0.45)]">
        <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[300px] sm:min-h-[390px] relative">
          <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center space-y-4 sm:space-y-5 z-10 order-2 lg:order-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-400">
              {t.eyebrow}
            </p>
            <motion.h1
              key={currentBanner.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="font-display text-2xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.12] [text-wrap:balance]"
            >
              {currentBanner.title}
            </motion.h1>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-lg">
              {currentBanner.subtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {hasTryOnDeliveryCatalog ? (
                <button
                  type="button"
                  onClick={() => onExploreCatalog('tryon_delivery')}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-sm font-bold cursor-pointer transition-colors shadow-sm"
                >
                  <Truck className="w-4 h-4" />
                  <span>{t.tryOnCta}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    currentBanner.categoryId
                      ? onSelectCategory(currentBanner.categoryId)
                      : onExploreCatalog()
                  }
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-sm font-bold cursor-pointer transition-colors shadow-sm"
                >
                  <span>{currentBanner.ctaText || t.exploreCatalog}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onExploreCatalog()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border border-white/25 hover:bg-white/10 text-white text-sm font-medium cursor-pointer transition-colors"
              >
                <span>{t.exploreCatalog}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative aspect-[16/9] lg:aspect-auto lg:min-h-full order-1 lg:order-2">
            <img
              src={currentBanner.image || STUDIO_IMAGES.heroBanner}
              alt={currentBanner.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#0F241D] via-[#0F241D]/25 to-transparent" />
          </div>
        </div>

        {activeBanners.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous banner"
              onClick={() =>
                setSlideIdx((prev) => (prev - 1 + activeBanners.length) % activeBanners.length)
              }
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 text-white items-center justify-center cursor-pointer backdrop-blur-sm transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next banner"
              onClick={() => setSlideIdx((prev) => (prev + 1) % activeBanners.length)}
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 text-white items-center justify-center cursor-pointer backdrop-blur-sm transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="absolute bottom-3.5 right-5 sm:left-10 lg:left-12 sm:right-auto flex items-center gap-1.5 z-10">
              {activeBanners.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => setSlideIdx(i)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    i === safeSlide ? 'w-6 bg-emerald-400' : 'w-2 bg-white/40 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* Section 2: Shop by Gender Collection Chips (Men / Women / Kids / Unisex) */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
            {t.shopByGender}
          </h2>
          <button
            type="button"
            onClick={() => onExploreCatalog()}
            className="text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            {t.viewAll} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(
            [
              { key: 'men', label: t.men, sub: 'Kurtas, Shirts & Denim' },
              { key: 'women', label: t.women, sub: 'Dresses, Lawn & Tops' },
              { key: 'boys', label: t.kids, sub: 'Ages 2–14 Essentials' },
              { key: 'unisex', label: t.unisex, sub: 'Hoodies & Streetwear' },
            ] as const
          ).map((col) => (
            <button
              key={col.key}
              type="button"
              onClick={() => onSelectGender(col.key)}
              className="group min-h-[68px] rounded-2xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 hover:border-emerald-500 p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="font-display text-sm sm:text-base font-bold text-zinc-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
                  {col.label}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{col.sub}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-emerald-600 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </button>
          ))}
        </div>
      </section>

      {/* Personalized "Recommended for You" Strip (shown when profile preferences exist) */}
      {recommendedProducts.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                My Profile Match
              </p>
              <h2 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
                {t.recommendedForYou}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.recommendedSub}</p>
            </div>
            <button
              type="button"
              onClick={onOpenProfile}
              className="min-h-[38px] px-3.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
            >
              {t.editProfile}
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-5">
            {recommendedProducts.map((product) => (
              <StoreProductCard
                key={product.id}
                product={product}
                onOpen={() => onOpenProduct(product)}
                onQuickView={() => onQuickView(product)}
                onTryOnDelivery={() => onTryOnDelivery(product)}
                onAdd={() => onAddToCart(product)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Section 3: Shop by Category */}
      {categories.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
            {t.shopByCategory}
          </h2>
          <div className="flex sm:grid sm:grid-cols-3 md:grid-cols-6 gap-3 overflow-x-auto no-scrollbar snap-x pb-1 sm:pb-0">
            {categories.map((cat) => {
              const count = products.filter((p) => p.categoryId === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="min-w-[152px] sm:min-w-0 snap-start group bg-white dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800 hover:border-emerald-400 p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex items-center gap-3 shrink-0"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#F1F2EE] dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 group-hover:bg-emerald-700 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                    {renderCategoryIcon(cat.icon || cat.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                      {cat.name}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {count} items
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Section 4: New Arrivals */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
            {t.newArrivals}
          </h2>
          <button
            type="button"
            onClick={() => onExploreCatalog('newest')}
            className="text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            {t.viewAll} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {newArrivals.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-10 text-center space-y-2">
            <ShoppingBag className="w-8 h-8 text-emerald-600 mx-auto" />
            <p className="text-sm font-semibold text-zinc-900 dark:text-white">
              No approved listings live yet
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Products appear here as soon as sellers list items and Admin approves them.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-5">
            {newArrivals.map((product) => (
              <StoreProductCard
                key={product.id}
                product={product}
                onOpen={() => onOpenProduct(product)}
                onQuickView={() => onQuickView(product)}
                onTryOnDelivery={() => onTryOnDelivery(product)}
                onAdd={() => onAddToCart(product)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Section 5: Trending Now */}
      {trendingProducts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight inline-flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              {t.trendingNow}
            </h2>
            <button
              type="button"
              onClick={() => onExploreCatalog('trending')}
              className="text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              {t.viewAll} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-5">
            {trendingProducts.map((product) => (
              <StoreProductCard
                key={product.id}
                product={product}
                onOpen={() => onOpenProduct(product)}
                onQuickView={() => onQuickView(product)}
                onTryOnDelivery={() => onTryOnDelivery(product)}
                onAdd={() => onAddToCart(product)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Section 6: On Sale */}
      {onSaleProducts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight inline-flex items-center gap-2">
              <Tag className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              {t.onSale}
            </h2>
            <button
              type="button"
              onClick={() => onExploreCatalog('sale')}
              className="text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              {t.viewAll} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-5">
            {onSaleProducts.map((product) => (
              <StoreProductCard
                key={product.id}
                product={product}
                onOpen={() => onOpenProduct(product)}
                onQuickView={() => onQuickView(product)}
                onTryOnDelivery={() => onTryOnDelivery(product)}
                onAdd={() => onAddToCart(product)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Section 7: Verified Local Merchants */}
      {topSellers.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
            {t.verifiedMerchants}
          </h2>
          <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x pb-1 sm:pb-0">
            {topSellers.map((seller) => {
              const skuCount = products.filter((p) => p.sellerId === seller.uid).length;
              return (
                <button
                  key={seller.uid}
                  type="button"
                  onClick={() => onSelectSeller(seller.uid)}
                  className="min-w-[260px] sm:min-w-0 snap-start text-left bg-white dark:bg-zinc-900 rounded-xl border border-stone-200 dark:border-zinc-800 hover:border-emerald-400 p-4 flex items-center gap-3.5 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer shrink-0"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#F1F2EE] dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 overflow-hidden flex items-center justify-center shrink-0">
                    {seller.logo ? (
                      <img
                        src={seller.logo}
                        alt={seller.shopName}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Store className="w-5 h-5 text-emerald-700" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm text-zinc-900 dark:text-white truncate">
                      {seller.shopName}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1 mt-0.5 tabular-nums">
                      <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                      <span className="truncate">
                        {seller.city || 'Pakistan'} · {skuCount} {skuCount === 1 ? 'SKU' : 'SKUs'}
                      </span>
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
