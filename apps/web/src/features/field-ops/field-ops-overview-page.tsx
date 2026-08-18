import { useQuery } from '@tanstack/react-query';
import { BarChart3, Calendar, CheckCircle2, Clock, Users, XCircle } from 'lucide-react';
import { getFieldVisitStats } from '../../lib/api';

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: React.ElementType; color: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[.03] p-5 flex items-center gap-4">
      <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${color}`}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-white">{value}</p>
        <p className="text-sm text-slate-400">{label}</p>
      </div>
    </div>
  );
}

export function FieldOpsOverviewPage() {
  const { data: stats, isLoading } = useQuery({ queryKey: ['field-visit-stats'], queryFn: getFieldVisitStats });

  if (isLoading) {
    return <div className="flex items-center justify-center h-64"><div className="h-8 w-8 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" /></div>;
  }

  return (
    <div className="p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Field Operations</h1>
        <p className="mt-1 text-slate-400">Overview of all field visit activity</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Visits" value={stats?.total ?? 0} icon={BarChart3} color="bg-sky-500/20" />
        <StatCard label="Scheduled" value={stats?.scheduled ?? 0} icon={Calendar} color="bg-blue-500/20" />
        <StatCard label="Pending" value={stats?.pending ?? 0} icon={Clock} color="bg-amber-500/20" />
        <StatCard label="Completed" value={stats?.completed ?? 0} icon={CheckCircle2} color="bg-emerald-500/20" />
        <StatCard label="Cancelled" value={stats?.cancelled ?? 0} icon={XCircle} color="bg-red-500/20" />
        <StatCard label="Today" value={stats?.todayVisits ?? 0} icon={Calendar} color="bg-violet-500/20" />
        <StatCard label="This Week" value={stats?.thisWeekVisits ?? 0} icon={Users} color="bg-teal-500/20" />
        <div className="rounded-2xl border border-white/10 bg-white/[.03] p-5 flex items-center gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/20">
            <CheckCircle2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-2xl font-bold text-white">{stats?.completionRate ?? 0}%</p>
            <p className="text-sm text-slate-400">Completion Rate</p>
          </div>
        </div>
      </div>
    </div>
  );
}
