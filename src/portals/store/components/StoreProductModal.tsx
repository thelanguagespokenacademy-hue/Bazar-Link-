import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Minus,
  Play,
  Plus,
  Ruler,
  ShoppingCart,
  Star,
  Store,
  Truck,
  ZoomIn,
} from 'lucide-react';
import type { ProductDoc, ProductReview } from '../../../shared/types';
import { formatPKR, getColorHex, getDiscountedPrice } from '../../../shared/utils';
import { ProductImage } from '../../../shared/components/ProductImage';
import { useStoreState } from '../../../store/useStoreState';
import { STORE_STRINGS } from '../../../shared/i18n/storeStrings';
import { StoreSizeGuideModal } from './StoreSizeGuideModal';
import { StoreProductCard } from './StoreProductCard';

interface StoreProductDetailProps {
  product: ProductDoc;
  allProducts: ProductDoc[];
  onBack: () => void;
  onSelectSeller: (sellerId: string) => void;
  onOpenProduct: (product: ProductDoc) => void;
  onAddToCart: (
    product: ProductDoc,
    quantity: number,
    size?: string,
    color?: string,
    tryOnOnDelivery?: boolean,
  ) => void;
  onBuyNow: (
    product: ProductDoc,
    quantity: number,
    size?: string,
    color?: string,
    tryOnOnDelivery?: boolean,
  ) => void;
}

const DEFAULT_REVIEWS: Omit<ProductReview, 'id' | 'productId'>[] = [
  {
    authorName: 'Hamza Tariq',
    rating: 5,
    comment: 'Fabric weight & stitching are top-notch. Try on Delivery Time at my doorstep helped me pick the exact fit.',
    sizeFit: 'True to Size',
    createdAt: '2 days ago',
  },
  {
    authorName: 'Ayesha Kamran',
    rating: 5,
    comment: 'Quick WhatsApp confirmation and rider delivered in Lahore within 48 hours.',
    sizeFit: 'True to Size',
    createdAt: '5 days ago',
  },
];

