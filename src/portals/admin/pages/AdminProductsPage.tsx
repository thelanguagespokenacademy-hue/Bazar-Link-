import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  MapPin,
  Plus,
  Search,
  Store,
  Trash2,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../../../shared/firebase';
import {
  FASHION_SIZES_ADULT,
  FASHION_SIZES_KIDS,
  FASHION_SUBCATEGORIES,
  STUDIO_IMAGES,
  type CategoryDoc,
  type FashionAgeGroup,
  type FashionGender,
  type ProductDoc,
  type ProductStatus,
  type SellerProfile,
} from '../../../shared/types';
import { formatFirestoreActionError, formatPKR, generateSafeId } from '../../../shared/utils';
import { ProductImage } from '../../../shared/components/ProductImage';
import { MultiImageInput } from '../../../shared/components/MultiImageInput';
import { TryOnDeliveryToggle } from '../../../shared/components/TryOnDeliveryToggle';

interface AdminProductsPageProps {
  products: ProductDoc[];
  categories: CategoryDoc[];
  sellers: SellerProfile[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const IMAGE_PRESETS = [
  { label: 'Mobile Flagship', url: STUDIO_IMAGES.mobileFlagship },
  { label: 'Mobile OLED', url: STUDIO_IMAGES.mobileOled },
  { label: 'Heavyweight Hoodie', url: STUDIO_IMAGES.clothsHoodie },
  { label: 'Selvedge Jacket', url: STUDIO_IMAGES.clothsDenim },
  { label: 'ANC Airbuds Pro', url: STUDIO_IMAGES.airbudsPro },
];

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{2,128}$/;

function resolveSafeCreatedAt(value: ProductDoc['createdAt']) {
  if (value instanceof Timestamp) return value;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return Timestamp.fromDate(value);
  }
  if (value && typeof value === 'object') {
    const obj = value as unknown as Record<string, unknown>;
    if (typeof obj.seconds === 'number' && typeof obj.nanoseconds === 'number') {
      return new Timestamp(obj.seconds, obj.nanoseconds);
    }
  }
  return serverTimestamp();
}

export function AdminProductsPage({
  products,
  categories,
  sellers,
  onNotify,
}: AdminProductsPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProductStatus>('all');
  const [detailProduct, setDetailProduct] = useState<ProductDoc | null>(null);
  const [detailImgIdx, setDetailImgIdx] = useState(0);
  const [rejectModalProduct, setRejectModalProduct] = useState<ProductDoc | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [editingProduct, setEditingProduct] = useState<ProductDoc | null>(null);
  const [creating, setCreating] = useState(false);

  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formDiscount, setFormDiscount] = useState('0');
  const [formStock, setFormStock] = useState('10');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formSellerId, setFormSellerId] = useState('');
  const [formImages, setFormImages] = useState<string[]>([STUDIO_IMAGES.mobileFlagship]);
  const [formStatus, setFormStatus] = useState<ProductStatus>('approved');
  const [formGender, setFormGender] = useState<FashionGender>('unisex');
  const [formAgeGroup, setFormAgeGroup] = useState<FashionAgeGroup>('adults');
  const [formSubCategory, setFormSubCategory] = useState('Shirts');
  const [formBrand, setFormBrand] = useState('');
  const [formFabric, setFormFabric] = useState('');
  const [formSizes, setFormSizes] = useState<string[]>(['S', 'M', 'L', 'XL']);
  const [formColorsText, setFormColorsText] = useState('');
  const [formTryOnDelivery, setFormTryOnDelivery] = useState(false);
  const [formIsTrending, setFormIsTrending] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const sortedProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...(products || [])]
      .sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return (a.title || '').localeCompare(b.title || '');
      })
      .filter((p) => {
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        if (!q) return true;
        return (
          (p.title || '').toLowerCase().includes(q) ||
          (p.sellerShopName || '').toLowerCase().includes(q) ||
          (p.categoryName || '').toLowerCase().includes(q)
        );
      });
  }, [products, search, statusFilter]);

  function openCreateModal() {
    const defaultCat = categories[0];
    const isClothingCat =
      (defaultCat?.name || '').toLowerCase().includes('cloth') ||
      defaultCat?.id === 'cat-cloths';
    setDetailProduct(null);
    setEditingProduct(null);
    setCreating(true);
    setFormTitle('');
    setFormDescription('');
    setFormPrice('');
    setFormDiscount('0');
    setFormStock('10');
    setFormCategoryId(defaultCat?.id || 'cat-mobiles');
    setFormSellerId(sellers[0]?.uid || 'seller-hafeez-tech');
    setFormImages([STUDIO_IMAGES.mobileFlagship]);
    setFormStatus('approved');
    setFormGender('unisex');
    setFormAgeGroup('adults');
    setFormSubCategory('Shirts');
    setFormBrand('');
    setFormFabric('');
    setFormSizes(['S', 'M', 'L', 'XL']);
    setFormColorsText('');
    setFormTryOnDelivery(isClothingCat);
    setFormIsTrending(false);
  }

  function openEditModal(product: ProductDoc) {
    setDetailProduct(null);
    setCreating(false);
    setEditingProduct(product);
    setFormTitle(product.title || '');
    setFormDescription(product.description || '');
    setFormPrice(String(product.price ?? 0));
    setFormDiscount(String(product.discount ?? 0));
    setFormStock(String(product.stock ?? 0));
    const matchedCat =
      categories.find((c) => c.id === product.categoryId) ||
      categories.find((c) => c.name.toLowerCase() === (product.categoryName || '').toLowerCase()) ||
      categories[0];
    setFormCategoryId(matchedCat?.id || (SAFE_ID_REGEX.test(product.categoryId || '') ? product.categoryId : 'cat-mobiles'));
    const matchedSeller = sellers.find((s) => s.uid === product.sellerId) || sellers[0];
    setFormSellerId(
      SAFE_ID_REGEX.test(product.sellerId || '')
        ? product.sellerId
        : matchedSeller?.uid || 'seller-hafeez-tech',
    );
    const images = Array.isArray(product.images)
      ? product.images.filter((u) => typeof u === 'string' && u.trim().length > 0)
      : [];
    setFormImages(images.length > 0 ? images : [STUDIO_IMAGES.mobileFlagship]);
    setFormStatus(product.status || 'pending');
    setFormGender(product.gender || 'unisex');
    setFormAgeGroup(product.ageGroup || 'adults');
    setFormSubCategory(product.subCategory || 'Shirts');
    setFormBrand(product.brand || '');
    setFormFabric(product.fabric || '');
    setFormSizes(Array.isArray(product.sizes) ? product.sizes : []);
    setFormColorsText(Array.isArray(product.colors) ? product.colors.join(', ') : '');
    setFormTryOnDelivery(Boolean(product.tryOnDelivery));
    setFormIsTrending(Boolean(product.isTrending));
  }

  function buildNormalizedWritePayload(
    product: ProductDoc,
    overrides: Partial<ProductDoc> & { status: ProductStatus; rejectReason: string },
  ) {
    const matchedCat =
      categories.find((c) => c.id === (overrides.categoryId || product.categoryId)) ||
      categories.find((c) => c.name.toLowerCase() === (product.categoryName || '').toLowerCase()) ||
      categories[0] || { id: 'cat-mobiles', name: 'Mobiles' };
    const matchedSeller = sellers.find((s) => s.uid === (overrides.sellerId || product.sellerId));

    const safeSellerId = SAFE_ID_REGEX.test(overrides.sellerId || product.sellerId || '')
      ? (overrides.sellerId || product.sellerId)
      : matchedSeller?.uid || sellers[0]?.uid || 'seller-hafeez-tech';
    const safeCategoryId = SAFE_ID_REGEX.test(matchedCat.id || '') ? matchedCat.id : 'cat-mobiles';

    const rawShopName = (
      overrides.sellerShopName ||
      matchedSeller?.shopName ||
      product.sellerShopName ||
      'Official Marketplace Seller'
    ).trim();
    const safeShopName = (rawShopName.length >= 2 ? rawShopName : 'Official Marketplace Seller').slice(0, 120);

    const rawCity = (overrides.sellerCity || matchedSeller?.city || product.sellerCity || 'Lahore').trim();
    const safeCity = (rawCity.length >= 2 ? rawCity : 'Lahore').slice(0, 80);

    const rawTitle = (overrides.title ?? product.title ?? 'Marketplace Product').trim();
    const safeTitle = (rawTitle.length >= 2 ? rawTitle : 'Marketplace Product').slice(0, 160);

    const rawDesc = (overrides.description ?? product.description ?? '').trim();
    const safeDesc = (rawDesc.length >= 4 ? rawDesc : `${safeTitle} — verified listing.`).slice(0, 1600);

    const rawCatName = (overrides.categoryName || matchedCat.name || product.categoryName || 'Mobiles').trim();
    const safeCatName = (rawCatName.length >= 2 ? rawCatName : 'Mobiles').slice(0, 80);

    const rawImages = overrides.images ?? (Array.isArray(product.images) ? product.images : []);
    const cleanImages = rawImages
      .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
      .slice(0, 8);
    if (cleanImages.length === 0) cleanImages.push(STUDIO_IMAGES.mobileFlagship);

    const safePrice = Math.min(10000000, Math.max(1, Number(overrides.price ?? product.price) || 1));
    const safeStock = Math.min(100000, Math.max(0, Math.round(Number(overrides.stock ?? product.stock) || 0)));

    const payload: Record<string, unknown> = {
      id: product.id,
      sellerId: safeSellerId,
      sellerShopName: safeShopName,
      sellerCity: safeCity,
      title: safeTitle,
      description: safeDesc,
      price: safePrice,
      stock: safeStock,
      images: cleanImages,
      categoryId: safeCategoryId,
      categoryName: safeCatName,
      status: overrides.status,
      rejectReason: (overrides.rejectReason || '').slice(0, 400),
      createdAt: resolveSafeCreatedAt(product.createdAt),
      updatedAt: serverTimestamp(),
    };

    const discount = Number(overrides.discount ?? product.discount ?? 0);
    if (Number.isFinite(discount) && discount >= 0 && discount <= 90) {
      payload.discount = Math.round(discount);
    }
    const gender = overrides.gender ?? product.gender;
    if (gender) payload.gender = gender;
    const ageGroup = overrides.ageGroup ?? product.ageGroup;
    if (ageGroup) payload.ageGroup = ageGroup;
    const subCategory = (overrides.subCategory ?? product.subCategory ?? '').trim();
    if (subCategory) payload.subCategory = subCategory.slice(0, 80);
    const brand = (overrides.brand ?? product.brand ?? '').trim();
    if (brand) payload.brand = brand.slice(0, 80);
    const fabric = (overrides.fabric ?? product.fabric ?? '').trim();
    if (fabric) payload.fabric = fabric.slice(0, 80);
    const sizes = overrides.sizes ?? product.sizes;
    if (Array.isArray(sizes) && sizes.length > 0) payload.sizes = sizes.slice(0, 16);
    const colors = overrides.colors ?? product.colors;
    if (Array.isArray(colors) && colors.length > 0) payload.colors = colors.slice(0, 16);
    const tryOnDelivery = overrides.tryOnDelivery ?? product.tryOnDelivery;
    if (typeof tryOnDelivery === 'boolean') {
      payload.tryOnDelivery = tryOnDelivery;
    }
    const isTrending = overrides.isTrending ?? product.isTrending;
    if (typeof isTrending === 'boolean') payload.isTrending = isTrending;

    return payload as unknown as ProductDoc & Record<string, unknown>;
  }

  async function handleApprove(product: ProductDoc) {
    setBusyId(product.id);
    try {
      const payload = buildNormalizedWritePayload(product, {
        status: 'approved',
        rejectReason: '',
      });
      await setDoc(doc(db, 'products', product.id), payload);
      onNotify('success', `${payload.title} approved and live in store.`);
      setDetailProduct((curr) =>
        curr?.id === product.id ? { ...curr, status: 'approved', rejectReason: '' } : curr,
      );
    } catch (error) {
      console.error('Approve product error:', error);
      onNotify('error', formatFirestoreActionError(error));
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmReject() {
    if (!rejectModalProduct) return;
    const reason = rejectReason.trim() || 'Does not meet marketplace catalog guidelines.';
    setBusyId(rejectModalProduct.id);
    try {
      const payload = buildNormalizedWritePayload(rejectModalProduct, {
        status: 'rejected',
        rejectReason: reason,
      });
      await setDoc(doc(db, 'products', rejectModalProduct.id), payload);
      onNotify('success', `${payload.title} rejected.`);
      setDetailProduct((curr) =>
        curr?.id === rejectModalProduct.id
          ? { ...curr, status: 'rejected', rejectReason: reason }
          : curr,
      );
      setRejectModalProduct(null);
      setRejectReason('');
    } catch (error) {
      console.error('Reject product error:', error);
      onNotify('error', formatFirestoreActionError(error));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveProduct() {
    const price = Number(formPrice);
    const stock = Number(formStock);
    if (
      formTitle.trim().length < 2 ||
      formDescription.trim().length < 4 ||
      Number.isNaN(price) ||
      price <= 0 ||
      price > 10000000
    ) {
      onNotify(
        'error',
        'Provide a title (min 2 chars), description (min 4 chars), and price between 1 and 10,000,000.',
      );
      return;
    }
    const category = categories.find((c) => c.id === formCategoryId) || {
      id: SAFE_ID_REGEX.test(formCategoryId) ? formCategoryId : 'cat-mobiles',
      name: 'Mobiles',
    };
    const seller = sellers.find((s) => s.uid === formSellerId);

    const id = editingProduct ? editingProduct.id : generateSafeId('prod');
    setBusyId(id);

    const cleanImages = formImages
      .map((u) => u.trim())
      .filter((u) => u.length > 0)
      .slice(0, 8);
    if (cleanImages.length === 0) {
      cleanImages.push(STUDIO_IMAGES.mobileFlagship);
    }

    const parsedColors = formColorsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 16);
    const parsedDiscount = Math.min(90, Math.max(0, Math.round(Number(formDiscount) || 0)));

    try {
      if (editingProduct) {
        const payload = buildNormalizedWritePayload(editingProduct, {
          sellerId: seller?.uid || (SAFE_ID_REGEX.test(formSellerId) ? formSellerId : editingProduct.sellerId),
          sellerShopName: seller?.shopName || editingProduct.sellerShopName,
          sellerCity: seller?.city || editingProduct.sellerCity,
          title: formTitle.trim(),
          description: formDescription.trim(),
          price,
          discount: parsedDiscount,
          stock: Math.max(0, Math.round(stock || 0)),
          images: cleanImages,
          categoryId: category.id,
          categoryName: category.name,
          gender: formGender,
          ageGroup: formAgeGroup,
          subCategory: formSubCategory.trim(),
          brand: formBrand.trim(),
          fabric: formFabric.trim(),
          sizes: formSizes,
          colors: parsedColors,
          tryOnDelivery: formTryOnDelivery,
          isTrending: formIsTrending,
          status: formStatus,
          rejectReason:
            formStatus === 'rejected' ? editingProduct.rejectReason || 'Rejected by admin' : '',
        });
        await setDoc(doc(db, 'products', editingProduct.id), payload);
        onNotify('success', 'Product updated.');
      } else {
        const createPayload: Record<string, unknown> = {
          id,
          sellerId: seller?.uid || 'seller-hafeez-tech',
          sellerShopName: seller?.shopName || 'Official Marketplace Seller',
          sellerCity: seller?.city || 'Lahore',
          title: formTitle.trim().slice(0, 160),
          description: formDescription.trim().slice(0, 1600),
          price,
          discount: parsedDiscount,
          stock: Math.min(100000, Math.max(0, Math.round(stock || 0))),
          images: cleanImages,
          categoryId: category.id,
          categoryName: category.name.slice(0, 80),
          gender: formGender,
          ageGroup: formAgeGroup,
          subCategory: formSubCategory.trim().slice(0, 80),
          tryOnDelivery: formTryOnDelivery,
          isTrending: formIsTrending,
          status: formStatus,
          rejectReason: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (formBrand.trim()) createPayload.brand = formBrand.trim().slice(0, 80);
        if (formFabric.trim()) createPayload.fabric = formFabric.trim().slice(0, 80);
        if (formSizes.length > 0) createPayload.sizes = formSizes.slice(0, 16);
        if (parsedColors.length > 0) createPayload.colors = parsedColors;
        await setDoc(doc(db, 'products', id), createPayload);
        onNotify('success', 'New product added to catalog.');
      }
      setCreating(false);
      setEditingProduct(null);
    } catch (error) {
      console.error('Save product error:', error);
      onNotify('error', formatFirestoreActionError(error));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(product: ProductDoc) {
    setBusyId(product.id);
    try {
      await deleteDoc(doc(db, 'products', product.id));
      onNotify('success', `${product.title || 'Product'} removed.`);
      setDetailProduct((curr) => (curr?.id === product.id ? null : curr));
    } catch (error) {
      console.error('Delete product error:', error);
      onNotify('error', formatFirestoreActionError(error));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Product Moderation</h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Click any product to view details, approve or reject listings, edit SKUs, or add featured items.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products, sellers, or categories..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
        <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl p-1">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                statusFilter === tab
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Catalog Table */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                <th className="py-3.5 px-4">Product</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Seller</th>
                <th className="py-3.5 px-4 text-right">Price</th>
                <th className="py-3.5 px-4 text-right">Stock</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80 text-sm">
              {sortedProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    No products found.
                  </td>
                </tr>
              ) : (
                sortedProducts.map((product) => {
                  const firstImg = Array.isArray(product.images) ? product.images[0] || '' : '';
                  return (
                    <tr key={product.id} className="hover:bg-zinc-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailImgIdx(0);
                            setDetailProduct(product);
                          }}
                          className="flex items-center gap-3 text-left group cursor-pointer"
                        >
                          <div className="relative shrink-0">
                            <ProductImage
                              src={firstImg}
                              alt={product.title || 'Product'}
                              category={product.categoryName || 'General'}
                              dark
                              className="w-11 h-11 rounded-lg object-cover border border-zinc-800"
                            />
                            {Array.isArray(product.images) && product.images.length > 1 && (
                              <span className="absolute -bottom-1 -right-1 px-1 rounded bg-indigo-600 text-[9px] font-semibold text-white">
                                +{product.images.length - 1}
                              </span>
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-white group-hover:text-indigo-300 transition-colors line-clamp-1">
                              {product.title}
                            </p>
                            {product.tryOnDelivery && (
                              <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-semibold">
                                <Truck className="w-3 h-3 shrink-0" />
                                <span>Try on Delivery Time</span>
                              </span>
                            )}
                            {product.status === 'rejected' && product.rejectReason && (
                              <p className="text-xs text-red-400 line-clamp-1">
                                Reason: {product.rejectReason}
                              </p>
                            )}
                          </div>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-zinc-300">{product.categoryName}</td>
                      <td className="py-3.5 px-4 text-zinc-400">{product.sellerShopName}</td>
                      <td className="py-3.5 px-4 text-right tabular-nums font-medium text-white">
                        {formatPKR(product.price)}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-zinc-300">
                        {product.stock}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium capitalize ${
                            product.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : product.status === 'rejected'
                                ? 'bg-red-500/15 text-red-300'
                                : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {product.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailImgIdx(0);
                              setDetailProduct(product);
                            }}
                            aria-label={`View ${product.title}`}
                            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {product.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={busyId === product.id}
                              onClick={() => handleApprove(product)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-xs font-medium cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                          )}
                          {product.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={busyId === product.id}
                              onClick={() => {
                                setRejectModalProduct(product);
                                setRejectReason(product.rejectReason || '');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 text-xs font-medium cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            aria-label={`Edit ${product.title}`}
                            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === product.id}
                            onClick={() => handleDelete(product)}
                            aria-label={`Delete ${product.title}`}
                            className="p-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/60 text-red-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Detail Modal */}
      {detailProduct && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-indigo-400">
                  {detailProduct.categoryName} · {detailProduct.status}
                </p>
                <h3 className="text-xl font-semibold text-white mt-1">{detailProduct.title}</h3>
                {detailProduct.tryOnDelivery && (
                  <span className="inline-flex items-center gap-1.5 mt-1.5 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                    <Truck className="w-3.5 h-3.5 shrink-0" />
                    <span>Try on Delivery Time</span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
              <div className="sm:col-span-5 space-y-2.5">
                {(() => {
                  const imgs =
                    Array.isArray(detailProduct.images) && detailProduct.images.length > 0
                      ? detailProduct.images
                      : [''];
                  const safeIdx = Math.min(detailImgIdx, imgs.length - 1);
                  return (
                    <>
                      <ProductImage
                        src={imgs[safeIdx] || ''}
                        alt={detailProduct.title}
                        category={detailProduct.categoryName}
                        dark
                        className="w-full h-56 rounded-xl object-cover border border-zinc-800"
                      />
                      {imgs.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto pb-1">
                          {imgs.map((src, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setDetailImgIdx(idx)}
                              className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                                idx === safeIdx
                                  ? 'border-indigo-500'
                                  : 'border-zinc-800 opacity-70 hover:opacity-100'
                              }`}
                            >
                              <ProductImage
                                src={src}
                                alt={`${detailProduct.title} ${idx + 1}`}
                                category={detailProduct.categoryName}
                                dark
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              <div className="sm:col-span-7 space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-zinc-950/80 border border-zinc-800 p-3">
                    <p className="text-xs text-zinc-500">Price</p>
                    <p className="text-lg font-semibold text-white tabular-nums mt-0.5">
                      {formatPKR(detailProduct.price)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-zinc-950/80 border border-zinc-800 p-3">
                    <p className="text-xs text-zinc-500">Available Stock</p>
                    <p className="text-lg font-semibold text-white tabular-nums mt-0.5">
                      {detailProduct.stock} units
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-zinc-950/80 border border-zinc-800 p-3 space-y-1.5">
                  <p className="text-xs text-zinc-400 flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-indigo-400" />
                    <span className="text-white font-medium">{detailProduct.sellerShopName}</span>
                  </p>
                  {detailProduct.sellerCity && (
                    <p className="text-xs text-zinc-400 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                      {detailProduct.sellerCity}
                    </p>
                  )}
                  <p className="text-[11px] font-mono text-zinc-500">SKU ID: {detailProduct.id}</p>
                </div>

                <div className="rounded-xl bg-zinc-950/80 border border-zinc-800 p-3">
                  <p className="text-xs text-zinc-500 mb-1">Description</p>
                  <p className="text-zinc-300 leading-relaxed whitespace-pre-line">
                    {detailProduct.description || 'No description provided.'}
                  </p>
                </div>

                {detailProduct.status === 'rejected' && detailProduct.rejectReason && (
                  <div className="rounded-xl bg-red-950/40 border border-red-900/60 p-3 text-xs text-red-300">
                    Rejection Reason: {detailProduct.rejectReason}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-zinc-800">
              {detailProduct.status !== 'approved' && (
                <button
                  type="button"
                  disabled={busyId === detailProduct.id}
                  onClick={() => handleApprove(detailProduct)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve Product
                </button>
              )}
              {detailProduct.status !== 'rejected' && (
                <button
                  type="button"
                  disabled={busyId === detailProduct.id}
                  onClick={() => {
                    const target = detailProduct;
                    setDetailProduct(null);
                    setRejectModalProduct(target);
                    setRejectReason(target.rejectReason || '');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 text-xs font-semibold cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  Reject
                </button>
              )}
              <button
                type="button"
                onClick={() => openEditModal(detailProduct)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                Edit Product
              </button>
              <button
                type="button"
                disabled={busyId === detailProduct.id}
                onClick={() => handleDelete(detailProduct)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-950/70 hover:bg-red-900/70 text-red-300 text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectModalProduct && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Reject Listing</h3>
              <button
                type="button"
                onClick={() => setRejectModalProduct(null)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400 mb-3">
              Provide a clear reason for rejecting <strong className="text-zinc-200">{rejectModalProduct.title}</strong>.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Blurred product photo or missing PTA status details..."
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500 mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalProduct(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {(creating || editingProduct) && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-white">
                {editingProduct ? 'Edit Product' : 'Add Catalog Product'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                  setEditingProduct(null);
                }}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Product Title</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Category</label>
                  <select
                    value={formCategoryId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setFormCategoryId(nextId);
                      if (creating && !editingProduct) {
                        const chosen = categories.find((c) => c.id === nextId);
                        const isClothingCat =
                          (chosen?.name || '').toLowerCase().includes('cloth') ||
                          nextId === 'cat-cloths';
                        setFormTryOnDelivery(isClothingCat);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-indigo-500"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Seller</label>
                  <select
                    value={formSellerId}
                    onChange={(e) => setFormSellerId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-indigo-500"
                  >
                    {sellers.map((s) => (
                      <option key={s.uid} value={s.uid}>
                        {s.shopName}
                      </option>
                    ))}
                    {formSellerId && !sellers.some((s) => s.uid === formSellerId) && (
                      <option value={formSellerId}>
                        {editingProduct?.sellerShopName || formSellerId}
                      </option>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Price (PKR)</label>
                  <input
                    type="number"
                    min="1"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Discount (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={formDiscount}
                    onChange={(e) => setFormDiscount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Fashion Attributes */}
              <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200">Fashion &amp; Apparel Attributes</span>
                  <label className="inline-flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formIsTrending}
                      onChange={(e) => setFormIsTrending(e.target.checked)}
                      className="accent-indigo-500"
                    />
                    Featured / Trending
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Gender</label>
                    <select
                      value={formGender}
                      onChange={(e) => setFormGender(e.target.value as FashionGender)}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                    >
                      <option value="unisex">Unisex</option>
                      <option value="men">Men</option>
                      <option value="women">Women</option>
                      <option value="boys">Boys</option>
                      <option value="girls">Girls</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Age Group</label>
                    <select
                      value={formAgeGroup}
                      onChange={(e) => setFormAgeGroup(e.target.value as FashionAgeGroup)}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                    >
                      <option value="adults">Adults</option>
                      <option value="teens">Teens</option>
                      <option value="kids_10_14">Kids (10–14)</option>
                      <option value="kids_6_9">Kids (6–9)</option>
                      <option value="kids_2_5">Kids (2–5)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Apparel Type</label>
                    <select
                      value={formSubCategory}
                      onChange={(e) => setFormSubCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                    >
                      {FASHION_SUBCATEGORIES.map((sc) => (
                        <option key={sc} value={sc}>
                          {sc}
                        </option>
                      ))}
                      <option value="General">General / Electronics</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    placeholder="Brand (e.g., BazaarLink Studio)"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white placeholder:text-zinc-500"
                  />
                  <input
                    type="text"
                    value={formFabric}
                    onChange={(e) => setFormFabric(e.target.value)}
                    placeholder="Fabric (e.g., 100% Cotton Lawn)"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white placeholder:text-zinc-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1.5">Available Sizes</label>
                  <div className="flex flex-wrap gap-1.5">
                    {[...FASHION_SIZES_ADULT, ...FASHION_SIZES_KIDS].map((sz) => {
                      const active = formSizes.includes(sz);
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() =>
                            setFormSizes((prev) =>
                              prev.includes(sz) ? prev.filter((x) => x !== sz) : [...prev, sz],
                            )
                          }
                          className={`px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                            active
                              ? 'bg-indigo-600 border-indigo-500 text-white'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <input
                  type="text"
                  value={formColorsText}
                  onChange={(e) => setFormColorsText(e.target.value)}
                  placeholder="Colors (comma-separated: Forest, Obsidian, Ivory)"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white placeholder:text-zinc-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Moderation Status</label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as ProductStatus)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="approved">Approved</option>
                  <option value="pending">Pending</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <MultiImageInput
                images={formImages}
                onChange={setFormImages}
                sellerId={formSellerId || editingProduct?.sellerId || 'admin-catalog'}
                presets={IMAGE_PRESETS}
                dark
                onNotify={onNotify}
              />

              <TryOnDeliveryToggle
                checked={formTryOnDelivery}
                onChange={setFormTryOnDelivery}
                dark
              />

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreating(false);
                    setEditingProduct(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveProduct}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Save Product
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
