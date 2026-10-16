import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { GuestRoute, ProtectedRoute } from '../features/auth/auth-route';

const LandingPage = lazy(() =>
  import('../features/landing/landing-page').then((m) => ({ default: m.LandingPage })),
);
const LoginPage = lazy(() =>
  import('../features/auth/login-page').then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('../features/auth/register-page').then((m) => ({ default: m.RegisterPage })),
);
const DashboardPage = lazy(() =>
  import('../features/dashboard/dashboard-page').then((m) => ({ default: m.DashboardPage })),
);
const SearchPage = lazy(() =>
  import('../features/search/search-page').then((m) => ({ default: m.SearchPage })),
);
const SearchResultsPage = lazy(() =>
  import('../features/search/search-results-page').then((m) => ({ default: m.SearchResultsPage })),
);
const SavedLeadsPage = lazy(() =>
  import('../features/leads/saved-leads-page').then((m) => ({ default: m.SavedLeadsPage })),
);
const HistoryPage = lazy(() =>
  import('../features/history/history-page').then((m) => ({ default: m.HistoryPage })),
);
const ExportsPage = lazy(() =>
  import('../features/exports/exports-page').then((m) => ({ default: m.ExportsPage })),
);
const FieldOpsOverviewPage = lazy(() =>
  import('../features/field-ops/field-ops-overview-page').then((m) => ({
    default: m.FieldOpsOverviewPage,
  })),
);
const FieldVisitsPage = lazy(() =>
  import('../features/field-ops/field-visits-page').then((m) => ({ default: m.FieldVisitsPage })),
);
const VisitDetailsPage = lazy(() =>
  import('../features/field-ops/visit-details-page').then((m) => ({ default: m.VisitDetailsPage })),
);
const TeamsPage = lazy(() =>
  import('../features/field-ops/teams-page').then((m) => ({ default: m.TeamsPage })),
);
const ManagersPage = lazy(() =>
  import('../features/field-ops/managers-page').then((m) => ({ default: m.ManagersPage })),
);
const AccessCodesPage = lazy(() =>
  import('../features/field-ops/access-codes-page').then((m) => ({ default: m.AccessCodesPage })),
);
const NotFoundPage = lazy(() =>
  import('../features/system/not-found-page').then((m) => ({ default: m.NotFoundPage })),
);

function PageSuspense({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center bg-slate-950 text-slate-400">
          <div className="flex items-center gap-3 text-sm">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
            <span>Loading LeadSphere…</span>
          </div>
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <PageSuspense>
        <LandingPage />
      </PageSuspense>
    ),
  },
  {
    path: '/login',
    element: (
      <GuestRoute>
        <PageSuspense>
          <LoginPage />
        </PageSuspense>
      </GuestRoute>
    ),
  },
  {
    path: '/register',
    element: (
      <GuestRoute>
        <PageSuspense>
          <RegisterPage />
        </PageSuspense>
      </GuestRoute>
    ),
  },
  {
    path: '/dashboard',
    element: (
      <ProtectedRoute>
        <PageSuspense>
          <DashboardPage />
        </PageSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/search',
    element: (
      <ProtectedRoute>
        <PageSuspense>
          <SearchPage />
        </PageSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/search/:searchId',
    element: (
      <ProtectedRoute>
        <PageSuspense>
          <SearchResultsPage />
        </PageSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/leads',
    element: (
      <ProtectedRoute>
        <PageSuspense>
          <SavedLeadsPage />
        </PageSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/history',
    element: (
      <ProtectedRoute>
        <PageSuspense>
          <HistoryPage />
        </PageSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/exports',
    element: (
      <ProtectedRoute>
        <PageSuspense>
          <ExportsPage />
        </PageSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/field-ops',
    element: (
      <ProtectedRoute>
        <PageSuspense>
          <FieldOpsOverviewPage />
        </PageSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/field-ops/visits',
    element: (
      <ProtectedRoute>
        <PageSuspense>
          <FieldVisitsPage />
        </PageSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/field-ops/visits/:visitId',
    element: (
      <ProtectedRoute>
        <PageSuspense>
          <VisitDetailsPage />
        </PageSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/field-ops/teams',
    element: (
      <ProtectedRoute>
        <PageSuspense>
          <TeamsPage />
        </PageSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/field-ops/managers',
    element: (
      <ProtectedRoute>
        <PageSuspense>
          <ManagersPage />
        </PageSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/field-ops/access-codes',
    element: (
      <ProtectedRoute>
        <PageSuspense>
          <AccessCodesPage />
        </PageSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '*',
    element: (
      <PageSuspense>
        <NotFoundPage />
      </PageSuspense>
    ),
  },
]);
