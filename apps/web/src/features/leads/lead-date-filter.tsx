import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { SavedLead } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';

export type LeadDateFilterType =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'week'
  | 'month'
  | 'custom_date'
  | 'custom_month';

export interface LeadDateFilterProps {
  selectedFilter: LeadDateFilterType;
  customDate: string; // YYYY-MM-DD
  customMonth: string; // YYYY-MM
  onSelectFilter: (filter: LeadDateFilterType, dateValue?: string) => void;
  leads: SavedLead[];
  className?: string | undefined;
}

export function toDayKey(dateStr?: string | null): string {
  if (!dateStr) return 'unknown';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'unknown';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function toMonthKey(dateStr?: string | null): string {
  if (!dateStr) return 'unknown';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'unknown';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function LeadDateFilter({
  selectedFilter,
  customDate,
  customMonth,
  onSelectFilter,
  leads,
  className,
}: LeadDateFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const now = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDayKey(now.toISOString()), [now]);

  const yesterday = useMemo(() => {
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    return y;
  }, [now]);
  const yesterdayKey = useMemo(() => toDayKey(yesterday.toISOString()), [yesterday]);

  // Determine initial calendar navigation month & year
  const initialYear = customDate
    ? parseInt(customDate.split('-')[0]!, 10)
    : customMonth
      ? parseInt(customMonth.split('-')[0]!, 10)
      : now.getFullYear();

  const initialMonth = customDate
    ? parseInt(customDate.split('-')[1]!, 10) - 1
    : customMonth
      ? parseInt(customMonth.split('-')[1]!, 10) - 1
      : now.getMonth();

  const [viewYear, setViewYear] = useState<number>(initialYear);
  const [viewMonth, setViewMonth] = useState<number>(initialMonth);

  // Close on outside click or ESC
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Aggregate lead counts per day & preset counts
  const { dateCountMap, todayCount, yesterdayCount, thisWeekCount, thisMonthCount } =
    useMemo(() => {
      const map: Record<string, number> = {};
      let todayC = 0;
      let yestC = 0;
      let weekC = 0;
      let monthC = 0;

      const sevenDaysAgo = new Date(now);
      sevenDaysAgo.setDate(now.getDate() - 7);
      sevenDaysAgo.setHours(0, 0, 0, 0);

      const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      for (const lead of leads) {
        const rawDate = lead.createdAt || lead.lastActivityAt || lead.business?.searchDate;
        if (!rawDate) continue;
        const dayKey = toDayKey(rawDate);
        if (dayKey === 'unknown') continue;

        map[dayKey] = (map[dayKey] ?? 0) + 1;

        if (dayKey === todayKey) todayC++;
        if (dayKey === yesterdayKey) yestC++;

        const leadDate = new Date(rawDate);
        if (leadDate >= sevenDaysAgo && leadDate <= now) {
          weekC++;
        }
        if (toMonthKey(rawDate) === currentMonthKey) {
          monthC++;
        }
      }

      return {
        dateCountMap: map,
        todayCount: todayC,
        yesterdayCount: yestC,
        thisWeekCount: weekC,
        thisMonthCount: monthC,
      };
    }, [leads, now, todayKey, yesterdayKey]);

  // Calendar days grid computation for current viewYear / viewMonth
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const days: Array<{
      dayNumber: number;
      dayKey: string;
      isCurrentMonth: boolean;
      isToday: boolean;
      isSelected: boolean;
      count: number;
    }> = [];

    // Previous month padding days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
      const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
      const key = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      days.push({
        dayNumber: dayNum,
        dayKey: key,
        isCurrentMonth: false,
        isToday: key === todayKey,
        isSelected: selectedFilter === 'custom_date' && customDate === key,
        count: dateCountMap[key] ?? 0,
      });
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const key = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      days.push({
        dayNumber: day,
        dayKey: key,
        isCurrentMonth: true,
        isToday: key === todayKey,
        isSelected: selectedFilter === 'custom_date' && customDate === key,
        count: dateCountMap[key] ?? 0,
      });
    }

    // Next month padding days to complete grid (42 cells = 6 rows)
    const remaining = 42 - days.length;
    for (let day = 1; day <= remaining; day++) {
      const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
      const key = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      days.push({
        dayNumber: day,
        dayKey: key,
        isCurrentMonth: false,
        isToday: key === todayKey,
        isSelected: selectedFilter === 'custom_date' && customDate === key,
        count: dateCountMap[key] ?? 0,
      });
    }

    return days;
  }, [viewYear, viewMonth, todayKey, selectedFilter, customDate, dateCountMap]);

  // Current view month lead count
  const viewingMonthKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const viewingMonthCount = useMemo(() => {
    let total = 0;
    for (const lead of leads) {
      const rawDate = lead.createdAt || lead.lastActivityAt || lead.business?.searchDate;
      if (rawDate && toMonthKey(rawDate) === viewingMonthKey) {
        total++;
      }
    }
    return total;
  }, [leads, viewingMonthKey]);

  // Navigators
  const goToPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToCurrentMonth = () => {
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  };

  // Label for trigger button
  const triggerLabel = useMemo(() => {
    if (selectedFilter === 'all') return 'Calendar';
    if (selectedFilter === 'today') return `Today (${todayCount})`;
    if (selectedFilter === 'yesterday') return `Yesterday (${yesterdayCount})`;
    if (selectedFilter === 'week') return `This Week (${thisWeekCount})`;
    if (selectedFilter === 'month') return `This Month (${thisMonthCount})`;
    if (selectedFilter === 'custom_date' && customDate) {
      const parts = customDate.split('-');
      if (parts.length === 3) {
        const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        const formatted = d.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        });
        const cnt = dateCountMap[customDate] ?? 0;
        return `${formatted} (${cnt})`;
      }
      return customDate;
    }
    if (selectedFilter === 'custom_month' && customMonth) {
      const [, m] = customMonth.split('-');
      const monthIdx = Number(m) - 1;
      const monthName = MONTH_NAMES[monthIdx] || 'Month';
      return `${monthName} (${viewingMonthCount})`;
    }
    return 'Calendar';
  }, [
    selectedFilter,
    todayCount,
    yesterdayCount,
    thisWeekCount,
    thisMonthCount,
    customDate,
    customMonth,
    dateCountMap,
    viewingMonthCount,
  ]);

  const isFiltered = selectedFilter !== 'all';

  return (
    <div className={cn('relative inline-block text-left', className)} ref={popoverRef}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'flex h-9 items-center justify-between gap-1.5 rounded-xl border px-3 text-xs font-medium shadow-sm backdrop-blur-md transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-sky-500/50 shrink-0 cursor-pointer',
          isFiltered
            ? 'border-sky-500/50 bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/30 hover:bg-sky-500/20'
            : 'border-white/10 bg-slate-900/80 text-white hover:border-white/25 hover:bg-slate-800',
          isOpen && 'border-sky-500/60 ring-2 ring-sky-500/30 bg-slate-800',
        )}
      >
        <div className="flex items-center gap-1.5 truncate">
          <CalendarDays
            className={cn('h-3.5 w-3.5 shrink-0', isFiltered ? 'text-sky-400' : 'text-slate-400')}
          />
          <span className="truncate font-semibold text-white">{triggerLabel}</span>
        </div>

        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 text-slate-400 transition-transform duration-200 shrink-0 ml-0.5',
            isOpen && 'rotate-180 text-sky-400',
          )}
        />
      </button>

      {/* Popover Calendar Window */}
      {isOpen && (
        <div className="absolute left-0 sm:left-auto sm:right-0 z-50 mt-2 w-[320px] sm:w-[380px] max-w-[calc(100vw-24px)] rounded-2xl border border-white/15 bg-slate-900/98 p-3 sm:p-4 shadow-2xl backdrop-blur-2xl animate-in fade-in-0 zoom-in-95 space-y-3 sm:space-y-3.5">
          {/* Popover Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300">
                <CalendarIcon className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Filter Saved Leads by Date</h4>
                <p className="text-[11px] text-slate-400">
                  Select a preset, specific day, or browse month
                </p>
              </div>
            </div>

            {isFiltered && (
              <Button
                variant="ghost"
                className="h-7 px-2 text-xs text-sky-400 hover:bg-sky-500/10 hover:text-sky-300 gap-1"
                onClick={() => {
                  onSelectFilter('all');
                  setIsOpen(false);
                }}
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </Button>
            )}
          </div>

          {/* Quick Presets Bar */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Quick Presets
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onSelectFilter('all');
                  setIsOpen(false);
                }}
                className={cn(
                  'flex flex-col items-center justify-center rounded-xl border p-1.5 text-center text-xs transition-all cursor-pointer',
                  selectedFilter === 'all'
                    ? 'border-sky-500/60 bg-sky-500/20 text-sky-200 font-bold'
                    : 'border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/20 hover:bg-white/5',
                )}
              >
                <span className="text-[11px]">All Leads</span>
                <span className="text-[10px] text-slate-400">({leads.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectFilter('today');
                  setIsOpen(false);
                }}
                className={cn(
                  'flex flex-col items-center justify-center rounded-xl border p-1.5 text-center text-xs transition-all cursor-pointer',
                  selectedFilter === 'today'
                    ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200 font-bold'
                    : 'border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/20 hover:bg-white/5',
                )}
              >
                <span className="text-[11px] flex items-center gap-0.5">
                  Today
                  {todayCount > 0 && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                </span>
                <span
                  className={cn(
                    'text-[10px]',
                    todayCount > 0 ? 'text-emerald-400 font-bold' : 'text-slate-400',
                  )}
                >
                  ({todayCount})
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectFilter('yesterday');
                  setIsOpen(false);
                }}
                className={cn(
                  'flex flex-col items-center justify-center rounded-xl border p-1.5 text-center text-xs transition-all cursor-pointer',
                  selectedFilter === 'yesterday'
                    ? 'border-indigo-500/60 bg-indigo-500/20 text-indigo-200 font-bold'
                    : 'border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/20 hover:bg-white/5',
                )}
              >
                <span className="text-[11px]">Yesterday</span>
                <span className="text-[10px] text-slate-400">({yesterdayCount})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectFilter('week');
                  setIsOpen(false);
                }}
                className={cn(
                  'flex flex-col items-center justify-center rounded-xl border p-1.5 text-center text-xs transition-all cursor-pointer',
                  selectedFilter === 'week'
                    ? 'border-sky-500/60 bg-sky-500/20 text-sky-200 font-bold'
                    : 'border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/20 hover:bg-white/5',
                )}
              >
                <span className="text-[11px]">This Week</span>
                <span className="text-[10px] text-slate-400">({thisWeekCount})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectFilter('month');
                  setIsOpen(false);
                }}
                className={cn(
                  'flex flex-col items-center justify-center rounded-xl border p-1.5 text-center text-xs transition-all cursor-pointer',
                  selectedFilter === 'month'
                    ? 'border-amber-500/60 bg-amber-500/20 text-amber-200 font-bold'
                    : 'border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/20 hover:bg-white/5',
                )}
              >
                <span className="text-[11px]">This Month</span>
                <span className="text-[10px] text-slate-400">({thisMonthCount})</span>
              </button>
            </div>
          </div>

          {/* Month Navigator Header */}
          <div className="flex items-center justify-between rounded-xl bg-slate-950/80 p-2 border border-white/10">
            <button
              type="button"
              onClick={goToPrevMonth}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition cursor-pointer"
              title="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={() => {
                  onSelectFilter('custom_month', viewingMonthKey);
                  setIsOpen(false);
                }}
                title="Click to view all leads saved in this month"
                className={cn(
                  'group flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-xs font-bold transition cursor-pointer',
                  selectedFilter === 'custom_month' && customMonth === viewingMonthKey
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-white hover:bg-white/10 hover:text-sky-300',
                )}
              >
                <span>
                  {MONTH_NAMES[viewMonth]} {viewYear}
                </span>
                <span className="rounded-full bg-white/10 px-1.5 py-0.2 text-[10px] font-semibold text-slate-300 group-hover:bg-sky-500/30 group-hover:text-sky-200">
                  {viewingMonthCount} saved
                </span>
              </button>
              <span className="text-[9px] text-slate-500">Click month name to filter full month</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goToCurrentMonth}
                title="Jump to current month"
                className="rounded-lg px-1.5 py-1 text-[10px] font-semibold text-sky-400 hover:bg-sky-500/10 transition cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={goToNextMonth}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition cursor-pointer"
                title="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="space-y-1">
            {/* Weekdays Header */}
            <div className="grid grid-cols-7 text-center">
              {WEEKDAY_NAMES.map((wd) => (
                <span
                  key={wd}
                  className="py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider"
                >
                  {wd}
                </span>
              ))}
            </div>

            {/* Days Matrix */}
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((cell) => {
                const hasLeads = cell.count > 0;
                return (
                  <button
                    key={cell.dayKey}
                    type="button"
                    onClick={() => {
                      onSelectFilter('custom_date', cell.dayKey);
                      setIsOpen(false);
                    }}
                    title={`${cell.dayKey}: ${cell.count} leads saved`}
                    className={cn(
                      'relative flex flex-col items-center justify-center rounded-xl p-1.5 h-11 text-xs transition-all duration-100 cursor-pointer',
                      // Selected state
                      cell.isSelected &&
                        'bg-sky-600 text-white font-bold shadow-md shadow-sky-600/40 ring-2 ring-sky-400',
                      // Not selected states
                      !cell.isSelected &&
                        cell.isCurrentMonth &&
                        hasLeads &&
                        'border border-sky-500/30 bg-sky-500/10 text-white font-semibold hover:border-sky-400 hover:bg-sky-500/25',
                      !cell.isSelected &&
                        cell.isCurrentMonth &&
                        !hasLeads &&
                        'text-slate-300 hover:bg-white/10 hover:text-white',
                      !cell.isSelected &&
                        !cell.isCurrentMonth &&
                        hasLeads &&
                        'opacity-60 border border-slate-700 bg-slate-950 text-slate-400 hover:opacity-100',
                      !cell.isSelected &&
                        !cell.isCurrentMonth &&
                        !hasLeads &&
                        'opacity-25 text-slate-600 hover:opacity-60',
                      // Today ring
                      cell.isToday && !cell.isSelected && 'ring-1 ring-sky-400 font-bold',
                    )}
                  >
                    <span className="text-xs leading-none">{cell.dayNumber}</span>

                    {/* Badge showing count of saved leads */}
                    {hasLeads && (
                      <span
                        className={cn(
                          'mt-0.5 rounded-full px-1 text-[9px] font-extrabold leading-tight shadow-xs',
                          cell.isSelected
                            ? 'bg-white text-sky-900'
                            : 'bg-emerald-500 text-slate-950 font-black',
                        )}
                      >
                        {cell.count}
                      </span>
                    )}

                    {/* Today indicator dot if no leads */}
                    {cell.isToday && !hasLeads && !cell.isSelected && (
                      <span className="mt-1 h-1 w-1 rounded-full bg-sky-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer with Manual Date Input & Quick Summary */}
          <div className="border-t border-white/10 pt-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                <Sparkles className="h-3 w-3 text-sky-400" /> Specific Date:
              </span>
              <input
                type="date"
                value={selectedFilter === 'custom_date' ? customDate : ''}
                onChange={(e) => {
                  if (e.target.value) {
                    onSelectFilter('custom_date', e.target.value);
                    const [y, m] = e.target.value.split('-');
                    if (y && m) {
                      setViewYear(parseInt(y, 10));
                      setViewMonth(parseInt(m, 10) - 1);
                    }
                  } else {
                    onSelectFilter('all');
                  }
                }}
                className="h-7 rounded-lg border border-white/10 bg-slate-950 px-2 py-0.5 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="text-[11px] text-slate-400 truncate pr-2">
                {selectedFilter === 'all' && <span>Showing all saved leads ({leads.length})</span>}
                {selectedFilter === 'today' && (
                  <span className="text-emerald-300 font-medium">
                    Showing {todayCount} leads saved today
                  </span>
                )}
                {selectedFilter === 'yesterday' && (
                  <span className="text-indigo-300 font-medium">
                    Showing {yesterdayCount} leads saved yesterday
                  </span>
                )}
                {selectedFilter === 'week' && (
                  <span className="text-sky-300 font-medium">
                    Showing {thisWeekCount} leads saved this week
                  </span>
                )}
                {selectedFilter === 'month' && (
                  <span className="text-amber-300 font-medium">
                    Showing {thisMonthCount} leads saved this month
                  </span>
                )}
                {selectedFilter === 'custom_date' && customDate && (
                  <span className="text-sky-300 font-medium">
                    Showing {dateCountMap[customDate] ?? 0} leads saved on {customDate}
                  </span>
                )}
                {selectedFilter === 'custom_month' && customMonth && (
                  <span className="text-sky-300 font-medium">
                    Showing {viewingMonthCount} leads saved in {customMonth}
                  </span>
                )}
              </div>

              <Button
                variant="primary"
                className="h-7 px-3 text-xs bg-sky-600 hover:bg-sky-500 text-white rounded-lg"
                onClick={() => setIsOpen(false)}
              >
                <Check className="mr-1 h-3 w-3" /> Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
