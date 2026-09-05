import {
  BarChart3,
  Briefcase,
  Calendar,
  ExternalLink,
  FileSpreadsheet,
  History,
  MapPin,
  Search,
  ShieldCheck,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { useCurrentUser } from '../auth/auth-hooks';
import { getDashboardSummary, getSavedLeads, listFieldVisits } from '../../lib/api';

interface MetricItem {
  label: string;
  value: number;
  icon: LucideIcon;
  colorClass: string;
}

export function DashboardPage() {
  const currentUser = useCurrentUser();
  const user = currentUser.data?.user;

  const summary = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: ({ signal }) => getDashboardSummary(signal),
    refetchInterval: 3000,
  });

  const savedLeadsQuery = useQuery({
    queryKey: ['saved-leads-dashboard'],
    queryFn: () => getSavedLeads(),
    refetchInterval: 3000,
  });

  const visitsQuery = useQuery({
    queryKey: ['field-visits-dashboard'],
    queryFn: () => listFieldVisits(),
    refetchInterval: 3000,
  });

  const savedLeads = savedLeadsQuery.data || [];
  const visits = visitsQuery.data || [];

  const upcomingVisits = visits.filter((v) => v.status !== 'COMPLETED' && v.status !== 'CANCELLED');

  const metrics: MetricItem[] = [
    {
      label: 'Searches This Month',
      value: summary.data?.searchesThisMonth ?? 0,
      icon: Search,
      colorClass: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
    {
      label: 'Discovered Places',
      value: summary.data?.businessesDiscovered ?? 0,
      icon: BarChart3,
      colorClass: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    },
    {
      label: 'Total Saved Leads',
      value: summary.data?.savedLeads ?? savedLeads.length,
      icon: Users,
      colorClass: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      label: 'Scheduled Meetings',
      value: upcomingVisits.length,
      icon: Calendar,
      colorClass: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
  ];

  return (
    <main className="min-h-screen bg-transparent px-3 py-4 text-white sm:px-6 sm:py-8 lg:px-8">
      <section className="mx-auto max-w-7xl space-y-6 sm:space-y-8 py-4 sm:py-10">
        {/* Welcome Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b border-white/10 pb-5 sm:pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
              Authenticated Workspace
            </p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-white sm:text-4xl">
              Welcome back, {user?.displayName || 'User'}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              Real-time summary of saved leads, assigned managers, scheduled site meetings & field
              visits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <Button asChild size="default" className="text-xs sm:text-sm">
              <Link to="/search" className="flex items-center gap-2">
                <Search className="h-4 w-4" />
                Find New Leads
              </Link>
            </Button>
            <Button asChild variant="outline" size="default" className="text-xs sm:text-sm">
              <Link to="/field-ops" className="flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-purple-400" />
                Field Ops Hub
              </Link>
            </Button>
          </div>
        </div>

        {/* Top Key Metric Cards */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
          {metrics.map(({ label, value, icon: Icon, colorClass }) => (
            <div
              key={label}
              className="rounded-2xl border border-white/10 bg-slate-900/60 p-3.5 sm:p-5 backdrop-blur shadow-lg flex items-center gap-3 sm:gap-3.5"
            >
              <div
                className={`flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border ${colorClass}`}
              >
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-3xl font-bold tracking-tight text-white">{value}</p>
                <p className="text-[11px] sm:text-xs text-slate-400 font-medium truncate">{label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Dashboard Navigation Bar */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button asChild size="default" variant="outline">
            <Link to="/leads">
              <Users className="mr-2 h-4 w-4 text-emerald-400" />
              View Saved Leads ({savedLeads.length})
            </Link>
          </Button>
          <Button asChild size="default" variant="outline">
            <Link to="/field-ops">
              <Calendar className="mr-2 h-4 w-4 text-sky-400" />
              View All Site Visits ({visits.length})
            </Link>
          </Button>
          <Button asChild size="default" variant="outline">
            <Link to="/history">
              <History className="mr-2 h-4 w-4 text-purple-400" />
              Search History
            </Link>
          </Button>
          <Button asChild size="default" variant="outline">
            <Link to="/exports">
              <FileSpreadsheet className="mr-2 h-4 w-4 text-amber-400" />
              Export Reports
            </Link>
          </Button>
        </div>

        {/* Main Content Grid: Recent Saved Leads & Scheduled Visits */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Recent Saved Leads (7 cols on lg) */}
          <div className="lg:col-span-7 space-y-4 rounded-2xl border border-white/10 bg-slate-900/60 p-4 sm:p-6 backdrop-blur shadow-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Users className="h-5 w-5 text-emerald-400" />
                  Saved Leads & Manager Assignments
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Showing your saved leads with assigned managers and follow-up dates
                </p>
              </div>
              <Link
                to="/leads"
                className="text-xs font-semibold text-sky-400 hover:text-sky-300 hover:underline flex items-center gap-1"
              >
                See All <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {savedLeads.slice(0, 6).map((lead) => (
                <div
                  key={lead.id}
                  className="rounded-xl border border-white/10 bg-white/[.02] p-3.5 hover:bg-white/[.04] transition space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-white truncate">
                        {lead.business.name}
                      </h3>
                      <p className="text-xs text-slate-400 truncate">
                        {lead.business.category} • {lead.business.type}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-400 border border-emerald-500/20 shrink-0">
                      {lead.stage || 'NEW'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300 pt-1 border-t border-white/5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <User className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                      <span className="text-slate-400 text-[11px]">Assigned Manager:</span>
                      <span className="font-medium text-white truncate text-[11px]">
                        {lead.assignedPerson || lead.assignedToName || 'Self / Admin'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 min-w-0">
                      <MapPin className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                      <span className="text-slate-400 text-[11px]">Location:</span>
                      <span className="font-medium text-white truncate text-[11px]">
                        {lead.business.address.city || 'India'}
                      </span>
                    </div>
                  </div>

                  {lead.createdAt && (
                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                      <span>Saved Date: {new Date(lead.createdAt).toLocaleDateString()}</span>
                      <span className="text-sky-300 font-medium">Status: {lead.status}</span>
                    </div>
                  )}
                </div>
              ))}

              {savedLeads.length === 0 && (
                <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-white">No saved leads found yet</p>
                  <p className="text-xs text-slate-400">
                    Search for local businesses and click Save Lead to track them here.
                  </p>
                  <Button asChild size="sm">
                    <Link to="/search">Find Leads Now</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Scheduled Meetings & Visits (5 cols on lg) */}
          <div className="lg:col-span-5 space-y-4 rounded-2xl border border-white/10 bg-slate-900/60 p-4 sm:p-6 backdrop-blur shadow-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-amber-400" />
                  Upcoming Visits & Meetings
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Scheduled site meetings from today onward
                </p>
              </div>
              <Link
                to="/field-ops"
                className="text-xs font-semibold text-sky-400 hover:text-sky-300 hover:underline flex items-center gap-1"
              >
                Calendar Hub <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {upcomingVisits.slice(0, 6).map((visit) => (
                <div
                  key={visit.id}
                  className="rounded-xl border border-white/10 bg-white/[.02] p-3.5 hover:bg-white/[.04] transition space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-white truncate">
                        {visit.leadName || visit.purpose || 'Client Visit'}
                      </h3>
                      <p className="text-xs text-sky-300 font-medium">
                        🗓️ {visit.scheduledDate}{' '}
                        {visit.scheduledTime ? `at ${visit.scheduledTime}` : ''}
                      </p>
                    </div>
                    <span className="rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-blue-400 border border-blue-500/20 shrink-0">
                      {visit.status}
                    </span>
                  </div>

                  {visit.visitAddress && (
                    <p className="text-[11px] text-slate-300 flex items-center gap-1 truncate">
                      <MapPin className="h-3 w-3 text-rose-400 shrink-0" />
                      {visit.visitAddress}
                    </p>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-white/5">
                    <span>Executive: {visit.executiveName || 'Assigned'}</span>
                    <Link to="/field-ops" className="text-sky-400 font-semibold hover:underline">
                      View Agenda →
                    </Link>
                  </div>
                </div>
              ))}

              {upcomingVisits.length === 0 && (
                <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-white">No upcoming meetings scheduled</p>
                  <p className="text-xs text-slate-400">
                    Schedule in-person site visits and meetings from the Field Ops Hub.
                  </p>
                  <Button asChild size="sm">
                    <Link to="/field-ops">Schedule Meeting</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Protection Info */}
        <Card className="max-w-xl p-5 border-white/10 bg-slate-900/40">
          <div className="flex items-start gap-3.5">
            <span className="rounded-xl bg-emerald-400/10 p-2.5 text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Automated Real-Time Synchronization Active
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                All saved leads, assigned managers, follow-ups, and scheduled site meetings update
                dynamically across your workspace.
              </p>
              <p className="mt-2 text-xs font-mono text-slate-300">{user?.email}</p>
            </div>
          </div>
        </Card>
      </section>
    </main>
  );
}
