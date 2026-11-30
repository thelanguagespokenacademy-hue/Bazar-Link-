import { createRoot } from 'react-dom/client';
import '../index.css';
import { usePortalAuth } from '../shared/hooks/usePortalAuth';
import { AdminPortal } from '../portals/admin/AdminPortal';

function AdminEntryApp() {
  const {
    firebaseUser,
    profile,
    authLoading,
    authError,
    handleSignIn,
    handleSignOut,
    handleRefreshAuth,
  } = usePortalAuth('admin');

  return (
    <AdminPortal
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

createRoot(document.getElementById('root')!).render(<AdminEntryApp />);
