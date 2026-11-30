# BazaarLink — Multi-Vendor Marketplace (3-Portal Architecture)

Three completely independent portal experiences sharing one Firebase Firestore & Authentication backend:

| Portal | Route / Entry | Audience | Theme |
|---|---|---|---|
| **Buyer Store** | `/store` | Customers | Warm Orange (Daraz-style) |
| **Seller Hub** | `/seller` | Approved Local Sellers | Blue / Teal Dashboard |
| **Admin Panel** | `/admin` | Platform Owner (`sultanawaischeema@gmail.com`) | Dark Slate + Indigo/Violet |

## Architecture Layout

- `src/shared/` — Shared Firebase SDK initialization, TypeScript models, formatting & WhatsApp helpers, role auth guard, seed utility, and error boundary.
- `src/portals/admin/` — Completely separate Admin Panel shell (`AdminPortal.tsx`) and all 9 management views: Dashboard (with Recharts sales & commission graphs), Sellers (approve/block + per-seller commission override), Products (moderation queue + edit/remove), Categories (Mobiles, Cloths, Airbuds + custom categories), Orders (status override + WhatsApp confirmation), Commission Settings, Complaints, Payouts, and Global Settings.
- `src/portals/seller/` — Separate Seller Hub shell (`SellerPortal.tsx`) with pending-approval gate and Recharts earnings dashboard.
- `src/portals/store/` — Separate Buyer Store shell (`StorePortal.tsx`) with WhatsApp checkout (`03494300060`), live tracking, and Complaint Station.

## Local Development

```bash
npm install
npm run lint
npm run build
```

## Multi-Site Firebase Hosting Deployment (Optional Standalone Split)

```bash
firebase hosting:sites:create store
firebase hosting:sites:create seller
firebase hosting:sites:create admin
firebase target:apply hosting store <your-store-site-id>
firebase target:apply hosting seller <your-seller-site-id>
firebase target:apply hosting admin <your-admin-site-id>
firebase deploy --only firestore:rules
firebase deploy --only hosting:store
firebase deploy --only hosting:seller
firebase deploy --only hosting:admin
```
