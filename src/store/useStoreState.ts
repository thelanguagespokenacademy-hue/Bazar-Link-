import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AnalyticsEventName,
  AnalyticsEventRecord,
  BuyerPreferences,
  ProductReview,
} from '../shared/types';
import type { StoreLang } from '../shared/i18n/storeStrings';

interface StoreState {
  theme: 'light' | 'dark';
  lang: StoreLang;
  wishlistIds: string[];
  recentSearches: string[];
  buyerPreferences: BuyerPreferences;
  reviewsByProduct: Record<string, ProductReview[]>;
  analyticsLog: AnalyticsEventRecord[];
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setLang: (lang: StoreLang) => void;
  toggleLang: () => void;
  toggleWishlist: (productId: string) => void;
  addRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  setBuyerPreferences: (prefs: BuyerPreferences) => void;
  addReview: (review: ProductReview) => void;
  trackEvent: (name: AnalyticsEventName, payload?: Record<string, string | number | boolean>) => void;
}

export const useStoreState = create<StoreState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      lang: 'en',
      wishlistIds: [],
      recentSearches: [],
      buyerPreferences: {
        gender: '',
        ageGroup: '',
        preferredSize: '',
        autoFilterEnabled: false,
      },
      reviewsByProduct: {},
      analyticsLog: [],

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'light' ? 'dark' : 'light' })),
      setLang: (lang) => set({ lang }),
      toggleLang: () => set((s) => ({ lang: s.lang === 'en' ? 'ur' : 'en' })),

      toggleWishlist: (productId) =>
        set((s) => {
          const exists = s.wishlistIds.includes(productId);
          return {
            wishlistIds: exists
              ? s.wishlistIds.filter((id) => id !== productId)
              : [productId, ...s.wishlistIds].slice(0, 60),
          };
        }),

      addRecentSearch: (raw) => {
        const q = raw.trim();
        if (q.length < 2) return;
        set((s) => ({
          recentSearches: [q, ...s.recentSearches.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(
            0,
            8,
          ),
        }));
      },

      clearRecentSearches: () => set({ recentSearches: [] }),

      setBuyerPreferences: (buyerPreferences) => set({ buyerPreferences }),

      addReview: (review) =>
        set((s) => {
          const current = s.reviewsByProduct[review.productId] || [];
          return {
            reviewsByProduct: {
              ...s.reviewsByProduct,
              [review.productId]: [review, ...current].slice(0, 30),
            },
          };
        }),

      trackEvent: (name, payload = {}) => {
        const record: AnalyticsEventRecord = {
          name,
          payload,
          timestamp: new Date().toISOString(),
        };
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('bazaarlink:analytics', { detail: record }));
        }
        const current = get().analyticsLog;
        set({ analyticsLog: [record, ...current].slice(0, 100) });
      },
    }),
    {
      name: 'bazaarlink_fashion_store_v3',
      partialize: (state) => ({
        theme: state.theme,
        lang: state.lang,
        wishlistIds: state.wishlistIds,
        recentSearches: state.recentSearches,
        buyerPreferences: state.buyerPreferences,
        reviewsByProduct: state.reviewsByProduct,
      }),
    },
  ),
);
