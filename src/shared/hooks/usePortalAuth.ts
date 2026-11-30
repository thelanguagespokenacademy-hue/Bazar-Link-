import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  syncUserProfileOnLogin,
} from '../firebase';
import type { UserProfile, UserRole } from '../types';

export function usePortalAuth(requestedRole: UserRole) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      try {
        const synced = await syncUserProfileOnLogin(user, requestedRole);
        setProfile(synced);
        setAuthError(null);
      } catch (error) {
        setProfile(null);
        setAuthError(
          error instanceof Error ? error.message : 'Unable to verify account profile.',
        );
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsub();
  }, [requestedRole]);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in cancelled or failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    await signOutUser();
    setProfile(null);
  }, []);

  const handleRefreshAuth = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setFirebaseUser(refreshed);
    if (refreshed.emailVerified) {
      const synced = await syncUserProfileOnLogin(refreshed, requestedRole);
      setProfile(synced);
    }
  }, [requestedRole]);

  return {
    firebaseUser,
    profile,
    authLoading,
    authError,
    setAuthError,
    handleSignIn,
    handleSignOut,
    handleRefreshAuth,
  };
}
