import { createBrowserRouter } from 'react-router-dom';
import { GuestRoute, ProtectedRoute } from '../features/auth/auth-route';
import { LoginPage } from '../features/auth/login-page';
import { RegisterPage } from '../features/auth/register-page';
import { DashboardPage } from '../features/dashboard/dashboard-page';
import { LandingPage } from '../features/landing/landing-page';
import { NotFoundPage } from '../features/system/not-found-page';
import { SearchPage } from '../features/search/search-page';
import { SearchResultsPage } from '../features/search/search-results-page';
import { SavedLeadsPage } from '../features/leads/saved-leads-page';
import { HistoryPage } from '../features/history/history-page';
import { ExportsPage } from '../features/exports/exports-page';
import { FieldOpsOverviewPage } from '../features/field-ops/field-ops-overview-page';
import { FieldVisitsPage } from '../features/field-ops/field-visits-page';
import { VisitDetailsPage } from '../features/field-ops/visit-details-page';
import { TeamsPage } from '../features/field-ops/teams-page';
import { ManagersPage } from '../features/field-ops/managers-page';
import { AccessCodesPage } from '../features/field-ops/access-codes-page';

export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  {
    path: '/login',
    element: (
      <GuestRoute>
        <LoginPage />
      </GuestRoute>
    ),
  },
  {
    path: '/register',
    element: (
      <GuestRoute>
        <RegisterPage />
      </GuestRoute>
    ),
  },
  {
    path: '/dashboard',
    element: (
      <ProtectedRoute>
        <DashboardPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/search',
    element: (
      <ProtectedRoute>
        <SearchPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/search/:searchId',
    element: (
      <ProtectedRoute>
        <SearchResultsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/leads',
    element: (
      <ProtectedRoute>
        <SavedLeadsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/history',
    element: (
      <ProtectedRoute>
        <HistoryPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/exports',
    element: (
      <ProtectedRoute>
        <ExportsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/field-ops',
    element: (
      <ProtectedRoute>
        <FieldOpsOverviewPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/field-ops/visits',
    element: (
      <ProtectedRoute>
        <FieldVisitsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/field-ops/visits/:visitId',
    element: (
      <ProtectedRoute>
        <VisitDetailsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/field-ops/teams',
    element: (
      <ProtectedRoute>
        <TeamsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/field-ops/managers',
    element: (
      <ProtectedRoute>
        <ManagersPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/field-ops/access-codes',
    element: (
      <ProtectedRoute>
        <AccessCodesPage />
      </ProtectedRoute>
    ),
  },
  { path: '*', element: <NotFoundPage /> },
]);
