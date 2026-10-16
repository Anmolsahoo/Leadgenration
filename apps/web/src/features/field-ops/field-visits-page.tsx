import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Briefcase,
  Calendar,
  CalendarCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  MessageSquare,
  PhoneCall,
  Plus,
  RotateCcw,
  Search,
  Target,
  Timer,
  Trash2,
  TrendingUp,
  Users2,
  X,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ActionPlanItem, FieldVisit } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { SelectDropdown } from '../../components/ui/select-dropdown';
import { toast } from '../../components/ui/toast';
import {
  cancelFieldVisit,
  completeVisitActionPlan,
  deleteFieldVisit,
  getSavedLeads,
  listExecutives,
  listFieldVisits,
  listTeams,
  rescheduleVisitActionPlan,
} from '../../lib/api';
import { useCurrentUser } from '../auth/auth-hooks';
import { GlobalCheckInOut } from '../../components/global-check-in-out';
import { CheckoutModal } from './checkout-modal';
import { StartVisitModal } from './start-visit-modal';
import { VisitDetailsPage } from './visit-details-page';
import { exportVisitsToExcel } from './visit-exports';
import { LeadDetailDrawer } from '../leads/lead-detail-drawer';

function getDateBadge(dateStr: string): { label: string; isToday: boolean; isYesterday: boolean } {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const yDate = new Date(now);
  yDate.setDate(now.getDate() - 1);
  const yesterday = `${yDate.getFullYear()}-${String(yDate.getMonth() + 1).padStart(2, '0')}-${String(yDate.getDate()).padStart(2, '0')}`;

  if (dateStr === today) {
    return { label: 'Today', isToday: true, isYesterday: false };
  }
  if (dateStr === yesterday) {
    return { label: 'Yesterday', isToday: false, isYesterday: true };
  }
  return { label: dateStr, isToday: false, isYesterday: false };
}

