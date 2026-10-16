import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Award,
  BarChart3,
  Briefcase,
  Calendar,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit3,
  Filter,
  Layers,
  MapPin,
  Navigation,
  PhoneCall,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  User,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  normalizeUserRole,
  type LeadFollowUp,
  type LeadPriority,
  type LeadStage,
  type LeadStatus,
  type SavedLead,
} from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { SelectDropdown } from '../../components/ui/select-dropdown';
import { toast } from '../../components/ui/toast';
import { useCurrentUser } from '../auth/auth-hooks';
import {
  cancelLeadFollowUp,
  completeLeadFollowUp,
  getExecutives,
  getLeadActivities,
  getLeadFollowUps,
  getLeadOverviewStats,
  getLeadVisits,
  getSavedLeads,
} from '../../lib/api';
import { ExecutivePerformanceTab } from './executive-performance-tab';
import { LeadActivityModal } from './lead-activity-modal';
import { LeadAssignmentModal } from './lead-assignment-modal';
import { LeadDateFilter, type LeadDateFilterType, toMonthKey } from './lead-date-filter';
import { LeadDetailDrawer } from './lead-detail-drawer';
import { LeadFollowUpModal } from './lead-followup-modal';
import { LeadReviewModal } from './lead-review-modal';
import { LeadVisitModal } from './lead-visit-modal';
import { ManualLeadModal } from './manual-lead-modal';
import { AiBusinessIntelligenceModal } from '../ai-intelligence/ai-business-intelligence-modal';

const stages: LeadStage[] = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'MEETING_SCHEDULED',
  'PROPOSAL',
  'NEGOTIATION',
  'WON',
  'LOST',
  'ON_HOLD',
];

const statuses: LeadStatus[] = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'INTERESTED',
  'FOLLOW_UP',
  'PROPOSAL',
  'WON',
  'CONVERTED',
  'LOST',
  'OPEN',
  'ACTIVE',
  'CLOSED',
  'ARCHIVED',
];

const priorities: LeadPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'URGENT'];

