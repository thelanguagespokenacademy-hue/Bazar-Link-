import { createRoot } from 'react-dom/client';
import '../index.css';
import { usePortalAuth } from '../shared/hooks/usePortalAuth';
import { SellerPortal } from '../portals/seller/SellerPortal';

function SellerEntryApp() {
  const {
    firebaseUser,
    profile,
    authLoading,
    authError,
    handleSignIn,
    handleSignOut,
    handleRefreshAuth,
  } = usePortalAuth('seller');

  return (
    <SellerPortal
      firebaseUser={firebaseUser}
      profile={profile}
      authLoading={authLoading}
      authError={authError}
      onSignIn={handleSignIn}
      onSignOut={handleSignOut}
      onRefreshAuth={handleRefreshAuth}
      onBackToGateway={() => {
        window.location.assign('/');
      }}
    />
  );
}

createRoot(document.getElementById('root')!).render(<SellerEntryApp />);
