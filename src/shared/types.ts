import type { Timestamp } from 'firebase/firestore';

export type PortalKey = 'gateway' | 'store' | 'seller' | 'admin';

export type UserRole = 'buyer' | 'seller' | 'admin';
export type UserAccountStatus = 'active' | 'pending' | 'blocked';

export type SellerStatus = 'pending' | 'approved' | 'blocked';
export type ProductStatus = 'pending' | 'approved' | 'rejected';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Packed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'WhatsApp COD' | 'Local Pickup';
export type ComplaintStatus = 'open' | 'in_progress' | 'resolved';
export type PayoutStatus = 'requested' | 'paid';

export type FashionGender = 'men' | 'women' | 'boys' | 'girls' | 'unisex';
export type FashionAgeGroup = 'kids_2_5' | 'kids_6_9' | 'kids_10_14' | 'teens' | 'adults';
export type TryOnType = 'upper' | 'lower' | 'full';

export type CategoryIconName =
  | 'Smartphone'
  | 'Shirt'
  | 'Headphones'
  | 'Laptop'
  | 'Watch'
  | 'ShoppingBag'
  | 'Package';

export interface UserProfile {
  uid: string;
  role: UserRole;
  name: string;
  email: string;
  phone: string;
  status: UserAccountStatus;
  createdAt?: Timestamp | Date | string;
}

export interface SellerProfile {
  uid: string;
  shopName: string;
  logo: string;
  description: string;
  city: string;
  approved: boolean;
  status: SellerStatus;
  commissionRate?: number;
  balance: number;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface CategoryDoc {
  id: string;
  name: string;
  icon: string;
  image: string;
  order: number;
  active: boolean;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface ProductDoc {
  id: string;
  sellerId: string;
  sellerShopName: string;
  sellerCity: string;
  title: string;
  description: string;
  price: number;
  stock: number;
  images: string[];
  categoryId: string;
  categoryName: string;
  status: ProductStatus;
  rejectReason: string;
  // Fashion & Virtual Try-On optional fields (backward-compatible)
  discount?: number;
  gender?: FashionGender;
  ageGroup?: FashionAgeGroup;
  subCategory?: string;
  sizes?: string[];
  colors?: string[];
  brand?: string;
  fabric?: string;
  rating?: number;
  reviewCount?: number;
  tryOnImage?: string;
  tryOnType?: TryOnType;
  isTrending?: boolean;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface OrderItem {
  productId: string;
  title: string;
  image: string;
  categoryName: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  selectedSize?: string;
  selectedColor?: string;
}

export interface TrackingEvent {
  status: OrderStatus;
  timestamp: string;
  note: string;
}

export interface OrderDoc {
  id: string;
  trackingCode: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerShopName: string;
  items: OrderItem[];
  total: number;
  commissionRate: number;
  commissionAmount: number;
  sellerEarning: number;
  status: OrderStatus;
  tracking: TrackingEvent[];
  address: string;
  city: string;
  phone: string;
  paymentMethod: PaymentMethod;
  whatsappConfirmed: boolean;
  commissionSettled?: boolean;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface ComplaintReply {
  id: string;
  authorRole: UserRole;
  authorName: string;
  message: string;
  timestamp: string;
}

export interface ComplaintDoc {
  id: string;
  orderId: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerShopName: string;
  message: string;
  status: ComplaintStatus;
  assignedToSeller: boolean;
  replies: ComplaintReply[];
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface PayoutDoc {
  id: string;
  sellerId: string;
  sellerShopName: string;
  amount: number;
  status: PayoutStatus;
  accountNote: string;
  requestedAt?: Timestamp | Date | string;
  paidAt?: Timestamp | Date | string;
}

export interface BannerItem {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  ctaText: string;
  categoryId?: string;
}

export interface GlobalSettingsDoc {
  id: 'global';
  defaultCommission: number;
  whatsappNumber: string;
  storeName: string;
  banners: BannerItem[];
  updatedAt?: Timestamp | Date | string;
}

export interface CartItem {
  product: ProductDoc;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
}

export interface BuyerPreferences {
  gender: FashionGender | '';
  ageGroup: FashionAgeGroup | '';
  preferredSize: string;
  autoFilterEnabled: boolean;
}

export interface ProductReview {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  comment: string;
  sizeFit?: 'Runs Small' | 'True to Size' | 'Runs Large';
  createdAt: string;
}

export type AnalyticsEventName =
  | 'search'
  | 'filter_used'
  | 'try_on_opened'
  | 'try_on_captured'
  | 'add_to_cart';

export interface AnalyticsEventRecord {
  name: AnalyticsEventName;
  payload: Record<string, string | number | boolean>;
  timestamp: string;
}

export const ADMIN_EMAIL = 'sultanawaischeema@gmail.com';
export const DEFAULT_WHATSAPP = '03494300060';
export const DEFAULT_COMMISSION = 0.02;
export const DEFAULT_STORE_NAME = 'BazaarLink';

export const STUDIO_IMAGES = {
  heroBanner: '/src/assets/images/hero_local_marketplace_1795845266810.jpg',
  mobileFlagship: '/src/assets/images/product_mobile_flagship_1795845267027.jpg',
  mobileOled: '/src/assets/images/product_mobile_oled_1795845267469.jpg',
  clothsHoodie: '/src/assets/images/product_cloths_hoodie_1795845266696.jpg',
  clothsDenim: '/src/assets/images/product_cloths_denim_1795845266897.jpg',
  airbudsPro: '/src/assets/images/product_airbuds_pro_1795845266356.jpg',
} as const;

export const TRYON_ASSETS = {
  hoodie: '/tryon/hoodie.png',
  jacket: '/tryon/jacket.png',
  kurta: '/tryon/kurta.png',
  tshirt: '/tryon/tshirt.png',
  jeans: '/tryon/jeans.png',
  dress: '/tryon/dress.png',
} as const;

export const FASHION_SIZES_ADULT = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
export const FASHION_SIZES_KIDS = ['2-3Y', '4-5Y', '6-7Y', '8-9Y', '10-12Y', '13-14Y'] as const;
export const FASHION_SUBCATEGORIES = [
  'Shirts',
  'T-shirts',
  'Kurta/Shalwar Kameez',
  'Jeans',
  'Jackets',
  'Hoodies',
  'Dresses',
] as const;

export const DEFAULT_GLOBAL_SETTINGS: GlobalSettingsDoc = {
  id: 'global',
  defaultCommission: DEFAULT_COMMISSION,
  whatsappNumber: DEFAULT_WHATSAPP,
  storeName: DEFAULT_STORE_NAME,
  banners: [
    {
      id: 'banner-main',
      title: 'Modern Fashion & Local Crafts. Live Virtual Try-On.',
      subtitle:
        'Try hoodies, kurtas, denim jackets & dresses on your camera before ordering. Instant WhatsApp 03494300060 checkout & Cash on Delivery.',
      image: STUDIO_IMAGES.clothsHoodie,
      ctaText: 'Try Virtual Fitting',
      categoryId: 'cat-cloths',
    },
    {
      id: 'banner-tech',
      title: 'Verified Neighborhood Sellers Across Pakistan.',
      subtitle:
        'Shop seasonal apparel, PTA-approved smartphones & ANC audio with 2% marketplace protection and live order tracking.',
      image: STUDIO_IMAGES.heroBanner,
      ctaText: 'Explore Catalog',
    },
  ],
};
