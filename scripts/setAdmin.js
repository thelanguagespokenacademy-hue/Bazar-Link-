/**
 * Admin Custom Claim Script (for Blaze / Node.js Admin SDK usage).
 *
 * Usage:
 *   export GOOGLE_APPLICATION_CREDENTIALS="/path/to/serviceAccountKey.json"
 *   node scripts/setAdmin.js <ADMIN_USER_UID>
 *
 * After running, sign out and sign back in on the Admin Panel so the
 * refreshed Firebase ID token contains `{ role: 'admin' }`.
 */
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { readFileSync } from 'fs';

const uid = process.argv[2];
if (!uid) {
  console.error('Usage: node scripts/setAdmin.js <USER_UID>');
  process.exit(1);
}

const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!credPath) {
  console.error('Set GOOGLE_APPLICATION_CREDENTIALS to your Firebase service account JSON path.');
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(credPath, 'utf8'));
initializeApp({ credential: cert(serviceAccount) });

async function main() {
  await getAuth().setCustomUserClaims(uid, { role: 'admin' });
  console.log(`Admin custom claim { role: 'admin' } set for UID: ${uid}`);
  console.log('User must sign out and sign back in to refresh their ID token.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
