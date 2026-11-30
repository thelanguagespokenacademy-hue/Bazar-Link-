import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { ADMIN_EMAIL, type UserProfile, type UserRole } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

export function isOwnerAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
}

export async function signInWithGoogle(): Promise<FirebaseUser> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<FirebaseUser> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name.trim()) {
    await updateProfile(cred.user, { displayName: name.trim() });
  }
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<FirebaseUser> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function resendVerificationEmail(user: FirebaseUser): Promise<void> {
  await sendEmailVerification(user);
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

/**
 * Resolves the user's database profile on sign-in.
 * - Unverified email/password accounts wait for email verification before reading/writing Firestore.
 * - Owner email (`sultanawaischeema@gmail.com`) is provisioned as `'admin'` if no user profile exists.
 * - Buyers on `/store` or Sellers on `/seller` are created ONLY with `'buyer'` or `'seller'` role (never `'admin'`), matching Firestore rules.
 */
export async function syncUserProfileOnLogin(
  firebaseUser: FirebaseUser,
  requestedPortalRole: Exclude<UserRole, 'admin'> | 'admin',
): Promise<UserProfile | null> {
  if (!firebaseUser.emailVerified) {
    return null;
  }

  let hasAdminClaim = false;
  try {
    const tokenResult = await firebaseUser.getIdTokenResult();
    hasAdminClaim = tokenResult.claims?.role === 'admin';
  } catch {
    hasAdminClaim = false;
  }

  const isOwner = hasAdminClaim || isOwnerAdminEmail(firebaseUser.email);

  const userRef = doc(db, 'users', firebaseUser.uid);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
  }

  if (snap.exists()) {
    const existingProfile = snap.data() as UserProfile;
    if (requestedPortalRole === 'admin' && hasAdminClaim && existingProfile.role !== 'admin') {
      return { ...existingProfile, role: 'admin', status: 'active' };
    }
    return existingProfile;
  }

  if (requestedPortalRole === 'admin') {
    if (!isOwner) {
      return null;
    }
    const adminProfile: UserProfile = {
      uid: firebaseUser.uid,
      role: 'admin',
      name: firebaseUser.displayName || 'Marketplace Owner',
      email: firebaseUser.email || ADMIN_EMAIL,
      phone: '',
      status: 'active',
    };
    try {
      await setDoc(userRef, {
        ...adminProfile,
        createdAt: serverTimestamp(),
      });
      return adminProfile;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${firebaseUser.uid}`);
    }
  }

  const newRole: UserRole = isOwner ? 'admin' : requestedPortalRole;
  const newStatus = newRole === 'seller' ? 'pending' : 'active';

  const profile: UserProfile = {
    uid: firebaseUser.uid,
    role: newRole,
    name: firebaseUser.displayName || (newRole === 'seller' ? 'Local Seller' : 'Buyer'),
    email: firebaseUser.email || '',
    phone: '',
    status: newStatus,
  };

  try {
    await setDoc(userRef, {
      ...profile,
      createdAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${firebaseUser.uid}`);
  }
}

async function compressImageFileToDataUrl(file: File, maxDim = 720, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(`Invalid image file: ${file.name}`));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadProductImageFiles(
  files: File[],
  sellerId: string,
): Promise<{ urls: string[]; usedFallback: boolean }> {
  const safeSeller = /^[a-zA-Z0-9_-]{2,128}$/.test(sellerId) ? sellerId : 'shared-uploads';
  const urls: string[] = [];
  let usedFallback = false;

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    if (!file.type.startsWith('image/')) continue;

    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-60) || 'image.jpg';
    const path = `products/${safeSeller}/${Date.now()}-${i}-${cleanName}`;

    try {
      const uploadPromise = (async () => {
        const storageRef = ref(storage, path);
        await uploadBytes(storageRef, file);
        return getDownloadURL(storageRef);
      })();

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Storage upload timed out')), 7000),
      );

      const url = await Promise.race([uploadPromise, timeoutPromise]);
      urls.push(url);
    } catch {
      const dataUrl = await compressImageFileToDataUrl(file);
      urls.push(dataUrl);
      usedFallback = true;
    }
  }

  return { urls, usedFallback };
}

export async function uploadTransparentPngFile(
  pngDataUrl: string,
  sellerId: string,
): Promise<{ url: string; usedFallback: boolean }> {
  const safeSeller = /^[a-zA-Z0-9_-]{2,128}$/.test(sellerId) ? sellerId : 'shared-uploads';
  const path = `products/${safeSeller}/tryon-${Date.now()}.png`;

  try {
    const res = await fetch(pngDataUrl);
    const blob = await res.blob();
    const uploadPromise = (async () => {
      const storageRef = ref(storage, path);
      await uploadBytes(storageRef, blob, { contentType: 'image/png' });
      return getDownloadURL(storageRef);
    })();
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Storage upload timed out')), 7000),
    );
    const url = await Promise.race([uploadPromise, timeoutPromise]);
    return { url, usedFallback: false };
  } catch {
    return { url: pngDataUrl, usedFallback: true };
  }
}
