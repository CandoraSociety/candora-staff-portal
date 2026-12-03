import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import AppChangeRequestButton from '@/components/appchanges/AppChangeRequestButton';
import MicrosoftRibbon from '@/components/layout/MicrosoftRibbon';
import GlobalTabBar from '@/components/layout/GlobalTabBar';
import { TestModeRibbon } from '@/components/shared/TestModeControls';
import { isBoardPortalTab } from '@/lib/boardPortal';

const DefaultFallback = () => (
  <div className="fixed inset-0 flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
  </div>
);

export default function ProtectedRoute({ fallback = <DefaultFallback />, unauthenticatedElement }) {
  const { isAuthenticated, isLoadingAuth, authChecked, authError, employerProfile, checkUserAuth } = useAuth();

  useEffect(() => {
    if (!authChecked && !isLoadingAuth) {
      checkUserAuth();
    }
  }, [authChecked, isLoadingAuth, checkUserAuth]);

  if (isLoadingAuth || !authChecked) {
    return fallback;
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    }
    return unauthenticatedElement;
  }

  if (!isAuthenticated) {
    return unauthenticatedElement;
  }

  // Employer-portal users are isolated from the main app.
  if (employerProfile) {
    return <Navigate to="/employer-portal" replace />;
  }

  // A board member who came in through their portal link sees only the board
  // portal — the staff portal tab bar and its other portals stay out of sight.
  if (isBoardPortalTab()) {
    return <Outlet />;
  }

  return (
    <>
      <TestModeRibbon />
      <GlobalTabBar />
      <Outlet />
      <AppChangeRequestButton />
      <MicrosoftRibbon />
    </>
  );
}