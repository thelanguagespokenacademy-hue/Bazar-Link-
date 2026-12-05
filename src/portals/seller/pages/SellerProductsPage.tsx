import { FormEvent, useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2, Truck, X } from 'lucide-react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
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

interface SellerProductsPageProps {
  seller: SellerProfile;
  products: ProductDoc[];
  categories: CategoryDoc[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const IMAGE_PRESETS = [
  { label: 'Mobile Flagship', url: STUDIO_IMAGES.mobileFlagship },
  { label: 'Mobile OLED', url: STUDIO_IMAGES.mobileOled },
  { label: 'Heavyweight Hoodie', url: STUDIO_IMAGES.clothsHoodie },
  { label: 'Selvedge Jacket', url: STUDIO_IMAGES.clothsDenim },
  { label: 'ANC Airbuds Pro', url: STUDIO_IMAGES.airbudsPro },
];

export function SellerProductsPage({
  seller,
  products,
  categories,
  onNotify,
}: SellerProductsPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProductStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductDoc | null>(null);

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState('');
  const [discount, setDiscount] = useState('0');
  const [stock, setStock] = useState('10');
  const [images, setImages] = useState<string[]>([STUDIO_IMAGES.mobileFlagship]);
  const [description, setDescription] = useState('');
  const [gender, setGender] = useState<FashionGender>('unisex');
  const [ageGroup, setAgeGroup] = useState<FashionAgeGroup>('adults');
  const [subCategory, setSubCategory] = useState('Shirts');
  const [brand, setBrand] = useState('');
  const [fabric, setFabric] = useState('');
  const [sizes, setSizes] = useState<string[]>(['S', 'M', 'L', 'XL']);
  const [colorsText, setColorsText] = useState('');
  const [tryOnDelivery, setTryOnDelivery] = useState(false);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (products || []).filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (p.title || '').toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, statusFilter]);

  function openAddModal() {
    const defaultCat = categories[0];
    const isClothingCat =
      (defaultCat?.name || '').toLowerCase().includes('cloth') ||
      defaultCat?.id === 'cat-cloths';
    setEditing(null);
    setTitle('');
    setCategoryId(defaultCat?.id || 'cat-mobiles');
    setPrice('');
    setDiscount('0');
    setStock('10');
    setImages([STUDIO_IMAGES.mobileFlagship]);
    setDescription('');
    setGender('unisex');
    setAgeGroup('adults');
    setSubCategory('Shirts');
    setBrand(seller.shopName || '');
    setFabric('');
    setSizes(['S', 'M', 'L', 'XL']);
    setColorsText('');
    setTryOnDelivery(isClothingCat);
    setModalOpen(true);
  }

  function openEditModal(product: ProductDoc) {
    setEditing(product);
    setTitle(product.title || '');
    setCategoryId(product.categoryId || categories[0]?.id || 'cat-mobiles');
    setPrice(String(product.price ?? 0));
    setDiscount(String(product.discount ?? 0));
    setStock(String(product.stock ?? 0));
    const existingImages = Array.isArray(product.images)
      ? product.images.filter((u) => typeof u === 'string' && u.trim().length > 0)
      : [];
    setImages(existingImages.length > 0 ? existingImages : [STUDIO_IMAGES.mobileFlagship]);
    setDescription(product.description || '');
    setGender(product.gender || 'unisex');
    setAgeGroup(product.ageGroup || 'adults');
    setSubCategory(product.subCategory || 'Shirts');
    setBrand(product.brand || seller.shopName || '');
    setFabric(product.fabric || '');
    setSizes(Array.isArray(product.sizes) ? product.sizes : []);
    setColorsText(Array.isArray(product.colors) ? product.colors.join(', ') : '');
    setTryOnDelivery(Boolean(product.tryOnDelivery));
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numericPrice = Number(price);
    const numericStock = Number(stock);

    if (title.trim().length < 2 || description.trim().length < 4 || Number.isNaN(numericPrice) || numericPrice <= 0) {
      onNotify('error', 'Enter a valid product title, description, and positive price.');
      return;
    }

    const category = categories.find((c) => c.id === categoryId) || {
      id: categoryId || 'cat-mobiles',
      name: 'Mobiles',
    };
    const finalImages = images
      .map((u) => u.trim())
      .filter((u) => u.length > 0)
      .slice(0, 8);
    if (finalImages.length === 0) {
      finalImages.push(STUDIO_IMAGES.mobileFlagship);
    }

    const parsedColors = colorsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 16);
    const parsedDiscount = Math.min(90, Math.max(0, Math.round(Number(discount) || 0)));

