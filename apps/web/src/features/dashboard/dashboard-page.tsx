import {
  AlertCircle,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Flame,
  History,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Trophy,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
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
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const summary = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: ({ signal }) => getDashboardSummary(signal),
    enabled: Boolean(user),
    refetchInterval: 3000,
  });

  const savedLeadsQuery = useQuery({
    queryKey: ['saved-leads-dashboard'],
    queryFn: () => getSavedLeads(),
    enabled: Boolean(user),
    refetchInterval: 3000,
  });

  const visitsQuery = useQuery({
    queryKey: ['field-visits-dashboard'],
    queryFn: () => listFieldVisits(),
    enabled: Boolean(user),
    refetchInterval: 3000,
  });

  const savedLeads = savedLeadsQuery.data || [];
  const visits = visitsQuery.data || [];

  const upcomingVisits = visits.filter((v) => v.status !== 'COMPLETED' && v.status !== 'CANCELLED');

  const meetingScheduledLeads = savedLeads
    .filter(
      (l) =>
        l.stage === 'MEETING_SCHEDULED' ||
        (l.nextFollowUpAt && new Date(l.nextFollowUpAt) >= new Date()) ||
        (l.followUpAt && new Date(l.followUpAt) >= new Date()),
    )
    .filter((l) => !upcomingVisits.some((v) => v.leadId === l.id));

  const totalSavedCount = Math.max(summary.data?.savedLeads ?? 0, savedLeads.length);
  const totalMeetingsCount = Math.max(
    summary.data?.scheduledMeetings ?? 0,
    upcomingVisits.length + meetingScheduledLeads.length,
    upcomingVisits.length,
  );

  const stageCounts = {
    new: savedLeads.filter((l) => (l.stage || 'NEW') === 'NEW').length,
    contacted: savedLeads.filter((l) => l.stage === 'CONTACTED').length,
    qualified: savedLeads.filter((l) => l.stage === 'QUALIFIED').length,
    meeting: savedLeads.filter((l) => l.stage === 'MEETING_SCHEDULED').length,
    won: savedLeads.filter((l) => l.stage === 'WON').length,
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['field-visits-dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['saved-leads'] }),
        queryClient.invalidateQueries({ queryKey: ['field-visits'] }),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const metrics: MetricItem[] = [
    {
      label: 'Total Saved Leads',
      value: totalSavedCount,
      icon: Users,
      colorClass: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      label: 'Scheduled Meetings',
      value: totalMeetingsCount,
      icon: Calendar,
      colorClass: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      label: 'Discovered Places',
      value: summary.data?.businessesDiscovered ?? 0,
      icon: Building2,
      colorClass: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      label: 'Hot Leads (80+)',
      value: summary.data?.hotLeads ?? 0,
      icon: Flame,
      colorClass: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    },
    {
      label: 'Qualified',
      value: stageCounts.qualified,
      icon: CheckCircle2,
      colorClass: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    },
    {
      label: 'Deal is Won',
      value: stageCounts.won,
      icon: Trophy,
      colorClass: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
  ];

  const allUpcomingMeetings = [
    ...upcomingVisits.map((v) => ({
      id: v.id,
      title: v.clientCompany || v.clientName || v.leadName || v.purpose || 'Client Visit',
      dateStr: `🗓️ ${v.scheduledDate}${v.scheduledTime ? ` at ${v.scheduledTime}` : ''}`,
      status: v.status,
      statusClass: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
      address: v.clientAddress || v.visitAddress,
      person: `Executive: ${v.executiveName || 'Assigned'}`,
      link: '/field-ops',
      linkText: 'View Agenda →',
    })),
    ...meetingScheduledLeads.map((l) => ({
      id: `lead-meeting-${l.id}`,
      title: l.business.name,
      dateStr: l.nextFollowUpAt || l.followUpAt
        ? `🗓️ ${new Date(l.nextFollowUpAt || l.followUpAt!).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}`
        : '🗓️ Meeting Scheduled',
      status: l.stage === 'MEETING_SCHEDULED' ? 'MEETING' : 'FOLLOW UP',
      statusClass: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      address: l.business.address.city || l.business.address.fullAddress,
      person: `Manager: ${l.assignedPerson || l.assignedToName || 'Self / Admin'}`,
      link: '/leads',
      linkText: 'Open Lead Details →',
    })),
  ];

  const hasAnyError = summary.isError || savedLeadsQuery.isError;
  const isMetricsLoading = (summary.isPending || savedLeadsQuery.isPending) && !summary.data;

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
              Real-time automatic dashboard of saved leads, assigned managers, scheduled site meetings & field
              visits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <Button
              variant="outline"
              size="default"
              className="text-xs sm:text-sm border-white/10 text-slate-300 hover:text-white"
              onClick={handleRefresh}
              disabled={isRefreshing}
            >
              <RefreshCw className={`h-4 w-4 mr-1.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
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

        {/* Error Notification if data fetching failed */}
        {hasAnyError && (
          <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-center space-y-2">
            <div className="flex items-center justify-center gap-2 text-rose-300 text-sm font-semibold">
              <AlertCircle className="h-4 w-4" />
              <span>Could not refresh some dashboard data</span>
            </div>
            <p className="text-xs text-rose-300/80 max-w-md mx-auto">
              {summary.error instanceof Error
                ? summary.error.message
                : savedLeadsQuery.error instanceof Error
                  ? savedLeadsQuery.error.message
                  : 'An error occurred while loading dashboard statistics.'}
            </p>
            <Button
              size="sm"
              variant="outline"
              className="border-rose-500/30 text-rose-300 hover:bg-rose-500/10 mx-auto"
              onClick={handleRefresh}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry Reload
            </Button>
          </div>
        )}

        {/* Top Key Metric Cards */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-6">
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
                {isMetricsLoading ? (
                  <div className="h-8 w-12 rounded bg-white/10 animate-pulse my-0.5" />
                ) : (
                  <p className="text-xl sm:text-3xl font-bold tracking-tight text-white">{value}</p>
                )}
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
              {allUpcomingMeetings.slice(0, 6).map((meeting) => (
                <div
                  key={meeting.id}
                  className="rounded-xl border border-white/10 bg-white/[.02] p-3.5 hover:bg-white/[.04] transition space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-white truncate">
                        {meeting.title}
                      </h3>
                      <p className="text-xs text-sky-300 font-medium">
                        {meeting.dateStr}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border shrink-0 ${meeting.statusClass}`}>
                      {meeting.status}
                    </span>
                  </div>

                  {meeting.address && (
                    <p className="text-[11px] text-slate-300 flex items-center gap-1 truncate">
                      <MapPin className="h-3 w-3 text-rose-400 shrink-0" />
                      {meeting.address}
                    </p>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-white/5">
                    <span>{meeting.person}</span>
                    <Link to={meeting.link} className="text-sky-400 font-semibold hover:underline">
                      {meeting.linkText}
                    </Link>
                  </div>
                </div>
              ))}

              {allUpcomingMeetings.length === 0 && (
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
