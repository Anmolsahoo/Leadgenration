import { useQuery } from '@tanstack/react-query';
import {
  Award,
  CheckCircle2,
  Clock,
  FileCheck,
  Navigation,
  Percent,
  PhoneCall,
  TrendingUp,
  Users,
} from 'lucide-react';
import { getLeadPerformance } from '../../lib/api';

export function ExecutivePerformanceTab() {
  const performanceQuery = useQuery({
    queryKey: ['lead-performance'],
    queryFn: ({ signal }) => getLeadPerformance(signal),
  });

  const stats = performanceQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Executive Operations & Performance</h2>
          <p className="text-xs text-slate-400">
            Factual metrics across assignments, visits, follow-up SLA, and deal closures.
          </p>
        </div>
      </div>

      {performanceQuery.isPending ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading performance data…</p>
      ) : stats.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-8 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-600" />
          <p className="mt-2 text-sm text-slate-400">No executive records found.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {stats.map((exec) => (
            <div
              key={exec.executiveId}
              className="rounded-2xl border border-white/10 bg-slate-900/70 p-5 space-y-4 transition-all hover:border-white/20"
            >
              {/* Executive Header */}
              <div className="flex items-start justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400 font-semibold">
                    {exec.executiveName.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-semibold text-white text-base">{exec.executiveName}</h3>
                    <p className="text-xs text-slate-400">{exec.executiveEmail}</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-400">
                    <Percent className="h-3 w-3" /> {exec.winRate}% Win Rate
                  </span>
                </div>
              </div>

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-xl border border-white/5 bg-slate-950/60 p-3">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Users className="h-3 w-3 text-sky-400" /> Assigned
                  </p>
                  <p className="mt-1 text-base font-bold text-white">{exec.assignedLeads}</p>
                </div>
                <div className="rounded-xl border border-white/5 bg-slate-950/60 p-3">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <TrendingUp className="h-3 w-3 text-amber-400" /> Active
                  </p>
                  <p className="mt-1 text-base font-bold text-amber-300">{exec.activeLeads}</p>
                </div>
                <div className="rounded-xl border border-white/5 bg-slate-950/60 p-3">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <PhoneCall className="h-3 w-3 text-sky-400" /> Contacted
                  </p>
                  <p className="mt-1 text-base font-bold text-sky-300">{exec.contactedLeads}</p>
                </div>
                <div className="rounded-xl border border-white/5 bg-slate-950/60 p-3">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Navigation className="h-3 w-3 text-emerald-400" /> Field Visits
                  </p>
                  <p className="mt-1 text-base font-bold text-emerald-300">{exec.visitsCount}</p>
                </div>
                <div className="rounded-xl border border-white/5 bg-slate-950/60 p-3">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" /> Follow-ups Done
                  </p>
                  <p className="mt-1 text-base font-bold text-white">{exec.followUpsCompleted}</p>
                </div>
                <div className="rounded-xl border border-white/5 bg-slate-950/60 p-3">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Clock className="h-3 w-3 text-rose-400" /> Overdue
                  </p>
                  <p className="mt-1 text-base font-bold text-rose-400">{exec.overdueFollowUps}</p>
                </div>
                <div className="rounded-xl border border-white/5 bg-slate-950/60 p-3">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <FileCheck className="h-3 w-3 text-indigo-400" /> Proposals
                  </p>
                  <p className="mt-1 text-base font-bold text-indigo-300">{exec.proposalsCount}</p>
                </div>
                <div className="rounded-xl border border-white/5 bg-slate-950/60 p-3">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Award className="h-3 w-3 text-amber-400" /> Won Deals
                  </p>
                  <p className="mt-1 text-base font-bold text-amber-400">{exec.wonLeads}</p>
                </div>
              </div>

              {/* Deal Value Info */}
              {exec.estimatedWonValue > 0 && (
                <div className="flex items-center justify-between rounded-xl bg-slate-950/40 px-3 py-2 text-xs">
                  <span className="text-slate-400">Total Closed Revenue Value</span>
                  <span className="font-semibold text-emerald-400">
                    ${exec.estimatedWonValue.toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
