import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_COMMISSION,
  DEFAULT_STORE_NAME,
  DEFAULT_WHATSAPP,
  STUDIO_IMAGES,
  TRYON_ASSETS,
} from './types';

/**
 * Seeds default global settings, categories (Mobiles, Cloths, Airbuds, Fashion collections),
 * sample sellers, and curated apparel + electronics products with Virtual Try-On PNG assets.
 * Safe to run idempotently by an Admin (only writes docs that do not exist yet).
 */
export async function seedMarketplaceDefaults(): Promise<{ seededDocs: number }> {
  const settingsRef = doc(db, 'settings', 'global');
  let existingSettings;
  try {
    existingSettings = await getDoc(settingsRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/global');
  }

  const batch = writeBatch(db);
  let count = 0;

  if (!existingSettings.exists()) {
    batch.set(settingsRef, {
      id: 'global',
      defaultCommission: DEFAULT_COMMISSION,
      whatsappNumber: DEFAULT_WHATSAPP,
      storeName: DEFAULT_STORE_NAME,
      banners: [
        {
          id: 'banner-main',
          title: 'Modern Fashion & Local Crafts. Live Virtual Try-On.',
          subtitle:
            'Try hoodies, kurtas, denim jackets & dresses live on your camera before ordering. Instant WhatsApp 03494300060 checkout & Cash on Delivery.',
          image: STUDIO_IMAGES.clothsHoodie,
          ctaText: 'Try Virtual Fitting',
          categoryId: 'cat-cloths',
        },
        {
          id: 'banner-tech',
          title: 'Local Sellers. Instant WhatsApp Order Confirmation.',
          subtitle:
            'Shop PTA-approved Mobiles, Seasonal Fashion & ANC Airbuds from verified neighborhood merchants with 2% marketplace protection.',
          image: STUDIO_IMAGES.heroBanner,
          ctaText: 'Browse Mobiles',
          categoryId: 'cat-mobiles',
        },
      ],
      updatedAt: serverTimestamp(),
    });
    count += 1;
  }

  const categories = [
    {
      id: 'cat-cloths',
      name: 'Cloths',
      icon: 'Shirt',
      image: STUDIO_IMAGES.clothsHoodie,
      order: 1,
      active: true,
    },
    {
      id: 'cat-kurta',
      name: 'Kurta & Ethnic',
      icon: 'Shirt',
      image: STUDIO_IMAGES.clothsHoodie,
      order: 2,
      active: true,
    },
    {
      id: 'cat-jackets',
      name: 'Jackets & Hoodies',
      icon: 'Shirt',
      image: STUDIO_IMAGES.clothsDenim,
      order: 3,
      active: true,
    },
    {
      id: 'cat-jeans',
      name: 'Jeans & Bottoms',
      icon: 'ShoppingBag',
      image: STUDIO_IMAGES.clothsDenim,
      order: 4,
      active: true,
    },
    {
      id: 'cat-mobiles',
      name: 'Mobiles',
      icon: 'Smartphone',
      image: STUDIO_IMAGES.mobileFlagship,
      order: 5,
      active: true,
    },
    {
      id: 'cat-airbuds',
      name: 'Airbuds',
      icon: 'Headphones',
      image: STUDIO_IMAGES.airbudsPro,
      order: 6,
      active: true,
    },
  ];

  for (const cat of categories) {
    const catRef = doc(db, 'categories', cat.id);
    const snap = await getDoc(catRef);
    if (!snap.exists()) {
      batch.set(catRef, {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }
  }

  const sellers = [
    {
      uid: 'seller-karachi-loom',
      shopName: 'Clifton Loom & Denim',
      logo: STUDIO_IMAGES.clothsHoodie,
      description: 'Heavyweight fleece hoodies, raw selvedge denim jackets, kurtas & everyday essentials.',
      city: 'Karachi',
      approved: true,
      status: 'approved',
      balance: 0,
    },
    {
      uid: 'seller-hafeez-tech',
      shopName: 'Hafeez Mobile Hub',
      logo: STUDIO_IMAGES.mobileFlagship,
      description: 'PTA-approved flagship smartphones, boxed accessories, and 7-day local check warranty.',
      city: 'Lahore',
      approved: true,
      status: 'approved',
      balance: 0,
    },
    {
      uid: 'seller-lahore-atelier',
      shopName: 'Gulberg Cotton Atelier',
      logo: STUDIO_IMAGES.clothsDenim,
      description: 'Tailored Pakistani cotton kurtas, women lawn dresses & kids festive wear.',
      city: 'Lahore',
      approved: true,
      status: 'approved',
      balance: 0,
    },
    {
      uid: 'seller-pindi-sound',
      shopName: 'Capital Sound Studio',
      logo: STUDIO_IMAGES.airbudsPro,
      description: 'Wireless ANC earbuds, Hi-Res audio gear, and sealed retail packaging.',
      city: 'Rawalpindi',
      approved: false,
      status: 'pending',
      balance: 0,
    },
  ];

  for (const seller of sellers) {
    const sellerRef = doc(db, 'sellers', seller.uid);
    const snap = await getDoc(sellerRef);
    if (!snap.exists()) {
      batch.set(sellerRef, {
        ...seller,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }
  }

  const products = [
    {
      id: 'prod-heavyweight-hoodie',
      sellerId: 'seller-karachi-loom',
      sellerShopName: 'Clifton Loom & Denim',
      sellerCity: 'Karachi',
      title: '480GSM Heavyweight Cotton Hoodie',
      description:
        'Combed organic loopwheel fleece with double-lined hood, ribbed cuffs, and relaxed boxy tailoring built for winter layering.',
      price: 4800,
      discount: 15,
      stock: 26,
      images: [STUDIO_IMAGES.clothsHoodie],
      categoryId: 'cat-jackets',
      categoryName: 'Hoodies',
      subCategory: 'Hoodies',
      gender: 'unisex',
      ageGroup: 'adults',
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      colors: ['Forest', 'Obsidian', 'Cream'],
      brand: 'Clifton Loom',
      fabric: '480GSM Combed Fleece',
      rating: 4.9,
      reviewCount: 42,
      tryOnImage: TRYON_ASSETS.hoodie,
      tryOnType: 'upper',
      isTrending: true,
      status: 'approved',
      rejectReason: '',
    },
    {
      id: 'prod-selvedge-jacket',
      sellerId: 'seller-karachi-loom',
      sellerShopName: 'Clifton Loom & Denim',
      sellerCity: 'Karachi',
      title: 'Indigo Selvedge Trucker Jacket',
      description:
        '13.5oz washed indigo denim with brushed brass hardware, reinforced seams, and two deep interior utility pockets.',
      price: 7500,
      discount: 10,
      stock: 12,
      images: [STUDIO_IMAGES.clothsDenim],
      categoryId: 'cat-jackets',
      categoryName: 'Jackets',
      subCategory: 'Jackets',
      gender: 'men',
      ageGroup: 'adults',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Indigo', 'Obsidian', 'Charcoal'],
      brand: 'Clifton Loom',
      fabric: '13.5oz Raw Denim',
      rating: 4.8,
      reviewCount: 31,
      tryOnImage: TRYON_ASSETS.jacket,
      tryOnType: 'upper',
      isTrending: true,
      status: 'approved',
      rejectReason: '',
    },
    {
      id: 'prod-mandarin-kurta',
      sellerId: 'seller-lahore-atelier',
      sellerShopName: 'Gulberg Cotton Atelier',
      sellerCity: 'Lahore',
      title: 'Ivory Egyptian Cotton Kurta Pajama',
      description:
        'Breathable woven cotton kurta with clean Mandarin collar, hidden placket, and subtle emerald piping crafted for everyday & Jummah elegance.',
      price: 5400,
      discount: 20,
      stock: 32,
      images: [STUDIO_IMAGES.clothsHoodie],
      categoryId: 'cat-kurta',
      categoryName: 'Kurta & Ethnic',
      subCategory: 'Kurta/Shalwar Kameez',
      gender: 'men',
      ageGroup: 'adults',
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      colors: ['Ivory', 'Emerald', 'Navy'],
      brand: 'Gulberg Atelier',
      fabric: '100% Egyptian Cotton',
      rating: 4.9,
      reviewCount: 64,
      tryOnImage: TRYON_ASSETS.kurta,
      tryOnType: 'upper',
      isTrending: true,
      status: 'approved',
      rejectReason: '',
    },
    {
      id: 'prod-emerald-midi-dress',
      sellerId: 'seller-lahore-atelier',
      sellerShopName: 'Gulberg Cotton Atelier',
      sellerCity: 'Lahore',
      title: 'Emerald Woven A-Line Tunic Dress',
      description:
        'Tailored silhouette in soft breathable combed cotton with gold-thread neckline embroidery and airy side drape.',
      price: 6200,
      discount: 25,
      stock: 19,
      images: [STUDIO_IMAGES.clothsDenim],
      categoryId: 'cat-cloths',
      categoryName: 'Dresses',
      subCategory: 'Dresses',
      gender: 'women',
      ageGroup: 'adults',
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: ['Emerald', 'Rose', 'Ivory'],
      brand: 'Gulberg Atelier',
      fabric: 'Swiss Cotton Lawn',
      rating: 4.8,
      reviewCount: 28,
      tryOnImage: TRYON_ASSETS.dress,
      tryOnType: 'full',
      isTrending: true,
      status: 'approved',
      rejectReason: '',
    },
    {
      id: 'prod-essential-tee',
      sellerId: 'seller-karachi-loom',
      sellerShopName: 'Clifton Loom & Denim',
      sellerCity: 'Karachi',
      title: 'Supima Crewneck Essential T-Shirt',
      description:
        '240GSM combed Supima jersey with no-sag ribbed collar and tailored shoulder seam. Built for daily Pakistan heat.',
      price: 2200,
      discount: 12,
      stock: 48,
      images: [STUDIO_IMAGES.clothsHoodie],
      categoryId: 'cat-cloths',
      categoryName: 'T-shirts',
      subCategory: 'T-shirts',
      gender: 'unisex',
      ageGroup: 'teens',
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: ['Obsidian', 'White', 'Olive'],
      brand: 'Clifton Loom',
      fabric: '240GSM Supima Cotton',
      rating: 4.7,
      reviewCount: 53,
      tryOnImage: TRYON_ASSETS.tshirt,
      tryOnType: 'upper',
      isTrending: false,
      status: 'approved',
      rejectReason: '',
    },
    {
      id: 'prod-tapered-selvedge-jeans',
      sellerId: 'seller-karachi-loom',
      sellerShopName: 'Clifton Loom & Denim',
      sellerCity: 'Karachi',
      title: 'Slim Tapered Selvedge Stretch Jeans',
      description:
        'Comfort-stretch 12oz indigo denim with copper rivets, reinforced belt loops, and clean tapered ankle.',
      price: 4900,
      discount: 18,
      stock: 22,
      images: [STUDIO_IMAGES.clothsDenim],
      categoryId: 'cat-jeans',
      categoryName: 'Jeans & Bottoms',
      subCategory: 'Jeans',
      gender: 'men',
      ageGroup: 'adults',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Denim', 'Charcoal', 'Black'],
      brand: 'Clifton Loom',
      fabric: '98% Cotton 2% Elastane',
      rating: 4.6,
      reviewCount: 22,
      tryOnImage: TRYON_ASSETS.jeans,
      tryOnType: 'lower',
      isTrending: false,
      status: 'approved',
      rejectReason: '',
    },
    {
      id: 'prod-kids-varsity-hoodie',
      sellerId: 'seller-lahore-atelier',
      sellerShopName: 'Gulberg Cotton Atelier',
      sellerCity: 'Lahore',
      title: 'Junior Fleece Hoodie (Boys & Girls)',
      description:
        'Ultra-soft brushed cotton hoodie sized for active kids ages 6–14 with easy-wash fade-resistant dye.',
      price: 2950,
      discount: 15,
      stock: 30,
      images: [STUDIO_IMAGES.clothsHoodie],
      categoryId: 'cat-jackets',
      categoryName: 'Hoodies',
      subCategory: 'Hoodies',
      gender: 'boys',
      ageGroup: 'kids_6_9',
      sizes: ['4-5Y', '6-7Y', '8-9Y', '10-12Y'],
      colors: ['Forest', 'Sky', 'Maroon'],
      brand: 'Gulberg Junior',
      fabric: 'Brushed Cotton Fleece',
      rating: 4.9,
      reviewCount: 19,
      tryOnImage: TRYON_ASSETS.hoodie,
      tryOnType: 'upper',
      isTrending: true,
      status: 'approved',
      rejectReason: '',
    },
    {
      id: 'prod-girls-embroidered-frock',
      sellerId: 'seller-lahore-atelier',
      sellerShopName: 'Gulberg Cotton Atelier',
      sellerCity: 'Lahore',
      title: 'Girls Festive Cotton Flare Dress',
      description:
        'Lightweight hand-finished emerald cotton frock with pleated waist and comfortable back zip.',
      price: 3400,
      discount: 10,
      stock: 16,
      images: [STUDIO_IMAGES.clothsDenim],
      categoryId: 'cat-cloths',
      categoryName: 'Dresses',
      subCategory: 'Dresses',
      gender: 'girls',
      ageGroup: 'kids_6_9',
      sizes: ['2-3Y', '4-5Y', '6-7Y', '8-9Y'],
      colors: ['Emerald', 'Rose', 'Cream'],
      brand: 'Gulberg Junior',
      fabric: 'Pure Cotton Lawn',
      rating: 4.8,
      reviewCount: 15,
      tryOnImage: TRYON_ASSETS.dress,
      tryOnType: 'full',
      isTrending: false,
      status: 'approved',
      rejectReason: '',
    },
    {
      id: 'prod-titanium-x15',
      sellerId: 'seller-hafeez-tech',
      sellerShopName: 'Hafeez Mobile Hub',
      sellerCity: 'Lahore',
      title: 'Titanium X15 Pro 256GB (PTA Approved)',
      description:
        'Factory-sealed Titanium frame smartphone with 120Hz LTPO ProMotion display, triple 48MP optical system, and official local warranty.',
      price: 185000,
      discount: 0,
      stock: 8,
      images: [STUDIO_IMAGES.mobileFlagship, STUDIO_IMAGES.mobileOled],
      categoryId: 'cat-mobiles',
      categoryName: 'Mobiles',
      rating: 4.9,
      reviewCount: 37,
      tryOnImage: '',
      status: 'approved',
      rejectReason: '',
    },
    {
      id: 'prod-nova-oled-5g',
      sellerId: 'seller-hafeez-tech',
      sellerShopName: 'Hafeez Mobile Hub',
      sellerCity: 'Lahore',
      title: 'Nova OLED 5G 128GB Dual SIM',
      description:
        'Vibrant 6.7-inch AMOLED display, 67W fast charging adapter in box, 5000mAh all-day battery, and crisp stereo speakers.',
      price: 74500,
      discount: 8,
      stock: 14,
      images: [STUDIO_IMAGES.mobileOled],
      categoryId: 'cat-mobiles',
      categoryName: 'Mobiles',
      rating: 4.7,
      reviewCount: 24,
      tryOnImage: '',
      status: 'approved',
      rejectReason: '',
    },
    {
      id: 'prod-pulse-anc-buds',
      sellerId: 'seller-hafeez-tech',
      sellerShopName: 'Hafeez Mobile Hub',
      sellerCity: 'Lahore',
      title: 'Pulse ANC Airbuds Pro Gen-2',
      description:
        '42dB hybrid active noise cancellation, 36-hour wireless charging case, IPX5 sweat resistance, and low-latency gaming mode.',
      price: 6500,
      discount: 15,
      stock: 20,
      images: [STUDIO_IMAGES.airbudsPro],
      categoryId: 'cat-airbuds',
      categoryName: 'Airbuds',
      rating: 4.8,
      reviewCount: 41,
      tryOnImage: '',
      status: 'approved',
      rejectReason: '',
    },
    {
      id: 'prod-capital-studio-buds',
      sellerId: 'seller-pindi-sound',
      sellerShopName: 'Capital Sound Studio',
      sellerCity: 'Rawalpindi',
      title: 'Studio Buds Lite Bluetooth 5.3',
      description:
        'Pending admin moderation: dual-mic ENC call clarity, USB-C rapid charge, and matte pocket charging case.',
      price: 4900,
      discount: 0,
      stock: 18,
      images: [STUDIO_IMAGES.airbudsPro],
      categoryId: 'cat-airbuds',
      categoryName: 'Airbuds',
      rating: 4.5,
      reviewCount: 8,
      tryOnImage: '',
      status: 'pending',
      rejectReason: '',
    },
  ];

  for (const prod of products) {
    const prodRef = doc(db, 'products', prod.id);
    const snap = await getDoc(prodRef);
    if (!snap.exists()) {
      batch.set(prodRef, {
        ...prod,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }
  }

  if (count > 0) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'seed_marketplace_defaults');
    }
  }

  return { seededDocs: count };
}
