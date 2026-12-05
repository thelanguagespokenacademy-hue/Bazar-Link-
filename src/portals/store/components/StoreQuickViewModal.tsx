import { useEffect, useState } from 'react';
import { ArrowRight, ShoppingCart, Star, Truck, X } from 'lucide-react';
import type { ProductDoc } from '../../../shared/types';
import { formatPKR, getColorHex, getDiscountedPrice } from '../../../shared/utils';
import { ProductImage } from '../../../shared/components/ProductImage';
import { useStoreState } from '../../../store/useStoreState';
import { STORE_STRINGS } from '../../../shared/i18n/storeStrings';

interface StoreQuickViewModalProps {
  product: ProductDoc | null;
  onClose: () => void;
  onOpenFull: (product: ProductDoc) => void;
  onAddToCart: (
    product: ProductDoc,
    size?: string,
    color?: string,
    tryOnOnDelivery?: boolean,
  ) => void;
}

export function StoreQuickViewModal({
  product,
  onClose,
  onOpenFull,
  onAddToCart,
}: StoreQuickViewModalProps) {
  const { lang } = useStoreState();
  const tHome = STORE_STRINGS[lang].home;
  const tPdp = STORE_STRINGS[lang].pdp;

  const sizes = product?.sizes ?? [];
  const colors = product?.colors ?? [];
  const [selectedSize, setSelectedSize] = useState(sizes[0] || '');
  const [selectedColor, setSelectedColor] = useState(colors[0] || '');

  useEffect(() => {
    if (product) {
      setSelectedSize(product.sizes?.[0] || '');
      setSelectedColor(product.colors?.[0] || '');
    }
  }, [product]);

  if (!product) return null;

  const outOfStock = product.stock <= 0;
  const discount = product.discount ?? 0;
  const finalPrice = getDiscountedPrice(product.price, discount);
  const firstImg = Array.isArray(product.images) ? product.images[0] || '' : '';
  const hasTryOnDelivery = Boolean(product.tryOnDelivery);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${product.title}`}
    >
      <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              {product.brand || product.sellerShopName} · {product.categoryName}
            </p>
            <h3 className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-white mt-0.5">
              {product.title}
            </h3>
            {hasTryOnDelivery && (
              <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold">
                <Truck className="w-3.5 h-3.5 shrink-0" />
                <span>{tHome.tryOnDeliveryBadge}</span>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="w-10 h-10 rounded-xl text-zinc-500 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
          <div className="sm:col-span-5 relative aspect-[4/5] rounded-xl overflow-hidden bg-[#F1F2EE] dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700">
            <ProductImage
              src={firstImg}
              alt={product.title}
              category={product.categoryName}
              className="w-full h-full object-cover"
            />
            {discount > 0 && (
              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-emerald-700 text-white text-xs font-bold tabular-nums">
                -{discount}%
              </span>
            )}
          </div>

          <div className="sm:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-bold text-zinc-900 dark:text-white tabular-nums">
                  {formatPKR(finalPrice)}
                </span>
                {discount > 0 && (
                  <span className="text-sm text-zinc-400 line-through tabular-nums">
                    {formatPKR(product.price)}
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-500 tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {(product.rating ?? 4.8).toFixed(1)} ({product.reviewCount ?? 14})
              </span>
            </div>

            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 line-clamp-3 leading-relaxed">
              {product.description}
            </p>

            {sizes.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Size</p>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedSize(s)}
                      className={`min-h-[40px] min-w-[44px] px-3 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        selectedSize === s
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border-stone-200 dark:border-zinc-700 hover:border-emerald-500'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {colors.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                  Color: <span className="text-zinc-900 dark:text-white">{selectedColor}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {colors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      className={`inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-lg text-xs font-medium border cursor-pointer ${
                        selectedColor === c
                          ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                          : 'border-stone-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: getColorHex(c) }}
                      />
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-2">
              {hasTryOnDelivery && (
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => {
                    onAddToCart(
                      product,
                      selectedSize || undefined,
                      selectedColor || undefined,
                      true,
                    );
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-700 hover:text-white border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 disabled:opacity-50 text-xs font-bold cursor-pointer transition-colors"
                >
                  <Truck className="w-4 h-4 shrink-0" />
                  <span>{outOfStock ? tHome.soldOut : tPdp.tryOnDeliveryCta}</span>
                </button>
              )}
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  onAddToCart(
                    product,
                    selectedSize || undefined,
                    selectedColor || undefined,
                    false,
                  );
                  onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:bg-stone-300 text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                <ShoppingCart className="w-4 h-4 shrink-0" />
                <span>{outOfStock ? tHome.soldOut : tPdp.addToCart}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFull(product);
              }}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              View Full Details, Reviews &amp; Size Guide
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
