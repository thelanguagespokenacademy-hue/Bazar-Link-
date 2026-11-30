import { useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../shared/firebase';
import {
  STUDIO_IMAGES,
  type BannerItem,
  type GlobalSettingsDoc,
} from '../../../shared/types';
import { generateSafeId, toIntlWhatsapp } from '../../../shared/utils';

interface AdminSettingsPageProps {
  settings: GlobalSettingsDoc;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function AdminSettingsPage({ settings, onNotify }: AdminSettingsPageProps) {
  const [storeName, setStoreName] = useState(settings.storeName);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber);
  const [banners, setBanners] = useState<BannerItem[]>(settings.banners || []);
  const [saving, setSaving] = useState(false);

  function addBanner() {
    setBanners((prev) => [
      ...prev,
      {
        id: generateSafeId('banner'),
        title: 'Featured Local Marketplace Deals',
        subtitle: 'Verified Mobiles, Cloths & Airbuds with WhatsApp order tracking.',
        image: STUDIO_IMAGES.heroBanner,
        ctaText: 'Shop Now',
        categoryId: 'cat-mobiles',
      },
    ]);
  }

  function updateBanner(index: number, patch: Partial<BannerItem>) {
    setBanners((prev) => prev.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  }

  function removeBanner(index: number) {
    setBanners((prev) => prev.filter((_, i) => i !== index));
  }

  async function saveSettings() {
    if (storeName.trim().length < 2) {
      onNotify('error', 'Store name must be at least 2 characters.');
      return;
    }
    const cleanPhone = whatsappNumber.trim();
    if (cleanPhone.length < 10 || cleanPhone.length > 24) {
      onNotify('error', 'WhatsApp number must be 10 to 24 characters (e.g., 03494300060).');
      return;
    }

    setSaving(true);
    try {
      await setDoc(doc(db, 'settings', 'global'), {
        id: 'global',
        defaultCommission: settings.defaultCommission,
        whatsappNumber: cleanPhone,
        storeName: storeName.trim(),
        banners: banners.slice(0, 10),
        updatedAt: serverTimestamp(),
      });
      onNotify('success', 'Marketplace settings saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/global');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Platform Settings</h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Configure storefront identity, official WhatsApp confirmation desk, and hero banners.
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={saveSettings}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium cursor-pointer self-start sm:self-auto"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {/* Store Identity & WhatsApp */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5 space-y-2">
          <label className="block text-xs font-medium uppercase tracking-wider text-zinc-400">
            Marketplace Store Name
          </label>
          <input
            type="text"
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5 space-y-2">
          <label className="block text-xs font-medium uppercase tracking-wider text-zinc-400">
            Official WhatsApp Number
          </label>
          <input
            type="text"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-mono text-white focus:outline-none focus:border-indigo-500"
          />
          <p className="text-xs text-zinc-500">
            Checkout routes to <span className="font-mono text-zinc-300">wa.me/{toIntlWhatsapp(whatsappNumber)}</span>
          </p>
        </div>
      </div>

      {/* Banners Manager */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">Storefront Hero Banners</h3>
            <p className="text-xs text-zinc-400">Up to 10 promotional banners shown in the Buyer Store.</p>
          </div>
          <button
            type="button"
            disabled={banners.length >= 10}
            onClick={addBanner}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-zinc-100 text-xs font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Banner
          </button>
        </div>

        <div className="space-y-4">
          {banners.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4 text-center">No banners configured.</p>
          ) : (
            banners.map((banner, idx) => (
              <div
                key={banner.id}
                className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-indigo-300">Banner #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => removeBanner(idx)}
                    className="p-1.5 rounded-lg text-red-300 hover:bg-red-950/60 cursor-pointer"
                    aria-label="Remove banner"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <input
                    type="text"
                    value={banner.title}
                    onChange={(e) => updateBanner(idx, { title: e.target.value })}
                    placeholder="Headline"
                    className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-white focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    value={banner.ctaText}
                    onChange={(e) => updateBanner(idx, { ctaText: e.target.value })}
                    placeholder="CTA Label (e.g., Browse Mobiles)"
                    className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-white focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    value={banner.subtitle}
                    onChange={(e) => updateBanner(idx, { subtitle: e.target.value })}
                    placeholder="Subtitle description"
                    className="sm:col-span-2 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-white focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    value={banner.image}
                    onChange={(e) => updateBanner(idx, { image: e.target.value })}
                    placeholder="Image path or URL"
                    className="sm:col-span-2 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
