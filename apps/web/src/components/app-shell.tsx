import {
  Briefcase,
  CalendarCheck,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useCurrentUser, useLogout } from '../features/auth/auth-hooks';
import { useQuery } from '@tanstack/react-query';
import { ManualLeadModal } from '../features/leads/manual-lead-modal';
import { BrandLogo } from './brand-logo';
import { NotificationBell } from './notification-bell';
import { Button } from './ui/button';
import { getDateFieldVisitStats, getSavedLeads } from '../lib/api';

const navigation = [
  { label: 'Overview', to: '/dashboard', icon: LayoutDashboard, end: true },
  { label: 'Find Leads', to: '/search', icon: Search, end: false },
  { label: 'Saved Leads', to: '/leads', icon: Users, end: false },
  { label: 'Search History', to: '/history', icon: History, end: false },
  { label: 'Exports', to: '/exports', icon: FileSpreadsheet, end: false },
] as const;

const fieldOpsNavigation = [
  { label: 'Field Ops', to: '/field-ops', icon: Briefcase, end: true },
  { label: 'Visits', to: '/field-ops/visits', icon: CalendarCheck, end: false },
  { label: 'Teams', to: '/field-ops/teams', icon: Users, end: false },
] as const;

const adminFieldOpsNavigation = [
  { label: 'Managers', to: '/field-ops/managers', icon: MapPin, end: false },
  { label: 'Access Codes', to: '/field-ops/access-codes', icon: ShieldCheck, end: false },
] as const;

const activityStorageKey = 'leadsphere:last-activity-at';
const activityWriteThrottleMilliseconds = 30_000;

