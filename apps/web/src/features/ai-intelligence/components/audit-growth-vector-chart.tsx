import type { ElementType } from 'react';
import {
  ArrowUpRight,
  BarChart2,
  Compass,
  Layers,
  Sparkles,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type { AiAuditFindings } from '@leadsphere/contracts';

interface AuditGrowthVectorChartProps {
  overallScore: number;
  findings: AiAuditFindings;
  businessName?: string;
  hasWebsite?: boolean;
}

interface MetricVector {
  id: string;
  label: string;
  icon: ElementType;
  current: number;
  projected: number;
  colorClass: string;
  bgClass: string;
  barGradient: string;
  categoryTag: string;
}

function calculateTarget(current: number, baseWeight: number = 0.78): number {
  if (current <= 0) return 80;
  const potential = 100 - current;
  const uplift = Math.round(potential * baseWeight);
  return Math.min(98, Math.max(82, current + uplift));
}

function getMaturityStage(score: number): {
  stage: string;
  stageNum: number;
  badgeColor: string;
  targetStage: string;
} {
  if (score >= 80) {
    return {
      stage: 'Dominant Market Leader',
      stageNum: 4,
      badgeColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
      targetStage: 'Industry Category Benchmark',
    };
  }
  if (score >= 60) {
    return {
      stage: 'Competitive Market Player',
      stageNum: 3,
      badgeColor: 'text-sky-400 bg-sky-500/10 border-sky-500/30',
      targetStage: 'Dominant Market Leader (90+)',
    };
  }
  if (score >= 40) {
    return {
      stage: 'Emerging Growth & High Upside',
      stageNum: 2,
      badgeColor: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
      targetStage: 'High-Conversion Tier (85+)',
    };
  }
  return {
    stage: 'Vulnerable Baseline (Urgent Remediation)',
    stageNum: 1,
    badgeColor: 'text-rose-400 bg-rose-500/10 border-rose-500/30',
    targetStage: 'Solid Digital Foundation (80+)',
  };
}

export function AuditGrowthVectorChart({
  overallScore,
  findings,
  businessName,
  hasWebsite = true,
}: AuditGrowthVectorChartProps) {
  const currentOverall = Math.max(0, Math.min(100, overallScore));
  const currentSeo = Math.max(0, Math.min(100, findings.seoScore));
  const currentUiUx = Math.max(0, Math.min(100, findings.uiUxScore));
  const currentContent = Math.max(0, Math.min(100, findings.contentScore));

  const targetOverall = calculateTarget(currentOverall, 0.75);
  const targetSeo = calculateTarget(currentSeo, 0.8);
  const targetUiUx = calculateTarget(currentUiUx, 0.72);
  const targetContent = calculateTarget(currentContent, 0.76);

  const overallDelta = targetOverall - currentOverall;
  const overallMultiplier =
    currentOverall > 0 ? (targetOverall / currentOverall).toFixed(1) : '3.5';

  const maturity = getMaturityStage(currentOverall);

  const vectors: MetricVector[] = [
    {
      id: 'overall',
      label: 'Overall Digital Capability',
      icon: TrendingUp,
      current: currentOverall,
      projected: targetOverall,
      colorClass: 'text-indigo-400',
      bgClass: 'bg-indigo-500/10',
      barGradient: 'from-indigo-500 via-sky-500 to-emerald-400',
      categoryTag: 'Composite Index',
    },
    {
      id: 'seo',
      label: 'Search Visibility & Discovery',
      icon: Target,
      current: currentSeo,
      projected: targetSeo,
      colorClass: 'text-sky-400',
      bgClass: 'bg-sky-500/10',
      barGradient: 'from-sky-500 to-indigo-500',
      categoryTag: 'Organic Acquisition',
    },
    {
      id: 'uiUx',
      label: 'UX & Technical Performance',
      icon: Zap,
      current: currentUiUx,
      projected: targetUiUx,
      colorClass: 'text-amber-400',
      bgClass: 'bg-amber-500/10',
      barGradient: 'from-amber-500 to-orange-500',
      categoryTag: 'Conversion Journey',
    },
    {
      id: 'content',
      label: 'Value Proposition & Positioning',
      icon: Layers,
      current: currentContent,
      projected: targetContent,
      colorClass: 'text-emerald-400',
      bgClass: 'bg-emerald-500/10',
      barGradient: 'from-emerald-500 to-teal-400',
      categoryTag: 'Brand Authority',
    },
  ];

  return (
    <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-800/80 to-slate-950 p-5 shadow-2xl space-y-5">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="flex items-center gap-1.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 px-2.5 py-0.5 text-[11px] font-bold text-indigo-300 uppercase tracking-wider">
              <BarChart2 className="h-3.5 w-3.5 text-indigo-400" />
              Growth & Optimization Vectors
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${maturity.badgeColor}`}
            >
              Stage {maturity.stageNum}: {maturity.stage}
            </span>
          </div>
          <p className="text-xs text-slate-300">
            Current baseline diagnostics vs. 12-week projected post-optimization trajectory
            {businessName ? ` for ${businessName}` : ''}.
          </p>
        </div>

        {/* Growth Multiple Callout */}
        <div className="flex items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-950/20 px-3.5 py-2 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
            <ArrowUpRight className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-extrabold text-emerald-300 font-mono">
                +{overallDelta} pts
              </span>
              <span className="text-[10px] font-bold text-emerald-400">
                ({overallMultiplier}x Potential)
              </span>
            </div>
            <span className="text-[10px] text-slate-400 block font-medium">
              Target: {targetOverall}/100 Health
            </span>
          </div>
        </div>
      </div>

      {/* Comparative Multi-Vector Chart Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        {vectors.map((vec) => {
          const delta = vec.projected - vec.current;
          const Icon = vec.icon;

          return (
            <div
              key={vec.id}
              className="rounded-xl border border-white/5 bg-slate-800/40 p-4 space-y-3 hover:border-white/15 transition-all group"
            >
              {/* Vector Title & Category */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-lg ${vec.bgClass} ${vec.colorClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-white group-hover:text-sky-300 transition-colors">
                      {vec.label}
                    </h5>
                    <span className="text-[10px] text-slate-400">{vec.categoryTag}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 font-mono text-xs">
                  <span className="font-bold text-slate-300">{vec.current}%</span>
                  <span className="text-slate-500">→</span>
                  <span className="font-extrabold text-emerald-400">{vec.projected}%</span>
                  <span className="ml-1 rounded bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.2 text-[10px] font-bold text-emerald-300">
                    +{delta}
                  </span>
                </div>
              </div>

              {/* Comparative Multi-Layer Bar Visual */}
              <div className="space-y-1.5">
                {/* Visual Track */}
                <div className="relative h-4 w-full rounded-full bg-slate-900 border border-white/10 overflow-hidden p-0.5">
                  {/* Projected Ghost/Target Bar */}
                  <div
                    className="absolute top-0 bottom-0 left-0 rounded-full bg-white/10 border-r border-dashed border-emerald-400 transition-all duration-700"
                    style={{ width: `${vec.projected}%` }}
                  />

                  {/* Current Active Baseline Bar */}
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${vec.barGradient} transition-all duration-700 shadow-md`}
                    style={{ width: `${Math.max(4, vec.current)}%` }}
                  />

                  {/* Target Node Marker */}
                  <div
                    className="absolute top-0 bottom-0 flex items-center -ml-1.5 pointer-events-none"
                    style={{ left: `${vec.projected}%` }}
                  >
                    <span className="h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-emerald-500/40 animate-pulse" />
                  </div>
                </div>

                {/* Sub-label indicators */}
                <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                  <span className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                    Current Baseline
                  </span>
                  <span className="flex items-center gap-1 text-emerald-400 font-medium">
                    <Sparkles className="h-2.5 w-2.5" />
                    Target Uplift ({vec.projected}%)
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Strategic Takeaway / Trajectory Milestone Footer */}
      <div className="rounded-xl border border-sky-500/20 bg-gradient-to-r from-sky-950/20 via-indigo-950/20 to-slate-900/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <Compass className="h-4 w-4 text-sky-400 shrink-0" />
          <span className="text-slate-300">
            {hasWebsite
              ? 'Executing the prioritized 12-week roadmap delivers high-converting search rankings and UX parity.'
              : 'Establishing a modern online website infrastructure unlocks critical acquisition visibility.'}
          </span>
        </div>
        <span className="rounded-md bg-sky-500/10 border border-sky-500/30 px-2.5 py-1 text-[11px] font-bold text-sky-300 font-mono shrink-0">
          Target Milestone: {maturity.targetStage}
        </span>
      </div>
    </div>
  );
}
