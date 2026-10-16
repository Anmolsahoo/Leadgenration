import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type {
  AiAuditOpportunity,
  AiAuditRecommendation,
  AiAuditRisk,
} from '@leadsphere/contracts';

// ============================================================================
// 1. OPPORTUNITIES DISTRIBUTION CHART
// ============================================================================
interface AuditOpportunityDistributionChartProps {
  opportunities: AiAuditOpportunity[];
}

export function AuditOpportunityDistributionChart({
  opportunities = [],
}: AuditOpportunityDistributionChartProps) {
  const highImpact = opportunities.filter((o) => o.impact === 'HIGH');
  const medImpact = opportunities.filter((o) => o.impact === 'MEDIUM');
  const lowImpact = opportunities.filter((o) => o.impact === 'LOW');
  const total = opportunities.length || 1;

  const highPct = Math.round((highImpact.length / total) * 100);
  const medPct = Math.round((medImpact.length / total) * 100);
  const lowPct = Math.round((lowImpact.length / total) * 100);

  return (
    <div className="rounded-xl border border-white/10 bg-slate-800/40 p-4 space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5">
          <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
          Opportunity Impact Vector Breakdown
        </span>
        <span className="text-[11px] text-slate-400">{opportunities.length} Catalysts</span>
      </div>

      {/* Visual Multi-Segment Bar */}
      <div className="h-3 w-full rounded-full bg-slate-900 overflow-hidden flex border border-white/5">
        {highImpact.length > 0 && (
          <div
            className="bg-emerald-400 transition-all duration-500 shadow-sm"
            style={{ width: `${highPct}%` }}
            title={`High Impact: ${highImpact.length} (${highPct}%)`}
          />
        )}
        {medImpact.length > 0 && (
          <div
            className="bg-sky-400 transition-all duration-500 shadow-sm"
            style={{ width: `${medPct}%` }}
            title={`Medium Impact: ${medImpact.length} (${medPct}%)`}
          />
        )}
        {lowImpact.length > 0 && (
          <div
            className="bg-slate-500 transition-all duration-500"
            style={{ width: `${lowPct}%` }}
            title={`Low Impact: ${lowImpact.length} (${lowPct}%)`}
          />
        )}
      </div>

      {/* Legend & Stats */}
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-2">
          <span className="text-[10px] text-emerald-400 font-bold block uppercase tracking-wider">
            High Impact
          </span>
          <span className="text-sm font-bold text-white font-mono">
            {highImpact.length} ({highPct}%)
          </span>
        </div>
        <div className="rounded-lg bg-sky-500/10 border border-sky-500/20 p-2">
          <span className="text-[10px] text-sky-400 font-bold block uppercase tracking-wider">
            Medium Impact
          </span>
          <span className="text-sm font-bold text-white font-mono">
            {medImpact.length} ({medPct}%)
          </span>
        </div>
        <div className="rounded-lg bg-slate-800/80 border border-white/10 p-2">
          <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">
            Standard
          </span>
          <span className="text-sm font-bold text-slate-300 font-mono">
            {lowImpact.length} ({lowPct}%)
          </span>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. RISKS & MITIGATION READINESS CHART
// ============================================================================
interface AuditRiskSeverityChartProps {
  risks: AiAuditRisk[];
}

export function AuditRiskSeverityChart({ risks = [] }: AuditRiskSeverityChartProps) {
  const highRisks = risks.filter((r) => r.severity === 'HIGH');
  const medRisks = risks.filter((r) => r.severity === 'MEDIUM');
  const mitigatedCount = risks.filter((r) => !!r.mitigation?.trim()).length;
  const coveragePct = risks.length > 0 ? Math.round((mitigatedCount / risks.length) * 100) : 100;

  return (
    <div className="rounded-xl border border-white/10 bg-slate-800/40 p-4 space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5">
          <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
          Vulnerability Severity & Mitigation Index
        </span>
        <span className="rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-bold">
          {coveragePct}% Mitigation Coverage
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 text-xs">
        <div className="rounded-lg bg-rose-500/10 border border-rose-500/20 p-2.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-bold text-rose-400 text-[10px] uppercase tracking-wider">
              Critical / High
            </span>
            <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
          </div>
          <span className="text-lg font-bold text-white font-mono">{highRisks.length}</span>
          <span className="text-[10px] text-slate-400 block">Immediate risk to leads</span>
        </div>

        <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-2.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-bold text-amber-400 text-[10px] uppercase tracking-wider">
              Moderate / Warning
            </span>
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <span className="text-lg font-bold text-white font-mono">{medRisks.length}</span>
          <span className="text-[10px] text-slate-400 block">Friction in user path</span>
        </div>

        <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-2.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-400 text-[10px] uppercase tracking-wider">
              Mitigation Status
            </span>
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <span className="text-lg font-bold text-white font-mono">{mitigatedCount}/{risks.length}</span>
          <span className="text-[10px] text-slate-400 block">Action plans mapped</span>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. REMEDIATION VELOCITY ROADMAP GRAPH (For Audit Recommendations)
// ============================================================================
interface AuditRoadmapVelocityChartProps {
  recommendations: AiAuditRecommendation[];
}

export function AuditRoadmapVelocityChart({
  recommendations = [],
}: AuditRoadmapVelocityChartProps) {
  const immediate = recommendations.filter((r) => r.timeframe === 'IMMEDIATE');
  const shortTerm = recommendations.filter((r) => r.timeframe === 'SHORT_TERM');
  const longTerm = recommendations.filter((r) => r.timeframe === 'LONG_TERM');

  return (
    <div className="rounded-xl border border-white/10 bg-slate-800/40 p-4 space-y-4">
      <div className="flex items-center justify-between text-xs flex-wrap gap-2">
        <span className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5">
          <Zap className="h-3.5 w-3.5 text-amber-400" />
          Remediation Sequencing Pipeline (0 to 6 Months)
        </span>
        <span className="text-[11px] text-slate-400">
          {recommendations.length} Action Items Sequenced
        </span>
      </div>

      {/* Visual Phased Step Timeline */}
      <div className="grid gap-3 sm:grid-cols-3">
        {/* Step 1: Immediate */}
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="rounded bg-rose-500/20 text-rose-300 font-bold px-2 py-0.5 text-[10px] uppercase tracking-wider">
              Immediate (0–14d)
            </span>
            <span className="text-xs font-mono font-bold text-rose-400">
              {immediate.length} Fixes
            </span>
          </div>
          <p className="text-[11px] text-slate-300">
            Emergency hygiene, SSL/DNS stability, and critical lead capture barrier removal.
          </p>
          <div className="space-y-1 pt-1">
            {immediate.slice(0, 2).map((item, idx) => (
              <div key={idx} className="flex items-center gap-1.5 text-[10px] text-slate-200 truncate">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400 shrink-0" />
                <span className="truncate">{item.action}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Step 2: Short Term */}
        <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="rounded bg-amber-500/20 text-amber-300 font-bold px-2 py-0.5 text-[10px] uppercase tracking-wider">
              Short Term (1–2m)
            </span>
            <span className="text-xs font-mono font-bold text-amber-400">
              {shortTerm.length} Fixes
            </span>
          </div>
          <p className="text-[11px] text-slate-300">
            Conversion rate acceleration, UX modernization, and targeted keyword expansion.
          </p>
          <div className="space-y-1 pt-1">
            {shortTerm.slice(0, 2).map((item, idx) => (
              <div key={idx} className="flex items-center gap-1.5 text-[10px] text-slate-200 truncate">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                <span className="truncate">{item.action}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Step 3: Long Term */}
        <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="rounded bg-sky-500/20 text-sky-300 font-bold px-2 py-0.5 text-[10px] uppercase tracking-wider">
              Long Term (3–6m)
            </span>
            <span className="text-xs font-mono font-bold text-sky-400">
              {longTerm.length} Fixes
            </span>
          </div>
          <p className="text-[11px] text-slate-300">
            Brand authority, automated lead nurturing, and sustained organic dominance.
          </p>
          <div className="space-y-1 pt-1">
            {longTerm.slice(0, 2).map((item, idx) => (
              <div key={idx} className="flex items-center gap-1.5 text-[10px] text-slate-200 truncate">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shrink-0" />
                <span className="truncate">{item.action}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
