import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import {
  FASHION_SIZES_ADULT,
  FASHION_SIZES_KIDS,
  FASHION_SUBCATEGORIES,
  type CategoryDoc,
  type FashionAgeGroup,
  type FashionGender,
  type ProductDoc,
  type SellerProfile,
} from '../../../shared/types';
import {
  formatPKR,
  fuzzyMatchScore,
  getColorHex,
  getDiscountedPrice,
  resolveDate,
} from '../../../shared/utils';
import { useStoreState } from '../../../store/useStoreState';
import { STORE_STRINGS } from '../../../shared/i18n/storeStrings';
import { StoreProductCard } from '../components/StoreProductCard';

export type SortOption = 'relevance' | 'newest' | 'popular' | 'price_asc' | 'price_desc';

export interface CatalogFiltersState {
  categoryId: string;
  sellerId: string;
  gender: FashionGender | 'all';
  ageGroup: FashionAgeGroup | 'all';
  size: string;
  subCategory: string;
  color: string;
  brand: string;
  fabric: string;
  minDiscount: number;
  maxPriceLimit: number;
  inStockOnly: boolean;
  tryOnOnly: boolean;
}

interface StoreCatalogPageProps {
  loading?: boolean;
  error?: string | null;
  categories: CategoryDoc[];
  products: ProductDoc[];
  sellers: SellerProfile[];
  selectedCategoryId: string;
  selectedSellerId: string;
  initialGender?: FashionGender | 'all';
  initialMinDiscount?: number;
  initialSort?: SortOption;
  initialTryOnOnly?: boolean;
  searchQuery: string;
  onChangeCategory: (id: string) => void;
  onChangeSeller: (id: string) => void;
  onChangeSearch: (q: string) => void;
  onOpenProduct: (product: ProductDoc) => void;
  onQuickView: (product: ProductDoc) => void;
  onTryOnDelivery: (product: ProductDoc) => void;
  onAddToCart: (product: ProductDoc) => void;
}

const AGE_GROUP_LABELS: Record<FashionAgeGroup, string> = {
  kids_2_5: 'Kids (2–5)',
  kids_6_9: 'Kids (6–9)',
  kids_10_14: 'Kids (10–14)',
  teens: 'Teens',
  adults: 'Adults',
};

const MAX_SLIDER_PRICE = 200000;
const PAGE_SIZE = 12;

function readUrlParam(key: string): string {
  try {
    return new URLSearchParams(window.location.search).get(key) || '';
  } catch {
    return '';
  }
}

