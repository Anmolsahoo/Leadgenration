import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Activity,
  Building2,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock,
  KeyRound,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  User,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  approveFieldVisit,
  completeFieldVisit,
  createFieldVisit,
  getDateFieldVisitStats,
  getMonthVisitSummary,
  listActivityLogs,
  getSavedLeads,
  listExecutives,
  listFieldVisits,
} from '../../lib/api';
import type { CreateFieldVisitRequest, FieldVisit, MonthVisitSummary } from '@leadsphere/contracts';
import { useCurrentUser } from '../auth/auth-hooks';
import { SelectDropdown } from '../../components/ui/select-dropdown';
import { ManualLeadModal } from '../leads/manual-lead-modal';
import { toast } from '../../components/ui/toast';

const statusConfig: Record<
  FieldVisit['status'],
  { label: string; icon: React.ElementType; color: string; bg: string; dot: string }
> = {
  ACTIVE: {
    label: 'Active Visit',
    icon: CheckCircle2,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/20 border border-emerald-500/30',
    dot: 'bg-emerald-400',
  },
  SCHEDULED: {
    label: 'Scheduled',
    icon: Calendar,
    color: 'text-blue-400',
    bg: 'bg-blue-500/15 border border-blue-500/25',
    dot: 'bg-blue-400',
  },
  PENDING: {
    label: 'Pending',
    icon: Clock,
    color: 'text-amber-400',
    bg: 'bg-amber-500/15 border border-amber-500/25',
    dot: 'bg-amber-400',
  },
  PENDING_APPROVAL: {
    label: 'Pending Review',
    icon: Clock,
    color: 'text-amber-300',
    bg: 'bg-amber-500/20 border border-amber-500/30',
    dot: 'bg-amber-300',
  },
  COMPLETED: {
    label: 'Completed',
    icon: CheckCircle2,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/15 border border-emerald-500/25',
    dot: 'bg-emerald-400',
  },
  CANCELLED: {
    label: 'Cancelled',
    icon: XCircle,
    color: 'text-rose-400',
    bg: 'bg-rose-500/15 border border-rose-500/25',
    dot: 'bg-rose-400',
  },
};