function NavItem({
  label,
  to,
  icon: Icon,
  end,
  badge,
  badgeColor = 'sky',
  onNavigate,
}: {
  label: string;
  to: string;
  icon: React.ElementType;
  end: boolean;
  badge?: number | string | undefined;
  badgeColor?: 'sky' | 'emerald' | 'amber';
  onNavigate?: (() => void) | undefined;
}) {
  const badgeClasses =
    badgeColor === 'emerald'
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
      : badgeColor === 'amber'
        ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
        : 'bg-sky-500/20 text-sky-300 border-sky-500/30';

  return (
    <NavLink
      className={({ isActive }) =>
        `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition active:scale-[0.98] ${
          isActive
            ? 'bg-sky-400/15 text-sky-200 ring-1 ring-inset ring-sky-300/20'
            : 'text-slate-400 hover:bg-white/[.05] hover:text-white active:bg-white/[.08]'
        }`
      }
      end={end}
      onClick={onNavigate}
      to={to}
    >
      <div className="flex items-center gap-3 min-w-0">
        <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
        <span className="truncate">{label}</span>
      </div>
      {badge !== undefined && Number(badge) > 0 && (
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${badgeClasses} shrink-0`}
        >
          {badge}
        </span>
      )}
    </NavLink>
  );
}

function NavigationLinks({
  onNavigate,
  userRole,
}: {
  onNavigate?: (() => void) | undefined;
  userRole?: string | undefined;
}) {
  const isFieldOps =
    userRole === 'ADMIN' ||
    userRole === 'MANAGER' ||
    userRole === 'MEMBER' ||
    userRole === 'FIELD_EXECUTIVE' ||
    userRole === 'LEAD_EXECUTIVE_MANAGER';

  const todayDateStr = new Date().toISOString().slice(0, 10);

  const { data: savedLeads = [] } = useQuery({
    queryKey: ['saved-leads'],
    queryFn: () => getSavedLeads(),
    staleTime: 10_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const { data: todayStats } = useQuery({
    queryKey: ['field-visit-date-stats', todayDateStr, 'all'],
    queryFn: () => getDateFieldVisitStats({ date: todayDateStr }),
    staleTime: 10_000,
    enabled: isFieldOps,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const savedCount = savedLeads.length;
  const todayVisitsCount = todayStats?.total ?? 0;

  return (
    <nav aria-label="Application navigation" className="space-y-1">
      {navigation.map(({ label, to, icon, end }) => (
        <NavItem
          key={to}
          label={label}
          to={to}
          icon={icon}
          end={end}
          badge={to === '/leads' && savedCount > 0 ? savedCount : undefined}
          badgeColor="sky"
          onNavigate={onNavigate}
        />
      ))}
      {isFieldOps && (
        <>
          <div className="mt-4 mb-1.5 px-3">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              Field Operations
            </p>
          </div>
          {fieldOpsNavigation.map(({ label, to, icon, end }) => (
            <NavItem
              key={to}
              label={label}
              to={to}
              icon={icon}
              end={end}
              badge={
                to === '/field-ops/visits' && todayVisitsCount > 0
                  ? todayVisitsCount
                  : to === '/field-ops' && todayVisitsCount > 0
                    ? todayVisitsCount
                    : undefined
              }
              badgeColor={to === '/field-ops/visits' ? 'emerald' : 'sky'}
              onNavigate={onNavigate}
            />
          ))}
          {userRole === 'ADMIN' &&
            adminFieldOpsNavigation.map(({ label, to, icon, end }) => (
              <NavItem
                key={to}
                label={label}
                to={to}
                icon={icon}
                end={end}
                onNavigate={onNavigate}
              />
            ))}
        </>
      )}
    </nav>
  );
}

export function AppShell({ children }: PropsWithChildren) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showGlobalManualLead, setShowGlobalManualLead] = useState(false);
  const currentUser = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const user = currentUser.data?.user;
  const logoutInProgress = useRef(false);

  // Admin sessions remain valid for 24 hours; Manager and Field Executive sessions for 1 hour
  const idleTimeoutMilliseconds =
    user?.role === 'ADMIN' ? 24 * 60 * 60 * 1_000 : 1 * 60 * 60 * 1_000;

  const endSession = useCallback(
    async (expired: boolean) => {
      if (logoutInProgress.current) return;
      logoutInProgress.current = true;
      localStorage.removeItem(activityStorageKey);
      try {
        await logout.mutateAsync();
      } finally {
        await navigate('/login', {
          replace: true,
          state: expired ? { sessionExpired: true } : undefined,
        });
      }
    },
    [logout, navigate],
  );
  const endSessionRef = useRef(endSession);

  useEffect(() => {
    endSessionRef.current = endSession;
  }, [endSession]);

  useEffect(() => {
    let lastWrite = Number(localStorage.getItem(activityStorageKey));
    if (!Number.isFinite(lastWrite) || lastWrite <= 0) {
      lastWrite = Date.now();
      localStorage.setItem(activityStorageKey, String(lastWrite));
    }

    const checkForExpiry = () => {
      const lastActivity = Number(localStorage.getItem(activityStorageKey));
      if (Number.isFinite(lastActivity) && Date.now() - lastActivity >= idleTimeoutMilliseconds) {
        void endSessionRef.current(true);
        return true;
      }
      return false;
    };
    const markActivity = () => {
      const now = Date.now();
      if (now - lastWrite < activityWriteThrottleMilliseconds) return;
      lastWrite = now;
      localStorage.setItem(activityStorageKey, String(now));
    };
    const handleFocus = () => {
      if (!checkForExpiry()) markActivity();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') handleFocus();
    };

    const activityEvents = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const;
    for (const event of activityEvents)
      window.addEventListener(event, markActivity, { passive: true });
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = window.setInterval(checkForExpiry, 15_000);
    checkForExpiry();

    return () => {
      for (const event of activityEvents) window.removeEventListener(event, markActivity);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, []);

  async function handleLogout() {
    await endSession(false);
  }

  const profile = (
    <div className="rounded-2xl border border-white/10 bg-white/[.03] p-3 flex-shrink-0">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-sky-500/20 text-sky-300 font-bold text-xs border border-sky-400/30">
          {(user?.displayName || user?.email || 'U').charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-white">{user?.displayName || 'User'}</p>
          <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
        </div>
      </div>
      <Button
        className="mt-2.5 w-full justify-start text-xs h-7 px-2.5 text-slate-400 hover:text-white"
        disabled={logout.isPending}
        onClick={() => void handleLogout()}
        variant="ghost"
      >
        <LogOut className="h-3.5 w-3.5 mr-1.5" />
        {logout.isPending ? 'Logging out…' : 'Logout'}
      </Button>
    </div>
  );

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-transparent text-white relative">
      {/* Ambient glowing aura effects */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-60">
        <div className="absolute -top-40 left-1/4 h-[500px] w-[500px] rounded-full bg-sky-500/10 blur-[130px]" />
        <div className="absolute top-1/3 -right-20 h-[600px] w-[600px] rounded-full bg-indigo-500/10 blur-[150px]" />
        <div className="absolute -bottom-20 left-1/3 h-[500px] w-[500px] rounded-full bg-emerald-500/8 blur-[140px]" />
      </div>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-white/10 bg-slate-950/80 p-4 backdrop-blur-2xl lg:flex lg:flex-col shadow-2xl">
        <div className="flex-shrink-0">
          <div className="flex items-center justify-between px-2 py-1">
            <NavLink aria-label="LeadSphere dashboard" className="block" to="/dashboard">
              <BrandLogo />
            </NavLink>
            <NotificationBell />
          </div>
          <div className="mt-3 mb-3">
            <Button
              onClick={() => setShowGlobalManualLead(true)}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs h-9 gap-2 shadow-lg shadow-emerald-950/40 rounded-xl transition"
            >
              <Plus className="h-4 w-4" />
              Capture Lead
            </Button>
          </div>
          <div className="h-px bg-white/10 mb-3" />
        </div>

        <div className="flex-1 overflow-y-auto min-h-0 pr-1 space-y-3 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.15)_transparent]">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-[.24em] text-slate-500">
            Workspace
          </p>
          <NavigationLinks userRole={user?.role} />
        </div>

        <div className="flex-shrink-0 pt-3 border-t border-white/10 mt-2">{profile}</div>
      </aside>


      {/* Mobile Header */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-white/10 bg-slate-950/80 px-3 sm:px-4 backdrop-blur-2xl lg:hidden shadow-lg">
        <NavLink aria-label="LeadSphere dashboard" to="/dashboard">
          <BrandLogo />
        </NavLink>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <NotificationBell />
          <Button
            size="sm"
            onClick={() => setShowGlobalManualLead(true)}
            className="h-8 text-xs bg-emerald-600 hover:bg-emerald-500 text-white gap-1 px-2.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden xs:inline">Add Lead</span>
          </Button>
          <Button
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation"
            onClick={() => setMobileOpen((open) => !open)}
            size="icon"
            variant="outline"
            className="h-8 w-8"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
        </div>
      </header>

      {mobileOpen ? (
        <div className="fixed inset-0 z-30 flex bg-slate-950/80 pt-16 backdrop-blur-md lg:hidden">
          {/* Backdrop button to click outside */}
          <button
            aria-label="Close navigation"
            className="min-w-0 flex-1 cursor-default"
            onClick={() => setMobileOpen(false)}
            type="button"
          />
          <aside className="relative flex h-full w-[min(86vw,320px)] flex-col border-l border-white/10 bg-slate-950/95 p-4 shadow-2xl backdrop-blur-2xl">
            <div className="mb-3 flex-shrink-0">
              <Button
                onClick={() => {
                  setMobileOpen(false);
                  setShowGlobalManualLead(true);
                }}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs h-9 gap-2 shadow-lg shadow-emerald-950/40 rounded-xl"
              >
                <Plus className="h-4 w-4" />
                Capture Lead
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto min-h-0 pr-1 space-y-3 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.15)_transparent]">
              <NavigationLinks onNavigate={() => setMobileOpen(false)} userRole={user?.role} />
            </div>
            <div className="flex-shrink-0 pt-3 border-t border-white/10 mt-2">{profile}</div>
          </aside>
        </div>
      ) : null}

      <div className="relative z-10 min-h-screen pt-16 lg:pl-64 lg:pt-0">{children}</div>

      {showGlobalManualLead && <ManualLeadModal onClose={() => setShowGlobalManualLead(false)} />}
    </div>
  );
}
