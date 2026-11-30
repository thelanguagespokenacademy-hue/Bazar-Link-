import type { Timestamp } from 'firebase/firestore';
import type { OrderItem, TimestampLike } from './utils-types';
import {
  DEFAULT_COMMISSION,
  DEFAULT_WHATSAPP,
  TRYON_ASSETS,
  type FashionAgeGroup,
  type FashionGender,
  type ProductDoc,
  type ProductStatus,
  type SellerProfile,
  type SellerStatus,
  type TryOnType,
} from './types';

export function formatPKR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${safe.toLocaleString('en-PK')}`;
}

export function formatPercent(rate: number): string {
  const safe = Number.isFinite(rate) ? rate * 100 : 2;
  return `${Number(safe.toFixed(2))}%`;
}

export function getDiscountedPrice(price: number, discount?: number): number {
  const safePrice = Math.max(0, Number.isFinite(price) ? price : 0);
  const safeDiscount = Math.min(90, Math.max(0, Number.isFinite(discount ?? 0) ? (discount ?? 0) : 0));
  if (safeDiscount <= 0) return Math.round(safePrice);
  return Math.max(1, Math.round(safePrice * (1 - safeDiscount / 100)));
}

export function calculateCommissionSplit(total: number, rate: number = DEFAULT_COMMISSION) {
  const safeTotal = Math.max(0, Math.round(Number.isFinite(total) ? total : 0));
  const safeRate = Math.min(0.5, Math.max(0, Number.isFinite(rate) ? rate : DEFAULT_COMMISSION));
  const commissionAmount = Math.round(safeTotal * safeRate);
  const sellerEarning = Math.max(0, safeTotal - commissionAmount);
  return {
    total: safeTotal,
    commissionRate: safeRate,
    commissionAmount,
    sellerEarning,
  };
}

export function toIntlWhatsapp(raw: string = DEFAULT_WHATSAPP): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '923494300060';
  if (digits.startsWith('0')) return `92${digits.slice(1)}`;
  if (digits.startsWith('92')) return digits;
  return digits;
}

export function resolveDate(value: TimestampLike): Date {
  if (!value) return new Date(0);
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
  }
  if (typeof value === 'object' && typeof value.toDate === 'function') {
    return value.toDate();
  }
  if (typeof value === 'object' && typeof value.seconds === 'number') {
    return new Date(value.seconds * 1000);
  }
  return new Date(0);
}

export function formatDateTime(value: TimestampLike): string {
  const d = resolveDate(value);
  if (d.getTime() === 0) return 'Just now';
  return d.toLocaleString('en-PK', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(value: TimestampLike): string {
  const d = resolveDate(value);
  if (d.getTime() === 0) return '—';
  return d.toLocaleDateString('en-PK', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function generateOrderId(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ORD-${stamp}${rand}`;
}

export function generateTrackingCode(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `TRK-${digits}`;
}

export function generateSafeId(prefix: string): string {
  const stamp = Date.now().toString(36).slice(-5);
  const rand = Math.random().toString(36).substring(2, 6);
  return `${prefix}-${stamp}${rand}`;
}

export const COLOR_HEX_MAP: Record<string, string> = {
  Black: '#18181B',
  Obsidian: '#111315',
  Charcoal: '#374151',
  White: '#F9FAFB',
  Ivory: '#F4F1EA',
  Cream: '#EDE8DC',
  Emerald: '#047857',
  Forest: '#064E3B',
  Olive: '#556B2F',
  Indigo: '#312E81',
  Navy: '#1E3A5F',
  Denim: '#2B4C7E',
  Sky: '#38BDF8',
  Beige: '#D6C7B2',
  Khaki: '#A89B7A',
  Maroon: '#7F1D1D',
  Crimson: '#DC2626',
  Rose: '#E11D48',
  Mustard: '#CA8A04',
  Grey: '#9CA3AF',
};

export function getColorHex(colorName: string): string {
  const found = Object.entries(COLOR_HEX_MAP).find(
    ([k]) => k.toLowerCase() === colorName.trim().toLowerCase(),
  );
  return found ? found[1] : '#71717A';
}