export function StoreProductDetail({
  product,
  allProducts,
  onBack,
  onSelectSeller,
  onOpenProduct,
  onAddToCart,
  onBuyNow,
}: StoreProductDetailProps) {
  const { wishlistIds, toggleWishlist, reviewsByProduct, addReview, lang } = useStoreState();
  const t = STORE_STRINGS[lang].pdp;
  const isWishlisted = wishlistIds.includes(product.id);

  const images =
    Array.isArray(product.images) && product.images.length > 0 ? product.images : [''];
  const sizes = product.sizes ?? [];
  const colors = product.colors ?? [];

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [qty, setQty] = useState(1);
  const [selectedSize, setSelectedSize] = useState(sizes[0] || '');
  const [selectedColor, setSelectedColor] = useState(colors[0] || '');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  const [reviewName, setReviewName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewFit, setReviewFit] = useState<'Runs Small' | 'True to Size' | 'Runs Large'>('True to Size');

  useEffect(() => {
    setActiveImgIdx(0);
    setZoomActive(false);
    setQty(1);
    setSelectedSize(product.sizes?.[0] || '');
    setSelectedColor(product.colors?.[0] || '');
  }, [product]);

  const safeIdx = activeImgIdx < images.length ? activeImgIdx : 0;
  const outOfStock = product.stock <= 0;
  const maxQty = Math.max(1, product.stock);
  const discount = product.discount ?? 0;
  const finalPrice = getDiscountedPrice(product.price, discount);
  const hasTryOnDelivery = Boolean(product.tryOnDelivery);

  const productReviews = useMemo(() => {
    const custom = reviewsByProduct[product.id] || [];
    const seeded = DEFAULT_REVIEWS.map((r, idx) => ({
      ...r,
      id: `seed-${product.id}-${idx}`,
      productId: product.id,
    }));
    return [...custom, ...seeded];
  }, [reviewsByProduct, product.id]);

  const avgRating = useMemo(() => {
    if (productReviews.length === 0) return product.rating ?? 4.8;
    const sum = productReviews.reduce((acc, r) => acc + r.rating, 0);
    return Number((sum / productReviews.length).toFixed(1));
  }, [productReviews, product.rating]);

  const relatedProducts = useMemo(
    () =>
      allProducts
        .filter(
          (p) =>
            p.id !== product.id &&
            (p.categoryId === product.categoryId ||
              (product.gender && p.gender === product.gender) ||
              p.subCategory === product.subCategory),
        )
        .slice(0, 4),
    [allProducts, product],
  );

  function handleReviewSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reviewText.trim()) return;
    addReview({
      id: `rev-${Date.now()}`,
      productId: product.id,
      authorName: reviewName.trim() || 'Verified Buyer',
      rating: reviewRating,
      comment: reviewText.trim(),
      sizeFit: reviewFit,
      createdAt: 'Just now',
    });
    setReviewText('');
    setReviewName('');
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {t.back}
      </button>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-4 sm:p-6 lg:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          {/* Interactive Zoomable Multi-Image Gallery */}
          <div className="lg:col-span-6 lg:sticky lg:top-20 space-y-3">
            <div
              onMouseMove={(e) => {
                if (!zoomActive) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 100;
                const y = ((e.clientY - rect.top) / rect.height) * 100;
                setZoomOrigin({ x, y });
              }}
              onMouseLeave={() => setZoomActive(false)}
              onClick={() => setZoomActive((z) => !z)}
              className="relative rounded-2xl overflow-hidden border border-stone-200/80 dark:border-zinc-800 bg-[#F1F2EE] dark:bg-zinc-800 aspect-[4/4] sm:aspect-[4/3] cursor-zoom-in"
            >
              {/\.(mp4|webm)(\?|$)/i.test(images[safeIdx] || '') ? (
                <video
                  src={images[safeIdx]}
                  poster={images[0] && !/\.(mp4|webm)(\?|$)/i.test(images[0]) ? images[0] : undefined}
                  controls
                  playsInline
                  autoPlay
                  muted
                  loop
                  onClick={(e) => e.stopPropagation()}
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <div
                  className="w-full h-full transition-transform duration-200"
                  style={
                    zoomActive
                      ? {
                          transform: 'scale(1.85)',
                          transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                        }
                      : undefined
                  }
                >
                  <ProductImage
                    src={images[safeIdx] || ''}
                    alt={product.title}
                    category={product.categoryName}
                    priority
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {discount > 0 && !outOfStock && (
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-emerald-700 text-white text-xs font-bold tabular-nums">
                  -{discount}% OFF
                </span>
              )}
              {outOfStock && (
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-zinc-900/90 text-white text-xs font-semibold">
                  Sold Out
                </span>
              )}

              {!/\.(mp4|webm)(\?|$)/i.test(images[safeIdx] || '') && (
                <button
                  type="button"
                  aria-label="Toggle zoom"
                  onClick={(e) => {
                    e.stopPropagation();
                    setZoomActive((z) => !z);
                  }}
                  className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              )}

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveImgIdx((prev) => (prev - 1 + images.length) % images.length);
                    }}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center cursor-pointer backdrop-blur-sm"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveImgIdx((prev) => (prev + 1) % images.length);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center cursor-pointer backdrop-blur-sm"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-black/60 text-white text-[11px] font-medium tabular-nums">
                    {safeIdx + 1} / {images.length}
                  </span>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {images.map((src, idx) => {
                  const isVid = /\.(mp4|webm)(\?|$)/i.test(src);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImgIdx(idx)}
                      aria-label={isVid ? `Play product video ${idx + 1}` : `View image ${idx + 1}`}
                      className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                        idx === safeIdx
                          ? 'border-emerald-700 opacity-100'
                          : 'border-stone-200 dark:border-zinc-700 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <ProductImage
                        src={src}
                        alt={`${product.title} view ${idx + 1}`}
                        category={product.categoryName}
                        className="w-full h-full object-cover"
                      />
                      {isVid && (
                        <span className="absolute inset-0 bg-black/40 flex items-center justify-center text-white">
                          <Play className="w-4 h-4 fill-white" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Product Details, Variants, Try-On CTA & Actions */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  <span className="uppercase tracking-wider font-semibold text-emerald-700 dark:text-emerald-400">
                    {product.subCategory || product.categoryName}
                  </span>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => onSelectSeller(product.sellerId)}
                    className="inline-flex items-center gap-1 text-zinc-800 dark:text-zinc-200 font-semibold hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer"
                  >
                    <Store className="w-3.5 h-3.5" />
                    {product.sellerShopName}
                  </button>
                  {product.sellerCity && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {product.sellerCity}
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label="Toggle wishlist"
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                    isWishlisted
                      ? 'border-rose-200 bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:border-rose-900 dark:text-rose-400'
                      : 'border-stone-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
                  {isWishlisted ? 'Saved' : 'Save'}
                </button>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white leading-tight [text-wrap:balance]">
                {product.title}
              </h1>
              {hasTryOnDelivery && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
                  <Truck className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.tryOnDeliveryTag}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tabular-nums">
                    {formatPKR(finalPrice)}
                  </span>
                  {discount > 0 && (
                    <span className="text-base text-zinc-400 line-through tabular-nums">
                      {formatPKR(product.price)}
                    </span>
                  )}
                  <span
                    className={`text-xs font-semibold ${
                      outOfStock ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {outOfStock ? 'Out of Stock' : `In Stock · ${product.stock}`}
                  </span>
                </div>

                <a
                  href="#product-reviews"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-emerald-700 tabular-nums"
                >
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  <span>{avgRating}</span>
                  <span className="text-zinc-400">({productReviews.length})</span>
                </a>
              </div>
            </div>

            {/* Fabric / Gender Metadata */}
            {(product.fabric || product.brand) && (
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-zinc-600 dark:text-zinc-400 pt-2 border-t border-stone-100 dark:border-zinc-800">
                {product.brand && (
                  <span>
                    Brand: <strong className="text-zinc-900 dark:text-zinc-200">{product.brand}</strong>
                  </span>
                )}
                {product.fabric && (
                  <span>
                    Fabric: <strong className="text-zinc-900 dark:text-zinc-200">{product.fabric}</strong>
                  </span>
                )}
                {product.gender && (
                  <span className="capitalize">
                    Fit: <strong className="text-zinc-900 dark:text-zinc-200">{product.gender}</strong>
                  </span>
                )}
              </div>
            )}

            {/* Size Selector + Size Guide */}
            {sizes.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {t.selectSize}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    {t.sizeGuide}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-h-[44px] min-w-[48px] px-3.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                        selectedSize === size
                          ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                          : 'bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border-stone-200 dark:border-zinc-700 hover:border-emerald-500'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Color Selector */}
            {colors.length > 0 && (
              <div className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t.selectColor}:{' '}
                  <strong className="text-zinc-900 dark:text-white normal-case">{selectedColor}</strong>
                </span>
                <div className="flex flex-wrap gap-2">
                  {colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                        selectedColor === color
                          ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-300'
                          : 'border-stone-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: getColorHex(color) }}
                      />
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {product.description && (
              <div className="pt-3 border-t border-stone-100 dark:border-zinc-800">
                <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              </div>
            )}

            {/* Quantity & Primary CTAs */}
            <div className="space-y-3.5 pt-3 border-t border-stone-100 dark:border-zinc-800">
              <div className="flex items-center justify-between sm:justify-start gap-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Quantity
                </span>
                <div className="inline-flex items-center border border-stone-200 dark:border-zinc-700 rounded-xl bg-[#F1F2EE] dark:bg-zinc-800">
                  <button
                    type="button"
                    disabled={qty <= 1 || outOfStock}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-11 h-11 flex items-center justify-center text-zinc-700 dark:text-zinc-200 disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-bold tabular-nums dark:text-white">
                    {qty}
                  </span>
                  <button
                    type="button"
                    disabled={qty >= maxQty || outOfStock}
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    aria-label="Increase quantity"
                    className="w-11 h-11 flex items-center justify-center text-zinc-700 dark:text-zinc-200 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                {hasTryOnDelivery && (
                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() =>
                      onAddToCart(
                        product,
                        qty,
                        selectedSize || undefined,
                        selectedColor || undefined,
                        true,
                      )
                    }
                    className="w-full inline-flex items-center justify-center gap-2.5 min-h-[48px] px-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-700 hover:text-white border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 disabled:opacity-50 text-sm font-bold cursor-pointer disabled:cursor-not-allowed transition-colors shadow-xs"
                  >
                    <Truck className="w-4 h-4 shrink-0" />
                    <span>{outOfStock ? 'Sold Out' : t.tryOnDeliveryCta}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() =>
                    onAddToCart(
                      product,
                      qty,
                      selectedSize || undefined,
                      selectedColor || undefined,
                      false,
                    )
                  }
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl border border-zinc-900 dark:border-zinc-600 text-zinc-900 dark:text-white hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-50 text-sm font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <ShoppingCart className="w-4 h-4" />
                  {t.addToCart}
                </button>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() =>
                    onBuyNow(
                      product,
                      qty,
                      selectedSize || undefined,
                      selectedColor || undefined,
                      hasTryOnDelivery,
                    )
                  }
                  className="w-full min-h-[48px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:bg-stone-300 text-white text-sm font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  {outOfStock ? 'Sold Out' : t.buyNow}
                </button>
              </div>
              {hasTryOnDelivery && (
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.tryOnDeliveryNote}</span>
                </p>
              )}
            </div>

            {/* Delivery Info Card */}
            <div className="rounded-xl bg-[#F1F2EE] dark:bg-zinc-800/80 border border-stone-200/80 dark:border-zinc-700 p-3.5 text-xs text-zinc-700 dark:text-zinc-300 space-y-2">
              <div className="flex items-start gap-2.5">
                <Truck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-zinc-900 dark:text-white">{t.deliveryInfo}</p>
                  <p className="leading-relaxed mt-0.5">{t.deliveryNote}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-emerald-800 dark:text-emerald-400 font-medium pt-1 border-t border-stone-200/70 dark:border-zinc-700">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                7-day size exchange &amp; Complaint Station protection
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section
        id="product-reviews"
        className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-5 sm:p-6 lg:p-8 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-white">
              {t.reviews}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
              {avgRating} / 5.0 average across {productReviews.length} customer reviews
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-3">
            {productReviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border border-stone-200/80 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/60 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                    {rev.authorName}
                  </span>
                  <span className="text-[11px] text-zinc-400">{rev.createdAt}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-3.5 h-3.5 ${
                          n <= rev.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-zinc-300 dark:text-zinc-700'
                        }`}
                      />
                    ))}
                  </div>
                  {rev.sizeFit && (
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      · Fit: {rev.sizeFit}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {rev.comment}
                </p>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleReviewSubmit}
            className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-zinc-800 p-4 space-y-3 bg-stone-50/60 dark:bg-zinc-950/60 self-start"
          >
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">{t.writeReview}</h3>
            <input
              type="text"
              value={reviewName}
              onChange={(e) => setReviewName(e.target.value)}
              placeholder="Your name (optional)"
              className="w-full h-10 px-3 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm dark:text-white focus:outline-none focus:border-emerald-600"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    aria-label={`Rate ${n} stars`}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        n <= reviewRating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-zinc-300 dark:text-zinc-700'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <select
                value={reviewFit}
                onChange={(e) =>
                  setReviewFit(e.target.value as 'Runs Small' | 'True to Size' | 'Runs Large')
                }
                className="h-9 px-2.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs dark:text-white"
              >
                <option value="True to Size">True to Size</option>
                <option value="Runs Small">Runs Small</option>
                <option value="Runs Large">Runs Large</option>
              </select>
            </div>
            <textarea
              rows={3}
              required
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Share fabric quality, sizing fit, and delivery feedback..."
              className="w-full p-3 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm dark:text-white focus:outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              {t.submitReview}
            </button>
          </form>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-white">
            {t.relatedProducts}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-5">
            {relatedProducts.map((rel) => (
              <StoreProductCard
                key={rel.id}
                product={rel}
                onOpen={() => onOpenProduct(rel)}
                onTryOnDelivery={() => onAddToCart(rel, 1, undefined, undefined, true)}
                onAdd={() => onAddToCart(rel, 1, undefined, undefined, false)}
              />
            ))}
          </div>
        </section>
      )}

      <StoreSizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />
    </div>
  );
}
