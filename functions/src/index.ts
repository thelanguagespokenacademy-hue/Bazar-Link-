import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';

initializeApp();
const db = getFirestore();

/**
 * Blaze-plan Phase 5 Cloud Function:
 * Triggered whenever an order transitions to 'Delivered'.
 * Calculates platform commission server-side and atomically credits
 * the seller's wallet balance once using `commissionSettled` idempotency.
 */
export const onOrderDelivered = onDocumentUpdated(
  'orders/{orderId}',
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;

    const justDelivered =
      before.status !== 'Delivered' && after.status === 'Delivered';
    if (!justDelivered || after.commissionSettled === true) return;

    const orderRef = event.data!.after.ref;
    const sellerRef = db.collection('sellers').doc(after.sellerId);
    const settingsRef = db.collection('settings').doc('global');

    await db.runTransaction(async (tx) => {
      const [freshOrderSnap, sellerSnap, settingsSnap] = await Promise.all([
        tx.get(orderRef),
        tx.get(sellerRef),
        tx.get(settingsRef),
      ]);

      const freshOrder = freshOrderSnap.data();
      if (!freshOrder || freshOrder.commissionSettled === true) return;

      const defaultRate =
        typeof settingsSnap.data()?.defaultCommission === 'number'
          ? settingsSnap.data()!.defaultCommission
          : 0.02;
      const sellerRate =
        typeof sellerSnap.data()?.commissionRate === 'number'
          ? sellerSnap.data()!.commissionRate
          : defaultRate;

      const safeRate = Math.min(0.5, Math.max(0, sellerRate));
      const total = Math.max(0, Math.round(Number(freshOrder.total) || 0));
      const commissionAmount = Math.round(total * safeRate);
      const sellerEarning = Math.max(0, total - commissionAmount);

      tx.update(orderRef, {
        commissionRate: safeRate,
        commissionAmount,
        sellerEarning,
        commissionSettled: true,
        updatedAt: FieldValue.serverTimestamp(),
      });

      if (sellerSnap.exists) {
        tx.update(sellerRef, {
          balance: FieldValue.increment(sellerEarning),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    });
  },
);