function inferFashionDefaults(title: string, categoryName: string, description: string) {
  const text = `${title} ${categoryName} ${description}`.toLowerCase();
  const isClothing =
    /cloth|hoodie|jacket|shirt|tee|t-shirt|kurta|kameez|shalwar|jeans|denim|dress|frock|abaya|trouser|pant|fashion|apparel|sweater|cardigan/.test(
      text,
    );

  if (!isClothing) {
    return {
      isClothing: false,
      subCategory: categoryName || 'General',
      tryOnImage: '',
      tryOnType: undefined as TryOnType | undefined,
      sizes: [] as string[],
      colors: [] as string[],
      gender: 'unisex' as FashionGender,
      ageGroup: 'adults' as FashionAgeGroup,
      fabric: '',
    };
  }

  let subCategory = 'Shirts';
  let tryOnImage: string = TRYON_ASSETS.tshirt;
  let tryOnType: TryOnType = 'upper';

  if (text.includes('hoodie') || text.includes('fleece') || text.includes('sweatshirt')) {
    subCategory = 'Hoodies';
    tryOnImage = TRYON_ASSETS.hoodie;
    tryOnType = 'upper';
  } else if (text.includes('jacket') || text.includes('trucker') || text.includes('coat')) {
    subCategory = 'Jackets';
    tryOnImage = TRYON_ASSETS.jacket;
    tryOnType = 'upper';
  } else if (text.includes('kurta') || text.includes('kameez') || text.includes('shalwar')) {
    subCategory = 'Kurta/Shalwar Kameez';
    tryOnImage = TRYON_ASSETS.kurta;
    tryOnType = 'upper';
  } else if (text.includes('jean') || text.includes('trouser') || text.includes('chino')) {
    subCategory = 'Jeans';
    tryOnImage = TRYON_ASSETS.jeans;
    tryOnType = 'lower';
  } else if (text.includes('dress') || text.includes('frock') || text.includes('abaya') || text.includes('lawn')) {
    subCategory = 'Dresses';
    tryOnImage = TRYON_ASSETS.dress;
    tryOnType = 'full';
  } else if (text.includes('t-shirt') || text.includes('tee')) {
    subCategory = 'T-shirts';
    tryOnImage = TRYON_ASSETS.tshirt;
    tryOnType = 'upper';
  }

  let gender: FashionGender = 'unisex';
  if (/\bwomen|woman|ladies|lawn|dress|abaya|frock|kurtis?\b/.test(text)) gender = 'women';
  else if (/\bgirls?\b/.test(text)) gender = 'girls';
  else if (/\bboys?\b/.test(text)) gender = 'boys';
  else if (/\bmen|mens|man\b/.test(text)) gender = 'men';

  let ageGroup: FashionAgeGroup = 'adults';
  if (/2-5|toddler/.test(text)) ageGroup = 'kids_2_5';
  else if (/6-9|kids/.test(text)) ageGroup = 'kids_6_9';
  else if (/10-14|junior/.test(text)) ageGroup = 'kids_10_14';
  else if (/teen/.test(text)) ageGroup = 'teens';

  const isKids = ageGroup.startsWith('kids_');
  const sizes = isKids ? ['4-5Y', '6-7Y', '8-9Y', '10-12Y'] : ['S', 'M', 'L', 'XL'];
  const colors =
    subCategory === 'Jackets' || subCategory === 'Jeans'
      ? ['Indigo', 'Obsidian', 'Charcoal']
      : subCategory === 'Kurta/Shalwar Kameez'
        ? ['Ivory', 'Emerald', 'Navy']
        : subCategory === 'Dresses'
          ? ['Emerald', 'Rose', 'Ivory']
          : ['Forest', 'Obsidian', 'Cream'];

  const fabric =
    subCategory === 'Jackets' || subCategory === 'Jeans'
      ? '13.5oz Cotton Denim'
      : subCategory === 'Hoodies'
        ? '480GSM Combed Fleece'
        : subCategory === 'Kurta/Shalwar Kameez' || subCategory === 'Dresses'
          ? 'Pure Cotton Lawn'
          : '100% Supima Cotton';

  return {
    isClothing: true,
    subCategory,
    tryOnImage,
    tryOnType,
    sizes,
    colors,
    gender,
    ageGroup,
    fabric,
  };
}

