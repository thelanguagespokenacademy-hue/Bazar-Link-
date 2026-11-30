import { createRoot } from 'react-dom/client';
import '../index.css';
import { usePortalAuth } from '../shared/hooks/usePortalAuth';
import { StorePortal } from '../portals/store/StorePortal';

function StoreEntryApp() {
  const {
    firebaseUser,
    profile,
    authLoading,
    authError,
    handleSignIn,
    handleSignOut,
    handleRefreshAuth,
  } = usePortalAuth('buyer');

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

createRoot(document.getElementById('root')!).render(<StoreEntryApp />);
