import { FormEvent, useEffect, useState } from 'react';
import { LogOut, Save, Sparkles, User } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../../shared/firebase';
import {
  FASHION_SIZES_ADULT,
  FASHION_SIZES_KIDS,
  type FashionAgeGroup,
  type FashionGender,
  type UserProfile,
} from '../../../shared/types';
import { formatFirestoreActionError } from '../../../shared/utils';
import { useStoreState } from '../../../store/useStoreState';
import { STORE_STRINGS } from '../../../shared/i18n/storeStrings';

interface StoreProfilePageProps {
  profile: UserProfile | null;
  isVerifiedBuyer: boolean;
  savedAddress: string;
  savedCity: string;
  onSaveLocalAddress: (address: string, city: string) => void;
  onRequireAuth: () => void;
  onSignOut: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function StoreProfilePage({
  profile,
  isVerifiedBuyer,
  savedAddress,
  savedCity,
  onSaveLocalAddress,
  onRequireAuth,
  onSignOut,
  onNotify,
}: StoreProfilePageProps) {
  const { buyerPreferences, setBuyerPreferences, lang } = useStoreState();
  const tProf = STORE_STRINGS[lang].profile;

  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(savedAddress);
  const [city, setCity] = useState(savedCity || 'Lahore');
  const [saving, setSaving] = useState(false);

  const [prefGender, setPrefGender] = useState<FashionGender | ''>(buyerPreferences.gender);
  const [prefAge, setPrefAge] = useState<FashionAgeGroup | ''>(buyerPreferences.ageGroup);
  const [prefSize, setPrefSize] = useState(buyerPreferences.preferredSize);
  const [autoFilter, setAutoFilter] = useState(buyerPreferences.autoFilterEnabled);

  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setPhone(profile.phone || '');
    }
  }, [profile]);

  useEffect(() => {
    setAddress(savedAddress);
    setCity(savedCity || 'Lahore');
  }, [savedAddress, savedCity]);

  function handleSaveFashionPreferences(e: FormEvent) {
    e.preventDefault();
    setBuyerPreferences({
      gender: prefGender,
      ageGroup: prefAge,
      preferredSize: prefSize,
      autoFilterEnabled: autoFilter,
    });
    onNotify('success', 'Fashion profile saved! Recommended items & catalog filters updated.');
  }

  async function handleSaveAccount(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    if (name.trim().length < 1) {
      onNotify('error', 'Name cannot be empty.');
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        name: name.trim(),
        phone: phone.trim(),
      });
      onSaveLocalAddress(address.trim(), city.trim() || 'Lahore');
      onNotify('success', 'Buyer profile and saved address updated.');
    } catch (error) {
      onNotify('error', formatFirestoreActionError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* My Fashion Profile (works both signed-in and as guest so auto-filtering is seamless) */}
      <form
        onSubmit={handleSaveFashionPreferences}
        className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-5 sm:p-6 space-y-4 text-sm"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
              {tProf.myProfileTitle}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              {tProf.myProfileSub}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Gender
            </label>
            <select
              value={prefGender}
              onChange={(e) => setPrefGender(e.target.value as FashionGender | '')}
              className="w-full h-11 px-3 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white"
            >
              <option value="">Any</option>
              <option value="men">Men</option>
              <option value="women">Women</option>
              <option value="boys">Boys</option>
              <option value="girls">Girls</option>
              <option value="unisex">Unisex</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Age Group
            </label>
            <select
              value={prefAge}
              onChange={(e) => setPrefAge(e.target.value as FashionAgeGroup | '')}
              className="w-full h-11 px-3 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white"
            >
              <option value="">Any</option>
              <option value="kids_2_5">Kids (2–5)</option>
              <option value="kids_6_9">Kids (6–9)</option>
              <option value="kids_10_14">Kids (10–14)</option>
              <option value="teens">Teens</option>
              <option value="adults">Adults</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Preferred Size
            </label>
            <select
              value={prefSize}
              onChange={(e) => setPrefSize(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white"
            >
              <option value="">Any Size</option>
              {[...FASHION_SIZES_ADULT, ...FASHION_SIZES_KIDS].map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 min-h-[42px] px-3.5 rounded-xl bg-stone-50 dark:bg-zinc-800/70 border border-stone-200/80 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer">
          <input
            type="checkbox"
            checked={autoFilter}
            onChange={(e) => setAutoFilter(e.target.checked)}
            className="w-4 h-4 accent-emerald-700"
          />
          {tProf.autoFilterLabel}
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            <Save className="w-4 h-4" />
            {tProf.savePrefs}
          </button>
        </div>
      </form>

      {/* Buyer Account & Saved Delivery Address */}
      {!isVerifiedBuyer || !profile ? (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#F1F2EE] dark:bg-zinc-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
              Buyer Account
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Sign in to save your phone number and delivery address for faster checkout.
            </p>
          </div>
          <button
            type="button"
            onClick={onRequireAuth}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-emerald-700 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            Sign In / Create Account
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSaveAccount}
          className="bg-white dark:bg-zinc-900 rounded-2xl border border-stone-200 dark:border-zinc-800 p-5 sm:p-6 space-y-4 text-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-stone-100 dark:border-zinc-800">
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                Delivery &amp; Account Details
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{profile.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03XX-XXXXXXX"
                className="w-full h-11 px-3.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Saved Delivery Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, house number, sector"
              className="w-full h-11 px-3.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              City
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 dark:text-white focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-800 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Delivery Details'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