function toDayKey(dateStr?: string | Date | null): string {
  if (!dateStr) return 'unknown';
  if (dateStr instanceof Date) {
    const y = dateStr.getFullYear();
    const m = String(dateStr.getMonth() + 1).padStart(2, '0');
    const day = String(dateStr.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  const clean = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(clean);
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  const d = new Date(clean);
  if (isNaN(d.getTime())) return 'unknown';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDayTitle(dateKey: string): {
  title: string;
  subtitle: string;
  isToday: boolean;
  isTomorrow: boolean;
  isYesterday: boolean;
} {
  if (dateKey === 'unknown') {
    return {
      title: 'Unassigned Dates',
      subtitle: '',
      isToday: false,
      isTomorrow: false,
      isYesterday: false,
    };
  }
  const [y, m, d] = dateKey.split('-');
  const targetDate = new Date(Number(y), Number(m) - 1, Number(d));

  const now = new Date();
  const todayKey = toDayKey(now);

  const yest = new Date();
  yest.setDate(now.getDate() - 1);
  const yestKey = toDayKey(yest);

  const tmrw = new Date();
  tmrw.setDate(now.getDate() + 1);
  const tmrwKey = toDayKey(tmrw);

  const weekday = targetDate.toLocaleDateString('en-US', { weekday: 'long' });
  const formatted = targetDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (dateKey === todayKey) {
    return {
      title: 'Today',
      subtitle: `${weekday}, ${formatted}`,
      isToday: true,
      isTomorrow: false,
      isYesterday: false,
    };
  }
  if (dateKey === tmrwKey) {
    return {
      title: 'Tomorrow',
      subtitle: `${weekday}, ${formatted}`,
      isToday: false,
      isTomorrow: true,
      isYesterday: false,
    };
  }
  if (dateKey === yestKey) {
    return {
      title: 'Yesterday',
      subtitle: `${weekday}, ${formatted}`,
      isToday: false,
      isTomorrow: false,
      isYesterday: true,
    };
  }
  return {
    title: weekday,
    subtitle: formatted,
    isToday: false,
    isTomorrow: false,
    isYesterday: false,
  };
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  subtitle,
  onClick,
}: {
  label: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
  subtitle?: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl border border-white/10 bg-white/[.03] p-4 sm:p-5 flex items-center gap-3.5 transition ${
        onClick ? 'cursor-pointer hover:bg-white/[.06] hover:border-white/20' : ''
      }`}
    >
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div className="min-w-0">
        <p className="text-xl sm:text-2xl font-bold text-white tracking-tight">{value}</p>
        <p className="text-xs sm:text-sm font-medium text-slate-400 truncate">{label}</p>
        {subtitle && <p className="text-[10px] text-slate-500 truncate">{subtitle}</p>}
      </div>
    </div>
  );
}

export function FieldOpsOverviewPage() {
  const queryClient = useQueryClient();
  const currentUser = useCurrentUser();
  const role = currentUser.data?.user?.role;

  const todayKey = toDayKey(new Date().toISOString());
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(new Date());
  const [selectedExecutiveId, setSelectedExecutiveId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [folderTab, setFolderTab] = useState<'active' | 'completed'>('active');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showManualLeadModal, setShowManualLeadModal] = useState(false);
  const [showActivityFeed, setShowActivityFeed] = useState(true);
  const [completingVisitId, setCompletingVisitId] = useState<string | null>(null);
  const [completionNotesInput, setCompletionNotesInput] = useState<string>(
    'Visit completed successfully.',
  );
  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();

  // Queries
  const { data: dateStats, isLoading: isStatsLoading } = useQuery({
    queryKey: ['field-visit-date-stats', selectedDate, selectedExecutiveId],
    queryFn: () =>
      getDateFieldVisitStats({
        date: selectedDate,
        ...(selectedExecutiveId !== 'all' ? { executiveId: selectedExecutiveId } : {}),
      }),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const { data: monthSummary } = useQuery({
    queryKey: ['field-visit-month-summary', year, month + 1, selectedExecutiveId],
    queryFn: () =>
      getMonthVisitSummary({
        year,
        month: month + 1,
        ...(selectedExecutiveId !== 'all' ? { executiveId: selectedExecutiveId } : {}),
      }),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const { data: selectedDayVisits = [], isLoading: isVisitsLoading } = useQuery({
    queryKey: ['field-visits', selectedDate, statusFilter, selectedExecutiveId],
    queryFn: () =>
      listFieldVisits({
        date: selectedDate,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        executiveId: selectedExecutiveId !== 'all' ? selectedExecutiveId : undefined,
      }),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const { data: activityLogs = [] } = useQuery({
    queryKey: ['activity-logs', selectedDate, selectedExecutiveId],
    queryFn: () =>
      listActivityLogs({
        date: selectedDate,
        ...(selectedExecutiveId !== 'all' ? { executiveId: selectedExecutiveId } : {}),
      }),
  });

  const { data: executives = [] } = useQuery({
    queryKey: ['field-ops-executives'],
    queryFn: listExecutives,
    enabled: role === 'ADMIN' || role === 'LEAD_EXECUTIVE_MANAGER',
  });

  const { data: savedLeads = [] } = useQuery({
    queryKey: ['saved-leads'],
    queryFn: () => getSavedLeads(),
  });
  // Calendar calculations for currentMonthDate

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    const daysInMonth = lastDayOfMonth.getDate();
    const startDayOfWeek = firstDayOfMonth.getDay(); // 0 (Sun) - 6 (Sat)

    const prevMonthLastDay = new Date(year, month, 0).getDate();

    const days: Array<{
      dateStr: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      isSelected: boolean;
      summary: MonthVisitSummary['days'][string] | undefined;
    }> = [];

    // Previous month filler days
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const prevDate = new Date(year, month - 1, prevMonthLastDay - i);
      const dateStr = toDayKey(prevDate);
      days.push({
        dateStr,
        dayNumber: prevMonthLastDay - i,
        isCurrentMonth: false,
        isToday: dateStr === todayKey,
        isSelected: dateStr === selectedDate,
        summary: monthSummary?.days[dateStr],
      });
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const curDate = new Date(year, month, day);
      const dateStr = toDayKey(curDate);
      days.push({
        dateStr,
        dayNumber: day,
        isCurrentMonth: true,
        isToday: dateStr === todayKey,
        isSelected: dateStr === selectedDate,
        summary: monthSummary?.days[dateStr],
      });
    }

    // Next month filler days to complete grid
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const nextDate = new Date(year, month + 1, i);
      const dateStr = toDayKey(nextDate);
      days.push({
        dateStr,
        dayNumber: i,
        isCurrentMonth: false,
        isToday: dateStr === todayKey,
        isSelected: dateStr === selectedDate,
        summary: monthSummary?.days[dateStr],
      });
    }

    return days;
  }, [year, month, todayKey, selectedDate, monthSummary]);

  const monthName = currentMonthDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handlePrevMonth = () => {
    setCurrentMonthDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonthDate(new Date(year, month + 1, 1));
  };

  const handleGoToToday = () => {
    const now = new Date();
    setCurrentMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(todayKey);
  };

  // Selected date visits
  const selectedDayInfo = formatDayTitle(selectedDate);

  // Quick stats for selected date
  const dayScheduledCount = dateStats?.scheduled ?? 0;
  const dayCompletedCount = dateStats?.completed ?? 0;
  const dayPendingCount = (dateStats?.pending ?? 0) + (dateStats?.pendingApproval ?? 0);

  // New Visit Form state
  const [scheduleForm, setScheduleForm] = useState<CreateFieldVisitRequest>({
    executiveId: '',
    scheduledDate: selectedDate,
    purpose: 'Client In-Person Visit',
    notes: '',
  });

  const createVisitMutation = useMutation({
    mutationFn: createFieldVisit,
    onSuccess: () => {
      toast.success('Field Visit Scheduled', 'The field visit has been booked successfully.');
      setShowScheduleModal(false);
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['activity-logs'] });
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Could not schedule field visit.';
      const isDuplicate =
        msg.toLowerCase().includes('already there in the field operation') ||
        msg.toLowerCase().includes('duplicate');
      toast.error(
        isDuplicate ? 'Client Already Exists' : 'Schedule Failed',
        isDuplicate ? 'The client is already there in the field operation page.' : msg,
      );
    },
  });

  const completeVisitMutation = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) =>
      completeFieldVisit(id, { completionNotes: notes }),
    onSuccess: () => {
      toast.success('Visit Completed', 'Field visit notes submitted successfully.');
      setCompletingVisitId(null);
      setCompletionNotesInput('Visit completed successfully.');
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['activity-logs'] });
    },
    onError: (err) => {
      toast.error(
        'Completion Failed',
        err instanceof Error ? err.message : 'Could not complete visit.',
      );
    },
  });

  const approveVisitMutation = useMutation({
    mutationFn: (id: string) => approveFieldVisit(id),
    onSuccess: () => {
      toast.success('Visit Approved', 'Field visit has been approved and verified.');
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['activity-logs'] });
    },
    onError: (err) => {
      toast.error(
        'Approval Failed',
        err instanceof Error ? err.message : 'Could not approve visit.',
      );
    },
  });

  const openScheduleForDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    setScheduleForm((f) => ({
      ...f,
      scheduledDate: dateStr,
      executiveId: executives[0]?.id || '',
    }));
    setShowScheduleModal(true);
  };

  if (isStatsLoading && isVisitsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b border-white/10 pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Field Operations
            </h1>
            <span className="rounded-full bg-sky-500/10 px-2.5 py-0.5 text-xs font-semibold text-sky-400 border border-sky-500/20">
              Live Hub
            </span>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Real-time field visit tracking, executive assignments, and day-wise calendar operations
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openScheduleForDate(selectedDate)}
            className="flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-sky-400 transition shadow-lg shadow-sky-500/20"
          >
            <Plus className="h-4 w-4" /> Schedule Visit
          </button>
          <button
            type="button"
            onClick={() => setShowManualLeadModal(true)}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-200 hover:bg-white/[.08] hover:text-white transition"
          >
            <Building2 className="h-4 w-4 text-emerald-400" /> Capture Lead
          </button>
        </div>
      </div>

      {/* Module Navigation Tabs / Related Links */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [-webkit-overflow-scrolling:touch] text-xs sm:text-sm font-medium">
        <Link
          to="/field-ops/teams"
          className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.03] px-3.5 py-2 text-slate-300 hover:bg-sky-500/15 hover:border-sky-500/30 hover:text-sky-300 transition shrink-0"
        >
          <Users className="h-4 w-4 text-purple-400" />
          Teams & Territories
        </Link>
        {role === 'ADMIN' && (
          <Link
            to="/field-ops/managers"
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.03] px-3.5 py-2 text-slate-300 hover:bg-sky-500/15 hover:border-sky-500/30 hover:text-sky-300 transition shrink-0"
          >
            <ShieldCheck className="h-4 w-4 text-amber-400" />
            Managers
          </Link>
        )}
        {role === 'ADMIN' && (
          <Link
            to="/field-ops/access-codes"
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.03] px-3.5 py-2 text-slate-300 hover:bg-sky-500/15 hover:border-sky-500/30 hover:text-sky-300 transition shrink-0"
          >
            <KeyRound className="h-4 w-4 text-emerald-400" />
            Access Codes
          </Link>
        )}
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Saved Leads"
          value={savedLeads.length}
          icon={Building2}
          color="bg-emerald-500/20"
        />
        <StatCard
          label="Total Visits"
          value={dateStats?.total ?? 0}
          icon={BarChart3}
          color="bg-sky-500/20"
        />
        <StatCard
          label="Scheduled"
          value={dateStats?.scheduled ?? 0}
          icon={Calendar}
          color="bg-blue-500/20"
          onClick={() => setStatusFilter(statusFilter === 'SCHEDULED' ? 'all' : 'SCHEDULED')}
        />
        <StatCard
          label="Pending Review"
          value={dayPendingCount}
          icon={Clock}
          color="bg-amber-500/20"
          onClick={() => setStatusFilter(statusFilter === 'PENDING' ? 'all' : 'PENDING')}
        />
        <StatCard
          label="Completed"
          value={dateStats?.completed ?? 0}
          icon={CheckCircle2}
          color="bg-emerald-500/20"
          onClick={() => setStatusFilter(statusFilter === 'COMPLETED' ? 'all' : 'COMPLETED')}
        />
        <StatCard
          label="Cancelled"
          value={dateStats?.cancelled ?? 0}
          icon={XCircle}
          color="bg-red-500/20"
        />
        <StatCard
          label="Day Completion"
          value={`${dateStats?.completionRate ?? 0}%`}
          icon={CheckCircle2}
          color="bg-emerald-500/20"
          subtitle={`For ${selectedDate}`}
        />
      </div>

      {/* Main Interactive Calendar & Day Detail Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Calendar View (7 cols on lg) */}
        <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-slate-900/60 backdrop-blur-md p-4 sm:p-6 space-y-4 shadow-xl">
          {/* Calendar Header Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">{monthName}</h2>
                <p className="text-xs text-slate-400">
                  Select any day to inspect details & schedules
                </p>
              </div>
            </div>

            {/* Month Navigation Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleGoToToday}
                className="rounded-lg border border-white/10 bg-white/[.04] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/[.08] hover:text-white transition"
              >
                Today
              </button>
              <div className="flex items-center rounded-lg border border-white/10 bg-white/[.04] p-0.5">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  title="Previous Month"
                  className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  title="Next Month"
                  className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Filter Bar above Calendar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400">Executive:</span>
              <SelectDropdown
                value={selectedExecutiveId}
                onChange={setSelectedExecutiveId}
                size="sm"
                className="w-48"
                buttonClassName="bg-slate-800 text-xs py-1.5"
                options={[
                  { value: 'all', label: 'All Executives' },
                  ...executives.map((e) => ({
                    value: e.id,
                    label: e.displayName,
                    badge: e.employeeId,
                  })),
                ]}
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400">Status:</span>
              <SelectDropdown
                value={statusFilter}
                onChange={setStatusFilter}
                size="sm"
                className="w-36"
                buttonClassName="bg-slate-800 text-xs py-1.5"
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'SCHEDULED', label: 'Scheduled' },
                  { value: 'PENDING', label: 'Pending' },
                  { value: 'COMPLETED', label: 'Completed' },
                  { value: 'CANCELLED', label: 'Cancelled' },
                ]}
              />
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="pt-2">
            {/* Days of Week */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-400 mb-1.5">
              <div className="py-1">Sun</div>
              <div className="py-1">Mon</div>
              <div className="py-1">Tue</div>
              <div className="py-1">Wed</div>
              <div className="py-1">Thu</div>
              <div className="py-1">Fri</div>
              <div className="py-1">Sat</div>
            </div>

            {/* 7-Col Date Cells Grid */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {calendarDays.map((day) => {
                const visitCount = day.summary?.total ?? 0;
                const hasScheduled = (day.summary?.scheduled ?? 0) > 0;
                const hasCompleted = (day.summary?.completed ?? 0) > 0;
                const hasPending = (day.summary?.pending ?? 0) > 0;

                return (
                  <button
                    key={day.dateStr}
                    type="button"
                    onClick={() => setSelectedDate(day.dateStr)}
                    className={`relative flex flex-col items-center justify-between p-1.5 sm:p-2.5 min-h-[58px] sm:min-h-[72px] rounded-xl border text-left transition-all ${
                      day.isSelected
                        ? 'border-sky-500 bg-sky-500/20 text-white shadow-lg shadow-sky-500/10 ring-2 ring-sky-500/40'
                        : day.isToday
                          ? 'border-sky-400/50 bg-sky-500/10 text-white'
                          : day.isCurrentMonth
                            ? 'border-white/10 bg-white/[.02] text-slate-200 hover:bg-white/[.06] hover:border-white/20'
                            : 'border-transparent bg-transparent text-slate-600 hover:text-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs sm:text-sm font-semibold rounded-md px-1 ${
                          day.isToday && !day.isSelected ? 'bg-sky-500 text-white' : ''
                        }`}
                      >
                        {day.dayNumber}
                      </span>
                      {visitCount > 0 && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                            day.isSelected
                              ? 'bg-sky-400 text-slate-950'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {visitCount}
                        </span>
                      )}
                    </div>

                    {/* Activity Dots */}
                    {visitCount > 0 ? (
                      <div className="flex items-center gap-1 mt-auto pt-1">
                        {hasScheduled && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-blue-400"
                            title="Scheduled"
                          />
                        )}
                        {hasPending && (
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" title="Pending" />
                        )}
                        {hasCompleted && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                            title="Completed"
                          />
                        )}
                      </div>
                    ) : (
                      <div className="h-1.5" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Calendar Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10 text-[11px] text-slate-400">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-blue-400" /> Scheduled
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-400" /> Pending Review
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Completed
              </span>
            </div>
            <span className="text-slate-500 text-[10px]">Click any date to inspect details</span>
          </div>
        </div>

        {/* Right Column: Selected Date Detail Agenda (5 cols on lg) */}
        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-slate-900/80 backdrop-blur-md p-4 sm:p-6 space-y-4 shadow-xl">
          {/* Selected Date Header */}
          <div className="flex items-start justify-between border-b border-white/10 pb-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-white">
                  {selectedDayInfo.title}
                </h3>
                {selectedDayInfo.isToday && (
                  <span className="rounded-md bg-sky-500/20 px-2 py-0.5 text-[11px] font-bold text-sky-400 border border-sky-500/30">
                    TODAY
                  </span>
                )}
                {selectedDayInfo.isTomorrow && (
                  <span className="rounded-md bg-blue-500/20 px-2 py-0.5 text-[11px] font-bold text-blue-400 border border-blue-500/30">
                    TOMORROW
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {selectedDayInfo.subtitle || selectedDate}
              </p>
            </div>

            <button
              type="button"
              onClick={() => openScheduleForDate(selectedDate)}
              className="flex items-center gap-1 text-xs font-semibold rounded-lg bg-sky-500/20 text-sky-400 hover:bg-sky-500/30 px-2.5 py-1.5 border border-sky-500/30 transition shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> Add Visit
            </button>
          </div>

          {/* Daily Quick Summary Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
            <div className="rounded-xl bg-white/[.03] border border-white/5 p-2">
              <p className="text-slate-400 text-[10px] uppercase font-semibold">Total</p>
              <p className="text-sm sm:text-base font-bold text-white">
                {selectedDayVisits.length}
              </p>
            </div>
            <div className="rounded-xl bg-blue-500/10 border border-blue-500/20 p-2">
              <p className="text-blue-400 text-[10px] uppercase font-semibold">Scheduled</p>
              <p className="text-sm sm:text-base font-bold text-blue-300">{dayScheduledCount}</p>
            </div>
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-2">
              <p className="text-emerald-400 text-[10px] uppercase font-semibold">Completed</p>
              <p className="text-sm sm:text-base font-bold text-emerald-300">{dayCompletedCount}</p>
            </div>
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-2">
              <p className="text-amber-400 text-[10px] uppercase font-semibold">Pending</p>
              <p className="text-sm sm:text-base font-bold text-amber-300">{dayPendingCount}</p>
            </div>
          </div>

          {/* Active vs Completed Folder Tabs */}
          <div className="flex items-center rounded-xl bg-white/[.04] p-1 border border-white/10 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFolderTab('active')}
              className={`flex-1 py-1.5 rounded-lg transition ${
                folderTab === 'active'
                  ? 'bg-sky-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Active & Scheduled ({selectedDayVisits.filter((v) => v.status !== 'COMPLETED').length}
              )
            </button>
            <button
              type="button"
              onClick={() => setFolderTab('completed')}
              className={`flex-1 py-1.5 rounded-lg transition ${
                folderTab === 'completed'
                  ? 'bg-emerald-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              📁 Completed Folder (
              {selectedDayVisits.filter((v) => v.status === 'COMPLETED').length})
            </button>
          </div>

          {/* Visits List for the Date */}
          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {selectedDayVisits
              .filter((v) =>
                folderTab === 'completed' ? v.status === 'COMPLETED' : v.status !== 'COMPLETED',
              )
              .map((visit) => {
                const status = statusConfig[visit.status] || statusConfig.PENDING;
                const StatusIcon = status.icon;
                const linkedLead = savedLeads.find((l) => l.id === visit.leadId);
                const leadName =
                  linkedLead?.business.name || visit.leadName || visit.purpose || 'Client Visit';
                const leadCategory = linkedLead?.business.category;
                const leadPhone = linkedLead?.business.phone;
                const managerName =
                  linkedLead?.assignedPerson ||
                  linkedLead?.assignedToName ||
                  visit.managerName ||
                  visit.teamName;

                return (
                  <div
                    key={visit.id}
                    className="rounded-xl border border-white/10 bg-white/[.02] hover:bg-white/[.04] p-3.5 space-y-2.5 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-semibold text-sm text-white truncate">{leadName}</p>
                          {leadCategory && (
                            <span className="rounded-md bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-300 border border-sky-500/20">
                              {leadCategory}
                            </span>
                          )}
                        </div>
                        {visit.purpose && visit.purpose !== leadName && (
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {visit.purpose}
                          </p>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 ${status.bg} ${status.color}`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {status.label}
                      </span>
                    </div>

                    {/* Visit Attributes */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300 pt-1 border-t border-white/5">
                      {/* Meeting & Visit Date */}
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Calendar className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                        <span className="text-slate-400 text-[11px]">Visit Date:</span>
                        <span className="font-medium text-sky-300 truncate text-[11px]">
                          {visit.scheduledDate}{' '}
                          {visit.scheduledTime ? `(${visit.scheduledTime})` : ''}
                        </span>
                      </div>

                      {/* Executive */}
                      <div className="flex items-center gap-1.5 min-w-0">
                        <User className="h-3.5 w-3.5 text-purple-400 shrink-0" />
                        <span className="text-slate-400 text-[11px]">Executive:</span>
                        <span className="font-medium text-white truncate text-[11px]">
                          {visit.executiveName || 'Unassigned'}
                        </span>
                      </div>

                      {/* Assigned Manager */}
                      {managerName && (
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ShieldCheck className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                          <span className="text-slate-400 text-[11px]">Manager:</span>
                          <span className="font-medium text-white truncate text-[11px]">
                            {managerName}
                          </span>
                        </div>
                      )}

                      {/* Phone Number */}
                      {leadPhone && (
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Phone className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          <span className="text-slate-400 text-[11px]">Phone:</span>
                          <a
                            href={`tel:${leadPhone}`}
                            className="font-medium text-emerald-300 hover:underline truncate text-[11px]"
                          >
                            {leadPhone}
                          </a>
                        </div>
                      )}

                      {/* Address / Location */}
                      {(visit.visitAddress || linkedLead?.business.address.fullAddress) && (
                        <div className="flex items-center gap-1.5 col-span-1 sm:col-span-2 min-w-0">
                          <MapPin className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                          <span className="text-[11px] text-slate-300 truncate">
                            {visit.visitAddress || linkedLead?.business.address.fullAddress}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Notes / Purpose */}
                    {visit.notes && (
                      <p className="text-[11px] text-slate-400 bg-white/[.02] p-2 rounded-lg border border-white/5 line-clamp-2">
                        {visit.notes}
                      </p>
                    )}

                    {/* Completion Notes display in Completed Folder */}
                    {visit.completionNotes && (
                      <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2 text-[11px] text-emerald-300">
                        <strong>Completion Record:</strong> {visit.completionNotes}
                        {visit.completedAt && (
                          <span className="block text-[10px] text-emerald-400/70 mt-0.5">
                            Completed on {new Date(visit.completedAt).toLocaleString()}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Inline Complete Quick Input Form */}
                    {completingVisitId === visit.id && (
                      <div className="space-y-2 pt-2 border-t border-sky-500/30 bg-sky-500/10 p-2.5 rounded-xl">
                        <label className="text-[11px] font-semibold text-sky-300">
                          Add Meeting / Visit Completion Remarks:
                        </label>
                        <input
                          type="text"
                          className="w-full rounded-lg border border-sky-500/30 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none"
                          value={completionNotesInput}
                          onChange={(e) => setCompletionNotesInput(e.target.value)}
                          placeholder="e.g. Discussed pricing, customer requested follow-up proposal next week."
                        />
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={completeVisitMutation.isPending}
                            onClick={() =>
                              completeVisitMutation.mutate({
                                id: visit.id,
                                notes: completionNotesInput,
                              })
                            }
                            className="flex-1 rounded-lg bg-emerald-500 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-400 transition"
                          >
                            {completeVisitMutation.isPending ? 'Saving...' : '✓ Confirm Complete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setCompletingVisitId(null)}
                            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Action Footer Bar */}
                    <div className="flex items-center justify-between pt-1 border-t border-white/5 text-[11px]">
                      <span className="text-slate-500">
                        Time: {visit.scheduledTime || 'Full Day'}
                      </span>
                      <div className="flex items-center gap-2">
                        {visit.status === 'PENDING_APPROVAL' &&
                          (role === 'ADMIN' || role === 'LEAD_EXECUTIVE_MANAGER') && (
                            <button
                              type="button"
                              disabled={approveVisitMutation.isPending}
                              onClick={() => approveVisitMutation.mutate(visit.id)}
                              className="rounded-lg bg-amber-500/20 border border-amber-500/30 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/30 transition"
                            >
                              ✓ Approve Visit
                            </button>
                          )}
                        {visit.status !== 'COMPLETED' && completingVisitId !== visit.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setCompletingVisitId(visit.id);
                              setCompletionNotesInput(
                                `Meeting & Visit completed with ${visit.executiveName || 'executive'}.`,
                              );
                            }}
                            className="rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30 transition"
                          >
                            ✓ Mark Complete
                          </button>
                        )}
                        {visit.status === 'COMPLETED' && (
                          <span className="text-emerald-400 font-semibold text-[10px]">
                            ✓ Moved to Completed Folder
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

            {/* Empty State when no visits for selected date */}
            {selectedDayVisits.length === 0 && (
              <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center space-y-3 bg-white/[.01]">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[.04] text-slate-400 mx-auto">
                  <Calendar className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    No visits scheduled for this date
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Assign a field executive to conduct an in-person client visit on{' '}
                    {selectedDayInfo.subtitle || selectedDate}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openScheduleForDate(selectedDate)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-400 transition"
                >
                  <Plus className="h-3.5 w-3.5" /> Schedule Field Visit
                </button>
              </div>
            )}
          </div>

          <div className="border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => setShowActivityFeed((visible) => !visible)}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-white">
                <Activity className="h-4 w-4 text-sky-400" />
                Activity Feed ({activityLogs.length})
              </span>
              <ChevronDown
                className={`h-4 w-4 text-slate-400 transition ${showActivityFeed ? 'rotate-180' : ''}`}
              />
            </button>
            {showActivityFeed && (
              <div className="mt-3 space-y-2 max-h-64 overflow-y-auto pr-1">
                {activityLogs.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-slate-500">
                    No activity recorded for this date.
                  </p>
                ) : (
                  activityLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-white/5 bg-white/[.02] p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-medium text-slate-200">
                          {log.performedByName || 'User'}{' '}
                          <span className="text-slate-500">({log.performedByRole})</span>
                        </p>
                        <span className="shrink-0 text-[10px] text-slate-500">
                          {new Date(log.createdAt).toLocaleTimeString([], {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-400">
                        {log.action.replaceAll('_', ' ')}
                        {log.targetUserName ? ` → ${log.targetUserName}` : ''}
                      </p>
                      {log.notes && <p className="mt-1 text-slate-500 line-clamp-2">{log.notes}</p>}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SCHEDULE FIELD VISIT MODAL */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 overflow-hidden">
          <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between border-b border-white/10 p-4 sm:p-5 shrink-0 bg-slate-900">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">Schedule Field Visit</h2>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                  Assign an in-person visit on{' '}
                  <strong className="text-sky-300">{scheduleForm.scheduledDate}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6 space-y-4 flex-1">
              <div>
                <label className="text-xs sm:text-sm font-medium text-slate-300">
                  Select Saved Lead{' '}
                  <span className="text-slate-500 font-normal">(Optional Auto-Fill)</span>
                </label>
                <SelectDropdown
                  value={scheduleForm.leadId || 'none'}
                  onChange={(val) => {
                    if (val === 'none') {
                      setScheduleForm((f) => ({ ...f, leadId: undefined }));
                      return;
                    }
                    const lead = savedLeads.find((l) => l.id === val);
                    if (!lead) return;
                    setScheduleForm((f) => ({
                      ...f,
                      leadId: lead.id,
                      clientName: lead.business.name,
                      clientCompany: lead.business.name,
                      clientPhone: lead.business.phone || undefined,
                      visitAddress:
                        lead.business.address.fullAddress ||
                        `${lead.business.name}, ${lead.business.address.city || ''}`,
                      latitude: lead.business.latitude,
                      longitude: lead.business.longitude,
                      purpose: `In-Person Visit: ${lead.business.name}`,
                      notes: `Category: ${lead.business.category} | Phone: ${lead.business.phone || 'N/A'} | City: ${lead.business.address.city || 'N/A'}`,
                    }));
                  }}
                  size="default"
                  className="w-full mt-1.5"
                  buttonClassName="w-full justify-between bg-slate-800 px-3.5 py-2.5 text-xs sm:text-sm border-sky-500/30"
                  menuClassName="w-full max-w-full"
                  align="left"
                  options={[
                    { value: 'none', label: '-- Manual Entry (No Saved Lead Linked) --' },
                    ...savedLeads.map((l) => ({
                      value: l.id,
                      label: `${l.business.name} (${l.business.category})`,
                      badge: l.business.address.city || 'Saved Lead',
                    })),
                  ]}
                />
              </div>

              {!scheduleForm.leadId && (
                <div>
                  <label className="text-xs sm:text-sm font-medium text-slate-300">
                    Client / Business Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Acme Corp / John Doe"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                    value={scheduleForm.clientName ?? ''}
                    onChange={(e) =>
                      setScheduleForm((f) => ({
                        ...f,
                        clientName: e.target.value,
                        clientCompany: e.target.value,
                      }))
                    }
                  />
                </div>
              )}

              <div>
                <label className="text-xs sm:text-sm font-medium text-slate-300">
                  Target Visit Location / Address
                </label>
                <input
                  type="text"
                  placeholder="e.g. Plot 42, Janpath Road, Saheed Nagar, Bhubaneswar"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  value={scheduleForm.visitAddress ?? ''}
                  onChange={(e) => setScheduleForm((f) => ({ ...f, visitAddress: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-xs sm:text-sm font-medium text-slate-300">
                  Assign Field Executive <span className="text-red-400">*</span>
                </label>
                <SelectDropdown
                  value={scheduleForm.executiveId}
                  onChange={(val) => setScheduleForm((f) => ({ ...f, executiveId: val }))}
                  size="default"
                  className="w-full mt-1.5"
                  buttonClassName="w-full justify-between bg-slate-800 px-3.5 py-2.5 text-xs sm:text-sm"
                  menuClassName="w-full max-w-full"
                  align="left"
                  options={executives.map((e) => ({
                    value: e.id,
                    label: `${e.displayName}${e.employeeId ? ` (${e.employeeId})` : ''}`,
                    badge: e.teamName || 'Executive',
                  }))}
                />
              </div>

              <div>
                <label className="text-xs sm:text-sm font-medium text-slate-300">
                  Scheduled Date <span className="text-red-400">*</span>
                </label>
                <input
                  type="date"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-white focus:border-sky-500 focus:outline-none"
                  value={scheduleForm.scheduledDate}
                  onChange={(e) =>
                    setScheduleForm((f) => ({ ...f, scheduledDate: e.target.value }))
                  }
                />
              </div>

              <div>
                <label className="text-xs sm:text-sm font-medium text-slate-300">
                  Purpose of Visit <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Lead Qualification / Demo / Onsite Inspection"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  value={scheduleForm.purpose}
                  onChange={(e) => setScheduleForm((f) => ({ ...f, purpose: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-xs sm:text-sm font-medium text-slate-300">
                  Instructions / Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Add target decision maker details, objectives, or special remarks..."
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[.05] p-3 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  value={scheduleForm.notes ?? ''}
                  onChange={(e) => setScheduleForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>

              {createVisitMutation.error && (
                <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
                  {createVisitMutation.error.message}
                </div>
              )}
            </div>

            <div className="border-t border-white/10 p-4 sm:p-5 flex gap-3 shrink-0 bg-slate-900/95 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="flex-1 rounded-xl border border-white/10 py-2.5 text-xs sm:text-sm text-slate-300 hover:bg-white/5 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => createVisitMutation.mutate(scheduleForm)}
                disabled={
                  createVisitMutation.isPending ||
                  !scheduleForm.executiveId ||
                  !scheduleForm.scheduledDate
                }
                className="flex-1 rounded-xl bg-sky-500 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-sky-400 transition disabled:opacity-50 shadow-lg shadow-sky-500/20"
              >
                {createVisitMutation.isPending ? 'Scheduling...' : 'Confirm Schedule'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANUAL LEAD CAPTURE MODAL */}
      {showManualLeadModal && (
        <ManualLeadModal
          onClose={() => setShowManualLeadModal(false)}
          onSuccess={() => {
            setShowManualLeadModal(false);
            void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
            void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
          }}
        />
      )}
    </div>
  );
}