export function StoreCatalogPage({
  loading = false,
  error = null,
  categories,
  products,
  sellers,
  selectedCategoryId,
  selectedSellerId,
  initialGender = 'all',
  initialMinDiscount = 0,
  initialSort = 'relevance',
  initialTryOnOnly = false,
  searchQuery,
  onChangeCategory,
  onChangeSeller,
  onChangeSearch,
  onOpenProduct,
  onQuickView,
  onTryOnDelivery,
  onAddToCart,
}: StoreCatalogPageProps) {
  const {
    lang,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
    buyerPreferences,
    trackEvent,
  } = useStoreState();
  const t = STORE_STRINGS[lang].filters;
  const tNav = STORE_STRINGS[lang].nav;

  const [sortBy, setSortBy] = useState<SortOption>(
    () => (readUrlParam('sort') as SortOption) || initialSort,
  );
  const [gender, setGender] = useState<FashionGender | 'all'>(
    () => (readUrlParam('gender') as FashionGender) || initialGender,
  );
  const [ageGroup, setAgeGroup] = useState<FashionAgeGroup | 'all'>(
    () => (readUrlParam('age') as FashionAgeGroup) || 'all',
  );
  const [selectedSize, setSelectedSize] = useState(() => readUrlParam('size') || '');
  const [subCategory, setSubCategory] = useState(() => readUrlParam('sub') || '');
  const [selectedColor, setSelectedColor] = useState(() => readUrlParam('color') || '');
  const [selectedBrand, setSelectedBrand] = useState(() => readUrlParam('brand') || '');
  const [selectedFabric, setSelectedFabric] = useState(() => readUrlParam('fabric') || '');
  const [minDiscount, setMinDiscount] = useState<number>(() => {
    const u = Number(readUrlParam('disc'));
    return Number.isFinite(u) && u > 0 ? u : initialMinDiscount;
  });
  const [maxPriceLimit, setMaxPriceLimit] = useState<number>(() => {
    const u = Number(readUrlParam('maxp'));
    return Number.isFinite(u) && u > 0 ? u : MAX_SLIDER_PRICE;
  });
  const [inStockOnly, setInStockOnly] = useState(() => readUrlParam('stock') === '1');
  const [tryOnOnly, setTryOnOnly] = useState(
    () => readUrlParam('tryon') === '1' || initialTryOnOnly,
  );
  const [profileMatchActive, setProfileMatchActive] = useState(
    () => buyerPreferences.autoFilterEnabled,
  );

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, selectedCategoryId, gender, ageGroup, selectedSize, sortBy]);

  // Apply incoming navigation presets (from Home Gender chips / On Sale / Trending / Try on Delivery Time)
  useEffect(() => {
    if (initialGender && initialGender !== 'all') setGender(initialGender);
  }, [initialGender]);

  useEffect(() => {
    if (initialMinDiscount > 0) setMinDiscount(initialMinDiscount);
  }, [initialMinDiscount]);

  useEffect(() => {
    if (initialSort) setSortBy(initialSort);
  }, [initialSort]);

  useEffect(() => {
    if (initialTryOnOnly) setTryOnOnly(true);
  }, [initialTryOnOnly]);

  // URL Query Parameter Sync
  useEffect(() => {
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (selectedCategoryId !== 'all') params.set('cat', selectedCategoryId);
      if (selectedSellerId !== 'all') params.set('seller', selectedSellerId);
      if (gender !== 'all') params.set('gender', gender);
      if (ageGroup !== 'all') params.set('age', ageGroup);
      if (selectedSize) params.set('size', selectedSize);
      if (subCategory) params.set('sub', subCategory);
      if (selectedColor) params.set('color', selectedColor);
      if (selectedBrand) params.set('brand', selectedBrand);
      if (selectedFabric) params.set('fabric', selectedFabric);
      if (minDiscount > 0) params.set('disc', String(minDiscount));
      if (maxPriceLimit < MAX_SLIDER_PRICE) params.set('maxp', String(maxPriceLimit));
      if (inStockOnly) params.set('stock', '1');
      if (tryOnOnly) params.set('tryon', '1');
      if (sortBy !== 'relevance') params.set('sort', sortBy);

      const qs = params.toString();
      const target = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
      window.history.replaceState({}, '', target);
    } catch {
      // Ignore history errors in constrained embeds
    }
  }, [
    searchQuery,
    selectedCategoryId,
    selectedSellerId,
    gender,
    ageGroup,
    selectedSize,
    subCategory,
    selectedColor,
    selectedBrand,
    selectedFabric,
    minDiscount,
    maxPriceLimit,
    inStockOnly,
    tryOnOnly,
    sortBy,
  ]);

  const approvedSellers = useMemo(
    () => sellers.filter((s) => s.approved && s.status === 'approved'),
    [sellers],
  );

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => (p.colors || []).forEach((c) => set.add(c)));
    return Array.from(set).sort();
  }, [products]);

  const availableBrands = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.brand) set.add(p.brand);
    });
    return Array.from(set).sort();
  }, [products]);

  const availableFabrics = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.fabric) set.add(p.fabric);
    });
    return Array.from(set).sort();
  }, [products]);

  const liveSuggestions = useMemo(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return [];
    return products
      .map((p) => ({
        product: p,
        score: fuzzyMatchScore(q, [
          p.title,
          p.subCategory || '',
          p.brand || '',
          p.categoryName,
          p.fabric || '',
        ]),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((x) => x.product);
  }, [products, searchQuery]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim();
    const effectiveGender =
      profileMatchActive && buyerPreferences.gender && gender === 'all'
        ? buyerPreferences.gender
        : gender;
    const effectiveAge =
      profileMatchActive && buyerPreferences.ageGroup && ageGroup === 'all'
        ? buyerPreferences.ageGroup
        : ageGroup;
    const effectiveSize =
      profileMatchActive && buyerPreferences.preferredSize && !selectedSize
        ? buyerPreferences.preferredSize
        : selectedSize;

    const scored = products
      .map((p) => {
        if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) return null;
        if (selectedSellerId !== 'all' && p.sellerId !== selectedSellerId) return null;
        if (effectiveGender !== 'all' && p.gender && p.gender !== effectiveGender && p.gender !== 'unisex') {
          return null;
        }
        if (effectiveAge !== 'all' && p.ageGroup && p.ageGroup !== effectiveAge) return null;
        if (effectiveSize && (!p.sizes || !p.sizes.includes(effectiveSize))) return null;
        if (
          subCategory &&
          (p.subCategory || '').toLowerCase() !== subCategory.toLowerCase() &&
          (p.categoryName || '').toLowerCase() !== subCategory.toLowerCase()
        ) {
          return null;
        }
        if (selectedColor && (!p.colors || !p.colors.includes(selectedColor))) return null;
        if (selectedBrand && p.brand !== selectedBrand) return null;
        if (selectedFabric && p.fabric !== selectedFabric) return null;
        if (minDiscount > 0 && (p.discount ?? 0) < minDiscount) return null;

        const finalPrice = getDiscountedPrice(p.price, p.discount);
        if (maxPriceLimit < MAX_SLIDER_PRICE && finalPrice > maxPriceLimit) return null;
        if (inStockOnly && p.stock <= 0) return null;
        if (tryOnOnly && !p.tryOnDelivery) return null;

        const score = q
          ? fuzzyMatchScore(q, [
              p.title,
              p.description,
              p.categoryName,
              p.subCategory || '',
              p.brand || '',
              p.fabric || '',
              p.sellerShopName,
            ])
          : 1;
        if (q && score <= 0) return null;

        return { product: p, score, finalPrice };
      })
      .filter((x): x is { product: ProductDoc; score: number; finalPrice: number } => Boolean(x));

    if (sortBy === 'price_asc') {
      return scored.sort((a, b) => a.finalPrice - b.finalPrice).map((x) => x.product);
    }
    if (sortBy === 'price_desc') {
      return scored.sort((a, b) => b.finalPrice - a.finalPrice).map((x) => x.product);
    }
    if (sortBy === 'newest') {
      return scored
        .sort(
          (a, b) =>
            resolveDate(b.product.createdAt).getTime() -
            resolveDate(a.product.createdAt).getTime(),
        )
        .map((x) => x.product);
    }
    if (sortBy === 'popular') {
      return scored
        .sort(
          (a, b) =>
            (b.product.rating ?? 4.7) * (b.product.reviewCount ?? 10) -
            (a.product.rating ?? 4.7) * (a.product.reviewCount ?? 10),
        )
        .map((x) => x.product);
    }
    // Relevance: query score then trending/try-on priority
    return scored
      .sort((a, b) => {
        if (q && b.score !== a.score) return b.score - a.score;
        return (b.product.isTrending ? 1 : 0) - (a.product.isTrending ? 1 : 0);
      })
      .map((x) => x.product);
  }, [
    products,
    searchQuery,
    selectedCategoryId,
    selectedSellerId,
    gender,
    ageGroup,
    selectedSize,
    subCategory,
    selectedColor,
    selectedBrand,
    selectedFabric,
    minDiscount,
    maxPriceLimit,
    inStockOnly,
    tryOnOnly,
    sortBy,
    profileMatchActive,
    buyerPreferences,
  ]);

  // Infinite scroll observer for large collections ("All Clothes")
  useEffect(() => {
    const node = loadMoreSentinelRef.current;
    if (!node || visibleCount >= filteredProducts.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(filteredProducts.length, prev + PAGE_SIZE));
        }
      },
      { rootMargin: '220px' },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [visibleCount, filteredProducts.length]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount],
  );

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; onClear: () => void }[] = [];
    if (selectedCategoryId !== 'all') {
      const cat = categories.find((c) => c.id === selectedCategoryId);
      chips.push({
        key: 'cat',
        label: cat?.name || selectedCategoryId,
        onClear: () => onChangeCategory('all'),
      });
    }
    if (selectedSellerId !== 'all') {
      const sel = approvedSellers.find((s) => s.uid === selectedSellerId);
      chips.push({
        key: 'seller',
        label: sel?.shopName || 'Seller',
        onClear: () => onChangeSeller('all'),
      });
    }
    if (gender !== 'all') {
      chips.push({ key: 'gender', label: `Gender: ${gender}`, onClear: () => setGender('all') });
    }
    if (ageGroup !== 'all') {
      chips.push({
        key: 'age',
        label: AGE_GROUP_LABELS[ageGroup],
        onClear: () => setAgeGroup('all'),
      });
    }
    if (selectedSize) {
      chips.push({ key: 'size', label: `Size: ${selectedSize}`, onClear: () => setSelectedSize('') });
    }
    if (subCategory) {
      chips.push({ key: 'sub', label: subCategory, onClear: () => setSubCategory('') });
    }
    if (selectedColor) {
      chips.push({
        key: 'color',
        label: `Color: ${selectedColor}`,
        onClear: () => setSelectedColor(''),
      });
    }
    if (selectedBrand) {
      chips.push({ key: 'brand', label: selectedBrand, onClear: () => setSelectedBrand('') });
    }
    if (selectedFabric) {
      chips.push({ key: 'fabric', label: selectedFabric, onClear: () => setSelectedFabric('') });
    }
    if (minDiscount > 0) {
      chips.push({
        key: 'disc',
        label: `${minDiscount}%+ Off`,
        onClear: () => setMinDiscount(0),
      });
    }
    if (maxPriceLimit < MAX_SLIDER_PRICE) {
      chips.push({
        key: 'maxp',
        label: `Under ${formatPKR(maxPriceLimit)}`,
        onClear: () => setMaxPriceLimit(MAX_SLIDER_PRICE),
      });
    }
    if (inStockOnly) {
      chips.push({ key: 'stock', label: t.inStockOnly, onClear: () => setInStockOnly(false) });
    }
    if (tryOnOnly) {
      chips.push({ key: 'tryon', label: t.tryOnDeliveryOnly, onClear: () => setTryOnOnly(false) });
    }
    return chips;
  }, [
    selectedCategoryId,
    selectedSellerId,
    categories,
    approvedSellers,
    gender,
    ageGroup,
    selectedSize,
    subCategory,
    selectedColor,
    selectedBrand,
    selectedFabric,
    minDiscount,
    maxPriceLimit,
    inStockOnly,
    tryOnOnly,
    onChangeCategory,
    onChangeSeller,
    t.inStockOnly,
    t.tryOnDeliveryOnly,
  ]);

  function resetAllFilters() {
    onChangeCategory('all');
    onChangeSeller('all');
    onChangeSearch('');
    setGender('all');
    setAgeGroup('all');
    setSelectedSize('');
    setSubCategory('');
    setSelectedColor('');
    setSelectedBrand('');
    setSelectedFabric('');
    setMinDiscount(0);
    setMaxPriceLimit(MAX_SLIDER_PRICE);
    setInStockOnly(false);
    setTryOnOnly(false);
    setProfileMatchActive(false);
    setSortBy('relevance');
  }

  function applyFilterEvent(name: string, value: string | number | boolean) {
    trackEvent('filter_used', { filter: name, value });
  }

  const hasSavedProfile = Boolean(
    buyerPreferences.gender || buyerPreferences.ageGroup || buyerPreferences.preferredSize,
  );

  const filterPanelContent = (
    <div className="space-y-5 text-sm">
      {/* Try on Delivery Time Filter Toggle */}
      <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900 cursor-pointer">
        <span className="inline-flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-300">
          <Truck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>{t.tryOnDeliveryOnly}</span>
        </span>
        <input
          type="checkbox"
          checked={tryOnOnly}
          onChange={(e) => {
            setTryOnOnly(e.target.checked);
            applyFilterEvent('tryOnOnly', e.target.checked);
          }}
          className="w-4 h-4 accent-emerald-700"
        />
      </label>

      {/* Gender */}
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {t.gender}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'men', 'women', 'boys', 'girls', 'unisex'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                setGender(g);
                applyFilterEvent('gender', g);
              }}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold capitalize border cursor-pointer transition-colors ${
                gender === g
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-stone-200 dark:border-zinc-700 hover:border-emerald-500'
              }`}
            >
              {g === 'all' ? t.all : g}
            </button>
          ))}
        </div>
      </div>

      {/* Age Group */}
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {t.ageGroup}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setAgeGroup('all');
              applyFilterEvent('ageGroup', 'all');
            }}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
              ageGroup === 'all'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-stone-200 dark:border-zinc-700'
            }`}
          >
            {t.all}
          </button>
          {(Object.keys(AGE_GROUP_LABELS) as FashionAgeGroup[]).map((ag) => (
            <button
              key={ag}
              type="button"
              onClick={() => {
                setAgeGroup(ag);
                applyFilterEvent('ageGroup', ag);
              }}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                ageGroup === ag
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-stone-200 dark:border-zinc-700'
              }`}
            >
              {AGE_GROUP_LABELS[ag]}
            </button>
          ))}
        </div>
      </div>

      {/* Size (Adults + Kids) */}
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {t.size}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {[...FASHION_SIZES_ADULT, ...FASHION_SIZES_KIDS].map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => {
                const next = selectedSize === sz ? '' : sz;
                setSelectedSize(next);
                applyFilterEvent('size', next || 'all');
              }}
              className={`min-h-[38px] min-w-[42px] px-2.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                selectedSize === sz
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-stone-200 dark:border-zinc-700'
              }`}
            >
              {sz}
            </button>
          ))}
        </div>
      </div>

      {/* Apparel Sub-Category */}
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Apparel Type
        </p>
        <div className="flex flex-wrap gap-1.5">
          {FASHION_SUBCATEGORIES.map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => {
                const next = subCategory === sub ? '' : sub;
                setSubCategory(next);
                applyFilterEvent('subCategory', next || 'all');
              }}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium border cursor-pointer ${
                subCategory === sub
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-stone-200 dark:border-zinc-700'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      </div>

      {/* Colors */}
      {availableColors.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t.color}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {availableColors.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  const next = selectedColor === c ? '' : c;
                  setSelectedColor(next);
                  applyFilterEvent('color', next || 'all');
                }}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-medium border cursor-pointer ${
                  selectedColor === c
                    ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                    : 'border-stone-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full border border-black/15"
                  style={{ backgroundColor: getColorHex(c) }}
                />
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Price Range Slider */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t.priceRange}
          </span>
          <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {maxPriceLimit >= MAX_SLIDER_PRICE ? 'Any Price' : `≤ ${formatPKR(maxPriceLimit)}`}
          </span>
        </div>
        <input
          type="range"
          min={1500}
          max={MAX_SLIDER_PRICE}
          step={500}
          value={maxPriceLimit}
          onChange={(e) => setMaxPriceLimit(Number(e.target.value))}
          onMouseUp={() => applyFilterEvent('maxPrice', maxPriceLimit)}
          onTouchEnd={() => applyFilterEvent('maxPrice', maxPriceLimit)}
          aria-label="Maximum price slider"
          className="w-full accent-emerald-700 cursor-pointer"
        />
      </div>

      {/* Brand & Fabric */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
        {availableBrands.length > 0 && (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1">
              {t.brand}
            </label>
            <select
              value={selectedBrand}
              onChange={(e) => {
                setSelectedBrand(e.target.value);
                applyFilterEvent('brand', e.target.value || 'all');
              }}
              className="w-full h-10 px-3 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium dark:text-white"
            >
              <option value="">All Brands</option>
              {availableBrands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        )}

        {availableFabrics.length > 0 && (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1">
              {t.fabric}
            </label>
            <select
              value={selectedFabric}
              onChange={(e) => {
                setSelectedFabric(e.target.value);
                applyFilterEvent('fabric', e.target.value || 'all');
              }}
              className="w-full h-10 px-3 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium dark:text-white"
            >
              <option value="">All Fabrics</option>
              {availableFabrics.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Discount & In Stock */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5">
          {[0, 10, 20].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setMinDiscount(d);
                applyFilterEvent('discount', d);
              }}
              className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold border cursor-pointer ${
                minDiscount === d
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-stone-200 dark:border-zinc-700'
              }`}
            >
              {d === 0 ? 'All Deals' : `${d}%+ Off`}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2.5 min-h-[42px] px-3 rounded-xl bg-stone-50 dark:bg-zinc-800/70 border border-stone-200/80 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => {
              setInStockOnly(e.target.checked);
              applyFilterEvent('inStockOnly', e.target.checked);
            }}
            className="w-4 h-4 accent-emerald-700"
          />
          {t.inStockOnly}
        </label>
      </div>
    </div>
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">
            {t.title}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
            {t.showing} {filteredProducts.length} {t.results}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasSavedProfile && (
            <button
              type="button"
              onClick={() => setProfileMatchActive((v) => !v)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                profileMatchActive
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white dark:bg-zinc-900 border-stone-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {t.applyProfile}
            </button>
          )}
          {(activeChips.length > 0 || searchQuery.trim()) && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.clearAll}
            </button>
          )}
        </div>
      </div>

      {/* Category Chips Rail */}
      <div className="flex sm:flex-wrap gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
        <button
          type="button"
          onClick={() => onChangeCategory('all')}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            selectedCategoryId === 'all'
              ? 'bg-emerald-700 text-white font-bold shadow-xs'
              : 'bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-emerald-500'
          }`}
        >
          {t.all}
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onChangeCategory(cat.id)}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              selectedCategoryId === cat.id
                ? 'bg-emerald-700 text-white font-bold shadow-xs'
                : 'bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-emerald-500'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Filter, Search & Sort Bar */}
      <div className="bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md rounded-2xl border border-stone-200 dark:border-zinc-800 p-3 sm:p-4 space-y-3 shadow-xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => onChangeSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim()) {
                  addRecentSearch(searchQuery);
                  trackEvent('search', { query: searchQuery.trim() });
                  setSearchFocused(false);
                }
              }}
              placeholder={tNav.searchPlaceholder}
              className="w-full h-11 pl-10 pr-9 rounded-xl bg-[#F1F2EE] dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 text-sm text-zinc-900 dark:text-white focus:bg-white dark:focus:bg-zinc-950 focus:outline-none focus:border-emerald-600"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onChangeSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {/* Live Suggestions & Recent Searches Dropdown */}
            {searchFocused && (liveSuggestions.length > 0 || recentSearches.length > 0) && (
              <div className="absolute left-0 right-0 top-12 z-30 rounded-2xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 shadow-xl p-3 space-y-3">
                {liveSuggestions.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 px-2">
                      {tNav.suggestions}
                    </p>
                    {liveSuggestions.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onMouseDown={() => {
                          addRecentSearch(item.title);
                          trackEvent('search', { query: item.title });
                          onOpenProduct(item);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-stone-100 dark:hover:bg-zinc-800 text-left text-xs font-medium text-zinc-800 dark:text-zinc-100 cursor-pointer"
                      >
                        <span className="truncate">{item.title}</span>
                        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                          {formatPKR(getDiscountedPrice(item.price, item.discount))}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {recentSearches.length > 0 && (
                  <div className="space-y-1.5 pt-1 border-t border-stone-100 dark:border-zinc-800">
                    <div className="flex items-center justify-between px-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                        {tNav.recentSearches}
                      </span>
                      <button
                        type="button"
                        onMouseDown={clearRecentSearches}
                        className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      >
                        {tNav.clear}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 px-1">
                      {recentSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onMouseDown={() => {
                            onChangeSearch(term);
                            trackEvent('search', { query: term });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-zinc-800 text-xs text-zinc-700 dark:text-zinc-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                        >
                          <Clock className="w-3 h-3 text-zinc-400" />
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Mobile Bottom Sheet Drawer Trigger */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-100 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>
                {t.filters}
                {activeChips.length > 0 ? ` (${activeChips.length})` : ''}
              </span>
            </button>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="flex-1 sm:w-48 h-11 px-3 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs sm:text-sm font-medium bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white focus:outline-none focus:border-emerald-600"
            >
              <option value="relevance">{t.sortRelevance}</option>
              <option value="newest">{t.sortNewest}</option>
              <option value="popular">{t.sortPopular}</option>
              <option value="price_asc">{t.sortPriceAsc}</option>
              <option value="price_desc">{t.sortPriceDesc}</option>
            </select>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100 dark:border-zinc-800">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onClear}
                className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-semibold cursor-pointer hover:bg-emerald-100"
              >
                <span className="capitalize">{chip.label}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Layout: Desktop Filter Sidebar + Responsive Product Grid (2 cols mobile, 4 cols desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-5 sticky top-20">
          {filterPanelContent}
        </aside>

        <div className="lg:col-span-9 space-y-6">
          {error ? (
            <div className="bg-red-50 dark:bg-red-950/30 rounded-2xl border border-red-200 dark:border-red-900/60 p-10 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
              <p className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                Unable to load catalog
              </p>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300">{error}</p>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/5] bg-stone-200 dark:bg-zinc-800" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-3 w-1/2 rounded bg-stone-200 dark:bg-zinc-800" />
                    <div className="h-4 w-5/6 rounded bg-stone-200 dark:bg-zinc-800" />
                    <div className="h-10 rounded-xl bg-stone-200 dark:bg-zinc-800" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-12 text-center space-y-3">
              <p className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                {t.noResultsTitle}
              </p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">{t.noResultsSub}</p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                {t.clearAll}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
                {visibleProducts.map((product) => (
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

              {/* Infinite scroll / Load More trigger */}
              {visibleCount < filteredProducts.length && (
                <div
                  ref={loadMoreSentinelRef}
                  className="flex flex-col items-center justify-center pt-4 gap-2"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleCount((prev) => Math.min(filteredProducts.length, prev + PAGE_SIZE))
                    }
                    className="min-h-[44px] px-6 rounded-xl border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-emerald-500 text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-100 cursor-pointer transition-colors"
                  >
                    Load More ({filteredProducts.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Bottom Sheet Filter Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Filter options"
        >
          <div className="bg-white dark:bg-zinc-900 rounded-t-3xl border-t border-stone-200 dark:border-zinc-800 max-h-[85vh] flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                {t.filters}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 px-2 py-1 cursor-pointer"
                >
                  {t.clearAll}
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close filters"
                  className="w-10 h-10 rounded-xl text-zinc-500 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-y-auto">{filterPanelContent}</div>
            <div className="p-4 border-t border-stone-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="w-full min-h-[46px] rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold cursor-pointer"
              >
                {t.applyFilters} ({filteredProducts.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