export function normalizeProductDoc(
  docId: string,
  raw: Record<string, unknown> | undefined | null,
): ProductDoc {
  const data = raw ?? {};
  const rawImages = Array.isArray(data.images)
    ? data.images.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : typeof data.image === 'string' && data.image.trim().length > 0
      ? [data.image.trim()]
      : [];

  const rawStatus = data.status;
  const status: ProductStatus =
    rawStatus === 'approved' || rawStatus === 'rejected' || rawStatus === 'pending'
      ? rawStatus
      : 'pending';

  const numericPrice = Number(data.price);
  const numericStock = Number(data.stock);

  const rawTitle =
    typeof data.title === 'string' && data.title.trim()
      ? data.title
      : typeof data.name === 'string' && data.name.trim()
        ? data.name
        : 'Untitled Product';
  const rawDesc = typeof data.description === 'string' ? data.description : '';
  const rawCatName =
    typeof data.categoryName === 'string' && data.categoryName.trim()
      ? data.categoryName
      : 'General';

  const inferred = inferFashionDefaults(rawTitle, rawCatName, rawDesc);

  const rawDiscount = Number(data.discount);
  const discount =
    Number.isFinite(rawDiscount) && rawDiscount > 0 ? Math.min(90, Math.round(rawDiscount)) : 0;

  const rawRating = Number(data.rating);
  const rating =
    Number.isFinite(rawRating) && rawRating > 0 && rawRating <= 5
      ? Number(rawRating.toFixed(1))
      : inferred.isClothing
        ? 4.8
        : 4.7;

  const rawReviewCount = Number(data.reviewCount);
  const reviewCount =
    Number.isFinite(rawReviewCount) && rawReviewCount >= 0
      ? Math.round(rawReviewCount)
      : 14;

  const validGenders: FashionGender[] = ['men', 'women', 'boys', 'girls', 'unisex'];
  const gender = validGenders.includes(data.gender as FashionGender)
    ? (data.gender as FashionGender)
    : inferred.gender;

  const validAgeGroups: FashionAgeGroup[] = [
    'kids_2_5',
    'kids_6_9',
    'kids_10_14',
    'teens',
    'adults',
  ];
  const ageGroup = validAgeGroups.includes(data.ageGroup as FashionAgeGroup)
    ? (data.ageGroup as FashionAgeGroup)
    : inferred.ageGroup;

  const sizes = Array.isArray(data.sizes)
    ? data.sizes.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    : inferred.sizes;

  const colors = Array.isArray(data.colors)
    ? data.colors.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
    : inferred.colors;

  const hasExplicitTryOn = typeof data.tryOnImage === 'string';
  const tryOnImage = hasExplicitTryOn ? (data.tryOnImage as string) : inferred.tryOnImage;

  const validTryOnTypes: TryOnType[] = ['upper', 'lower', 'full'];
  const tryOnType = validTryOnTypes.includes(data.tryOnType as TryOnType)
    ? (data.tryOnType as TryOnType)
    : inferred.tryOnType;

  return {
    id: typeof data.id === 'string' && data.id.trim() ? data.id : docId,
    sellerId: typeof data.sellerId === 'string' ? data.sellerId : '',
    sellerShopName:
      typeof data.sellerShopName === 'string' && data.sellerShopName.trim()
        ? data.sellerShopName
        : 'Local Seller',
    sellerCity: typeof data.sellerCity === 'string' ? data.sellerCity : '',
    title: rawTitle,
    description: rawDesc,
    price: Number.isFinite(numericPrice) ? numericPrice : 0,
    stock: Number.isFinite(numericStock) ? Math.max(0, numericStock) : 0,
    images: rawImages,
    categoryId: typeof data.categoryId === 'string' ? data.categoryId : '',
    categoryName: rawCatName,
    status,
    rejectReason: typeof data.rejectReason === 'string' ? data.rejectReason : '',
    discount,
    gender,
    ageGroup,
    subCategory:
      typeof data.subCategory === 'string' && data.subCategory.trim()
        ? data.subCategory
        : inferred.subCategory,
    sizes,
    colors,
    brand:
      typeof data.brand === 'string' && data.brand.trim()
        ? data.brand
        : typeof data.sellerShopName === 'string' && data.sellerShopName.trim()
          ? data.sellerShopName
          : 'BazaarLink Studio',
    fabric:
      typeof data.fabric === 'string' && data.fabric.trim() ? data.fabric : inferred.fabric,
    rating,
    reviewCount,
    tryOnImage,
    tryOnType,
    isTrending: Boolean(data.isTrending),
    createdAt: data.createdAt as Timestamp | Date | string | undefined,
    updatedAt: data.updatedAt as Timestamp | Date | string | undefined,
  };
}

export function normalizeSellerDoc(
  docId: string,
  raw: Record<string, unknown> | undefined | null,
): SellerProfile {
  const data = raw ?? {};
  const rawStatus = data.status;
  const approved = Boolean(data.approved);
  const status: SellerStatus =
    rawStatus === 'approved' || rawStatus === 'blocked' || rawStatus === 'pending'
      ? rawStatus
      : approved
        ? 'approved'
        : 'pending';
  const numericBalance = Number(data.balance);
  const numericRate =
    typeof data.commissionRate === 'number' && Number.isFinite(data.commissionRate)
      ? data.commissionRate
      : undefined;

  return {
    uid: typeof data.uid === 'string' && data.uid.trim() ? data.uid : docId,
    shopName:
      typeof data.shopName === 'string' && data.shopName.trim()
        ? data.shopName
        : 'Seller Shop',
    logo: typeof data.logo === 'string' ? data.logo : '',
    description: typeof data.description === 'string' ? data.description : '',
    city: typeof data.city === 'string' ? data.city : '',
    approved,
    status,
    commissionRate: numericRate,
    balance: Number.isFinite(numericBalance) ? numericBalance : 0,
    createdAt: data.createdAt as Timestamp | Date | string | undefined,
    updatedAt: data.updatedAt as Timestamp | Date | string | undefined,
  };
}

