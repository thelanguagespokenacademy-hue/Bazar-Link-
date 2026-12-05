import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  MessageCircle,
  Minus,
  Plus,
  ShoppingCart,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { db } from '../../../shared/firebase';
import type {
  CartItem,
  GlobalSettingsDoc,
  PaymentMethod,
} from '../../../shared/types';
import {
  buildWhatsAppOrderUrl,
  formatFirestoreActionError,
  formatPKR,
  generateOrderId,
  generateTrackingCode,
  getDiscountedPrice,
} from '../../../shared/utils';
import { ProductImage } from '../../../shared/components/ProductImage';
import { useStoreState } from '../../../store/useStoreState';
import { STORE_STRINGS } from '../../../shared/i18n/storeStrings';

export interface PlacedOrderReceipt {
  orderId: string;
  trackingCode: string;
  sellerShopName: string;
  total: number;
  whatsappUrl: string;
  tryOnDelivery?: boolean;
}

interface StoreCartCheckoutPageProps {
  cart: CartItem[];
  settings: GlobalSettingsDoc;
  firebaseUser: FirebaseUser | null;
  isVerifiedBuyer: boolean;
  defaultName: string;
  defaultPhone: string;
  defaultAddress: string;
  defaultCity: string;
  onUpdateQty: (
    productId: string,
    delta: number,
    selectedSize?: string,
    selectedColor?: string,
    tryOnOnDelivery?: boolean,
  ) => void;
  onRemoveItem: (
    productId: string,
    selectedSize?: string,
    selectedColor?: string,
    tryOnOnDelivery?: boolean,
  ) => void;
  onToggleTryOnDelivery: (
    productId: string,
    selectedSize?: string,
    selectedColor?: string,
    currentTryOn?: boolean,
  ) => void;
  onClearCart: () => void;
  onRequireAuth: () => void;
  onBrowseCatalog: () => void;
  onGoToOrders: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function StoreCartCheckoutPage({
  cart,
  settings,
  firebaseUser,
  isVerifiedBuyer,
  defaultName,
  defaultPhone,
  defaultAddress,
  defaultCity,
  onUpdateQty,
  onRemoveItem,
  onToggleTryOnDelivery,
  onClearCart,
  onRequireAuth,
  onBrowseCatalog,
  onGoToOrders,
  onNotify,
}: StoreCartCheckoutPageProps) {
  const { lang } = useStoreState();
  const t = STORE_STRINGS[lang].cart;

  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState(defaultPhone);
  const [address, setAddress] = useState(defaultAddress);
  const [city, setCity] = useState(defaultCity || 'Lahore');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('WhatsApp COD');
  const [placing, setPlacing] = useState(false);
  const [receipts, setReceipts] = useState<PlacedOrderReceipt[]>([]);

  useEffect(() => {
    if (defaultName) setName((prev) => prev || defaultName);
  }, [defaultName]);

  useEffect(() => {
    if (defaultPhone) setPhone((prev) => prev || defaultPhone);
  }, [defaultPhone]);

  useEffect(() => {
    if (defaultAddress) setAddress((prev) => prev || defaultAddress);
  }, [defaultAddress]);

  useEffect(() => {
    if (defaultCity) setCity(defaultCity);
  }, [defaultCity]);

  const groupedBySeller = useMemo(() => {
    const map = new Map<string, { sellerShopName: string; items: CartItem[]; subtotal: number }>();
    for (const item of cart) {
      const unitPrice = getDiscountedPrice(item.product.price, item.product.discount);
      const existing = map.get(item.product.sellerId) || {
        sellerShopName: item.product.sellerShopName,
        items: [],
        subtotal: 0,
      };
      existing.items.push(item);
      existing.subtotal += unitPrice * item.quantity;
      map.set(item.product.sellerId, existing);
    }
    return Array.from(map.entries());
  }, [cart]);

  const grandTotal = useMemo(
    () =>
      cart.reduce(
        (acc, item) =>
          acc + getDiscountedPrice(item.product.price, item.product.discount) * item.quantity,
        0,
      ),
    [cart],
  );

  const tryOnItemCount = useMemo(
    () =>
      cart
        .filter((item) => Boolean(item.tryOnOnDelivery))
        .reduce((acc, item) => acc + item.quantity, 0),
    [cart],
  );

  async function handleConfirmOrder(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser || !isVerifiedBuyer) {
      onRequireAuth();
      return;
    }
    if (cart.length === 0) return;

    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();
    const cleanCity = (city || 'Lahore').trim();

    if (cleanName.length < 2 || cleanPhone.length < 7 || cleanAddress.length < 4) {
      onNotify('error', 'Enter your full name, valid phone number, and complete delivery address.');
      return;
    }

    setPlacing(true);
    const createdReceipts: PlacedOrderReceipt[] = [];

    try {
      for (const [sellerId, group] of groupedBySeller) {
        const orderId = generateOrderId();
        const trackingCode = generateTrackingCode();

        const orderItems = group.items.map((item) => {
          const unitPrice = getDiscountedPrice(item.product.price, item.product.discount);
          const variant = [item.selectedSize, item.selectedColor].filter(Boolean).join('/');
          return {
            productId: item.product.id,
            title: variant ? `${item.product.title} (${variant})` : item.product.title,
            image: (Array.isArray(item.product.images) ? item.product.images[0] : '') || '',
            categoryName: item.product.categoryName,
            qty: item.quantity,
            unitPrice,
            lineTotal: unitPrice * item.quantity,
            ...(item.selectedSize ? { selectedSize: item.selectedSize } : {}),
            ...(item.selectedColor ? { selectedColor: item.selectedColor } : {}),
            ...(item.tryOnOnDelivery ? { tryOnOnDelivery: true } : {}),
          };
        });

        const orderHasTryOnDelivery = group.items.some((i) => Boolean(i.tryOnOnDelivery));
        const orderTotal = Math.round(
          orderItems.reduce((sum, item) => sum + item.lineTotal, 0),
        );

        await setDoc(doc(db, 'orders', orderId), {
          id: orderId,
          trackingCode,
          buyerId: firebaseUser.uid,
          buyerName: cleanName,
          sellerId,
          sellerShopName: group.sellerShopName,
          items: orderItems,
          total: orderTotal,
          commissionRate: 0,
          commissionAmount: 0,
          sellerEarning: 0,
          commissionSettled: false,
          status: 'Pending',
          tracking: [
            {
              status: 'Pending',
              timestamp: new Date().toISOString(),
              note: `Order placed (${paymentMethod}).${orderHasTryOnDelivery ? ' Includes Try on Delivery Time request at doorstep.' : ''} Send confirmation on WhatsApp ${settings.whatsappNumber}.`,
            },
          ],
          address: cleanAddress,
          city: cleanCity,
          phone: cleanPhone,
          paymentMethod,
          whatsappConfirmed: false,
          tryOnDelivery: orderHasTryOnDelivery,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const whatsappUrl = buildWhatsAppOrderUrl({
          whatsappNumber: settings.whatsappNumber,
          orderId,
          trackingCode,
          buyerName: cleanName,
          phone: cleanPhone,
          address: cleanAddress,
          city: cleanCity,
          sellerShopName: group.sellerShopName,
          items: orderItems,
          total: orderTotal,
        });

        createdReceipts.push({
          orderId,
          trackingCode,
          sellerShopName: group.sellerShopName,
          total: orderTotal,
          whatsappUrl,
          tryOnDelivery: orderHasTryOnDelivery,
        });
      }

      onClearCart();
      setReceipts(createdReceipts);
      onNotify(
        'success',
        `${createdReceipts.length} ${createdReceipts.length === 1 ? 'order' : 'orders'} saved! Confirm on WhatsApp ${settings.whatsappNumber}.`,
      );
    } catch (error) {
      onNotify('error', formatFirestoreActionError(error));
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">
          {t.title}
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">{t.subtitle}</p>
      </div>

      {receipts.length > 0 && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/90 dark:bg-emerald-950/40 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 text-emerald-950 dark:text-emerald-200">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold">
                  Order Saved! Final Step: Confirm on WhatsApp
                </h2>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                  Send your pre-filled order message to <strong>{settings.whatsappNumber}</strong>.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToOrders}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 cursor-pointer shrink-0 self-start sm:self-auto"
            >
              Track Live Orders
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {receipts.map((rec) => (
              <div
                key={rec.orderId}
                className="bg-white dark:bg-zinc-900 rounded-xl border border-emerald-200 dark:border-emerald-800 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                    {rec.orderId} · {rec.trackingCode}
                  </p>
                  <p className="font-semibold text-zinc-900 dark:text-white mt-0.5">
                    {rec.sellerShopName} ·{' '}
                    <span className="tabular-nums">{formatPKR(rec.total)}</span>
                  </p>
                  {rec.tryOnDelivery && (
                    <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold">
                      <Truck className="w-3 h-3 shrink-0" />
                      <span>{t.tryOnDeliveryTag}</span>
                    </span>
                  )}
                </div>
                <a
                  href={rec.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Confirm {rec.orderId} on WhatsApp
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {cart.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-10 sm:p-14 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#F1F2EE] dark:bg-zinc-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <ShoppingCart className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
              {t.emptyTitle}
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">{t.emptySub}</p>
          </div>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-zinc-900 dark:bg-emerald-700 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            {t.browseCatalog}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            {groupedBySeller.length > 1 && (
              <p className="text-xs text-emerald-950 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 rounded-xl px-4 py-3">
                Your bag contains items from {groupedBySeller.length} sellers. Checkout creates a
                separate trackable order per seller.
              </p>
            )}

            {groupedBySeller.map(([sellerId, group]) => {
              const groupHasTryOn = group.items.some((i) => Boolean(i.tryOnOnDelivery));
              return (
                <div
                  key={sellerId}
                  className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 overflow-hidden"
                >
                  <div className="px-4 py-3 bg-[#F7F7F5] dark:bg-zinc-800/70 border-b border-stone-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-zinc-900 dark:text-white inline-flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                        {group.sellerShopName}
                      </span>
                      {groupHasTryOn && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                          <Truck className="w-3 h-3 shrink-0" />
                          <span>{t.tryOnDeliveryTag}</span>
                        </span>
                      )}
                    </div>
                    <span className="font-semibold text-zinc-700 dark:text-zinc-200 tabular-nums">
                      Subtotal: {formatPKR(group.subtotal)}
                    </span>
                  </div>

                  <div className="divide-y divide-stone-100 dark:divide-zinc-800">
                    {group.items.map((item) => {
                      const unitPrice = getDiscountedPrice(item.product.price, item.product.discount);
                      const isTryOnSelected = Boolean(item.tryOnOnDelivery);
                      const canToggleTryOn = item.product.tryOnDelivery !== false;
                      const rowKey = `${item.product.id}-${item.selectedSize || ''}-${item.selectedColor || ''}-${isTryOnSelected ? '1' : '0'}`;
                      return (
                        <div key={rowKey} className="p-3.5 sm:p-4 flex items-start sm:items-center gap-3.5">
                          <ProductImage
                            src={(Array.isArray(item.product.images) ? item.product.images[0] : '') || ''}
                            alt={item.product.title || 'Product'}
                            category={item.product.categoryName || 'General'}
                            className="w-20 h-20 rounded-xl object-cover border border-stone-100 dark:border-zinc-800 bg-[#F1F2EE] shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm text-zinc-900 dark:text-white line-clamp-2">
                              {item.product.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                              <span>{formatPKR(unitPrice)} each</span>
                              {item.selectedSize && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 font-semibold text-zinc-700 dark:text-zinc-300">
                                  {item.selectedSize}
                                </span>
                              )}
                              {item.selectedColor && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 font-medium text-zinc-700 dark:text-zinc-300">
                                  {item.selectedColor}
                                </span>
                              )}
                            </div>

                            {(isTryOnSelected || canToggleTryOn) && (
                              <div className="mt-2">
                                <button
                                  type="button"
                                  disabled={!canToggleTryOn}
                                  onClick={() =>
                                    onToggleTryOnDelivery(
                                      item.product.id,
                                      item.selectedSize,
                                      item.selectedColor,
                                      isTryOnSelected,
                                    )
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                                    isTryOnSelected
                                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                                      : 'bg-stone-50 dark:bg-zinc-800/70 border-stone-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:border-emerald-500'
                                  }`}
                                >
                                  <Truck className="w-3 h-3 shrink-0" />
                                  <span>
                                    {isTryOnSelected ? t.tryOnDeliveryTag : t.enableTryOnDelivery}
                                  </span>
                                </button>
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-3 mt-3">
                              <div className="inline-flex items-center border border-stone-200 dark:border-zinc-700 rounded-xl bg-[#F1F2EE] dark:bg-zinc-800">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateQty(
                                      item.product.id,
                                      -1,
                                      item.selectedSize,
                                      item.selectedColor,
                                      isTryOnSelected,
                                    )
                                  }
                                  aria-label="Decrease quantity"
                                  className="w-10 h-10 flex items-center justify-center text-zinc-700 dark:text-zinc-200 cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="px-2.5 text-xs font-bold tabular-nums dark:text-white">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  disabled={item.quantity >= item.product.stock}
                                  onClick={() =>
                                    onUpdateQty(
                                      item.product.id,
                                      1,
                                      item.selectedSize,
                                      item.selectedColor,
                                      isTryOnSelected,
                                    )
                                  }
                                  aria-label="Increase quantity"
                                  className="w-10 h-10 flex items-center justify-center text-zinc-700 dark:text-zinc-200 disabled:opacity-40 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="flex items-center gap-2">
                                <p className="font-bold text-sm text-zinc-900 dark:text-white tabular-nums">
                                  {formatPKR(unitPrice * item.quantity)}
                                </p>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRemoveItem(
                                      item.product.id,
                                      item.selectedSize,
                                      item.selectedColor,
                                      isTryOnSelected,
                                    )
                                  }
                                  aria-label={`Remove ${item.product.title}`}
                                  className="w-10 h-10 rounded-xl text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer inline-flex items-center justify-center"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleConfirmOrder}
            className="lg:col-span-5 bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-5 sm:p-6 space-y-4 lg:sticky lg:top-20"
          >
            <div className="pb-3 border-b border-stone-100 dark:border-zinc-800 flex items-baseline justify-between">
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                Checkout Summary
              </h2>
              <span className="text-xl font-bold text-zinc-900 dark:text-white tabular-nums">
                {formatPKR(grandTotal)}
              </span>
            </div>

            {tryOnItemCount > 0 && (
              <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                <Truck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <div>
                  <span className="font-bold">{t.tryOnDeliveryTag}:</span>{' '}
                  <span className="tabular-nums">
                    {tryOnItemCount} {tryOnItemCount === 1 ? 'item' : 'items'} tagged for doorstep fitting on delivery.
                  </span>
                </div>
              </div>
            )}

            {!isVerifiedBuyer ? (
              <div className="space-y-3 py-2">
                <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  Sign in as a Buyer to save your order and open WhatsApp confirmation. Your bag
                  stays saved!
                </p>
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="w-full min-h-[46px] py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  Sign In / Sign Up to Checkout
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-3 text-sm">
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Receiver name"
                      className="w-full h-11 px-3.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      Phone / WhatsApp
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="03XX-XXXXXXX"
                      className="w-full h-11 px-3.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      Delivery Address
                    </label>
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House, street, sector / block"
                      className="w-full h-11 px-3.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        City
                      </label>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        Payment
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                        className="w-full h-11 px-3 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
                      >
                        <option value="WhatsApp COD">Cash on Delivery</option>
                        <option value="Local Pickup">Local Pickup</option>
                      </select>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={placing}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-semibold shadow-sm cursor-pointer transition-colors"
                >
                  {placing
                    ? 'Saving Order...'
                    : `${t.confirmWhatsapp} (${settings.whatsappNumber})`}
                </button>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
