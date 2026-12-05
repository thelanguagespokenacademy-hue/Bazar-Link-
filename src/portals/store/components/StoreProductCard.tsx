import { Eye, Heart, Plus, Star, Truck } from 'lucide-react';
import type { ProductDoc } from '../../../shared/types';
import { formatPKR, getDiscountedPrice } from '../../../shared/utils';
import { ProductImage } from '../../../shared/components/ProductImage';
import { useStoreState } from '../../../store/useStoreState';
import { STORE_STRINGS } from '../../../shared/i18n/storeStrings';

interface StoreProductCardProps {
  product: ProductDoc;
  onOpen: () => void;
  onQuickView?: () => void;
  onTryOnDelivery?: () => void;
  onAdd: () => void;
}

export function StoreProductCard({
  product,
  onOpen,
  onQuickView,
  onTryOnDelivery,
  onAdd,
}: StoreProductCardProps) {
  const { wishlistIds, toggleWishlist, lang } = useStoreState();
  const t = STORE_STRINGS[lang].home;
  const isWishlisted = wishlistIds.includes(product.id);
  const outOfStock = product.stock <= 0;
  const images = Array.isArray(product.images) ? product.images : [];
  const mainImage = images[0] || '';
  const discount = product.discount ?? 0;
  const finalPrice = getDiscountedPrice(product.price, discount);
  const hasTryOnDelivery = Boolean(product.tryOnDelivery);

  return (
    <article className="group bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200/90 dark:border-zinc-800 overflow-hidden flex flex-col hover:border-emerald-500/70 dark:hover:border-emerald-500/60 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-14px_rgba(0,0,0,0.18)] transition-all duration-200">
      <div className="relative bg-[#F1F2EE] dark:bg-zinc-800 overflow-hidden">
        <button
          type="button"
          onClick={onOpen}
          className="relative block w-full aspect-[4/5] overflow-hidden text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-600"
        >
          <ProductImage
            src={mainImage}
            alt={product.title || 'Product'}
            category={product.categoryName || 'General'}
            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
          />
        </button>

        {/* Top-left Status / Discount */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 pointer-events-none">
          {outOfStock ? (
            <span className="px-2 py-0.5 rounded-md bg-zinc-950/90 text-white text-[11px] font-semibold">
              {t.soldOut}
            </span>
          ) : discount > 0 ? (
            <span className="px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[11px] font-bold tabular-nums shadow-xs">
              -{discount}%
            </span>
          ) : null}
        </div>

        {/* Top-right Wishlist + Quick View (min 44px touch targets) */}
        <div className="absolute top-1.5 right-1.5 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={isWishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
            className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer ${
              isWishlisted
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-white/85 dark:bg-zinc-950/80 text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-zinc-900'
            }`}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
          {onQuickView && (
            <button
              type="button"
              onClick={onQuickView}
              aria-label={`${t.quickView}: ${product.title}`}
              className="w-11 h-11 rounded-full bg-white/85 dark:bg-zinc-950/80 hover:bg-white dark:hover:bg-zinc-900 text-zinc-700 dark:text-zinc-200 flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
            >
              <Eye className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <span className="truncate uppercase tracking-wider">
              {product.brand || product.sellerShopName}
            </span>
            <span className="inline-flex items-center gap-0.5 text-amber-500 font-semibold shrink-0 tabular-nums">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              {(product.rating ?? 4.8).toFixed(1)}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpen}
            className="text-left text-sm sm:text-[15px] font-semibold text-zinc-900 dark:text-white leading-snug line-clamp-2 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer transition-colors"
          >
            {product.title}
          </button>
          {hasTryOnDelivery && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 text-[10px] font-semibold w-fit">
              <Truck className="w-3 h-3 shrink-0" />
              <span>{t.tryOnDeliveryBadge}</span>
            </span>
          )}
        </div>

        <div className="space-y-2.5 pt-2.5 border-t border-stone-100 dark:border-zinc-800">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white tabular-nums leading-tight">
              {formatPKR(finalPrice)}
            </span>
            {discount > 0 && (
              <span className="text-[11px] text-zinc-400 line-through tabular-nums">
                {formatPKR(product.price)}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            {hasTryOnDelivery && onTryOnDelivery && (
              <button
                type="button"
                disabled={outOfStock}
                onClick={onTryOnDelivery}
                aria-label={`${t.tryOnCta}: ${product.title}`}
                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-700 hover:text-white border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 disabled:opacity-50 text-xs font-bold cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <Truck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.tryOnCta}</span>
              </button>
            )}
            <button
              type="button"
              disabled={outOfStock}
              onClick={onAdd}
              aria-label={outOfStock ? `${product.title} sold out` : `Add ${product.title} to cart`}
              className="w-full inline-flex items-center justify-center gap-1 min-h-[44px] px-3 rounded-xl bg-zinc-900 dark:bg-emerald-700 hover:bg-emerald-700 dark:hover:bg-emerald-600 disabled:bg-stone-200 dark:disabled:bg-zinc-800 disabled:text-zinc-400 text-white text-xs font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              {outOfStock ? (
                t.soldOut
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.addToBag}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