export function formatFirestoreActionError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'Permission denied or missing required fields. Please check the form details and your Admin claim.';
  }
  return raw || 'Unable to complete this database action.';
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

/**
 * Typo-tolerant search score for storefront search & live suggestions.
 * Returns 0 when unrelated; higher values indicate stronger match.
 */
export function fuzzyMatchScore(queryText: string, fields: string[]): number {
  const q = queryText.trim().toLowerCase();
  if (!q) return 1;
  const haystack = fields.join(' ').toLowerCase();
  if (haystack.includes(q)) {
    return fields[0]?.toLowerCase().includes(q) ? 100 : 75;
  }

  const queryTokens = q.split(/\s+/).filter((t) => t.length >= 2);
  if (queryTokens.length === 0) return 0;

  const words = haystack.split(/[^a-z0-9]+/).filter((w) => w.length >= 2);
  let totalScore = 0;
  let matchedTokens = 0;

  for (const qt of queryTokens) {
    let best = 0;
    for (const w of words) {
      if (w.startsWith(qt)) {
        best = Math.max(best, 55);
      } else if (w.includes(qt)) {
        best = Math.max(best, 40);
      } else if (Math.abs(w.length - qt.length) <= 2) {
        const dist = levenshtein(qt, w);
        const maxAllowed = qt.length <= 4 ? 1 : 2;
        if (dist <= maxAllowed) {
          best = Math.max(best, dist === 1 ? 30 : 18);
        }
      }
    }
    if (best > 0) {
      matchedTokens += 1;
      totalScore += best;
    }
  }

  return matchedTokens === queryTokens.length
    ? totalScore
    : matchedTokens > 0
      ? Math.round(totalScore * 0.5)
      : 0;
}

export function buildWhatsAppOrderUrl(params: {
  whatsappNumber?: string;
  orderId: string;
  trackingCode: string;
  buyerName: string;
  phone: string;
  address: string;
  city: string;
  sellerShopName: string;
  items: Pick<OrderItem, 'title' | 'qty' | 'lineTotal' | 'selectedSize' | 'selectedColor'>[];
  total: number;
  commissionRate?: number;
  commissionAmount?: number;
}): string {
  const intl = toIntlWhatsapp(params.whatsappNumber || DEFAULT_WHATSAPP);
  const itemLines = params.items
    .map((item, idx) => {
      const variant = [item.selectedSize, item.selectedColor].filter(Boolean).join('/');
      const variantLabel = variant ? ` (${variant})` : '';
      return `${idx + 1}. ${item.title}${variantLabel} x${item.qty} — ${formatPKR(item.lineTotal)}`;
    })
    .join('\n');

  const lines = [
    `*NEW MARKETPLACE ORDER — ${params.orderId}*`,
    `Tracking Code: ${params.trackingCode}`,
    `Seller Shop: ${params.sellerShopName}`,
    '',
    '*Items:*',
    itemLines,
    '',
    `Order Total: ${formatPKR(params.total)}`,
  ];

  if (params.commissionAmount && params.commissionAmount > 0 && params.commissionRate !== undefined) {
    lines.push(
      `Platform Fee (${formatPercent(params.commissionRate)}): ${formatPKR(params.commissionAmount)}`,
    );
  }

  lines.push(
    '',
    '*Buyer Details:*',
    `Name: ${params.buyerName}`,
    `Phone: ${params.phone}`,
    `Address: ${params.address}, ${params.city}`,
    '',
    'Please reply CONFIRM to lock & dispatch this order.',
  );

  return `https://wa.me/${intl}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildWhatsAppComplaintUrl(params: {
  whatsappNumber?: string;
  complaintId: string;
  orderId: string;
  buyerName: string;
  message: string;
}): string {
  const intl = toIntlWhatsapp(params.whatsappNumber || DEFAULT_WHATSAPP);
  const text = [
    `*COMPLAINT TICKET — ${params.complaintId}*`,
    `Order ID: ${params.orderId}`,
    `Buyer: ${params.buyerName}`,
    '',
    `Issue: ${params.message}`,
  ].join('\n');

  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}
