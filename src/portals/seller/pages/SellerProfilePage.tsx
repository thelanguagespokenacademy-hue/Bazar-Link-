import { FormEvent, useState } from 'react';
import { Save, Store } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../shared/firebase';
import { STUDIO_IMAGES, type SellerProfile } from '../../../shared/types';
import { formatPercent, formatShortDate } from '../../../shared/utils';

interface SellerProfilePageProps {
  seller: SellerProfile;
  effectiveRate: number;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const LOGO_PRESETS = [
  { label: 'Tech Hub', url: STUDIO_IMAGES.mobileFlagship },
  { label: 'Apparel Loom', url: STUDIO_IMAGES.clothsHoodie },
  { label: 'Audio Studio', url: STUDIO_IMAGES.airbudsPro },
];

export function SellerProfilePage({
  seller,
  effectiveRate,
  onNotify,
}: SellerProfilePageProps) {
  const [shopName, setShopName] = useState(seller.shopName);
  const [city, setCity] = useState(seller.city);
  const [description, setDescription] = useState(seller.description);
  const [logo, setLogo] = useState(seller.logo || STUDIO_IMAGES.mobileFlagship);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (shopName.trim().length < 2 || city.trim().length < 2 || description.trim().length < 4) {
      onNotify('error', 'Shop name, city, and description are required.');
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'sellers', seller.uid), {
        shopName: shopName.trim(),
        city: city.trim(),
        description: description.trim(),
        logo: logo.trim(),
        updatedAt: serverTimestamp(),
      });
      onNotify('success', 'Shop profile updated.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sellers/${seller.uid}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Shop Profile</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage your public storefront identity, city, and warranty policy details.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
      >
        <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
            {logo ? (
              <img src={logo} alt={shopName} className="w-full h-full object-cover" />
            ) : (
              <Store className="w-6 h-6 text-slate-400" />
            )}
          </div>
          <div>
            <p className="font-semibold text-slate-900">{seller.shopName}</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Status: <span className="capitalize font-medium text-teal-700">{seller.status}</span> ·
              Commission: <span className="font-medium text-sky-700">{formatPercent(effectiveRate)}</span> ·
              Joined {formatShortDate(seller.createdAt)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Shop Name</label>
            <input
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">City</label>
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div className="text-sm">
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Shop Logo URL or Preset
          </label>
          <input
            type="text"
            value={logo}
            onChange={(e) => setLogo(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs mb-2 focus:outline-none focus:border-sky-500"
          />
          <div className="flex flex-wrap gap-1.5">
            {LOGO_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setLogo(preset.url)}
                className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="text-sm">
          <label className="block text-xs font-medium text-slate-600 mb-1">
            About Your Shop &amp; Warranty Policy
          </label>
          <textarea
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Shop Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