function toDayKey(dateStr?: string | null): string {
  if (!dateStr) return 'unknown';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'unknown';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatSavedDate(dateStr?: string | null): string {
  if (!dateStr) return 'Saved recently';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'Saved recently';

  const now = new Date();
  const todayKey = toDayKey(now.toISOString());
  const yest = new Date();
  yest.setDate(now.getDate() - 1);
  const yestKey = toDayKey(yest.toISOString());
  const dayKey = toDayKey(dateStr);

  const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (dayKey === todayKey) return `Saved today at ${timeStr}`;
  if (dayKey === yestKey) return `Saved yesterday at ${timeStr}`;
  return `Saved on ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

function getDayHeaderInfo(dayKey: string): {
  title: string;
  subtitle: string;
  isToday: boolean;
  isYesterday: boolean;
} {
  if (dayKey === 'unknown') {
    return { title: 'Other Dates', subtitle: '', isToday: false, isYesterday: false };
  }
  const [y, m, d] = dayKey.split('-');
  const targetDate = new Date(Number(y), Number(m) - 1, Number(d));

  const now = new Date();
  const todayKey = toDayKey(now.toISOString());

  const yest = new Date();
  yest.setDate(now.getDate() - 1);
  const yestKey = toDayKey(yest.toISOString());

  const weekday = targetDate.toLocaleDateString('en-US', { weekday: 'long' });
  const formatted = targetDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (dayKey === todayKey) {
    return {
      title: 'Today',
      subtitle: `${weekday}, ${formatted}`,
      isToday: true,
      isYesterday: false,
    };
  }
  if (dayKey === yestKey) {
    return {
      title: 'Yesterday',
      subtitle: `${weekday}, ${formatted}`,
      isToday: false,
      isYesterday: true,
    };
  }
  return {
    title: `${weekday}, ${formatted}`,
    subtitle: formatted,
    isToday: false,
    isYesterday: false,
  };
}

function filterByDay<T>(
  items: T[],
  filter: 'all' | 'today' | 'yesterday' | 'week' | 'custom',
  customDate: string,
  dateGetter: (item: T) => string | undefined,
): T[] {
  if (filter === 'all') return items;

  const now = new Date();
  const todayKey = toDayKey(now.toISOString());

  const yest = new Date();
  yest.setDate(now.getDate() - 1);
  const yestKey = toDayKey(yest.toISOString());

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(now.getDate() - 7);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  return items.filter((item) => {
    const raw = dateGetter(item);
    if (!raw) return false;
    const itemDay = toDayKey(raw);

    if (filter === 'today') return itemDay === todayKey;
    if (filter === 'yesterday') return itemDay === yestKey;
    if (filter === 'custom') return customDate ? itemDay === customDate : true;
    if (filter === 'week') {
      const itemDate = new Date(raw);
      return itemDate >= sevenDaysAgo && itemDate <= now;
    }
    return true;
  });
}

function groupItemsByDay<T>(
  items: T[],
  dateGetter: (item: T) => string | undefined,
): Array<{ dayKey: string; items: T[] }> {
  const map: Record<string, T[]> = {};
  for (const item of items) {
    const key = toDayKey(dateGetter(item));
    if (!map[key]) map[key] = [];
    map[key].push(item);
  }

  return Object.keys(map)
    .sort((a, b) => b.localeCompare(a))
    .map((dayKey) => ({ dayKey, items: map[dayKey]! }));
}

export function SavedLeadsPage() {
  const queryClient = useQueryClient();
  const authQuery = useCurrentUser();
  const user = authQuery.data?.user;
  const role = user?.role ?? 'USER';
  const normRole = normalizeUserRole(role);
  const isAdmin = normRole === 'ADMIN';
  const isManager = normRole === 'MANAGER';
  const isExecutive = normRole === 'MEMBER';
  const canAssign = isAdmin || isManager;

  const [activeTab, setActiveTab] = useState<
    'overview' | 'leads' | 'queue' | 'activities' | 'visits' | 'followups' | 'performance'
  >('leads');

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedExecutiveId, setSelectedExecutiveId] = useState<string>('all');
  const [selectedStage, setSelectedStage] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [savedLeadDateFilter, setSavedLeadDateFilter] = useState<LeadDateFilterType>('all');
  const [savedLeadCustomDate, setSavedLeadCustomDate] = useState<string>('');
  const [savedLeadCustomMonth, setSavedLeadCustomMonth] = useState<string>('');
  const [followUpFilter, setFollowUpFilter] = useState<
    'today' | 'upcoming' | 'overdue' | 'completed' | 'all'
  >('today');

  // Day-wise Filters for Activities and Visits
  const [activityDayFilter, setActivityDayFilter] = useState<
    'all' | 'today' | 'yesterday' | 'week' | 'custom'
  >('all');
  const [activityCustomDate, setActivityCustomDate] = useState<string>('');
  const [visitDayFilter, setVisitDayFilter] = useState<
    'all' | 'today' | 'yesterday' | 'week' | 'custom'
  >('all');
  const [visitCustomDate, setVisitCustomDate] = useState<string>('');

  // Modal / Drawer state
  const [selectedLeadForDetail, setSelectedLeadForDetail] = useState<string | null>(null);
  const [assigningLead, setAssigningLead] = useState<SavedLead | null>(null);
  const [reviewingLead, setReviewingLead] = useState<SavedLead | null>(null);
  const [activityLead, setActivityLead] = useState<SavedLead | null>(null);
  const [visitLead, setVisitLead] = useState<SavedLead | null>(null);
  const [followUpLead, setFollowUpLead] = useState<SavedLead | null>(null);
  const [editingFollowUp, setEditingFollowUp] = useState<LeadFollowUp | null>(null);
  const [isSchedulingFollowUp, setIsSchedulingFollowUp] = useState<boolean>(false);
  const [isAddingManualLead, setIsAddingManualLead] = useState<boolean>(false);
  const [aiModalLead, setAiModalLead] = useState<SavedLead | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Queries
  const leadsQuery = useQuery({
    queryKey: [
      'saved-leads',
      {
        executiveId: selectedExecutiveId !== 'all' ? selectedExecutiveId : undefined,
        stage: selectedStage !== 'all' ? selectedStage : undefined,
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
        priority: selectedPriority !== 'all' ? selectedPriority : undefined,
        search: searchTerm || undefined,
        scope: activeTab === 'queue' ? 'unassigned' : undefined,
      },
    ],
    queryFn: ({ signal }) =>
      getSavedLeads(
        {
          executiveId: selectedExecutiveId !== 'all' ? selectedExecutiveId : undefined,
          stage: selectedStage !== 'all' ? selectedStage : undefined,
          status: selectedStatus !== 'all' ? selectedStatus : undefined,
          priority: selectedPriority !== 'all' ? selectedPriority : undefined,
          search: searchTerm || undefined,
          scope: activeTab === 'queue' ? 'unassigned' : undefined,
        },
        signal,
      ),
    enabled: Boolean(user),
    refetchInterval: 3000,
  });

  const overviewQuery = useQuery({
    queryKey: ['lead-overview'],
    queryFn: ({ signal }) => getLeadOverviewStats(signal),
    enabled: Boolean(user),
    refetchInterval: 3000,
  });

  const executivesQuery = useQuery({
    queryKey: ['executives'],
    queryFn: ({ signal }) => getExecutives(signal),
    enabled: canAssign,
  });

  const activitiesQuery = useQuery({
    queryKey: [
      'lead-activities',
      { executiveId: selectedExecutiveId !== 'all' ? selectedExecutiveId : undefined },
    ],
    queryFn: ({ signal }) =>
      getLeadActivities(
        undefined,
        { executiveId: selectedExecutiveId !== 'all' ? selectedExecutiveId : undefined },
        signal,
      ),
    enabled: activeTab === 'activities',
    refetchInterval: 3000,
  });

  const visitsQuery = useQuery({
    queryKey: [
      'lead-visits',
      { executiveId: selectedExecutiveId !== 'all' ? selectedExecutiveId : undefined },
    ],
    queryFn: ({ signal }) =>
      getLeadVisits(
        undefined,
        { executiveId: selectedExecutiveId !== 'all' ? selectedExecutiveId : undefined },
        signal,
      ),
    enabled: activeTab === 'visits',
    refetchInterval: 3000,
  });

  const followUpsQuery = useQuery({
    queryKey: [
      'lead-followups',
      {
        filter: followUpFilter,
        executiveId: selectedExecutiveId !== 'all' ? selectedExecutiveId : undefined,
      },
    ],
    queryFn: ({ signal }) =>
      getLeadFollowUps(
        {
          filter: followUpFilter,
          executiveId: selectedExecutiveId !== 'all' ? selectedExecutiveId : undefined,
        },
        signal,
      ),
    enabled: activeTab === 'followups',
    refetchInterval: 3000,
  });

  const stats = overviewQuery.data;

  // Saved Leads date filtering
  const filteredSavedLeads = useMemo(() => {
    const rawLeads = leadsQuery.data ?? [];
    if (savedLeadDateFilter === 'all') return rawLeads;

    const now = new Date();
    const todayKey = toDayKey(now.toISOString());

    const yest = new Date();
    yest.setDate(now.getDate() - 1);
    const yestKey = toDayKey(yest.toISOString());

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(now.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    return rawLeads.filter((lead) => {
      const rawDate = lead.createdAt || lead.lastActivityAt || lead.business?.searchDate;
      if (!rawDate) return false;
      const itemDay = toDayKey(rawDate);

      if (savedLeadDateFilter === 'today') return itemDay === todayKey;
      if (savedLeadDateFilter === 'yesterday') return itemDay === yestKey;
      if (savedLeadDateFilter === 'week') {
        const itemDate = new Date(rawDate);
        return itemDate >= sevenDaysAgo && itemDate <= now;
      }
      if (savedLeadDateFilter === 'month') {
        return toMonthKey(rawDate) === currentMonthKey;
      }
      if (savedLeadDateFilter === 'custom_date') {
        return savedLeadCustomDate ? itemDay === savedLeadCustomDate : true;
      }
      if (savedLeadDateFilter === 'custom_month') {
        return savedLeadCustomMonth ? toMonthKey(rawDate) === savedLeadCustomMonth : true;
      }
      return true;
    });
  }, [leadsQuery.data, savedLeadDateFilter, savedLeadCustomDate, savedLeadCustomMonth]);

  const isAnyLeadFilterActive =
    searchTerm.trim() !== '' ||
    selectedExecutiveId !== 'all' ||
    selectedStage !== 'all' ||
    selectedStatus !== 'all' ||
    selectedPriority !== 'all' ||
    savedLeadDateFilter !== 'all';

  const handleResetLeadFilters = () => {
    setSearchTerm('');
    setSelectedExecutiveId('all');
    setSelectedStage('all');
    setSelectedStatus('all');
    setSelectedPriority('all');
    setSavedLeadDateFilter('all');
    setSavedLeadCustomDate('');
    setSavedLeadCustomMonth('');
  };

  // Activities day filtering and grouping
  const filteredActivities = useMemo(() => {
    return filterByDay(
      activitiesQuery.data ?? [],
      activityDayFilter,
      activityCustomDate,
      (a) => a.occurredAt,
    );
  }, [activitiesQuery.data, activityDayFilter, activityCustomDate]);

  const activityDayGroups = useMemo(() => {
    return groupItemsByDay(filteredActivities, (a) => a.occurredAt);
  }, [filteredActivities]);

  // Visits day filtering and grouping
  const filteredVisits = useMemo(() => {
    return filterByDay(
      visitsQuery.data ?? [],
      visitDayFilter,
      visitCustomDate,
      (v) => v.visitDate || v.createdAt,
    );
  }, [visitsQuery.data, visitDayFilter, visitCustomDate]);

  const visitDayGroups = useMemo(() => {
    return groupItemsByDay(filteredVisits, (v) => v.visitDate || v.createdAt);
  }, [filteredVisits]);

  const handleCompleteFollowUp = async (id: string) => {
    try {
      await completeLeadFollowUp(id);
      void followUpsQuery.refetch();
      void overviewQuery.refetch();
      void leadsQuery.refetch();
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
      toast.success('Follow-up Completed', 'The scheduled follow-up has been marked complete.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not complete follow-up.';
      toast.error('Action Failed', msg);
    }
  };

  const handleCancelFollowUp = async (id: string) => {
    try {
      await cancelLeadFollowUp(id);
      void followUpsQuery.refetch();
      void overviewQuery.refetch();
      void leadsQuery.refetch();
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
      toast.success('Follow-up Cancelled', 'The scheduled follow-up has been cancelled.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not cancel follow-up.';
      toast.error('Action Failed', msg);
    }
  };

  return (
    <main className="min-h-screen bg-transparent px-4 py-6 text-white sm:px-6">
      <section className="mx-auto max-w-7xl py-6 space-y-6">
        {/* Top Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-[.2em] text-sky-400">
                Lead Operations
              </span>
              {isAdmin && (
                <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-400">
                  Admin Organization View
                </span>
              )}
              {isManager && (
                <span className="rounded-md bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-400">
                  Manager Team Operations
                </span>
              )}
              {isExecutive && (
                <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
                  Executive Workspace
                </span>
              )}
            </div>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
              {isExecutive
                ? 'My Assigned Leads & Activities'
                : isManager
                  ? 'Team Leads & Assignment Hub'
                  : 'Lead Assignment & Operations Hub'}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              {isExecutive
                ? 'Manage your field visits, client calls, follow-up schedule, and stage progression.'
                : isManager
                  ? 'Assign discovered leads to sub-executives, oversee team visits, and audit timeline progress.'
                  : 'Centralized executive allocation, visit logs, timeline auditing, and team performance.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              className="h-8 text-xs bg-emerald-600 hover:bg-emerald-500 text-white gap-1.5"
              onClick={() => setIsAddingManualLead(true)}
            >
              <UserPlus className="h-3.5 w-3.5" />+ Add Lead
            </Button>
            <Button
              variant="outline"
              className="h-8 text-xs"
              onClick={() => {
                void queryClient.invalidateQueries();
                setFeedbackMessage('Data refreshed.');
              }}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        </div>

        {feedbackMessage && (
          <div className="flex items-center justify-between rounded-xl border border-sky-500/20 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-300">
            <span>{feedbackMessage}</span>
            <button onClick={() => setFeedbackMessage(null)} className="ml-2 hover:text-white">
              ✕
            </button>
          </div>
        )}

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-3.5 sm:p-4">
            <p className="text-[11px] sm:text-xs text-slate-400 flex items-center justify-between">
              <span>Total Leads</span>
              <Layers className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            </p>
            <p className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-bold text-white">
              {Math.max(stats?.totalLeads ?? 0, (leadsQuery.data ?? []).length)}
            </p>
          </div>
          {canAssign && (
            <div
              onClick={() => setActiveTab('queue')}
              className="cursor-pointer rounded-2xl border border-white/10 bg-slate-900/70 p-3.5 sm:p-4 transition-all hover:border-amber-500/50"
            >
              <p className="text-[11px] sm:text-xs text-slate-400 flex items-center justify-between">
                <span>Unassigned</span>
                <UserPlus className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              </p>
              <p className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-bold text-amber-300">
                {stats?.unassignedLeads ?? (leadsQuery.data ?? []).filter((l) => !l.assignedToUserId).length}
              </p>
            </div>
          )}
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-3.5 sm:p-4">
            <p className="text-[11px] sm:text-xs text-slate-400 flex items-center justify-between">
              <span>Active Pipeline</span>
              <TrendingUp className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            </p>
            <p className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-bold text-sky-300">
              {stats?.activeLeads ?? (leadsQuery.data ?? []).filter((l) => l.status !== 'LOST').length}
            </p>
          </div>
          <div
            onClick={() => {
              setActiveTab('followups');
              setFollowUpFilter('today');
            }}
            className="cursor-pointer rounded-2xl border border-white/10 bg-slate-900/70 p-3.5 sm:p-4 transition-all hover:border-sky-500/50"
          >
            <p className="text-[11px] sm:text-xs text-slate-400 flex items-center justify-between">
              <span>Due Today</span>
              <Clock className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            </p>
            <p className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-bold text-white">
              {stats?.followUpsDueToday ?? 0}
            </p>
          </div>
          <div
            onClick={() => {
              setActiveTab('followups');
              setFollowUpFilter('overdue');
            }}
            className="cursor-pointer rounded-2xl border border-white/10 bg-slate-900/70 p-3.5 sm:p-4 transition-all hover:border-rose-500/50"
          >
            <p className="text-[11px] sm:text-xs text-slate-400 flex items-center justify-between">
              <span>Overdue</span>
              <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
            </p>
            <p className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-bold text-rose-400">
              {stats?.overdueFollowUps ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-3.5 sm:p-4">
            <p className="text-[11px] sm:text-xs text-slate-400 flex items-center justify-between">
              <span>Won Deals</span>
              <Award className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            </p>
            <p className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-bold text-emerald-400">
              {Math.max(
                stats?.wonLeads ?? 0,
                (leadsQuery.data ?? []).filter((l) => l.status === 'WON' || l.stage === 'WON').length,
              )}
            </p>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="flex border-b border-white/10 text-xs sm:text-sm overflow-x-auto [scrollbar-width:none] [-webkit-overflow-scrolling:touch] no-scrollbar">
          <button
            onClick={() => setActiveTab('leads')}
            className={`flex items-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-2.5 sm:py-3 font-medium transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'leads'
                ? 'border-sky-400 text-sky-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Users className="h-4 w-4 shrink-0" />
            {isExecutive ? 'My Leads' : 'All Leads'}
          </button>
          {canAssign && (
            <button
              onClick={() => setActiveTab('queue')}
              className={`flex items-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-2.5 sm:py-3 font-medium transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'queue'
                  ? 'border-sky-400 text-sky-400'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <UserPlus className="h-4 w-4 shrink-0" />
              Assignment Queue
              {stats && stats.unassignedLeads > 0 && (
                <span className="ml-1 rounded-full bg-amber-500/20 px-2 py-0.2 text-[10px] sm:text-xs font-bold text-amber-300">
                  {stats.unassignedLeads}
                </span>
              )}
            </button>
          )}
          <button
            onClick={() => setActiveTab('activities')}
            className={`flex items-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-2.5 sm:py-3 font-medium transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'activities'
                ? 'border-sky-400 text-sky-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <PhoneCall className="h-4 w-4 shrink-0" />
            Executive Activity Log
          </button>
          <button
            onClick={() => setActiveTab('visits')}
            className={`flex items-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-2.5 sm:py-3 font-medium transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'visits'
                ? 'border-sky-400 text-sky-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Navigation className="h-4 w-4 shrink-0" />
            Field Visits
          </button>
          <button
            onClick={() => setActiveTab('followups')}
            className={`flex items-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-2.5 sm:py-3 font-medium transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'followups'
                ? 'border-sky-400 text-sky-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Calendar className="h-4 w-4 shrink-0" />
            Follow-ups
            {stats && stats.overdueFollowUps > 0 && (
              <span className="ml-1 rounded-full bg-rose-500/20 px-2 py-0.2 text-[10px] sm:text-xs font-bold text-rose-300">
                {stats.overdueFollowUps}
              </span>
            )}
          </button>
          {canAssign && (
            <button
              onClick={() => setActiveTab('performance')}
              className={`flex items-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-2.5 sm:py-3 font-medium transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'performance'
                  ? 'border-sky-400 text-sky-400'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <BarChart3 className="h-4 w-4 shrink-0" />
              Executive Performance
            </button>
          )}
        </div>

        {/* Tab Content 1 & 2: Leads List / Assignment Queue */}
        {(activeTab === 'leads' || activeTab === 'queue') && (
          <div className="space-y-4">
            {/* Filter Bar - Single Row Responsive Layout */}
            <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
              {/* Search Bar - Flexibly Expands */}
              <div className="relative flex-1 min-w-[140px]">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
                <Input
                  className="h-9 pl-9 text-xs rounded-xl border-white/10 bg-slate-900/80"
                  placeholder="Search name, category, city..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              {/* Filter Controls Row */}
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {/* Calendar / Date Filter */}
                <LeadDateFilter
                  selectedFilter={savedLeadDateFilter}
                  customDate={savedLeadCustomDate}
                  customMonth={savedLeadCustomMonth}
                  onSelectFilter={(filter, val) => {
                    setSavedLeadDateFilter(filter);
                    if (filter === 'custom_date') {
                      setSavedLeadCustomDate(val || '');
                      setSavedLeadCustomMonth('');
                    } else if (filter === 'custom_month') {
                      setSavedLeadCustomMonth(val || '');
                      setSavedLeadCustomDate('');
                    } else {
                      setSavedLeadCustomDate('');
                      setSavedLeadCustomMonth('');
                    }
                  }}
                  leads={leadsQuery.data ?? []}
                />

                {/* All Executives */}
                {canAssign && (
                  <SelectDropdown
                    size="sm"
                    value={selectedExecutiveId}
                    onChange={setSelectedExecutiveId}
                    placeholder="All"
                    labelPrefix="Exec:"
                    options={[
                      { value: 'all', label: 'All' },
                      ...(executivesQuery.data ?? []).map((exec) => ({
                        value: exec.id,
                        label: exec.displayName,
                        subtitle: exec.email,
                        badge: `${exec.activeLeads} active`,
                      })),
                    ]}
                  />
                )}

                {/* All Stages */}
                <SelectDropdown
                  size="sm"
                  value={selectedStage}
                  onChange={setSelectedStage}
                  placeholder="All"
                  labelPrefix="Stage:"
                  options={[
                    { value: 'all', label: 'All' },
                    ...stages.map((s) => ({ value: s, label: s })),
                  ]}
                />

                {/* All Statuses */}
                <SelectDropdown
                  size="sm"
                  value={selectedStatus}
                  onChange={setSelectedStatus}
                  placeholder="All"
                  labelPrefix="Status:"
                  options={[
                    { value: 'all', label: 'All' },
                    ...statuses.map((st) => ({ value: st, label: st })),
                  ]}
                />

                {/* All Priorities */}
                <SelectDropdown
                  size="sm"
                  value={selectedPriority}
                  onChange={setSelectedPriority}
                  placeholder="All"
                  labelPrefix="Priority:"
                  options={[
                    { value: 'all', label: 'All' },
                    ...priorities.map((p) => ({ value: p, label: p })),
                  ]}
                />
              </div>
            </div>

            {/* Active Date Filter Banner */}
            {savedLeadDateFilter !== 'all' && (
              <div className="flex items-center justify-between rounded-xl border border-sky-500/20 bg-sky-500/10 px-3.5 py-2 text-xs text-sky-300">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span>
                    Showing leads saved:{' '}
                    <strong className="text-white">
                      {savedLeadDateFilter === 'today'
                        ? 'Today'
                        : savedLeadDateFilter === 'yesterday'
                          ? 'Yesterday'
                          : savedLeadDateFilter === 'week'
                            ? 'This Week'
                            : savedLeadDateFilter === 'month'
                              ? 'This Month'
                              : savedLeadDateFilter === 'custom_date'
                                ? savedLeadCustomDate
                                : savedLeadCustomMonth}
                    </strong>{' '}
                    ({filteredSavedLeads.length}{' '}
                    {filteredSavedLeads.length === 1 ? 'lead' : 'leads'} found)
                  </span>
                </div>
                <button
                  onClick={() => {
                    setSavedLeadDateFilter('all');
                    setSavedLeadCustomDate('');
                    setSavedLeadCustomMonth('');
                  }}
                  className="text-xs text-sky-400 hover:text-white underline ml-2 cursor-pointer shrink-0"
                >
                  Show All Leads
                </button>
              </div>
            )}

            {/* Leads Table / Cards */}
            {leadsQuery.isPending ? (
              <p className="py-12 text-center text-sm text-slate-500">Loading leads…</p>
            ) : leadsQuery.isError ? (
              <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-8 text-center space-y-3">
                <AlertCircle className="mx-auto h-8 w-8 text-rose-400" />
                <p className="font-semibold text-rose-200">Failed to load leads</p>
                <p className="text-xs text-rose-300/80 max-w-md mx-auto">
                  {leadsQuery.error instanceof Error
                    ? leadsQuery.error.message
                    : 'An error occurred while loading your saved leads.'}
                </p>
                <Button
                  variant="outline"
                  className="h-8 text-xs border-rose-500/30 text-rose-300 hover:bg-rose-500/10 mx-auto inline-flex items-center gap-1.5"
                  onClick={() => leadsQuery.refetch()}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </Button>
              </div>
            ) : filteredSavedLeads.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-12 text-center space-y-3">
                <Users className="mx-auto h-8 w-8 text-slate-600" />
                <p className="font-semibold text-white">No leads found</p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {savedLeadDateFilter !== 'all'
                    ? 'No leads were saved on the selected date. Try selecting another day or "All Dates".'
                    : activeTab === 'queue'
                      ? 'All leads have been allocated to executives.'
                      : 'No leads matched your filter criteria.'}
                </p>
                {isAnyLeadFilterActive && (
                  <Button
                    variant="outline"
                    className="h-8 text-xs border-sky-500/30 text-sky-300 hover:bg-sky-500/10 mx-auto"
                    onClick={handleResetLeadFilters}
                  >
                    Reset All Filters
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {filteredSavedLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="rounded-2xl border border-white/10 bg-slate-900/80 p-5 space-y-3 transition-all hover:border-white/20"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-400">
                            {lead.stage}
                          </span>
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                            {lead.status}
                          </span>
                          <span
                            className={`text-[11px] font-semibold ${
                              lead.priority === 'CRITICAL' || lead.priority === 'URGENT'
                                ? 'text-rose-400'
                                : lead.priority === 'HIGH'
                                  ? 'text-amber-400'
                                  : 'text-slate-400'
                            }`}
                          >
                            {lead.priority}
                          </span>
                          <span className="flex items-center gap-1 rounded-md bg-white/5 border border-white/10 px-2 py-0.5 text-[10px] text-slate-300">
                            <CalendarDays className="h-3 w-3 text-sky-400" />
                            {formatSavedDate(lead.createdAt || lead.lastActivityAt || lead.business.searchDate)}
                          </span>
                        </div>
                        <h2
                          className="mt-1.5 text-base font-bold text-white hover:text-sky-300 cursor-pointer"
                          onClick={() => setSelectedLeadForDetail(lead.id)}
                        >
                          {lead.business.name}
                        </h2>
                        <p className="text-xs text-slate-400">
                          {lead.business.category} · {lead.business.type} ·{' '}
                          {lead.business.address.city ||
                            lead.business.address.state ||
                            'Local area'}
                        </p>
                      </div>
                      <span className="font-bold text-sky-400 text-sm">
                        {lead.business.leadScore}/100
                      </span>
                    </div>

                    {/* Assignee, Team & Follow-up Row */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-y border-white/5 py-2.5 text-xs">
                      {isAdmin && (
                        <div>
                          <span className="text-[11px] text-slate-500">Manager:</span>
                          <p className="font-medium text-purple-300 flex items-center gap-1 mt-0.5">
                            <Briefcase className="h-3 w-3 text-purple-400" />
                            {lead.assignedManagerName || '—'}
                          </p>
                        </div>
                      )}
                      <div>
                        <span className="text-[11px] text-slate-500">Team:</span>
                        <p className="font-medium text-indigo-300 flex items-center gap-1 mt-0.5">
                          <Users className="h-3 w-3 text-indigo-400" />
                          {lead.teamName || 'None'}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-500">
                          {isManager ? 'Primary Member:' : 'Assignee:'}
                        </span>
                        <p className="font-medium text-white flex items-center gap-1 mt-0.5">
                          <User className="h-3 w-3 text-sky-400" />
                          {lead.assignedToName || 'Unassigned'}
                        </p>
                        {lead.supportingExecutives && lead.supportingExecutives.length > 0 && (
                          <span className="text-[10px] text-indigo-300">
                            +{lead.supportingExecutives.length} supporting
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-500">Next Follow-up:</span>
                        <p className="font-medium text-amber-300 mt-0.5">
                          {lead.nextFollowUpAt || lead.followUpAt
                            ? new Date(lead.nextFollowUpAt || lead.followUpAt!).toLocaleDateString()
                            : 'None scheduled'}
                        </p>
                      </div>
                    </div>

                    {/* Approval Status Banner if applicable */}
                    {lead.approvalStatus === 'PENDING_APPROVAL' && (
                      <div className="flex items-center justify-between rounded-xl bg-amber-500/10 border border-amber-500/30 p-2.5 text-xs">
                        <div className="flex items-center gap-2 text-amber-300">
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                          </span>
                          <span className="font-medium">
                            Work Completed — Awaiting Manager Review
                          </span>
                        </div>
                        {canAssign && (
                          <Button
                            className="h-7 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                            onClick={() => setReviewingLead(lead)}
                          >
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                            Review & Approve
                          </Button>
                        )}
                      </div>
                    )}

                    {lead.approvalStatus === 'APPROVED' && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-2.5 py-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          Completed & Approved{' '}
                          {lead.approvedByName ? `by ${lead.approvedByName}` : ''}
                        </span>
                      </div>
                    )}

                    {lead.approvalStatus === 'REJECTED' && (
                      <div className="flex items-center gap-1.5 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg px-2.5 py-1.5">
                        <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
                        <span>
                          Revision Requested:{' '}
                          {lead.managerReviewNotes || 'Please revise work details.'}
                        </span>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        {canAssign && (
                          <Button
                            variant="outline"
                            className="h-8 text-xs border-sky-500/30 text-sky-300 hover:bg-sky-500/10 px-2.5"
                            onClick={() => setAssigningLead(lead)}
                          >
                            <UserCheck className="mr-1 h-3 w-3" />
                            {isManager
                              ? lead.assignedToUserId && lead.assignedToUserId !== user?.id
                                ? 'Reassign Sub-Exec'
                                : 'Assign to Sub-Executive'
                              : lead.assignedToUserId
                                ? 'Reassign'
                                : 'Assign'}
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          className="h-8 text-xs border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 px-2.5"
                          onClick={() => setVisitLead(lead)}
                        >
                          <Navigation className="mr-1 h-3 w-3" />
                          Visit
                        </Button>
                        <Button
                          variant="outline"
                          className="h-8 text-xs text-slate-300 px-2.5"
                          onClick={() => setActivityLead(lead)}
                        >
                          <PhoneCall className="mr-1 h-3 w-3" />
                          Activity
                        </Button>
                        <Button
                          variant="outline"
                          className="h-8 text-xs border-amber-500/30 text-amber-300 hover:bg-amber-500/10 px-2.5"
                          onClick={() => setFollowUpLead(lead)}
                        >
                          <CalendarPlus className="mr-1 h-3 w-3" />
                          Follow-up
                        </Button>
                        <Button
                          variant="outline"
                          className="h-8 text-xs border-indigo-500/40 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 px-2.5"
                          onClick={() => setAiModalLead(lead)}
                        >
                          <Sparkles className="mr-1 h-3 w-3 text-sky-400" />
                          AI Audit
                        </Button>
                      </div>

                      <Button
                        variant="ghost"
                        className="h-8 text-xs text-slate-400 hover:text-white"
                        onClick={() => setSelectedLeadForDetail(lead.id)}
                      >
                        View Details
                        <ChevronRight className="ml-1 h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab Content 3: Executive Activity Log */}
        {activeTab === 'activities' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <span>Executive Interactions & Daily Coverage Stream</span>
                  <span className="rounded-full bg-sky-500/10 border border-sky-500/20 px-2.5 py-0.5 text-xs text-sky-400 font-medium">
                    {filteredActivities.length}{' '}
                    {filteredActivities.length === 1 ? 'record' : 'records'}
                  </span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Chronological day-by-day logs of executive client calls, visits, notes, and
                  pipeline actions.
                </p>
              </div>

              {canAssign && (
                <SelectDropdown
                  value={selectedExecutiveId}
                  onChange={setSelectedExecutiveId}
                  placeholder="All Executives"
                  labelPrefix="Executive:"
                  options={[
                    { value: 'all', label: 'All Executives' },
                    ...(executivesQuery.data ?? []).map((exec) => ({
                      value: exec.id,
                      label: exec.displayName,
                      subtitle: exec.email,
                      badge: exec.role,
                    })),
                  ]}
                />
              )}
            </div>

            {/* Date Filter Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/60 p-3 rounded-2xl border border-white/10">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-400 mr-1 flex items-center gap-1">
                  <Filter className="h-3.5 w-3.5 text-sky-400" /> Filter Day:
                </span>
                {(['all', 'today', 'yesterday', 'week'] as const).map((filterKey) => (
                  <Button
                    key={filterKey}
                    variant={activityDayFilter === filterKey ? 'primary' : 'outline'}
                    onClick={() => {
                      setActivityDayFilter(filterKey);
                      setActivityCustomDate('');
                    }}
                    className="h-7 text-xs px-2.5 rounded-lg capitalize"
                  >
                    {filterKey === 'all'
                      ? 'All Days'
                      : filterKey === 'week'
                        ? 'This Week'
                        : filterKey}
                  </Button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Specific Date:</span>
                <input
                  type="date"
                  value={activityCustomDate}
                  onChange={(e) => {
                    setActivityCustomDate(e.target.value);
                    if (e.target.value) {
                      setActivityDayFilter('custom');
                    } else {
                      setActivityDayFilter('all');
                    }
                  }}
                  className="rounded-lg border border-white/10 bg-slate-950 px-2 py-1 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
                {(activityDayFilter !== 'all' || activityCustomDate) && (
                  <button
                    onClick={() => {
                      setActivityDayFilter('all');
                      setActivityCustomDate('');
                    }}
                    className="text-xs text-sky-400 hover:underline ml-1"
                  >
                    Clear Filter
                  </button>
                )}
              </div>
            </div>

            {activitiesQuery.isPending ? (
              <p className="py-10 text-center text-sm text-slate-500">Loading activities…</p>
            ) : activityDayGroups.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-8 text-center text-slate-400 text-sm space-y-2">
                <Calendar className="h-8 w-8 text-slate-500 mx-auto opacity-50" />
                <p className="font-semibold text-white">
                  No activities recorded for this date range.
                </p>
                <p className="text-xs text-slate-500">
                  {activityDayFilter !== 'all'
                    ? 'Try selecting "All Days" or choosing a different date.'
                    : 'Activities recorded by field executives or managers will appear here day-by-day.'}
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {activityDayGroups.map(({ dayKey, items }) => {
                  const dayInfo = getDayHeaderInfo(dayKey);
                  const visitsCount = items.filter((a) => a.activityType === 'VISIT').length;
                  const callsCount = items.filter((a) => a.activityType === 'CALL').length;
                  const assignedCount = items.filter((a) => a.activityType === 'ASSIGNED').length;

                  return (
                    <div key={dayKey} className="space-y-3">
                      {/* Day Group Sticky Header */}
                      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/95 px-4 py-2.5 backdrop-blur-md shadow-lg">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                              dayInfo.isToday
                                ? 'bg-sky-500/20 text-sky-300'
                                : dayInfo.isYesterday
                                  ? 'bg-indigo-500/20 text-indigo-300'
                                  : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            <CalendarDays className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-white">{dayInfo.title}</span>
                              {dayInfo.isToday && (
                                <span className="rounded bg-sky-500/20 border border-sky-400/30 px-1.5 py-0.5 text-[10px] font-bold text-sky-300 uppercase tracking-wider">
                                  Today
                                </span>
                              )}
                              {dayInfo.isYesterday && (
                                <span className="rounded bg-indigo-500/20 border border-indigo-400/30 px-1.5 py-0.5 text-[10px] font-bold text-indigo-300 uppercase tracking-wider">
                                  Yesterday
                                </span>
                              )}
                            </div>
                            {dayInfo.subtitle && !dayInfo.isToday && !dayInfo.isYesterday && (
                              <p className="text-[11px] text-slate-400">{dayInfo.subtitle}</p>
                            )}
                          </div>
                        </div>

                        {/* Daily Summary Badges */}
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="rounded-md bg-white/5 border border-white/10 px-2 py-0.5 text-slate-300 font-medium">
                            {items.length} {items.length === 1 ? 'Activity' : 'Activities'}
                          </span>
                          {visitsCount > 0 && (
                            <span className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-emerald-400 font-medium">
                              {visitsCount} {visitsCount === 1 ? 'Visit' : 'Visits'}
                            </span>
                          )}
                          {callsCount > 0 && (
                            <span className="rounded-md bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 text-sky-400 font-medium">
                              {callsCount} {callsCount === 1 ? 'Call' : 'Calls'}
                            </span>
                          )}
                          {assignedCount > 0 && (
                            <span className="rounded-md bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-amber-400 font-medium">
                              {assignedCount} Assigned
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Day Activities List */}
                      <div className="space-y-3 pl-2 sm:pl-3">
                        {items.map((act) => (
                          <div
                            key={act.id}
                            className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 space-y-2.5 transition hover:border-white/20"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2">
                                <span className="rounded bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-400 font-bold">
                                  {act.activityType}
                                </span>
                                <span className="font-semibold text-white text-sm">
                                  {act.title}
                                </span>
                              </div>
                              <span className="text-slate-400 text-xs font-mono">
                                {new Date(act.occurredAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>

                            {act.leadName && (
                              <div className="flex items-center gap-2 text-xs text-slate-300">
                                <span className="font-semibold text-white">{act.leadName}</span>
                                {act.leadCity && (
                                  <span className="text-slate-400">· {act.leadCity}</span>
                                )}
                                {act.location && (
                                  <span className="text-slate-500">({act.location})</span>
                                )}
                              </div>
                            )}

                            {act.description && (
                              <p className="text-xs text-slate-300 whitespace-pre-wrap bg-slate-950/40 rounded-xl p-3 border border-white/5">
                                {act.description}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2 text-[11px] text-slate-400">
                              <div className="flex items-center gap-3">
                                <span className="flex items-center gap-1 font-medium text-slate-300">
                                  <User className="h-3 w-3 text-sky-400" />
                                  {act.userName} {act.userEmail ? `(${act.userEmail})` : ''}
                                </span>
                                {act.outcome && (
                                  <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-emerald-400 font-medium">
                                    {act.outcome}
                                  </span>
                                )}
                              </div>
                              <Button
                                variant="ghost"
                                className="h-7 text-xs text-slate-400 hover:text-white px-2"
                                onClick={() => setSelectedLeadForDetail(act.leadId)}
                              >
                                View Lead <ChevronRight className="ml-1 h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab Content 4: Field Visits */}
        {activeTab === 'visits' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <span>Recorded Field Visits & Detailed Logs</span>
                  <span className="rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-xs text-emerald-400 font-medium">
                    {filteredVisits.length} {filteredVisits.length === 1 ? 'visit' : 'visits'}
                  </span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Day-by-day recorded on-site client interactions, GPS pins, meeting notes, and
                  follow-ups.
                </p>
              </div>

              {canAssign && (
                <SelectDropdown
                  value={selectedExecutiveId}
                  onChange={setSelectedExecutiveId}
                  placeholder="All Executives"
                  labelPrefix="Executive:"
                  options={[
                    { value: 'all', label: 'All Executives' },
                    ...(executivesQuery.data ?? []).map((exec) => ({
                      value: exec.id,
                      label: exec.displayName,
                      subtitle: exec.email,
                      badge: exec.role,
                    })),
                  ]}
                />
              )}
            </div>

            {/* Date Filter Toolbar for Visits */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/60 p-3 rounded-2xl border border-white/10">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-400 mr-1 flex items-center gap-1">
                  <Filter className="h-3.5 w-3.5 text-emerald-400" /> Filter Day:
                </span>
                {(['all', 'today', 'yesterday', 'week'] as const).map((filterKey) => (
                  <Button
                    key={filterKey}
                    variant={visitDayFilter === filterKey ? 'primary' : 'outline'}
                    onClick={() => {
                      setVisitDayFilter(filterKey);
                      setVisitCustomDate('');
                    }}
                    className="h-7 text-xs px-2.5 rounded-lg capitalize"
                  >
                    {filterKey === 'all'
                      ? 'All Days'
                      : filterKey === 'week'
                        ? 'This Week'
                        : filterKey}
                  </Button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Specific Date:</span>
                <input
                  type="date"
                  value={visitCustomDate}
                  onChange={(e) => {
                    setVisitCustomDate(e.target.value);
                    if (e.target.value) {
                      setVisitDayFilter('custom');
                    } else {
                      setVisitDayFilter('all');
                    }
                  }}
                  className="rounded-lg border border-white/10 bg-slate-950 px-2 py-1 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
                {(visitDayFilter !== 'all' || visitCustomDate) && (
                  <button
                    onClick={() => {
                      setVisitDayFilter('all');
                      setVisitCustomDate('');
                    }}
                    className="text-xs text-sky-400 hover:underline ml-1"
                  >
                    Clear Filter
                  </button>
                )}
              </div>
            </div>

            {visitsQuery.isPending ? (
              <p className="py-10 text-center text-sm text-slate-500">Loading visits…</p>
            ) : visitDayGroups.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-8 text-center text-slate-400 text-sm space-y-2">
                <Navigation className="h-8 w-8 text-slate-500 mx-auto opacity-50" />
                <p className="font-semibold text-white">
                  No field visits recorded for this date range.
                </p>
                <p className="text-xs text-slate-500">
                  {visitDayFilter !== 'all'
                    ? 'Try selecting "All Days" or choosing a different date.'
                    : 'Field visits recorded by executives will appear here day-by-day.'}
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {visitDayGroups.map(({ dayKey, items }) => {
                  const dayInfo = getDayHeaderInfo(dayKey);

                  return (
                    <div key={dayKey} className="space-y-3">
                      {/* Day Group Sticky Header */}
                      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/95 px-4 py-2.5 backdrop-blur-md shadow-lg">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                              dayInfo.isToday
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : dayInfo.isYesterday
                                  ? 'bg-indigo-500/20 text-indigo-300'
                                  : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            <CalendarDays className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-white">{dayInfo.title}</span>
                              {dayInfo.isToday && (
                                <span className="rounded bg-emerald-500/20 border border-emerald-400/30 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
                                  Today
                                </span>
                              )}
                              {dayInfo.isYesterday && (
                                <span className="rounded bg-indigo-500/20 border border-indigo-400/30 px-1.5 py-0.5 text-[10px] font-bold text-indigo-300 uppercase tracking-wider">
                                  Yesterday
                                </span>
                              )}
                            </div>
                            {dayInfo.subtitle && !dayInfo.isToday && !dayInfo.isYesterday && (
                              <p className="text-[11px] text-slate-400">{dayInfo.subtitle}</p>
                            )}
                          </div>
                        </div>

                        <span className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-xs text-emerald-400 font-medium">
                          {items.length} {items.length === 1 ? 'Visit' : 'Visits'}
                        </span>
                      </div>

                      {/* Day Visits Cards Grid */}
                      <div className="grid gap-3 md:grid-cols-2 pl-2 sm:pl-3">
                        {items.map((v) => (
                          <div
                            key={v.id}
                            className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 space-y-2.5 flex flex-col justify-between transition hover:border-white/20"
                          >
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-2 text-xs">
                                <div>
                                  <span className="font-bold text-white text-sm flex items-center gap-1.5">
                                    <Navigation className="h-4 w-4 text-emerald-400 shrink-0" />
                                    {v.leadName || v.purpose || 'Field Visit'}
                                  </span>
                                  {v.leadName && (
                                    <p className="text-xs text-slate-400 mt-0.5 font-medium">
                                      {v.purpose}
                                    </p>
                                  )}
                                </div>
                                <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-400 shrink-0">
                                  {v.outcome}
                                </span>
                              </div>

                              {v.address && (
                                <p className="text-xs text-slate-400 flex items-center gap-1">
                                  <MapPin className="h-3.5 w-3.5 text-slate-500 shrink-0" />{' '}
                                  {v.address}
                                </p>
                              )}

                              {v.contactPerson && (
                                <p className="text-xs text-slate-300">
                                  <span className="text-slate-500">Person Met:</span>{' '}
                                  {v.contactPerson}
                                </p>
                              )}

                              {v.notes && (
                                <div className="bg-slate-950/40 rounded-xl p-3 border border-white/5">
                                  <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                                    Field Notes
                                  </p>
                                  <p className="text-xs text-slate-300 whitespace-pre-wrap">
                                    {v.notes}
                                  </p>
                                </div>
                              )}

                              {v.nextAction && (
                                <p className="text-xs text-amber-300">
                                  <span className="text-amber-500 font-semibold">Next Action:</span>{' '}
                                  {v.nextAction}
                                </p>
                              )}

                              {v.nextFollowUpAt && (
                                <p className="text-xs text-sky-300">
                                  <span className="text-sky-500 font-semibold">
                                    Next Follow-up:
                                  </span>{' '}
                                  {new Date(v.nextFollowUpAt).toLocaleString([], {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                  })}
                                </p>
                              )}

                              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
                                <span className="flex items-center gap-1 text-emerald-300 font-medium">
                                  <Clock className="h-3 w-3" />
                                  Visit Time:{' '}
                                  {v.visitDate
                                    ? v.visitDate.includes('T')
                                      ? new Date(v.visitDate).toLocaleString([], {
                                          dateStyle: 'medium',
                                          timeStyle: 'short',
                                        })
                                      : v.visitDate
                                    : 'Recorded'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between border-t border-white/5 pt-2.5 text-[11px] text-slate-400">
                              <div>
                                <span className="font-medium text-slate-200">
                                  {v.executiveName}
                                </span>
                                {v.executiveEmail && (
                                  <span className="text-slate-500"> ({v.executiveEmail})</span>
                                )}
                              </div>
                              <Button
                                variant="ghost"
                                className="h-7 text-xs text-slate-400 hover:text-white px-2"
                                onClick={() => setSelectedLeadForDetail(v.leadId)}
                              >
                                Details <ChevronRight className="ml-1 h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab Content 5: Follow-ups */}
        {activeTab === 'followups' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(['today', 'upcoming', 'overdue', 'completed', 'all'] as const).map((filter) => (
                  <Button
                    key={filter}
                    variant={followUpFilter === filter ? 'primary' : 'outline'}
                    onClick={() => setFollowUpFilter(filter)}
                    className="capitalize text-xs h-8 px-3"
                  >
                    {filter}
                  </Button>
                ))}
              </div>

              <Button
                className="h-8 bg-amber-600 hover:bg-amber-500 text-xs px-3 text-white font-medium flex items-center gap-1.5"
                onClick={() => setIsSchedulingFollowUp(true)}
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Schedule Follow-up
              </Button>
            </div>

            {followUpsQuery.isPending ? (
              <p className="py-10 text-center text-sm text-slate-500">Loading follow-ups…</p>
            ) : followUpsQuery.data?.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-12 text-center text-slate-400 text-sm space-y-3">
                <Calendar className="mx-auto h-8 w-8 text-slate-600" />
                <p className="font-semibold text-white">No follow-ups found in this view</p>
                <p className="text-xs text-slate-400">
                  {followUpFilter === 'today'
                    ? 'No follow-up tasks due today.'
                    : 'Schedule a follow-up for any lead to stay on track.'}
                </p>
                <Button
                  variant="outline"
                  className="h-8 text-xs border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
                  onClick={() => setIsSchedulingFollowUp(true)}
                >
                  <CalendarPlus className="mr-1.5 h-3.5 w-3.5" />
                  Schedule Follow-up
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {followUpsQuery.data?.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/80 p-4 transition-all hover:border-white/20"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="font-bold text-white text-base hover:text-sky-300 cursor-pointer"
                          onClick={() => setSelectedLeadForDetail(item.leadId)}
                        >
                          {item.leadName || item.companyName || 'Lead'}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            item.status === 'OVERDUE'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              : item.status === 'COMPLETED'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : item.status === 'CANCELLED'
                                  ? 'bg-slate-700/50 text-slate-400'
                                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          }`}
                        >
                          {item.status}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            item.priority === 'CRITICAL' || item.priority === 'URGENT'
                              ? 'bg-rose-500/10 text-rose-400'
                              : item.priority === 'HIGH'
                                ? 'bg-amber-500/10 text-amber-400'
                                : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {item.priority}
                        </span>
                      </div>

                      {item.reason && (
                        <p className="text-xs text-slate-300 bg-slate-950/40 rounded-xl p-2.5 border border-white/5 whitespace-pre-wrap">
                          {item.reason}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
                        <span className="flex items-center gap-1 text-amber-300 font-medium">
                          <Clock className="h-3 w-3" />
                          Due:{' '}
                          {new Date(item.dueAt).toLocaleString([], {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3 text-sky-400" />
                          {item.assignedToName || 'Executive'}
                        </span>
                        {item.completedAt && (
                          <span className="text-emerald-400">
                            Completed on {new Date(item.completedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
                      {item.status !== 'COMPLETED' && (
                        <Button
                          className="h-8 bg-emerald-600 hover:bg-emerald-500 text-xs px-3 text-white"
                          onClick={() => void handleCompleteFollowUp(item.id)}
                        >
                          <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                          Mark Done
                        </Button>
                      )}

                      <Button
                        variant="outline"
                        className="h-8 text-xs border-white/10 text-slate-300 hover:bg-white/5 px-2.5"
                        onClick={() => setEditingFollowUp(item)}
                      >
                        <Edit3 className="mr-1 h-3 w-3 text-slate-400" />
                        Edit / Reschedule
                      </Button>

                      {item.status === 'PENDING' && (
                        <Button
                          variant="ghost"
                          className="h-8 text-xs text-rose-400 hover:bg-rose-500/10 px-2"
                          onClick={() => void handleCancelFollowUp(item.id)}
                          title="Cancel Follow-up"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        className="h-8 text-xs text-slate-400 hover:text-white px-2"
                        onClick={() => setSelectedLeadForDetail(item.leadId)}
                      >
                        View Lead <ChevronRight className="ml-1 h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab Content 6: Performance Scorecard */}
        {activeTab === 'performance' && canAssign && <ExecutivePerformanceTab />}
      </section>

      {/* Detail Drawer */}
      {selectedLeadForDetail && (
        <LeadDetailDrawer
          leadId={selectedLeadForDetail}
          userRole={role}
          onClose={() => setSelectedLeadForDetail(null)}
        />
      )}

      {/* Assignment Modal */}
      {assigningLead && (
        <LeadAssignmentModal
          lead={assigningLead}
          onClose={() => setAssigningLead(null)}
          onSuccess={() => {
            void leadsQuery.refetch();
            void overviewQuery.refetch();
            toast.success('Assignment Updated', 'The lead has been assigned successfully.');
          }}
        />
      )}

      {/* Review & Approval Modal */}
      {reviewingLead && (
        <LeadReviewModal
          lead={reviewingLead}
          onClose={() => setReviewingLead(null)}
          onSuccess={() => {
            void leadsQuery.refetch();
            void overviewQuery.refetch();
            toast.success('Review Submitted', 'The lead work status has been updated.');
          }}
        />
      )}

      {/* Activity Modal */}
      {activityLead && (
        <LeadActivityModal
          lead={activityLead}
          onClose={() => setActivityLead(null)}
          onSuccess={() => {
            void leadsQuery.refetch();
            void overviewQuery.refetch();
            toast.success('Activity Logged', 'The executive activity has been recorded.');
          }}
        />
      )}

      {/* Visit Modal */}
      {visitLead && (
        <LeadVisitModal
          lead={visitLead}
          onClose={() => setVisitLead(null)}
          onSuccess={() => {
            void leadsQuery.refetch();
            void overviewQuery.refetch();
            void visitsQuery.refetch();
            void activitiesQuery.refetch();
            void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
            toast.success('Visit Recorded', 'The field visit details have been saved.');
          }}
        />
      )}

      {/* Follow-up Modal (Schedule or Edit) */}
      {(isSchedulingFollowUp || followUpLead || editingFollowUp) && (
        <LeadFollowUpModal
          lead={followUpLead ?? undefined}
          existingFollowUp={editingFollowUp ?? undefined}
          availableLeads={leadsQuery.data ?? []}
          onClose={() => {
            setIsSchedulingFollowUp(false);
            setFollowUpLead(null);
            setEditingFollowUp(null);
          }}
          onSuccess={() => {
            void followUpsQuery.refetch();
            void overviewQuery.refetch();
            void leadsQuery.refetch();
            void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
            void queryClient.invalidateQueries({ queryKey: ['field-ops-activity-logs'] });
          }}
        />
      )}

      {/* Manual Lead Capture Modal */}
      {isAddingManualLead && (
        <ManualLeadModal
          onClose={() => setIsAddingManualLead(false)}
          onSuccess={() => {
            void leadsQuery.refetch();
            void overviewQuery.refetch();
            toast.success('Lead Captured', 'The lead has been saved to your pipeline.');
          }}
        />
      )}

      {/* AI Business Intelligence Modal */}
      {aiModalLead && (
        <AiBusinessIntelligenceModal
          lead={aiModalLead}
          isOpen={Boolean(aiModalLead)}
          onClose={() => setAiModalLead(null)}
        />
      )}
    </main>
  );
}
