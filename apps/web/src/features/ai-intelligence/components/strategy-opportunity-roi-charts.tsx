import { useState } from 'react';
import {
  Award,
  DollarSign,
  Zap,
} from 'lucide-react';
import type {
  AiRecommendedSolution,
  AiStrategyOpportunity,
} from '@leadsphere/contracts';

interface StrategyOpportunityRoiChartsProps {
  opportunities: AiStrategyOpportunity[];
  solutions: AiRecommendedSolution[];
}

// Helper to parse estimated revenue string into relative numeric score for bar width
function parseRevenueWeight(revenueStr?: string): number {
  if (!revenueStr) return 40;
  const cleaned = revenueStr.toLowerCase().replace(/[,k$]/g, '');
  const match = cleaned.match(/\d+/g);
  if (!match || match.length === 0) return 50;
  const lastItem = match[match.length - 1];
  if (!lastItem) return 50;
  const num = parseInt(lastItem, 10);
  if (revenueStr.toLowerCase().includes('k')) {
    return Math.min(100, Math.max(30, Math.round((num / 200) * 100)));
  }
  return Math.min(100, Math.max(25, num));
}

export function StrategyOpportunityRoiCharts({
  opportunities = [],
  solutions = [],
}: StrategyOpportunityRoiChartsProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'quick-wins' | 'engines' | 'strategic'>('all');

  // Categorize solutions into matrix quadrants
  const quickWins = solutions.filter((s) => s.complexity === 'LOW');
  const growthEngines = solutions.filter((s) => s.complexity === 'MEDIUM');
  const strategicPlays = solutions.filter((s) => s.complexity === 'HIGH');

  const filteredSolutions =
    selectedCategory === 'quick-wins'
      ? quickWins
      : selectedCategory === 'engines'
        ? growthEngines
        : selectedCategory === 'strategic'
          ? strategicPlays
          : solutions;

  return (
    <div className="space-y-6">
      {/* 1. REVENUE OPPORTUNITY POTENTIAL VISUAL BARS */}
      {opportunities.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-800/80 to-slate-950 p-5 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-white/10 pb-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-bold text-emerald-400 uppercase tracking-wider">
                  <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
                  Revenue Potential & Opportunity Ranking
                </span>
                <span className="text-xs text-slate-400">
                  {opportunities.length} Levers Identified
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Visualized commercial upside and prioritization ranking for strategic execution.
              </p>
            </div>
          </div>

          {/* Opportunity Visual Bars */}
          <div className="space-y-3">
            {opportunities.map((opp, idx) => {
              const weight = parseRevenueWeight(opp.estimatedRevenueImpact);
              const isHigh = opp.priority === 'HIGH';
              const isMedium = opp.priority === 'MEDIUM';

              return (
                <div
                  key={idx}
                  className="rounded-xl border border-white/5 bg-slate-800/40 p-3.5 space-y-2.5 hover:border-emerald-500/30 transition-all group"
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2">
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">
                        {idx + 1}
                      </div>
                      <h5 className="font-bold text-white text-xs sm:text-sm group-hover:text-emerald-300 transition-colors">
                        {opp.title}
                      </h5>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider border ${
                          isHigh
                            ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                            : isMedium
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                              : 'bg-slate-700/40 text-slate-300 border-slate-600/30'
                        }`}
                      >
                        {opp.priority} Priority
                      </span>

                      {opp.estimatedRevenueImpact && (
                        <span className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-mono font-bold text-emerald-300">
                          {opp.estimatedRevenueImpact}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Relative Potential Bar Track */}
                  <div className="space-y-1">
                    <div className="h-2.5 w-full rounded-full bg-slate-900 overflow-hidden border border-white/5">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400 transition-all duration-700 shadow-sm"
                        style={{ width: `${weight}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span className="truncate pr-2">{opp.marketPotential}</span>
                      <span className="shrink-0 font-medium text-emerald-400">
                        High Commercial Value
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. SOLUTION ROI & COMPLEXITY MATRIX */}
      {solutions.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-800/80 to-slate-950 p-5 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/10 pb-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 text-xs font-bold text-amber-400 uppercase tracking-wider">
                  <Zap className="h-3.5 w-3.5 text-amber-400" />
                  Solution ROI & Implementation Complexity Matrix
                </span>
                <span className="text-xs text-slate-400">
                  {solutions.length} Packaged Solutions
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Segmented by execution complexity and estimated return on investment (ROI).
              </p>
            </div>

            {/* Matrix Filter Pills */}
            <div className="flex items-center gap-1 rounded-xl bg-slate-800/80 p-1 border border-white/10 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${
                  selectedCategory === 'all'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                All ({solutions.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('quick-wins')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${
                  selectedCategory === 'quick-wins'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Quick Wins ({quickWins.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('engines')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${
                  selectedCategory === 'engines'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Growth Engines ({growthEngines.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('strategic')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${
                  selectedCategory === 'strategic'
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Strategic ({strategicPlays.length})
              </button>
            </div>
          </div>

          {/* Solutions Grid */}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSolutions.map((sol, idx) => {
              const isLow = sol.complexity === 'LOW';
              const isHigh = sol.complexity === 'HIGH';

              return (
                <div
                  key={idx}
                  className="flex flex-col justify-between rounded-xl border border-white/10 bg-slate-800/40 p-4 space-y-3 hover:border-amber-500/40 transition-all hover:bg-slate-800/60"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h5 className="font-bold text-white text-xs sm:text-sm leading-snug">
                        {sol.solutionName}
                      </h5>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider border ${
                          isLow
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : isHigh
                              ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                              : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                        }`}
                      >
                        {sol.complexity} Complexity
                      </span>
                      {sol.estimatedRoi && (
                        <span className="rounded bg-sky-500/10 text-sky-400 border border-sky-500/20 px-1.5 py-0.5 text-[9px] font-bold font-mono">
                          {sol.estimatedRoi}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      {sol.description}
                    </p>
                  </div>

                  <div className="rounded-lg border border-amber-500/20 bg-amber-950/20 p-2.5 text-xs space-y-1 mt-auto">
                    <span className="font-bold text-amber-400 flex items-center gap-1 uppercase tracking-wider text-[9px]">
                      <Award className="h-3 w-3" />
                      Business Benefit
                    </span>
                    <p className="text-slate-200 text-[11px] leading-relaxed">
                      {sol.businessBenefit}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
