import { useEffect, useState } from 'react';
import { usePortalAuth } from './shared/hooks/usePortalAuth';
import type { PortalKey } from './shared/types';
import { PortalGateway } from './portals/PortalGateway';
import { AdminPortal } from './portals/admin/AdminPortal';
import { SellerPortal } from './portals/seller/SellerPortal';
import { StorePortal } from './portals/store/StorePortal';

function resolvePortalFromPath(pathname: string): PortalKey {
  const clean = pathname.toLowerCase();
  if (clean.startsWith('/admin')) return 'admin';
  if (clean.startsWith('/seller')) return 'seller';
  if (clean.startsWith('/store')) return 'store';
  return 'gateway';
}

export default function App() {
  const [portal, setPortal] = useState<PortalKey>(() =>
    resolvePortalFromPath(window.location.pathname),
  );

  const requestedRole =
    portal === 'admin' ? 'admin' : portal === 'seller' ? 'seller' : 'buyer';

  const {
    firebaseUser,
    profile,
    authLoading,
    authError,
    setAuthError,
    handleSignIn,
    handleSignOut,
    handleRefreshAuth,
  } = usePortalAuth(requestedRole);

  useEffect(() => {
    function handlePopState() {
      setPortal(resolvePortalFromPath(window.location.pathname));
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function navigatePortal(next: PortalKey) {
    const path = next === 'gateway' ? '/' : `/${next}`;
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setAuthError(null);
    setPortal(next);
  }

  if (portal === 'admin') {
    return (
      <AdminPortal
        firebaseUser={firebaseUser}
        profile={profile}
        authLoading={authLoading}
        authError={authError}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onRefreshAuth={handleRefreshAuth}
        onBackToGateway={() => navigatePortal('gateway')}
      />
    );
  }

  if (portal === 'seller') {
    return (
      <SellerPortal
        firebaseUser={firebaseUser}
        profile={profile}
        authLoading={authLoading}
        authError={authError}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onRefreshAuth={handleRefreshAuth}
        onBackToGateway={() => navigatePortal('gateway')}
      />
    );
  }

  if (portal === 'store') {
    return (
      <StorePortal
        firebaseUser={firebaseUser}
        profile={profile}
        authLoading={authLoading}
        authError={authError}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onRefreshAuth={handleRefreshAuth}
      />
    );
  }

  return <PortalGateway onSelectPortal={(target) => navigatePortal(target)} />;
}
