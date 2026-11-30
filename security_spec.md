# Security Specification & Invariants

## 1. Data Invariants
1. **Strict Role Separation**: Users can self-register only as `'buyer'` (`status: 'active'`) or `'seller'` (`status: 'pending'`). No client write can escalate a user to `'admin'` (`sultanawaischeema@gmail.com` or `/admins/{uid}`).
2. **Seller Approval & Protected Financial Fields**: Sellers start with `approved: false`, `status: 'pending'`, `balance: 0`, and no `commissionRate`. Sellers can edit shop details (`shopName`, `logo`, `description`, `city`), while only Admin can modify `approved`, `status`, `commissionRate`, or `balance`.
3. **Product Moderation Queue**: Only approved sellers (`isApprovedSeller(uid)`) or Admin can create products. Seller submissions enter as `status: 'pending'` with `rejectReason: ''`; any seller edit resets status to `'pending'`. Public listing/get is strictly limited to `status == 'approved'`, owner `sellerId == request.auth.uid`, or Admin.
4. **Orders & Commission Integrity**: Orders created by a verified buyer (`buyerId == request.auth.uid`) MUST start with `status: 'Pending'`, `whatsappConfirmed: false`, `commissionRate: 0`, `commissionAmount: 0`, `sellerEarning: 0`, and `commissionSettled: false`. Buyers and sellers can never write non-zero commission values or credit seller wallet balances. Only Admin (or a Blaze Cloud Function) computes commission and atomically increments `sellers/{uid}.balance` once (`commissionSettled: true`). Sellers may only update `status`, `tracking`, and `updatedAt`.
5. **Complaint Station Isolation**: Complaints are readable only by `buyerId == request.auth.uid`, Admin, or the assigned seller when `assignedToSeller == true`. Only Admin can update status, resolve tickets, or toggle `assignedToSeller`.
6. **Payout Governance**: Only approved sellers can submit payout requests (`status: 'requested'`, no `paidAt`). Only Admin can mark payouts `'paid'` and record `paidAt`.
7. **Global Settings & Categories**: Publicly readable (`settings/global`, `categories/*`); mutations strictly restricted to verified Admin.

## 2. Adversarial Rejection Cases
1. Unauthenticated write to `/products/p1` -> `PERMISSION_DENIED`.
2. Buyer creating `/users/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
3. Pending seller creating `/products/p2` before Admin approval -> `PERMISSION_DENIED`.
4. Seller updating `/sellers/{uid}` to set `approved: true`, `balance: 999999`, or `commissionRate: 0` -> `PERMISSION_DENIED`.
5. Buyer or Seller reading `/users` list -> `PERMISSION_DENIED`.
6. Unrelated user reading `/orders/{orderId}` or `/payouts/{payoutId}` -> `PERMISSION_DENIED`.
7. Buyer creating `/orders/{orderId}` with non-zero `commissionRate`, `commissionAmount`, `sellerEarning`, or `commissionSettled: true` -> `PERMISSION_DENIED`.
8. Seller updating `/orders/{orderId}` to modify `commissionAmount`, `sellerEarning`, `commissionSettled`, or `whatsappConfirmed` -> `PERMISSION_DENIED`.
9. Seller setting `/products/{id}` `status: 'approved'` on create or update -> `PERMISSION_DENIED`.
10. Seller reading unassigned `/complaints/{id}` (`assignedToSeller == false`) -> `PERMISSION_DENIED`.
11. Seller marking `/payouts/{id}` as `'paid'` -> `PERMISSION_DENIED`.
