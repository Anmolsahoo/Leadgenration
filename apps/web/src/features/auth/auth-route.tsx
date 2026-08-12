import type { PropsWithChildren } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AppShell } from '../../components/app-shell';
import { BrandLogo } from '../../components/brand-logo';
import { useCurrentUser } from './auth-hooks';

export function ProtectedRoute({ children }: PropsWithChildren) {
  const location = useLocation();
  const currentUser = useCurrentUser();

  if (currentUser.isPending) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 text-slate-300">
        <div className="flex flex-col items-center gap-5" role="status">
          <BrandLogo />
          <div className="flex items-center gap-3 text-sm">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
            Restoring your session…
          </div>
        </div>
      </main>
    );
  }

  if (!currentUser.data) {
    return <Navigate replace state={{ from: location.pathname }} to="/login" />;
  }

  return <AppShell>{children}</AppShell>;
}

export function GuestRoute({ children }: PropsWithChildren) {
  const currentUser = useCurrentUser();
  if (currentUser.isPending) return null;
  if (currentUser.data) return <Navigate replace to="/dashboard" />;
  return children;
}