    setSaving(true);
    try {
      const fashionFields: Record<string, unknown> = {
        discount: parsedDiscount,
        gender,
        ageGroup,
        subCategory: subCategory.trim().slice(0, 80),
        tryOnDelivery: Boolean(tryOnDelivery),
      };
      if (brand.trim()) fashionFields.brand = brand.trim().slice(0, 80);
      if (fabric.trim()) fashionFields.fabric = fabric.trim().slice(0, 80);
      if (sizes.length > 0) fashionFields.sizes = sizes.slice(0, 16);
      if (parsedColors.length > 0) fashionFields.colors = parsedColors;

      if (editing) {
        // Seller edits always re-enter Admin moderation queue per security rules
        await updateDoc(doc(db, 'products', editing.id), {
          title: title.trim(),
          description: description.trim(),
          price: numericPrice,
          stock: Math.max(0, Math.round(numericStock)),
          images: finalImages,
          categoryId: category.id,
          categoryName: category.name,
          ...fashionFields,
          status: 'pending',
          rejectReason: '',
          updatedAt: serverTimestamp(),
        });
        onNotify('success', 'Product updated and sent back to Admin for approval.');
      } else {
        const id = generateSafeId('prod');
        await setDoc(doc(db, 'products', id), {
          id,
          sellerId: seller.uid,
          sellerShopName: seller.shopName,
          sellerCity: seller.city,
          title: title.trim(),
          description: description.trim(),
          price: numericPrice,
          stock: Math.max(0, Math.round(numericStock)),
          images: finalImages,
          categoryId: category.id,
          categoryName: category.name,
          ...fashionFields,
          status: 'pending',
          rejectReason: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onNotify('success', 'Product submitted to Admin moderation queue.');
      }
      setModalOpen(false);
    } catch (error) {
      console.error('Seller save product error:', error);
      onNotify('error', formatFirestoreActionError(error));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(product: ProductDoc) {
    try {
      await deleteDoc(doc(db, 'products', product.id));
      onNotify('success', `${product.title} deleted.`);
    } catch (error) {
      console.error('Seller delete product error:', error);
      onNotify('error', formatFirestoreActionError(error));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">My Products</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Add new listings or edit existing SKUs. Edits enter Admin review before going live.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your products by title or category..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
          />
        </div>
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
          {(['all', 'approved', 'pending', 'rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                statusFilter === st
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid / List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-medium uppercase tracking-wider text-slate-500 bg-slate-50/80">
                <th className="py-3.5 px-4">Product</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4 text-right">Price</th>
                <th className="py-3.5 px-4 text-right">Stock</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No products found. Click Add Product to create your first listing.
                  </td>
                </tr>
              ) : (
                filtered.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          <ProductImage
                            src={(Array.isArray(product.images) ? product.images[0] : '') || ''}
                            alt={product.title || 'Product'}
                            category={product.categoryName || 'General'}
                            className="w-11 h-11 rounded-lg object-cover border border-slate-200"
                          />
                          {Array.isArray(product.images) && product.images.length > 1 && (
                            <span className="absolute -bottom-1 -right-1 px-1 rounded bg-sky-600 text-[9px] font-semibold text-white">
                              +{product.images.length - 1}
                            </span>
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">{product.title}</p>
                          {product.tryOnDelivery && (
                            <span className="inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                              <Truck className="w-3 h-3 shrink-0" />
                              <span>Try on Delivery Time</span>
                            </span>
                          )}
                          {product.status === 'rejected' && product.rejectReason && (
                            <p className="text-xs text-red-600 mt-0.5">
                              Reason: {product.rejectReason}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{product.categoryName}</td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-medium text-slate-900">
                      {formatPKR(product.price)}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-slate-700">
                      {product.stock}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium capitalize ${
                          product.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : product.status === 'rejected'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {product.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-medium cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(product)}
                          aria-label={`Delete ${product.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                {editing ? 'Edit Product & Resubmit' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editing && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                Saving changes sends this listing back to Admin moderation before appearing in Store.
              </p>
            )}

            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Titanium X15 Pro 256GB"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
                  <select
                    value={categoryId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setCategoryId(nextId);
                      if (!editing) {
                        const chosen = categories.find((c) => c.id === nextId);
                        const isClothingCat =
                          (chosen?.name || '').toLowerCase().includes('cloth') ||
                          nextId === 'cat-cloths';
                        setTryOnDelivery(isClothingCat);
                      }
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-sky-500"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Price</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 tabular-nums focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Off %</label>
                    <input
                      type="number"
                      min="0"
                      max="90"
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                      className="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 tabular-nums focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Stock</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 tabular-nums focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>
              </div>

              {/* Fashion Attributes */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                <p className="text-xs font-semibold text-slate-800">Fashion &amp; Sizing Details</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as FashionGender)}
                    className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  >
                    <option value="unisex">Unisex</option>
                    <option value="men">Men</option>
                    <option value="women">Women</option>
                    <option value="boys">Boys</option>
                    <option value="girls">Girls</option>
                  </select>
                  <select
                    value={ageGroup}
                    onChange={(e) => setAgeGroup(e.target.value as FashionAgeGroup)}
                    className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  >
                    <option value="adults">Adults</option>
                    <option value="teens">Teens</option>
                    <option value="kids_10_14">Kids (10–14)</option>
                    <option value="kids_6_9">Kids (6–9)</option>
                    <option value="kids_2_5">Kids (2–5)</option>
                  </select>
                  <select
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  >
                    {FASHION_SUBCATEGORIES.map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                    <option value="General">General / Electronics</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Brand name"
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={fabric}
                    onChange={(e) => setFabric(e.target.value)}
                    placeholder="Fabric (e.g., Cotton Lawn)"
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[...FASHION_SIZES_ADULT, ...FASHION_SIZES_KIDS].map((sz) => {
                    const active = sizes.includes(sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() =>
                          setSizes((prev) =>
                            prev.includes(sz) ? prev.filter((x) => x !== sz) : [...prev, sz],
                          )
                        }
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                          active
                            ? 'bg-sky-600 border-sky-600 text-white'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={colorsText}
                  onChange={(e) => setColorsText(e.target.value)}
                  placeholder="Colors (comma-separated: Forest, Obsidian, Ivory)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>

              <MultiImageInput
                images={images}
                onChange={setImages}
                sellerId={seller.uid}
                presets={IMAGE_PRESETS}
                onNotify={onNotify}
              />

              <TryOnDeliveryToggle checked={tryOnDelivery} onChange={setTryOnDelivery} />

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Condition, specs, PTA status, warranty..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : editing ? 'Save & Submit' : 'Submit for Approval'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
