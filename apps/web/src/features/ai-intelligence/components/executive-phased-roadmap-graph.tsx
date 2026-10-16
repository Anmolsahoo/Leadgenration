import { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Milestone,
  Rocket,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { AiRoadmapPhase } from '@leadsphere/contracts';

interface ExecutivePhasedRoadmapGraphProps {
  roadmapPhases?: AiRoadmapPhase[] | undefined;
  currentOverallScore?: number | undefined;
  businessName?: string | undefined;
}

interface DefaultPhaseTemplate {
  phase: string;
  timeframe: string;
  businessNeed: string;
  primaryGoal: string;
  deliverables: string[];
  milestones: string[];
  startWeek: number;
  endWeek: number;
  expectedScore: number;
  color: {
    text: string;
    border: string;
    bg: string;
    glow: string;
    gradient: string;
  };
}

export function ExecutivePhasedRoadmapGraph({
  roadmapPhases = [],
  currentOverallScore = 45,
  businessName,
}: ExecutivePhasedRoadmapGraphProps) {
  const [activePhaseIndex, setActivePhaseIndex] = useState<number | 'all'>('all');
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(null);

  const baseline = Math.max(15, Math.min(85, currentOverallScore));
  const phase1Target = Math.min(75, Math.round(baseline + (100 - baseline) * 0.35));
  const phase2Target = Math.min(88, Math.round(baseline + (100 - baseline) * 0.65));
  const phase3Target = Math.min(96, Math.round(baseline + (100 - baseline) * 0.9));

  // If backend provided 3 implementation roadmap phases, enrich them with metadata; otherwise supply rich defaults
  const phaseTemplates: DefaultPhaseTemplate[] = [
    {
      phase:
        roadmapPhases[0]?.phase || 'Phase 1: Foundation & Urgent Technical Remediation',
      timeframe: roadmapPhases[0]?.timeframe || 'Weeks 1–3',
      businessNeed:
        'Eliminate critical vulnerabilities, establish verified web presence & indexing baseline',
      primaryGoal: 'Rapid stabilization of digital hygiene and user journey friction points',
      deliverables: roadmapPhases[0]?.deliverables?.length
        ? roadmapPhases[0].deliverables
        : [
            'Deploy responsive high-speed web infrastructure & valid SSL',
            'Resolve broken crawl metadata, OpenGraph tags & sitemap.xml',
            'Streamline primary CTA click-to-contact routing on mobile',
          ],
      milestones: roadmapPhases[0]?.milestones?.length
        ? roadmapPhases[0].milestones
        : [
            'Search Console indexation verified with zero crawl blockers',
            'Mobile PageSpeed score reaches 80+ benchmark',
            'Lead capture form conversion tracking firing correctly',
          ],
      startWeek: 1,
      endWeek: 3,
      expectedScore: phase1Target,
      color: {
        text: 'text-amber-400',
        border: 'border-amber-500/30',
        bg: 'bg-amber-500/10',
        glow: 'shadow-amber-500/20',
        gradient: 'from-amber-500 to-orange-500',
      },
    },
    {
      phase:
        roadmapPhases[1]?.phase || 'Phase 2: Growth Acceleration & Conversion Optimization',
      timeframe: roadmapPhases[1]?.timeframe || 'Weeks 4–6',
      businessNeed:
        'Maximize inbound discovery, high-intent buyer engagement & pipeline velocity',
      primaryGoal: 'Scale qualified commercial inquiries and establish value proposition proof',
      deliverables: roadmapPhases[1]?.deliverables?.length
        ? roadmapPhases[1].deliverables
        : [
            'Launch dedicated service offering landing pages with case studies',
            'Implement local & regional targeted commercial keyword strategy',
            'Integrate automated review showcase & trust authority signals',
          ],
      milestones: roadmapPhases[1]?.milestones?.length
        ? roadmapPhases[1].milestones
        : [
            'Top 5 primary commercial keywords achieve first-page SERP positions',
            'Inbound lead conversion rate improves by at least 35%',
            'Visitor bounce rate drops below 40% on key landing pages',
          ],
      startWeek: 4,
      endWeek: 6,
      expectedScore: phase2Target,
      color: {
        text: 'text-sky-400',
        border: 'border-sky-500/30',
        bg: 'bg-sky-500/10',
        glow: 'shadow-sky-500/20',
        gradient: 'from-sky-500 to-indigo-500',
      },
    },
    {
      phase:
        roadmapPhases[2]?.phase || 'Phase 3: Market Dominance, Retention & Scale',
      timeframe: roadmapPhases[2]?.timeframe || 'Weeks 7–12',
      businessNeed:
        'Institutionalize competitive moat, client expansion loops & automated workflows',
      primaryGoal: 'Achieve category benchmark authority and predictable revenue compounding',
      deliverables: roadmapPhases[2]?.deliverables?.length
        ? roadmapPhases[2].deliverables
        : [
            'Deploy automated CRM nurture sequences & reactivation workflows',
            'Launch thought-leadership pillar content & industry comparison guides',
            'Implement client referral flywheel & recurring service expansion packages',
          ],
      milestones: roadmapPhases[2]?.milestones?.length
        ? roadmapPhases[2].milestones
        : [
            'Customer acquisition cost (CAC) reduced by 25–40%',
            'Digital Health Score consistently verified above 90%',
            'Predictable monthly qualified inbound pipeline established',
          ],
      startWeek: 7,
      endWeek: 12,
      expectedScore: phase3Target,
      color: {
        text: 'text-emerald-400',
        border: 'border-emerald-500/30',
        bg: 'bg-emerald-500/10',
        glow: 'shadow-emerald-500/20',
        gradient: 'from-emerald-500 to-teal-400',
      },
    },
  ];

  // SVG Area Graph Coordinates (Width: 600, Height: 180, Padding: 40)
  const width = 600;
  const height = 180;
  const paddingX = 45;
  const paddingY = 25;
  const graphW = width - paddingX * 2;
  const graphH = height - paddingY * 2;

  const points = [
    { week: 'W0', label: 'Baseline', score: baseline, x: paddingX, y: height - paddingY - (baseline / 100) * graphH },
    {
      week: 'W3',
      label: 'Phase 1 Complete',
      score: phase1Target,
      x: paddingX + graphW * 0.25,
      y: height - paddingY - (phase1Target / 100) * graphH,
    },
    {
      week: 'W6',
      label: 'Phase 2 Complete',
      score: phase2Target,
      x: paddingX + graphW * 0.55,
      y: height - paddingY - (phase2Target / 100) * graphH,
    },
    {
      week: 'W12',
      label: 'Phase 3 Target',
      score: phase3Target,
      x: paddingX + graphW,
      y: height - paddingY - (phase3Target / 100) * graphH,
    },
  ];

  const p0 = points[0]!;
  const p1 = points[1]!;
  const p2 = points[2]!;
  const p3 = points[3]!;

  // Generate smooth SVG cubic bezier path
  const pathD = `
    M ${p0.x} ${p0.y}
    C ${(p0.x + p1.x) / 2} ${p0.y},
      ${(p0.x + p1.x) / 2} ${p1.y},
      ${p1.x} ${p1.y}
    C ${(p1.x + p2.x) / 2} ${p1.y},
      ${(p1.x + p2.x) / 2} ${p2.y},
      ${p2.x} ${p2.y}
    C ${(p2.x + p3.x) / 2} ${p2.y},
      ${(p2.x + p3.x) / 2} ${p3.y},
      ${p3.x} ${p3.y}
  `;

  const areaD = `
    ${pathD}
    L ${p3.x} ${height - paddingY}
    L ${p0.x} ${height - paddingY}
    Z
  `;

  return (
    <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-850 to-slate-950 p-5 shadow-2xl space-y-6">
      {/* Title & Filter Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="flex items-center gap-1.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 px-3 py-0.5 text-xs font-bold text-indigo-300 uppercase tracking-wider">
              <Rocket className="h-3.5 w-3.5 text-indigo-400" />
              12-Week Strategic Improvement Trajectory
            </span>
            <span className="rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-400 font-mono">
              +{phase3Target - baseline} pts Projected Growth
            </span>
          </div>
          <p className="text-xs text-slate-300">
            Executive phased milestone sequencing calibrated to solve immediate operational gaps
            and accelerate ARR{businessName ? ` for ${businessName}` : ''}.
          </p>
        </div>

        {/* Phase Filter Tabs */}
        <div className="flex items-center gap-1 rounded-xl bg-slate-800/80 p-1 border border-white/10 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setActivePhaseIndex('all')}
            className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${
              activePhaseIndex === 'all'
                ? 'bg-gradient-to-r from-indigo-500 to-sky-500 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            All 12 Weeks
          </button>
          {phaseTemplates.map((_p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActivePhaseIndex(idx)}
              className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${
                activePhaseIndex === idx
                  ? 'bg-slate-700 text-white border border-white/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Phase {idx + 1}
            </button>
          ))}
        </div>
      </div>

      {/* 1. VISUAL SVG AREA GRAPH: PROJECTED MATURITY VELOCITY */}
      <div className="rounded-xl border border-white/5 bg-slate-900/80 p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            <span className="font-bold text-white uppercase tracking-wider text-[11px]">
              Projected Health & Capability Trajectory Curve
            </span>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            Baseline: {baseline}% → Final Target: {phase3Target}%
          </span>
        </div>

        <div className="relative w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto overflow-visible select-none"
          >
            <defs>
              {/* Gradient for Area Fill */}
              <linearGradient id="roadmapAreaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.45" />
                <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
              </linearGradient>

              {/* Stroke Gradient */}
              <linearGradient id="roadmapLineGradient" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="35%" stopColor="#38bdf8" />
                <stop offset="70%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>

              {/* Glow filter */}
              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Horizontal Grid lines */}
            {[25, 50, 75, 100].map((score) => {
              const y = height - paddingY - (score / 100) * graphH;
              return (
                <g key={score}>
                  <line
                    x1={paddingX}
                    y1={y}
                    x2={width - paddingX}
                    y2={y}
                    stroke="rgba(255, 255, 255, 0.07)"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={paddingX - 10}
                    y={y + 3}
                    textAnchor="end"
                    fill="rgba(148, 163, 184, 0.6)"
                    fontSize="9"
                    fontFamily="monospace"
                  >
                    {score}%
                  </text>
                </g>
              );
            })}

            {/* Area Path */}
            <path d={areaD} fill="url(#roadmapAreaGradient)" />

            {/* Line Path with Glow */}
            <path
              d={pathD}
              fill="none"
              stroke="url(#roadmapLineGradient)"
              strokeWidth="3.5"
              strokeLinecap="round"
              filter="url(#glow)"
            />

            {/* Interactive Points / Checkpoints */}
            {points.map((pt, idx) => {
              const isHovered = hoveredPoint === idx;
              const isTarget = idx === 3;
              const isBaseline = idx === 0;

              return (
                <g
                  key={idx}
                  onMouseEnter={() => setHoveredPoint(idx)}
                  onMouseLeave={() => setHoveredPoint(null)}
                  className="cursor-pointer transition-transform"
                >
                  {/* Outer Pulsing Ring */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 9 : 6}
                    fill={isTarget ? '#10b981' : isBaseline ? '#f59e0b' : '#38bdf8'}
                    className="transition-all duration-300"
                    opacity={isHovered ? 0.9 : 0.4}
                  />

                  {/* Core Dot */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 5 : 3.5}
                    fill="#ffffff"
                    stroke={isTarget ? '#10b981' : '#6366f1'}
                    strokeWidth="2"
                  />

                  {/* X-Axis Tick Label */}
                  <text
                    x={pt.x}
                    y={height - 8}
                    textAnchor="middle"
                    fill={isHovered ? '#ffffff' : '#94a3b8'}
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    {pt.week}
                  </text>

                  {/* Checkpoint Value Tag */}
                  <g
                    transform={`translate(${pt.x}, ${
                      pt.y - (isHovered ? 24 : 16)
                    })`}
                    className="transition-transform duration-200"
                  >
                    <rect
                      x="-24"
                      y="-12"
                      width="48"
                      height="16"
                      rx="4"
                      fill={isHovered ? '#1e293b' : '#0f172a'}
                      stroke={isTarget ? '#10b981' : '#6366f1'}
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="0"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="9"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      {pt.score}%
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Graph Legend */}
        <div className="flex items-center justify-between text-[10px] text-slate-400 border-t border-white/5 pt-2 flex-wrap gap-2">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              W0 Baseline Assessment
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              W3 Foundation Fixes
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-indigo-400" />
              W6 Growth Acceleration
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              W12 Category Benchmark
            </span>
          </div>
          <span className="italic text-slate-500">
            Hover over nodes to inspect projected milestone score
          </span>
        </div>
      </div>

      {/* 2. 12-WEEK GANTT PROGRESSION TRACK BAR */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-indigo-400" />
            Execution Timeline & Phase Horizon
          </span>
          <span className="text-[11px] text-slate-400 font-mono">12 Consecutive Weeks</span>
        </div>

        {/* Visual 12-Segment Gantt Track */}
        <div className="grid grid-cols-12 gap-1 h-9 rounded-xl bg-slate-900 border border-white/10 p-1">
          {/* Phase 1 (Weeks 1-3) */}
          <div
            onClick={() => setActivePhaseIndex(0)}
            className={`col-span-3 rounded-lg flex items-center justify-center cursor-pointer transition-all ${
              activePhaseIndex === 0 || activePhaseIndex === 'all'
                ? 'bg-amber-500/20 border border-amber-500/40 text-amber-300'
                : 'bg-slate-800/40 text-slate-500 border border-transparent'
            }`}
          >
            <span className="text-[10px] font-bold tracking-tight truncate px-1">
              Phase 1 (W1–3)
            </span>
          </div>

          {/* Phase 2 (Weeks 4-6) */}
          <div
            onClick={() => setActivePhaseIndex(1)}
            className={`col-span-3 rounded-lg flex items-center justify-center cursor-pointer transition-all ${
              activePhaseIndex === 1 || activePhaseIndex === 'all'
                ? 'bg-sky-500/20 border border-sky-500/40 text-sky-300'
                : 'bg-slate-800/40 text-slate-500 border border-transparent'
            }`}
          >
            <span className="text-[10px] font-bold tracking-tight truncate px-1">
              Phase 2 (W4–6)
            </span>
          </div>

          {/* Phase 3 (Weeks 7-12) */}
          <div
            onClick={() => setActivePhaseIndex(2)}
            className={`col-span-6 rounded-lg flex items-center justify-center cursor-pointer transition-all ${
              activePhaseIndex === 2 || activePhaseIndex === 'all'
                ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800/40 text-slate-500 border border-transparent'
            }`}
          >
            <span className="text-[10px] font-bold tracking-tight truncate px-1">
              Phase 3 (W7–12 Scale & Dominance)
            </span>
          </div>
        </div>
      </div>

      {/* 3. PHASE DETAIL CARDS */}
      <div className="space-y-4">
        {phaseTemplates
          .filter((_, idx) => activePhaseIndex === 'all' || activePhaseIndex === idx)
          .map((p, idx) => {
            const actualIndex = activePhaseIndex === 'all' ? idx : activePhaseIndex;
            return (
              <div
                key={idx}
                className={`rounded-xl border ${p.color.border} bg-slate-800/50 p-4 space-y-3.5 transition-all hover:bg-slate-800/70`}
              >
                {/* Header with Title and Timeframe */}
                <div className="flex items-start justify-between gap-3 flex-wrap border-b border-white/5 pb-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-r ${p.color.gradient} text-white font-bold text-xs shadow-md`}
                      >
                        {actualIndex + 1}
                      </div>
                      <h4 className="font-bold text-white text-sm leading-snug">{p.phase}</h4>
                    </div>

                    <p className="text-xs text-slate-300 italic pl-8">"{p.primaryGoal}"</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold font-mono border ${p.color.bg} ${p.color.border} ${p.color.text}`}
                    >
                      {p.timeframe}
                    </span>
                    <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold text-emerald-400 border border-white/10 font-mono">
                      Target: {p.expectedScore}%
                    </span>
                  </div>
                </div>

                {/* Business Need Addressed Callout */}
                <div className="rounded-lg border border-white/5 bg-slate-900/60 p-2.5 flex items-center gap-2.5 text-xs">
                  <Target className="h-4 w-4 text-indigo-400 shrink-0" />
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-slate-300 uppercase tracking-wider text-[10px]">
                      Core Business Need:
                    </span>
                    <span className="text-slate-200 font-medium">{p.businessNeed}</span>
                  </div>
                </div>

                {/* Deliverables vs Milestones Grid */}
                <div className="grid gap-4 sm:grid-cols-2 text-xs">
                  {/* Deliverables */}
                  <div className="space-y-2">
                    <span className="font-bold text-slate-300 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      Sequenced Deliverables ({p.deliverables.length})
                    </span>
                    <ul className="space-y-1.5">
                      {p.deliverables.map((item, dIdx) => (
                        <li
                          key={dIdx}
                          className="flex items-start gap-2 text-slate-200 bg-slate-900/40 p-2 rounded-lg border border-white/5"
                        >
                          <span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                          <span className="leading-relaxed">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Verification Milestones */}
                  <div className="space-y-2">
                    <span className="font-bold text-slate-300 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                      <Milestone className="h-3.5 w-3.5 text-sky-400" />
                      Success & Verification Checkpoints ({p.milestones.length})
                    </span>
                    <ul className="space-y-1.5">
                      {p.milestones.map((milestone, mIdx) => (
                        <li
                          key={mIdx}
                          className="flex items-start gap-2 text-slate-200 bg-slate-900/40 p-2 rounded-lg border border-white/5"
                        >
                          <span className="mt-1 h-1.5 w-1.5 rounded-full bg-sky-400 shrink-0" />
                          <span className="leading-relaxed font-medium">{milestone}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}