function formatVisitTime(dateVal?: string | Date | null): string {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getActionTypeInfo(type: string) {
  switch (type) {
    case 'FOLLOW_UP_CALL':
      return {
        label: 'Follow-up Call',
        icon: PhoneCall,
        color: 'text-sky-300 bg-sky-500/15 border-sky-500/30',
      };
    case 'PROPOSAL_SUBMISSION':
      return {
        label: 'Proposal Submission',
        icon: FileText,
        color: 'text-purple-300 bg-purple-500/15 border-purple-500/30',
      };
    case 'IN_PERSON_MEETING':
      return {
        label: 'In-person Meeting',
        icon: Users2,
        color: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
      };
    case 'NEGOTIATION':
      return {
        label: 'Negotiation',
        icon: TrendingUp,
        color: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
      };
    case 'CONTRACT_SIGNING':
      return {
        label: 'Contract Signing',
        icon: CheckCircle2,
        color: 'text-indigo-300 bg-indigo-500/15 border-indigo-500/30',
      };
    case 'SITE_INSPECTION':
      return {
        label: 'Site Inspection',
        icon: Target,
        color: 'text-teal-300 bg-teal-500/15 border-teal-500/30',
      };
    default:
      return {
        label: type.replace(/_/g, ' '),
        icon: Clock,
        color: 'text-slate-300 bg-slate-800 border-white/10',
      };
  }
}

function getPriorityBadge(priority?: string) {
  switch (priority) {
    case 'URGENT':
      return 'bg-rose-500/20 text-rose-300 border-rose-500/30 font-bold';
    case 'HIGH':
      return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
    case 'MEDIUM':
      return 'bg-sky-500/20 text-sky-300 border-sky-500/30';
    case 'LOW':
    default:
      return 'bg-slate-800 text-slate-400 border-white/10';
  }
}

function getDueBadge(dueAt?: string | Date | null) {
  if (!dueAt) return { label: 'No Date', color: 'text-slate-500 bg-slate-800 border-white/5' };
  const d = new Date(dueAt);
  if (isNaN(d.getTime())) return { label: String(dueAt), color: 'text-slate-500 bg-slate-800 border-white/5' };
  const dateStr = d.toISOString().slice(0, 10);
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const diffTime = d.getTime() - new Date(todayStr).getTime();
  const diffDays = Math.round(diffTime / 86400000);

  if (dateStr === todayStr) {
    return { label: 'Today', color: 'text-amber-300 bg-amber-500/20 border-amber-500/30 font-bold' };
  }
  if (diffDays === 1) {
    return { label: 'Tomorrow', color: 'text-sky-300 bg-sky-500/15 border-sky-500/25' };
  }
  if (diffDays < 0) {
    return { label: dateStr, color: 'text-slate-400 bg-slate-800/80 border-white/10' };
  }
  return { label: `In ${diffDays}d (${dateStr})`, color: 'text-slate-300 bg-slate-800 border-white/10' };
}

export function FieldVisitsPage() {
  const queryClient = useQueryClient();
  const currentUser = useCurrentUser();
  const user = currentUser.data?.user;
  const role = user?.role;
  const isExecutive = role === 'FIELD_EXECUTIVE' || role === 'EXECUTIVE';

  // Modal states
  const [showStartVisit, setShowStartVisit] = useState(false);
  const [checkoutVisitItem, setCheckoutVisitItem] = useState<FieldVisit | null>(null);
  const [activeDetailsVisitId, setActiveDetailsVisitId] = useState<string | null>(null);
  const [selectedLeadIdForDrawer, setSelectedLeadIdForDrawer] = useState<string | null>(null);

  // Phase 2: Action Plans view and filters
  const [viewMode, setViewMode] = useState<'visits' | 'action-plans'>('visits');
  const [actionPlanFilter, setActionPlanFilter] = useState<
    'all' | 'today' | 'upcoming' | 'completed'
  >('all');
  const [completeActionItem, setCompleteActionItem] = useState<{
    action: ActionPlanItem;
    visitId: string;
    clientName?: string | undefined;
  } | null>(null);
  const [completionNotes, setCompletionNotes] = useState('');
  const [rescheduleActionItem, setRescheduleActionItem] = useState<{
    action: ActionPlanItem;
    visitId: string;
    clientName?: string | undefined;
  } | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    newDueAt: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
    reason: '',
  });

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [checkInOutDate, setCheckInOutDate] = useState('');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'yesterday' | 'week' | 'custom'>('all');
  const [customDate, setCustomDate] = useState('');
  const [executiveFilter, setExecutiveFilter] = useState('all');
  const [teamFilter, setTeamFilter] = useState('all');
  const [leadFilter, setLeadFilter] = useState('all');

  // Queries
  const { data: executives = [] } = useQuery({
    queryKey: ['field-ops-executives'],
    queryFn: listExecutives,
    enabled: !isExecutive,
  });

  const { data: teams = [] } = useQuery({
    queryKey: ['field-ops-teams'],
    queryFn: listTeams,
  });

  const { data: savedLeads = [] } = useQuery({
    queryKey: ['saved-leads', 'dropdown-lookup'],
    queryFn: ({ signal }) => getSavedLeads({}, signal),
  });

  const { data: visits = [], isLoading } = useQuery({
    queryKey: [
      'field-visits',
      statusFilter,
      executiveFilter,
      teamFilter,
      leadFilter,
      searchQuery,
      dateFilter,
      customDate,
    ],
    queryFn: () =>
      listFieldVisits({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        executiveId: executiveFilter !== 'all' ? executiveFilter : undefined,
        teamId: teamFilter !== 'all' ? teamFilter : undefined,
        leadId: leadFilter !== 'all' ? leadFilter : undefined,
        search: searchQuery.trim() || undefined,
        date:
          dateFilter === 'today'
            ? new Date().toISOString().slice(0, 10)
            : dateFilter === 'yesterday'
              ? new Date(Date.now() - 86400000).toISOString().slice(0, 10)
              : dateFilter === 'custom' && customDate
                ? customDate
                : undefined,
      }),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  // Cancel visit mutation
  const cancelMutation = useMutation({
    mutationFn: (id: string) => cancelFieldVisit(id),
    onSuccess: () => {
      toast.success('Visit Cancelled', 'Field visit has been cancelled.');
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
    },
    onError: (err) => {
      toast.error('Cancellation Failed', err instanceof Error ? err.message : 'Could not cancel visit.');
    },
  });

  // Delete / hide visit mutation (removes from visits list page, preserves in Field Ops)
  const deleteVisitMutation = useMutation({
    mutationFn: (id: string) => deleteFieldVisit(id),
    onSuccess: () => {
      toast.success('Visit Removed', 'Visit removed from visits page.');
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
    },
    onError: (err) => {
      toast.error('Removal Failed', err instanceof Error ? err.message : 'Could not remove visit.');
    },
  });

  // Phase 2: Action Plan Complete Mutation
  const completeActionMutation = useMutation({
    mutationFn: () =>
      completeVisitActionPlan(completeActionItem!.visitId, completeActionItem!.action.id, {
        completionNotes: completionNotes.trim(),
      }),
    onSuccess: () => {
      toast.success('Action Completed', 'Action item marked as completed.');
      setCompleteActionItem(null);
      setCompletionNotes('');
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
    },
    onError: (err) => {
      toast.error('Failed to Complete Action', err instanceof Error ? err.message : 'Could not complete action');
    },
  });

  // Phase 2: Action Plan Reschedule Mutation
  const rescheduleActionMutation = useMutation({
    mutationFn: () =>
      rescheduleVisitActionPlan(rescheduleActionItem!.visitId, rescheduleActionItem!.action.id, {
        newDueAt: rescheduleForm.newDueAt,
        reason: rescheduleForm.reason.trim(),
      }),
    onSuccess: () => {
      toast.success('Action Rescheduled', 'Action item rescheduled with audit trail.');
      setRescheduleActionItem(null);
      setRescheduleForm({
        newDueAt: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
        reason: '',
      });
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
    },
    onError: (err) => {
      toast.error('Failed to Reschedule Action', err instanceof Error ? err.message : 'Could not reschedule action');
    },
  });

  // Extract all Action Plans from all Visits
  const allActionPlans = useMemo(() => {
    const list: Array<{
      action: ActionPlanItem;
      visit: FieldVisit;
    }> = [];

    for (const v of visits) {
      if (v.actionPlans && v.actionPlans.length > 0) {
        for (const ap of v.actionPlans) {
          list.push({ action: ap, visit: v });
        }
      }
    }

    // Sort: Overdue/Pending first, then by due date
    return list.sort((a, b) => {
      const aDone = a.action.status === 'COMPLETED' ? 1 : 0;
      const bDone = b.action.status === 'COMPLETED' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      const aDate = a.action.dueAt ? new Date(a.action.dueAt).getTime() : 0;
      const bDate = b.action.dueAt ? new Date(b.action.dueAt).getTime() : 0;
      return aDate - bDate;
    });
  }, [visits]);

  // Action Plan Filtered Items
  const filteredActionPlans = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    return allActionPlans.filter(({ action, visit }) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesClient = (visit.leadName || visit.clientName || '').toLowerCase().includes(q);
        const matchesTitle = action.title.toLowerCase().includes(q);
        const matchesType = action.actionType.toLowerCase().includes(q);
        const matchesNotes = (action.notes || '').toLowerCase().includes(q);
        if (!matchesClient && !matchesTitle && !matchesType && !matchesNotes) return false;
      }

      if (executiveFilter !== 'all' && visit.executiveId !== executiveFilter) {
        return false;
      }

      if (leadFilter !== 'all' && visit.leadId !== leadFilter) {
        return false;
      }

      const dueStr = action.dueAt ? new Date(action.dueAt).toISOString().slice(0, 10) : '';

      if (actionPlanFilter === 'today') {
        return action.status !== 'COMPLETED' && dueStr === todayStr;
      }
      if (actionPlanFilter === 'upcoming') {
        return action.status !== 'COMPLETED' && dueStr && dueStr > todayStr;
      }
      if (actionPlanFilter === 'completed') {
        return action.status === 'COMPLETED';
      }
      return true;
    });
  }, [allActionPlans, actionPlanFilter, searchQuery, executiveFilter, leadFilter]);

  // Action Plan Summary Metrics
  const actionPlanMetrics = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    let total = allActionPlans.length;
    let pending = 0;
    let todayCount = 0;
    let completed = 0;

    for (const { action } of allActionPlans) {
      if (action.status === 'COMPLETED') {
        completed++;
      } else {
        pending++;
        const dueStr = action.dueAt ? new Date(action.dueAt).toISOString().slice(0, 10) : '';
        if (dueStr === todayStr) todayCount++;
      }
    }
    return { total, pending, todayCount, completed };
  }, [allActionPlans]);

  // Filtering in memory for "week" and "checkInOutDate" calendar filter
  const filteredVisits = useMemo(() => {
    let result = visits;

    if (dateFilter === 'week') {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      sevenDaysAgo.setHours(0, 0, 0, 0);
      result = result.filter((v) => {
        const d = new Date(v.scheduledDate);
        return !isNaN(d.getTime()) && d >= sevenDaysAgo;
      });
    }

    // Calendar date filter: show only visits whose checkInTime OR checkOutTime OR scheduledDate is on the selected date
    if (checkInOutDate) {
      result = result.filter((v) => {
        const schedMatch = v.scheduledDate === checkInOutDate;
        const inMatch =
          v.checkInTime &&
          (new Date(v.checkInTime).toISOString().slice(0, 10) === checkInOutDate ||
            new Date(v.checkInTime).toLocaleDateString('en-CA') === checkInOutDate);
        const outMatch =
          v.checkOutTime &&
          (new Date(v.checkOutTime).toISOString().slice(0, 10) === checkInOutDate ||
            new Date(v.checkOutTime).toLocaleDateString('en-CA') === checkInOutDate);
        return Boolean(schedMatch) || Boolean(inMatch) || Boolean(outMatch);
      });
    }

    return result;
  }, [visits, dateFilter, checkInOutDate]);

  // Quick Metric Calculations
  const metrics = useMemo(() => {
    const total = visits.length;
    const active = visits.filter((v) => v.status === 'ACTIVE').length;
    const completed = visits.filter((v) => v.status === 'COMPLETED').length;
    const todayStr = new Date().toISOString().slice(0, 10);
    const today = visits.filter((v) => v.scheduledDate === todayStr).length;
    const crmLinked = visits.filter((v) => Boolean(v.leadId)).length;
    return { total, active, completed, today, crmLinked };
  }, [visits]);

  // Export handlers
  const handleExportExcel = async () => {
    try {
      if (!filteredVisits.length) {
        toast.error('No Data to Export', 'There are no visits matching the selected filters.');
        return;
      }
      const suffix = statusFilter !== 'all' ? statusFilter.toLowerCase() : 'all';
      await exportVisitsToExcel(filteredVisits, suffix);
      toast.success(
        'Excel Export Complete',
        `Exported ${filteredVisits.length} visit record(s) to Excel.`,
      );
    } catch (err) {
      toast.error(
        'Export Failed',
        err instanceof Error ? err.message : 'Error generating Excel file',
      );
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/25 shrink-0">
            <CalendarCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Field Visits</h1>
            <p className="text-[11px] sm:text-xs text-slate-400">
              Track client visits, discussion notes, feedback, and action plans
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Global Check In / Out widget */}
          <GlobalCheckInOut />

          {/* Capture Lead shortcut */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowStartVisit(true)}
            className="h-9 gap-1.5 rounded-xl border-teal-500/40 bg-teal-950/30 px-3 text-xs font-semibold text-teal-300 hover:border-teal-400/60 hover:bg-teal-900/40 hover:text-teal-200 transition shadow-sm"
            title="Quickly start a visit / capture a lead"
          >
            <Plus className="h-4 w-4" />
            <span>Capture Lead</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportExcel}
            disabled={!filteredVisits.length}
            className="h-9 gap-1.5 rounded-xl border-white/10 bg-slate-900/80 px-3 text-xs font-medium text-slate-300 hover:border-emerald-500/40 hover:bg-emerald-950/30 hover:text-emerald-300 transition shadow-sm"
            title="Export all visit data to Excel (.xlsx)"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
            <span className="hidden xs:inline">Export Excel</span>
          </Button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Total Visits</span>
            <Calendar className="h-4 w-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-1">{metrics.total}</p>
          <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-sky-300">
            <Briefcase className="h-3 w-3 text-sky-400 shrink-0" />
            <span>{metrics.crmLinked} connected to CRM Leads</span>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-950/20 p-4 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
              Active Now
            </span>
            <Timer className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{metrics.active}</p>
          <span className="text-[11px] text-emerald-500/80">In-progress visits</span>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Completed</span>
            <CheckCircle2 className="h-4 w-4 text-blue-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-1">{metrics.completed}</p>
          <span className="text-[11px] text-slate-500">Checked out successfully</span>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Today&apos;s Visits</span>
            <TrendingUp className="h-4 w-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-1">{metrics.today}</p>
          <span className="text-[11px] text-slate-500">Scheduled / checked in today</span>
        </div>
      </div>

      {/* Phase 2: View Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/10 pb-3">
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setViewMode('visits')}
            className={`flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
              viewMode === 'visits'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            <CalendarCheck className="h-4 w-4 shrink-0" />
            <span className="truncate">All Visits</span>
            <span className="rounded-full bg-slate-800 px-1.5 py-0.2 text-[10px] text-slate-300 shrink-0">
              {metrics.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('action-plans')}
            className={`flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
              viewMode === 'action-plans'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            <Target className="h-4 w-4 shrink-0 text-purple-400" />
            <span className="truncate">Action Plans</span>
            <span className="rounded-full bg-slate-800 px-1.5 py-0.2 text-[10px] text-slate-300 shrink-0">
              {actionPlanMetrics.pending}
            </span>
          </button>
        </div>

        {viewMode === 'action-plans' && (
          <div className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-xl border border-white/10 text-xs overflow-x-auto [scrollbar-width:none]">
            {(
              [
                { id: 'all', label: `All (${actionPlanMetrics.total})` },
                { id: 'today', label: `📅 Today (${actionPlanMetrics.todayCount})` },
                { id: 'upcoming', label: '⏳ Upcoming' },
                { id: 'completed', label: `✓ Done (${actionPlanMetrics.completed})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActionPlanFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                  actionPlanFilter === tab.id
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="relative z-20 flex flex-col gap-2 xl:flex-row xl:items-center">
        {/* Search Bar */}
        <div className="relative flex-1 min-w-[140px]">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
          <Input
            className="h-9 pl-9 text-xs rounded-xl border-white/10 bg-slate-900/80"
            placeholder={
              viewMode === 'visits'
                ? 'Search by Visit ID, Lead, Purpose...'
                : 'Search Action Plans by title, client, or notes...'
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Filter Controls Row */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {viewMode === 'visits' && (
            <>
              {/* Status */}
              <SelectDropdown
                size="sm"
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'ACTIVE', label: '● Active' },
                  { value: 'COMPLETED', label: '✓ Completed' },
                  { value: 'CANCELLED', label: '✕ Cancelled' },
                  { value: 'SCHEDULED', label: 'Scheduled' },
                ]}
              />

              {/* Date quick-filter */}
              <SelectDropdown
                size="sm"
                value={dateFilter}
                onChange={(val) => setDateFilter(val as typeof dateFilter)}
                options={[
                  { value: 'all', label: 'All Dates' },
                  { value: 'today', label: 'Today' },
                  { value: 'yesterday', label: 'Yesterday' },
                  { value: 'week', label: 'Last 7 Days' },
                  { value: 'custom', label: 'Custom Date' },
                ]}
              />

              {/* Custom date input */}
              {dateFilter === 'custom' && (
                <Input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="h-9 w-36 px-2 text-xs rounded-xl border-white/10 bg-slate-900/80 text-white [color-scheme:dark]"
                />
              )}

              {/* Check-In / Out date picker */}
              <div className="relative">
                <Calendar className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                <Input
                  type="date"
                  value={checkInOutDate}
                  onChange={(e) => setCheckInOutDate(e.target.value)}
                  title="Filter by Check In / Out date"
                  className="h-9 w-36 sm:w-40 pl-8 pr-7 text-xs rounded-xl border-white/10 bg-slate-900/80 text-slate-100 [color-scheme:dark]"
                />
                {checkInOutDate && (
                  <button
                    type="button"
                    onClick={() => setCheckInOutDate('')}
                    className="absolute right-2 top-2.5 text-slate-400 hover:text-white transition"
                    title="Clear date filter"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </>
          )}

          {/* Executive (Admin / Manager only) */}
          {!isExecutive && (
            <SelectDropdown
              size="sm"
              value={executiveFilter}
              onChange={setExecutiveFilter}
              options={[
                { value: 'all', label: 'All Executives' },
                ...executives.map((ex) => ({ value: ex.id, label: ex.displayName })),
              ]}
            />
          )}

          {/* Team */}
          <SelectDropdown
            size="sm"
            align="right"
            value={teamFilter}
            onChange={setTeamFilter}
            options={[
              { value: 'all', label: 'All Teams' },
              ...teams.map((t) => ({ value: t.id, label: t.name })),
            ]}
          />

          {/* Client / Lead Filter */}
          <SelectDropdown
            size="sm"
            align="right"
            value={leadFilter}
            onChange={setLeadFilter}
            options={[
              { value: 'all', label: viewMode === 'action-plans' ? 'All Clients' : 'All Leads' },
              ...savedLeads.slice(0, 50).map((l) => ({ value: l.id, label: l.business.name })),
            ]}
          />
        </div>
      </div>

      {/* Visits List / Table */}
      {viewMode === 'visits' ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/60 overflow-hidden shadow-xl">
        {isLoading ? (
          <div className="p-12 text-center space-y-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-sky-400 border-t-transparent mx-auto" />
            <p className="text-xs text-slate-400">Loading field visits...</p>
          </div>
        ) : filteredVisits.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <CalendarCheck className="h-10 w-10 text-slate-600 mx-auto" />
            <div>
              <h3 className="text-sm font-semibold text-slate-300">No visits match your filter</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Try adjusting your search criteria or start a new visit.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setShowStartVisit(true)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" /> Start Visit Now
            </Button>
          </div>
        ) : (
          <>
            {/* Mobile Card View for Field Visits */}
            <div className="divide-y divide-white/5 md:hidden">
              {filteredVisits.map((v) => {
                const isActive = v.status === 'ACTIVE';
                const isCompleted = v.status === 'COMPLETED';
                const isCancelled = v.status === 'CANCELLED';
                const dateInfo = getDateBadge(v.scheduledDate);
                const msgRecord =
                  v.completionNotes ||
                  v.discussionNotes ||
                  v.notes ||
                  v.summary ||
                  v.clientFeedback ||
                  v.purpose ||
                  '';

                return (
                  <div
                    key={v.id}
                    className="p-3.5 space-y-2.5 hover:bg-white/[.02] active:bg-white/[.04] transition cursor-pointer"
                    onClick={() => setActiveDetailsVisitId(v.id)}
                  >
                    {/* Header: Visit ID and Status */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-sky-500/10 px-2 py-0.5 text-xs font-mono font-bold text-sky-400 border border-sky-500/20">
                        {v.visitId || `VIS-${v.id.slice(-4).toUpperCase()}`}
                      </span>

                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border inline-flex items-center gap-1 ${
                          isActive
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : isCompleted
                              ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                              : isCancelled
                                ? 'bg-red-500/15 text-red-300 border-red-500/30'
                                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {isActive && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />}
                        {isActive ? 'Active' : v.status}
                      </span>
                    </div>

                    {/* Client & Company */}
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-sm font-semibold text-white">
                          {v.leadName || v.clientName || 'Client Visit'}
                        </h4>
                        {v.leadId && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLeadIdForDrawer(v.leadId!);
                            }}
                            className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 border border-sky-500/30 hover:bg-sky-500/25"
                          >
                            CRM
                          </button>
                        )}
                      </div>
                      {v.clientCompany && v.clientCompany !== (v.leadName || v.clientName) && (
                        <p className="text-xs text-slate-400 truncate mt-0.5">{v.clientCompany}</p>
                      )}
                    </div>

                    {/* Next Action Badge if present */}
                    {v.nextActionType && v.nextActionStatus !== 'COMPLETED' && (
                      <div className="flex items-center gap-1">
                        <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 text-[11px] text-amber-300 font-medium">
                          <Target className="h-3 w-3 text-amber-400 shrink-0" />
                          <span>Next: {v.nextActionType.replace(/_/g, ' ')}</span>
                          {v.nextActionDueAt && (
                            <span className="text-amber-200/70">
                              · {new Date(v.nextActionDueAt).toISOString().slice(0, 10)}
                            </span>
                          )}
                        </span>
                      </div>
                    )}

                    {/* Date & Timings */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5 text-xs text-slate-300">
                      <div className="flex items-center gap-1.5">
                        {dateInfo.isToday ? (
                          <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                            Today
                          </span>
                        ) : dateInfo.isYesterday ? (
                          <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-500/30">
                            Yesterday
                          </span>
                        ) : (
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300 border border-white/10">
                            {v.scheduledDate}
                          </span>
                        )}

                        <div className="text-[11px] font-mono">
                          {v.checkInTime ? (
                            <span className="inline-flex items-center gap-1">
                              <span className="text-emerald-400">In: {formatVisitTime(v.checkInTime)}</span>
                              {v.checkOutTime && (
                                <>
                                  <span className="text-slate-500">·</span>
                                  <span className="text-rose-400">Out: {formatVisitTime(v.checkOutTime)}</span>
                                </>
                              )}
                            </span>
                          ) : (
                            <span className="text-slate-500">
                              {v.scheduledTime ? `Sched: ${v.scheduledTime}` : 'Not started'}
                            </span>
                          )}
                        </div>
                      </div>

                      <span className="text-[11px] text-slate-400 truncate">
                        {v.executiveName || 'Executive'}
                      </span>
                    </div>

                    {/* Message Record snippet */}
                    {msgRecord && (
                      <div className="flex items-center gap-1.5 text-slate-300 bg-white/[0.03] border border-white/5 rounded-lg px-2 py-1 text-[11px]">
                        <MessageSquare className="h-3 w-3 text-sky-400 shrink-0" />
                        <span className="truncate">{msgRecord}</span>
                      </div>
                    )}

                    {/* Bottom Action buttons */}
                    <div
                      className="flex items-center justify-end gap-1.5 pt-1 border-t border-white/5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isActive && (
                        <Button
                          size="sm"
                          onClick={() => setCheckoutVisitItem(v)}
                          className="h-7 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 shadow-sm"
                        >
                          <CheckCircle2 className="mr-1 h-3 w-3" /> Complete
                        </Button>
                      )}

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setActiveDetailsVisitId(v.id)}
                        className="h-7 text-[11px] border-white/10 text-slate-300 hover:text-white px-2.5"
                      >
                        Details
                      </Button>

                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              'Remove this visit from the visits list? (Historical records and analytics remain saved in Field Ops)',
                            )
                          ) {
                            deleteVisitMutation.mutate(v.id);
                          }
                        }}
                        className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition"
                        title="Remove from visits list"
                        aria-label="Remove from visits list"
                        disabled={deleteVisitMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-slate-900/90 text-slate-400 font-medium">
                <tr>
                  <th className="py-3 px-3.5">Visit ID</th>
                  <th className="py-3 px-3.5">Lead / Client</th>
                  <th className="py-3 px-3.5">Date & Timing</th>
                  <th className="py-3 px-3.5">Employee</th>
                  <th className="py-3 px-3.5">Msg Record</th>
                  <th className="py-3 px-3.5">Status</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredVisits.map((v) => {
                  const isActive = v.status === 'ACTIVE';
                  const isCompleted = v.status === 'COMPLETED';
                  const isCancelled = v.status === 'CANCELLED';
                  const dateInfo = getDateBadge(v.scheduledDate);
                  const msgRecord =
                    v.completionNotes ||
                    v.discussionNotes ||
                    v.notes ||
                    v.summary ||
                    v.clientFeedback ||
                    v.purpose ||
                    '';

                  return (
                    <tr
                      key={v.id}
                      className="hover:bg-white/[.02] transition cursor-pointer group"
                      onClick={() => setActiveDetailsVisitId(v.id)}
                    >
                      {/* Visit ID */}
                      <td className="py-3 px-3.5 font-mono font-bold text-sky-400 whitespace-nowrap">
                        <span className="rounded bg-sky-500/10 px-2 py-0.5 border border-sky-500/20 group-hover:bg-sky-500/20 transition">
                          {v.visitId || `VIS-${v.id.slice(-4).toUpperCase()}`}
                        </span>
                      </td>

                      {/* Lead / Client */}
                      <td className="py-3 px-3.5 min-w-44 max-w-[200px]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-white truncate max-w-[140px]">
                            {v.leadName || v.clientName || 'Client Visit'}
                          </span>
                          {v.leadId ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedLeadIdForDrawer(v.leadId!);
                              }}
                              className="inline-flex items-center gap-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 border border-sky-500/30 hover:bg-sky-500/25 hover:text-white transition cursor-pointer"
                              title="Open full Saved Lead profile in CRM"
                            >
                              <Briefcase className="h-2.5 w-2.5 text-sky-400" />
                              <span>CRM</span>
                              <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                            </button>
                          ) : (
                            <span className="inline-flex items-center rounded bg-slate-800/90 px-1.5 py-0.5 text-[9px] font-medium text-slate-400 border border-white/5">
                              Direct
                            </span>
                          )}
                        </div>
                        {v.clientCompany &&
                          v.clientCompany !== (v.leadName || v.clientName) && (
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {v.clientCompany}
                            </div>
                          )}

                        {/* Phase 2: Next Action Badge */}
                        {v.nextActionType && v.nextActionStatus !== 'COMPLETED' && (
                          <div className="mt-1 flex items-center gap-1">
                            <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 border border-amber-500/25 px-1.5 py-0.5 text-[10px] text-amber-300 font-medium">
                              <Target className="h-2.5 w-2.5 text-amber-400" />
                              <span>Next: {v.nextActionType.replace(/_/g, ' ')}</span>
                              {v.nextActionDueAt && (
                                <span className="text-amber-200/70">
                                  · {new Date(v.nextActionDueAt).toISOString().slice(0, 10)}
                                </span>
                              )}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Date Wise & Check In / Check Out */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {dateInfo.isToday ? (
                            <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                              Today
                            </span>
                          ) : dateInfo.isYesterday ? (
                            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-500/30">
                              Yesterday
                            </span>
                          ) : (
                            <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300 border border-white/10">
                              {v.scheduledDate}
                            </span>
                          )}

                          <div className="text-[11px] font-mono">
                            {v.checkInTime ? (
                              <span className="inline-flex items-center gap-1">
                                <span className="text-emerald-400 font-medium">In: {formatVisitTime(v.checkInTime)}</span>
                                {v.checkOutTime ? (
                                  <>
                                    <span className="text-slate-500">·</span>
                                    <span className="text-rose-400 font-medium">Out: {formatVisitTime(v.checkOutTime)}</span>
                                  </>
                                ) : isActive ? (
                                  <>
                                    <span className="text-slate-500">·</span>
                                    <span className="text-amber-400 font-medium animate-pulse">In Progress</span>
                                  </>
                                ) : null}
                                {v.durationMinutes !== null && v.durationMinutes !== undefined && (
                                  <span className="text-sky-300 ml-1 font-semibold">({v.durationMinutes}m)</span>
                                )}
                              </span>
                            ) : (
                              <span className="text-slate-500">
                                {v.scheduledTime ? `Sched: ${v.scheduledTime}` : 'Not started'}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Employee */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="font-medium text-slate-200">{v.executiveName || 'Executive'}</div>
                        {v.teamName && <div className="text-[10px] text-slate-500">{v.teamName}</div>}
                      </td>

                      {/* Msg Record */}
                      <td className="py-3 px-3.5 max-w-[200px]">
                        {msgRecord ? (
                          <div
                            className="flex items-center gap-1.5 text-slate-300 bg-white/[0.03] border border-white/5 rounded-lg px-2 py-1 max-w-[190px]"
                            title={msgRecord}
                          >
                            <MessageSquare className="h-3 w-3 text-sky-400 shrink-0" />
                            <span className="truncate text-[11px]">{msgRecord}</span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500 italic">—</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border inline-flex items-center gap-1 ${
                            isActive
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : isCompleted
                                ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                                : isCancelled
                                  ? 'bg-red-500/15 text-red-300 border-red-500/30'
                                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {isActive && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />}
                          {isActive ? 'Active' : v.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3 px-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          {isActive ? (
                            <Button
                              size="sm"
                              onClick={() => setCheckoutVisitItem(v)}
                              className="h-7 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-2.5 shadow-sm"
                            >
                              <CheckCircle2 className="mr-1 h-3 w-3" /> Complete
                            </Button>
                          ) : null}

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setActiveDetailsVisitId(v.id)}
                            className="h-7 text-[11px] border-white/10 text-slate-300 hover:text-white px-2.5"
                          >
                            Details
                          </Button>

                          {!isCompleted && !isCancelled && (role === 'ADMIN' || role === 'LEAD_EXECUTIVE_MANAGER') && (
                            <button
                              onClick={() => cancelMutation.mutate(v.id)}
                              className="p-1 text-slate-500 hover:text-rose-400 transition"
                              title="Cancel Visit"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  'Remove this visit from the visits list? (Historical records and analytics remain saved in Field Ops)',
                                )
                              ) {
                                deleteVisitMutation.mutate(v.id);
                              }
                            }}
                            className="p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded transition ml-0.5"
                            title="Remove from visits list"
                            aria-label="Remove from visits list"
                            disabled={deleteVisitMutation.isPending}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>
      ) : (
        /* Phase 2: Action Plans & Follow-ups Board */
        <div className="rounded-2xl border border-purple-500/20 bg-slate-900/60 overflow-hidden shadow-xl">
          {isLoading ? (
            <div className="p-12 text-center space-y-3">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-purple-400 border-t-transparent mx-auto" />
              <p className="text-xs text-slate-400">Loading follow-ups & action plans...</p>
            </div>
          ) : filteredActionPlans.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <Target className="h-10 w-10 text-purple-400/50 mx-auto" />
              <div>
                <h3 className="text-sm font-semibold text-slate-300">No action plans match this filter</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Action plans are scheduled during visit checkout or added inside visit details.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setActionPlanFilter('all')}
                className="text-xs border-white/10 text-slate-300 hover:text-white"
              >
                Show All Action Plans
              </Button>
            </div>
          ) : (
            <>
              {/* Mobile Card View for Action Plans */}
              <div className="divide-y divide-white/5 md:hidden">
                {filteredActionPlans.map(({ action, visit }) => {
                  const typeInfo = getActionTypeInfo(action.actionType);
                  const Icon = typeInfo.icon;
                  const dueInfo = getDueBadge(action.dueAt);
                  const isDone = action.status === 'COMPLETED';

                  return (
                    <div
                      key={action.id}
                      className="p-3.5 space-y-2.5 hover:bg-white/[.02] active:bg-white/[.04] transition cursor-pointer"
                      onClick={() => setActiveDetailsVisitId(visit.id)}
                    >
                      {/* Header: Action Type & Priority */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold border ${typeInfo.color}`}
                        >
                          <Icon className="h-3 w-3 shrink-0" />
                          <span>{typeInfo.label}</span>
                        </span>

                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold border uppercase ${getPriorityBadge(action.priority)}`}
                          >
                            {action.priority || 'MEDIUM'}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                              isDone
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : action.status === 'RESCHEDULED'
                                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                  : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                            }`}
                          >
                            {isDone ? '✓ Done' : action.status}
                          </span>
                        </div>
                      </div>

                      {/* Action Title & Notes */}
                      <div>
                        <h4 className="text-sm font-semibold text-white">
                          {action.title || typeInfo.label}
                        </h4>
                        {action.notes && (
                          <p className="text-xs text-slate-400 line-clamp-2 mt-0.5">
                            {action.notes}
                          </p>
                        )}
                      </div>

                      {/* Due date & Client info */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5 text-xs text-slate-300">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] border ${dueInfo.color}`}
                          >
                            <CalendarClock className="h-3 w-3 shrink-0" />
                            <span>{dueInfo.label}</span>
                          </span>
                          {action.rescheduledFrom && (
                            <span
                              className="text-[10px] text-amber-400 flex items-center gap-1"
                              title={action.rescheduleReason ? `Reason: ${action.rescheduleReason}` : undefined}
                            >
                              <RotateCcw className="h-2.5 w-2.5" />
                              <span>Rescheduled</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 text-right">
                          <span className="text-xs font-medium text-white truncate max-w-[130px]">
                            {visit.leadName || visit.clientName || 'Client'}
                          </span>
                          {visit.leadId && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedLeadIdForDrawer(visit.leadId!);
                              }}
                              className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 border border-sky-500/30 hover:bg-sky-500/25"
                            >
                              CRM
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Exec & Bottom Action Buttons */}
                      <div
                        className="flex items-center justify-between pt-1 border-t border-white/5 gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-[11px] text-slate-400 truncate">
                          By: {visit.executiveName || 'Executive'}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {!isDone && (
                            <>
                              <Button
                                size="sm"
                                onClick={() => {
                                  setCompleteActionItem({
                                    action,
                                    visitId: visit.id,
                                    clientName: visit.leadName || visit.clientName,
                                  });
                                  setCompletionNotes('');
                                }}
                                className="h-7 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 shadow-sm"
                              >
                                <Check className="mr-1 h-3 w-3" /> Done
                              </Button>

                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setRescheduleActionItem({
                                    action,
                                    visitId: visit.id,
                                    clientName: visit.leadName || visit.clientName,
                                  });
                                  setRescheduleForm({
                                    newDueAt: new Date(Date.now() + 86400000 * 3)
                                      .toISOString()
                                      .slice(0, 10),
                                    reason: '',
                                  });
                                }}
                                className="h-7 text-[11px] border-amber-500/30 text-amber-300 hover:bg-amber-500/10 px-2"
                              >
                                <RotateCcw className="h-3 w-3" />
                              </Button>
                            </>
                          )}

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setActiveDetailsVisitId(visit.id)}
                            className="h-7 text-[11px] border-white/10 text-slate-300 hover:text-white px-2.5"
                          >
                            Details
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table for Action Plans */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 bg-slate-900/95 text-slate-400 font-medium">
                  <tr>
                    <th className="py-3 px-3.5">Action Plan / Next Step</th>
                    <th className="py-3 px-3.5">Due Date & Urgency</th>
                    <th className="py-3 px-3.5">Lead / Client</th>
                    <th className="py-3 px-3.5">Priority</th>
                    <th className="py-3 px-3.5">Owner / Exec</th>
                    <th className="py-3 px-3.5">Status</th>
                    <th className="py-3 px-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredActionPlans.map(({ action, visit }) => {
                    const typeInfo = getActionTypeInfo(action.actionType);
                    const Icon = typeInfo.icon;
                    const dueInfo = getDueBadge(action.dueAt);
                    const isDone = action.status === 'COMPLETED';

                    return (
                      <tr
                        key={action.id}
                        className="hover:bg-white/[.02] transition cursor-pointer group"
                        onClick={() => setActiveDetailsVisitId(visit.id)}
                      >
                        {/* Action Type & Title */}
                        <td className="py-3 px-3.5 min-w-[200px]">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold border ${typeInfo.color}`}
                            >
                              <Icon className="h-3 w-3" />
                              {typeInfo.label}
                            </span>
                          </div>
                          <div className="text-white font-medium text-xs mt-1">
                            {action.title || typeInfo.label}
                          </div>
                          {action.notes && (
                            <div className="text-slate-400 text-[11px] truncate max-w-xs mt-0.5">
                              {action.notes}
                            </div>
                          )}
                        </td>

                        {/* Due Date & Urgency */}
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] border ${dueInfo.color}`}
                          >
                            <CalendarClock className="h-3 w-3" />
                            {dueInfo.label}
                          </span>
                          {action.rescheduledFrom && (
                            <div
                              className="text-[10px] text-amber-400 flex items-center gap-1 mt-1"
                              title={action.rescheduleReason ? `Reason: ${action.rescheduleReason}` : undefined}
                            >
                              <RotateCcw className="h-2.5 w-2.5" />
                              <span>Rescheduled</span>
                            </div>
                          )}
                        </td>

                        {/* Lead / Client */}
                        <td className="py-3 px-3.5 min-w-44 max-w-[200px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-white truncate max-w-[140px]">
                              {visit.leadName || visit.clientName || 'Client'}
                            </span>
                            {visit.leadId && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedLeadIdForDrawer(visit.leadId!);
                                }}
                                className="inline-flex items-center gap-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 border border-sky-500/30 hover:bg-sky-500/25 hover:text-white transition"
                                title="Open CRM Lead"
                              >
                                <Briefcase className="h-2.5 w-2.5 text-sky-400" />
                                <span>CRM</span>
                              </button>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                            {visit.visitId || `VIS-${visit.id.slice(-4).toUpperCase()}`}
                          </div>
                        </td>

                        {/* Priority */}
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-semibold border uppercase ${getPriorityBadge(action.priority)}`}
                          >
                            {action.priority || 'MEDIUM'}
                          </span>
                        </td>

                        {/* Owner / Executive */}
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="font-medium text-slate-200">
                            {visit.executiveName || 'Executive'}
                          </div>
                          {visit.teamName && (
                            <div className="text-[10px] text-slate-500">{visit.teamName}</div>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border inline-flex items-center gap-1 ${
                              isDone
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : action.status === 'RESCHEDULED'
                                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                  : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                            }`}
                          >
                            {isDone ? '✓ Completed' : action.status}
                          </span>
                          {isDone && action.completionNotes && (
                            <div
                              className="text-[10px] text-slate-400 truncate max-w-[140px] mt-0.5"
                              title={action.completionNotes}
                            >
                              {action.completionNotes}
                            </div>
                          )}
                        </td>

                        {/* Quick Actions */}
                        <td
                          className="py-3 px-3.5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1.5">
                            {!isDone && (
                              <>
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    setCompleteActionItem({
                                      action,
                                      visitId: visit.id,
                                      clientName: visit.leadName || visit.clientName,
                                    });
                                    setCompletionNotes('');
                                  }}
                                  className="h-7 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-2.5 shadow-sm"
                                  title="Mark Action Completed"
                                >
                                  <Check className="mr-1 h-3 w-3" /> Done
                                </Button>

                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setRescheduleActionItem({
                                      action,
                                      visitId: visit.id,
                                      clientName: visit.leadName || visit.clientName,
                                    });
                                    setRescheduleForm({
                                      newDueAt: new Date(Date.now() + 86400000 * 3)
                                        .toISOString()
                                        .slice(0, 10),
                                      reason: '',
                                    });
                                  }}
                                  className="h-7 text-[11px] border-amber-500/30 text-amber-300 hover:bg-amber-500/10 px-2"
                                  title="Reschedule Action"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                </Button>
                              </>
                            )}

                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setActiveDetailsVisitId(visit.id)}
                              className="h-7 text-[11px] border-white/10 text-slate-300 hover:text-white px-2"
                              title="Open Visit Details"
                            >
                              Visit
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
        </div>
      )}

      {/* Complete Action Modal */}
      {completeActionItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Complete Follow-up Action
              </h3>
              <button
                onClick={() => setCompleteActionItem(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <p className="text-slate-200 font-medium">
                {completeActionItem.action.title ||
                  completeActionItem.action.actionType.replace(/_/g, ' ')}
              </p>
              <p className="text-slate-400 text-[11px]">
                Client:{' '}
                <span className="text-white">
                  {completeActionItem.clientName || 'Client Visit'}
                </span>
              </p>
              <div>
                <label className="text-[11px] font-medium text-slate-300">
                  Completion Notes (What was discussed / outcome?)
                </label>
                <textarea
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                  rows={3}
                  placeholder="e.g. Sent the revised quote. Client agreed to review by Friday..."
                  className="w-full rounded-xl border border-white/10 bg-slate-950/60 p-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none mt-1"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCompleteActionItem(null)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => completeActionMutation.mutate()}
                disabled={completeActionMutation.isPending}
                className="bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                {completeActionMutation.isPending ? 'Saving...' : 'Mark Completed'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Action Modal */}
      {rescheduleActionItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-amber-400" />
                Reschedule Action Plan
              </h3>
              <button
                onClick={() => setRescheduleActionItem(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-200 font-medium">
                {rescheduleActionItem.action.title ||
                  rescheduleActionItem.action.actionType.replace(/_/g, ' ')}
              </p>
              <div>
                <label className="text-[11px] font-medium text-slate-300">
                  New Due Date *
                </label>
                <Input
                  type="date"
                  value={rescheduleForm.newDueAt}
                  onChange={(e) =>
                    setRescheduleForm((f) => ({ ...f, newDueAt: e.target.value }))
                  }
                  className="h-8 text-xs bg-slate-950/60 border-white/10 mt-1 [color-scheme:dark]"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-300">
                  Reason for Rescheduling *
                </label>
                <textarea
                  value={rescheduleForm.reason}
                  onChange={(e) =>
                    setRescheduleForm((f) => ({ ...f, reason: e.target.value }))
                  }
                  rows={2}
                  placeholder="e.g. Client requested callback on Monday after their management review"
                  className="w-full rounded-xl border border-white/10 bg-slate-950/60 p-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none mt-1"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRescheduleActionItem(null)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => rescheduleActionMutation.mutate()}
                disabled={
                  rescheduleActionMutation.isPending ||
                  !rescheduleForm.newDueAt ||
                  !rescheduleForm.reason.trim()
                }
                className="bg-amber-600 hover:bg-amber-500 text-white"
              >
                {rescheduleActionMutation.isPending ? 'Rescheduling...' : 'Confirm Reschedule'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Start Visit Modal */}
      {showStartVisit && (
        <StartVisitModal
          onClose={() => setShowStartVisit(false)}
          onSuccess={(newVisit) => {
            setShowStartVisit(false);
            setActiveDetailsVisitId(newVisit.id);
          }}
        />
      )}

      {/* Checkout Modal */}
      {checkoutVisitItem && (
        <CheckoutModal
          visit={checkoutVisitItem}
          onClose={() => setCheckoutVisitItem(null)}
          onSuccess={() => {
            setCheckoutVisitItem(null);
            void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
          }}
        />
      )}

      {/* Visit Details Drawer / Modal */}
      {activeDetailsVisitId && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="h-full w-full max-w-3xl bg-slate-950 border-l border-white/10 shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-right duration-200">
            <VisitDetailsPage
              visitIdOverride={activeDetailsVisitId}
              onClose={() => setActiveDetailsVisitId(null)}
            />
          </div>
        </div>
      )}

      {/* Connected Saved Lead Detail Drawer */}
      {selectedLeadIdForDrawer && (
        <LeadDetailDrawer
          leadId={selectedLeadIdForDrawer}
          onClose={() => {
            setSelectedLeadIdForDrawer(null);
            void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
          }}
        />
      )}
    </div>
  );
}
