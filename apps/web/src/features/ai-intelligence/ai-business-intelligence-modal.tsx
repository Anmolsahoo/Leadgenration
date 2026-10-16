import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Download,
  ExternalLink,
  Globe,
  Layers,
  Lightbulb,
  Loader2,
  Mail,
  Phone,
  Rocket,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type {
  AiAuditAnalysisResult,
  AiAuditOpportunity,
  AiAuditRecommendation,
  AiAuditRecord,
  AiAuditRisk,
  AiStrategyRecord,
  SavedLead,
  StartAiAuditRequest,
  StartAiStrategyRequest,
  WebsiteResearchResult,
} from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { toast } from '../../components/ui/toast';
import {
  getLatestAiAudit,
  getLatestAiStrategy,
  startAiAudit,
  startAiStrategy,
} from '../../lib/api';
import { exportAuditPdf } from './export-audit-pdf';
import { AuditGrowthVectorChart } from './components/audit-growth-vector-chart';
import { ExecutivePhasedRoadmapGraph } from './components/executive-phased-roadmap-graph';
import { StrategyOpportunityRoiCharts } from './components/strategy-opportunity-roi-charts';
import {
  AuditOpportunityDistributionChart,
  AuditRiskSeverityChart,
  AuditRoadmapVelocityChart,
} from './components/audit-diagnostic-charts';

interface AiBusinessIntelligenceModalProps {
  lead: SavedLead;
  isOpen: boolean;
  onClose: () => void;
}

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function getScoreBadge(score: number) {
  if (score >= 80) {
    return {
      label: 'EXCELLENT HEALTH',
      sublabel: 'Low Digital Risk',
      color: 'text-emerald-400',
      bgColor: 'bg-emerald-500/10',
      borderColor: 'border-emerald-500/30',
      barColor: 'bg-emerald-400',
    };
  }
  if (score >= 60) {
    return {
      label: 'GOOD HEALTH',
      sublabel: 'Moderate Opportunity',
      color: 'text-sky-400',
      bgColor: 'bg-sky-500/10',
      borderColor: 'border-sky-500/30',
      barColor: 'bg-sky-400',
    };
  }
  if (score >= 40) {
    return {
      label: 'FAIR / VULNERABLE',
      sublabel: 'Significant Gaps',
      color: 'text-amber-400',
      bgColor: 'bg-amber-500/10',
      borderColor: 'border-amber-500/30',
      barColor: 'bg-amber-400',
    };
  }
  return {
    label: 'CRITICAL ATTENTION',
    sublabel: 'Urgent Remediation',
    color: 'text-rose-400',
    bgColor: 'bg-rose-500/10',
    borderColor: 'border-rose-500/30',
    barColor: 'bg-rose-400',
  };
}

export function AiBusinessIntelligenceModal({
  lead,
  isOpen,
  onClose,
}: AiBusinessIntelligenceModalProps) {
  const queryClient = useQueryClient();

  // Initial form values pre-filled from the lead
  const initialLocation = lead.business.address?.city
    ? lead.business.address.state
      ? `${lead.business.address.city}, ${lead.business.address.state}`
      : lead.business.address.city
    : lead.business.address?.fullAddress || '';

  const [businessName, setBusinessName] = useState<string>(lead.business.name || '');
  const [websiteUrl, setWebsiteUrl] = useState<string>(lead.business.website || '');
  const [industry, setIndustry] = useState<string>(lead.business.category || '');
  const [location, setLocation] = useState<string>(initialLocation);
  const [businessType, setBusinessType] = useState<string>(lead.business.type || '');
  const [contactPerson, setContactPerson] = useState<string>(
    lead.assignedPerson || lead.assignedToName || '',
  );
  const [existingRequirements, setExistingRequirements] = useState<string>(
    lead.business.notes || '',
  );
  const [additionalNotes, setAdditionalNotes] = useState<string>(lead.notes?.[0]?.body || '');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isFormCollapsed, setIsFormCollapsed] = useState<boolean>(false);

  // Sync state when lead changes
  useEffect(() => {
    setBusinessName(lead.business.name || '');
    setWebsiteUrl(lead.business.website || '');
    setIndustry(lead.business.category || '');
    setLocation(initialLocation);
    setBusinessType(lead.business.type || '');
    setContactPerson(lead.assignedPerson || lead.assignedToName || '');
    setExistingRequirements(lead.business.notes || '');
    setAdditionalNotes(lead.notes?.[0]?.body || '');
    setValidationError(null);
  }, [lead]);

  // Fetch existing latest audit record for this lead
  const auditQuery = useQuery({
    queryKey: ['ai-audit', lead.id],
    queryFn: ({ signal }) => getLatestAiAudit(lead.id, signal),
    enabled: isOpen,
  });

  // Fetch existing latest strategy record for this lead
  const strategyQuery = useQuery({
    queryKey: ['ai-strategy', lead.id],
    queryFn: ({ signal }) => getLatestAiStrategy(lead.id, signal),
    enabled: isOpen,
  });

  const [viewMode, setViewMode] = useState<'audit' | 'strategy' | 'research'>('audit');
  const [activeAuditTab, setActiveAuditTab] = useState<
    'findings' | 'opportunities' | 'risks' | 'recommendations'
  >('findings');
  const [activeResearchTab, setActiveResearchTab] = useState<
    'overview' | 'pages' | 'offerings' | 'contact' | 'tech'
  >('overview');

  const auditMutation = useMutation({
    mutationFn: (input: StartAiAuditRequest) => startAiAudit(lead.id, input),
    onSuccess: (data: AiAuditRecord) => {
      void queryClient.invalidateQueries({ queryKey: ['ai-audit', lead.id] });
      void queryClient.invalidateQueries({ queryKey: ['saved-lead', lead.id] });
      setIsFormCollapsed(true);
      setViewMode('audit');
      if (data.websiteResearch.error) {
        toast.warning(
          'AI Audit Completed with Web Warning',
          data.websiteResearch.error.message || 'Target website had partial connectivity issues.',
        );
      } else {
        toast.success(
          'AI Business Audit Completed',
          `Scored digital health at ${data.auditResult?.findings?.overallScore ?? 'N/A'}/100.`,
        );
      }
    },
    onError: (err: any) => {
      toast.error('AI Audit Failed', err.message || 'Unable to execute AI business audit.');
    },
  });

  const strategyMutation = useMutation({
    mutationFn: (input?: StartAiStrategyRequest) => startAiStrategy(lead.id, input),
    onSuccess: (_data: AiStrategyRecord) => {
      void queryClient.invalidateQueries({ queryKey: ['ai-strategy', lead.id] });
      void queryClient.invalidateQueries({ queryKey: ['ai-audit', lead.id] });
      void queryClient.invalidateQueries({ queryKey: ['saved-lead', lead.id] });
      setIsFormCollapsed(true);
      setViewMode('strategy');
      toast.success(
        'Strategic Growth Roadmap Generated',
        'Executive blueprint and phased implementation plan synthesized successfully.',
      );
    },
    onError: (err: any) => {
      toast.error(
        'Strategy Generation Failed',
        err.message || 'Unable to synthesize strategic roadmap.',
      );
    },
  });

  const currentAudit = auditMutation.data || auditQuery.data;
  const currentStrategy = strategyMutation.data || strategyQuery.data;
  const research: WebsiteResearchResult | undefined = currentAudit?.websiteResearch;
  const auditResult: AiAuditAnalysisResult | undefined = currentAudit?.auditResult;
  const isPending = auditMutation.isPending;
  const isStrategyPending = strategyMutation.isPending;
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleExportPdf = async () => {
    if (!auditResult) {
      toast.error('Cannot generate report', 'Please run an AI Business Audit first.');
      return;
    }
    setIsExportingPdf(true);
    try {
      await exportAuditPdf({
        lead,
        auditRecord: currentAudit,
        auditResult,
        strategyRecord: currentStrategy,
        researchResult: research,
      });
      toast.success(
        'Executive Report Downloaded',
        'Marketing Audit & Strategic Growth Blueprint has been saved as PDF.',
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate PDF';
      toast.error('Export Failed', msg);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Auto-collapse form if audit or strategy already exists on open
  useEffect(() => {
    if (currentAudit?.auditResult || currentStrategy?.id) {
      setIsFormCollapsed(true);
    }
  }, [currentAudit?.id, currentStrategy?.id]);

  if (!isOpen) return null;

  const handleStartAudit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmedUrl = websiteUrl.trim();
    if (!businessName.trim()) {
      setValidationError('Business Name is required.');
      return;
    }

    const finalUrl = trimmedUrl ? normalizeUrl(trimmedUrl) : '';

    const payload: StartAiAuditRequest = {
      websiteUrl: finalUrl,
      businessInformation: {
        name: businessName.trim(),
        websiteUrl: finalUrl,
        industry: industry.trim(),
        location: location.trim(),
        businessType: businessType.trim(),
        contactPerson: contactPerson.trim(),
        existingRequirements: existingRequirements.trim(),
        additionalNotes: additionalNotes.trim(),
      },
    };

    auditMutation.mutate(payload);
  };

  const healthScore = auditResult?.findings?.overallScore ?? 0;
  const scoreInfo = getScoreBadge(healthScore);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative flex flex-col w-full max-w-4xl max-h-[94vh] rounded-2xl border border-white/10 bg-slate-900 shadow-2xl overflow-hidden my-auto text-slate-100">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-slate-900/95 px-5 py-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/20 via-sky-500/20 to-emerald-500/20 border border-indigo-500/30 text-sky-400 shadow-inner">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  AI Business Audit & Strategy
                </h2>
                {auditResult ? (
                  <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 border border-emerald-500/20 uppercase tracking-wider flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Audit Complete
                  </span>
                ) : (
                  <span className="rounded bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-400 border border-sky-500/20 uppercase tracking-wider">
                    Phase 2 · Diagnostic Engine
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Multi-vector business diagnostic, competitor signals & strategic opportunity roadmap
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {auditResult && (
              <Button
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                size="sm"
                variant="outline"
                className="border-sky-500/30 text-sky-300 hover:bg-sky-500/10 hover:text-white text-xs h-8 flex items-center gap-1.5"
              >
                {isExportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">Export PDF</span>
              </Button>
            )}
            <Button
              aria-label="Close modal"
              onClick={onClose}
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Lead Context Pill */}
          <div className="flex items-center justify-between flex-wrap gap-2 rounded-xl border border-white/10 bg-slate-800/50 p-3 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <Building2 className="h-4 w-4 text-sky-400 shrink-0" />
              <span className="font-semibold text-white">{lead.business.name}</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-300">{lead.business.category || 'General Business'}</span>
              {lead.business.website && (
                <>
                  <span className="text-slate-500">·</span>
                  <a
                    href={normalizeUrl(lead.business.website)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-sky-400 hover:text-sky-300 underline underline-offset-2"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>{lead.business.website.replace(/^https?:\/\//i, '')}</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-amber-400 border border-amber-400/20">
                Lead Score: {lead.business.leadScore}/100
              </span>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 border border-white/10">
                Stage: {lead.stage}
              </span>
            </div>
          </div>

          {/* Validation Error Banner */}
          {validationError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <div>
                <p className="font-semibold">Validation Error</p>
                <p className="text-rose-200/80">{validationError}</p>
              </div>
            </div>
          )}

          {/* Input Parameters Section (Collapsible when audit exists) */}
          <div className="rounded-xl border border-white/10 bg-slate-800/30 overflow-hidden">
            <div
              className="flex items-center justify-between px-4 py-3 bg-slate-800/60 cursor-pointer select-none hover:bg-slate-800/80 transition-colors"
              onClick={() => setIsFormCollapsed(!isFormCollapsed)}
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                  Business Parameters & Audit Scope
                </span>
                {auditResult && (
                  <span className="text-[11px] text-slate-400">
                    ({isFormCollapsed ? 'Click to modify parameters & re-run' : 'Click to minimize'})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {isFormCollapsed ? (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronUp className="h-4 w-4 text-slate-400" />
                )}
              </div>
            </div>

            {!isFormCollapsed && (
              <form onSubmit={handleStartAudit} className="p-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Business Name <span className="text-rose-400">*</span>
                    </label>
                    <Input
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Acme Corporation"
                      disabled={isPending}
                      className="border-white/10 bg-slate-800/80 text-white placeholder:text-slate-500 focus:border-sky-500"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-medium text-slate-300">
                        Target Website URL <span className="text-slate-400 font-normal">(Optional)</span>
                      </label>
                      <span className="text-[10px] text-sky-400 font-medium">
                        Generates Website Launch Plan if empty
                      </span>
                    </div>
                    <div className="relative">
                      <Globe className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <Input
                        value={websiteUrl}
                        onChange={(e) => setWebsiteUrl(e.target.value)}
                        placeholder="e.g. acme.com (or leave empty if no website)"
                        disabled={isPending}
                        className="pl-9 border-white/10 bg-slate-800/80 text-white placeholder:text-slate-500 focus:border-sky-500"
                      />
                      {websiteUrl.trim() && (
                        <a
                          href={normalizeUrl(websiteUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="absolute right-2.5 top-2.5 text-slate-400 hover:text-sky-400"
                          title="Preview URL"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Industry / Vertical
                    </label>
                    <Input
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      placeholder="e.g. Logistics & Supply Chain"
                      disabled={isPending}
                      className="border-white/10 bg-slate-800/80 text-white placeholder:text-slate-500 focus:border-sky-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Location / Region
                    </label>
                    <Input
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. San Francisco, CA"
                      disabled={isPending}
                      className="border-white/10 bg-slate-800/80 text-white placeholder:text-slate-500 focus:border-sky-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Business Model
                    </label>
                    <Input
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      placeholder="e.g. B2B SaaS, Agency, Direct Sales"
                      disabled={isPending}
                      className="border-white/10 bg-slate-800/80 text-white placeholder:text-slate-500 focus:border-sky-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Decision Maker / Contact
                    </label>
                    <Input
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                      placeholder="e.g. Sarah Connor (Head of Growth)"
                      disabled={isPending}
                      className="border-white/10 bg-slate-800/80 text-white placeholder:text-slate-500 focus:border-sky-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Existing Requirements / Pain Points
                    </label>
                    <textarea
                      rows={2}
                      value={existingRequirements}
                      onChange={(e) => setExistingRequirements(e.target.value)}
                      placeholder="e.g. Low website traffic, outdated UX, seeking automated lead capture..."
                      disabled={isPending}
                      className="w-full rounded-md border border-white/10 bg-slate-800/80 p-2.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Additional Strategic Context
                    </label>
                    <textarea
                      rows={2}
                      value={additionalNotes}
                      onChange={(e) => setAdditionalNotes(e.target.value)}
                      placeholder="e.g. Competitor is launching a major campaign next quarter..."
                      disabled={isPending}
                      className="w-full rounded-md border border-white/10 bg-slate-800/80 p-2.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <p className="text-[11px] text-slate-400">
                    Runs multi-page web crawler + AI diagnostic scoring engine.
                  </p>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="bg-gradient-to-r from-sky-500 via-indigo-600 to-emerald-600 hover:from-sky-400 hover:to-emerald-500 text-white shadow-lg shadow-sky-500/20 font-semibold px-5"
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Running AI Audit...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        {auditResult ? 'Re-run AI Audit' : 'Start AI Audit'}
                      </>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* Processing State Animated Card */}
          {isPending && (
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-5 space-y-4">
              <div className="flex items-center gap-3">
                <Loader2 className="h-5 w-5 text-sky-400 animate-spin shrink-0" />
                <div>
                  <h4 className="text-sm font-semibold text-white">
                    Executing Multi-Vector AI Business Audit
                  </h4>
                  <p className="text-xs text-slate-400">
                    Scanning site architecture, inspecting tech markers, and synthesizing
                    strategic findings...
                  </p>
                </div>
              </div>
              <div className="grid gap-2.5 text-xs text-slate-300 border-t border-sky-500/20 pt-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Phase 1: Validating target domain & SSRF network safety</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Phase 2: Crawling homepage & extracting subpages (About, Services, Products)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 text-sky-400 animate-spin shrink-0" />
                  <span className="font-semibold text-white">
                    Phase 3: AI Diagnostic Engine (SEO, UX, Market positioning & risk evaluation)
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  <div className="h-4 w-4 rounded-full border border-slate-600 shrink-0" />
                  <span>Phase 4: Synthesizing scored opportunities & prioritized action plan</span>
                </div>
              </div>
            </div>
          )}

          {/* Results Section (When Audit, Strategy or Research is Available) */}
          {(currentAudit || currentStrategy) && !isPending && (
            <div className="space-y-4">
              {/* View Mode Toggle: Audit Report vs. Growth Strategy vs. Raw Research */}
              <div className="flex items-center justify-between flex-wrap gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-800/80 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setViewMode('audit')}
                    className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      viewMode === 'audit'
                        ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>AI Audit Report</span>
                    {auditResult && (
                      <span className="rounded bg-white/20 px-1.5 py-0.2 text-[10px]">
                        {auditResult.findings.overallScore}/100
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('strategy')}
                    className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      viewMode === 'strategy'
                        ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Rocket className="h-3.5 w-3.5" />
                    <span>Growth Strategy</span>
                    {currentStrategy ? (
                      <span className="rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.2 text-[10px]">
                        Ready
                      </span>
                    ) : (
                      <span className="rounded bg-sky-500/10 text-sky-400 border border-sky-500/20 px-1.5 py-0.2 text-[10px]">
                        Day 4
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('research')}
                    className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      viewMode === 'research'
                        ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>Website Crawl Details</span>
                    {research && (
                      <span className="rounded bg-white/20 px-1.5 py-0.2 text-[10px]">
                        {research.pagesScanned}p
                      </span>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {auditResult && (
                    <Button
                      onClick={handleExportPdf}
                      disabled={isExportingPdf}
                      size="sm"
                      className="bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-semibold text-xs shadow-md shadow-indigo-500/20 px-3 py-1.5 h-8 flex items-center gap-1.5"
                    >
                      {isExportingPdf ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      <span>Download Report (PDF)</span>
                    </Button>
                  )}

                  {currentStrategy?.generatedAt ? (
                    <span className="hidden md:flex items-center gap-1 text-xs text-slate-400">
                      <Clock className="h-3.5 w-3.5 text-slate-500" />
                      Strategy synced {new Date(currentStrategy.generatedAt).toLocaleTimeString()}
                    </span>
                  ) : currentAudit?.updatedAt ? (
                    <span className="hidden md:flex items-center gap-1 text-xs text-slate-400">
                      <Clock className="h-3.5 w-3.5 text-slate-500" />
                      Audited {new Date(currentAudit.updatedAt).toLocaleTimeString()}
                    </span>
                  ) : null}
                </div>
              </div>

              {/* ========================================================================= */}
              {/* VIEW 1: AI AUDIT REPORT */}
              {/* ========================================================================= */}
              {viewMode === 'audit' && auditResult && (
                <div className="space-y-5">
                  {/* Health Scorecard Banner */}
                  <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-800/80 to-slate-900 p-5 shadow-xl space-y-4">
                    <div className="grid gap-4 sm:grid-cols-12 items-center">
                      {/* Overall Health Score Wheel/Dial */}
                      <div className="sm:col-span-4 flex items-center gap-4 border-b sm:border-b-0 sm:border-r border-white/10 pb-4 sm:pb-0 sm:pr-4">
                        <div
                          className={`flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border ${scoreInfo.borderColor} ${scoreInfo.bgColor} shadow-lg`}
                        >
                          <span className={`text-2xl font-black tracking-tight ${scoreInfo.color}`}>
                            {healthScore}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            / 100
                          </span>
                        </div>
                        <div className="space-y-1">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase border ${scoreInfo.borderColor} ${scoreInfo.bgColor} ${scoreInfo.color}`}
                          >
                            {scoreInfo.label}
                          </span>
                          <p className="text-[11px] text-slate-400">Overall Digital Health</p>
                          {(!currentAudit?.businessInformation?.websiteUrl || research?.error?.code === 'NO_WEBSITE_FOUND' || !research?.isReachable) && (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 border border-amber-500/20 uppercase tracking-wider">
                              <Globe className="h-2.5 w-2.5" />
                              Website Launch Required
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Sub-Score Progress Bars */}
                      <div className="sm:col-span-8 grid gap-2.5">
                        {/* SEO Score */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-300 flex items-center gap-1.5">
                              <Target className="h-3.5 w-3.5 text-sky-400" />
                              Search Visibility & SEO
                            </span>
                            <span className="font-mono font-bold text-white">
                              {auditResult.findings.seoScore}%
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden border border-white/5">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all duration-500"
                              style={{ width: `${auditResult.findings.seoScore}%` }}
                            />
                          </div>
                        </div>

                        {/* UI/UX Score */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-300 flex items-center gap-1.5">
                              <Zap className="h-3.5 w-3.5 text-amber-400" />
                              UI/UX & Technical Modernity
                            </span>
                            <span className="font-mono font-bold text-white">
                              {auditResult.findings.uiUxScore}%
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden border border-white/5">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-500"
                              style={{ width: `${auditResult.findings.uiUxScore}%` }}
                            />
                          </div>
                        </div>

                        {/* Content Score */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-300 flex items-center gap-1.5">
                              <Layers className="h-3.5 w-3.5 text-emerald-400" />
                              Value Proposition & Content Clarity
                            </span>
                            <span className="font-mono font-bold text-white">
                              {auditResult.findings.contentScore}%
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden border border-white/5">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                              style={{ width: `${auditResult.findings.contentScore}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Executive Summary Quote Callout */}
                    {auditResult.executiveSummary && (
                      <div className="rounded-xl border border-sky-500/20 bg-sky-950/30 p-3.5 text-xs space-y-1 text-slate-200">
                        <div className="flex items-center gap-2 text-sky-400 font-bold uppercase tracking-wider text-[10px]">
                          <Lightbulb className="h-3.5 w-3.5" />
                          Executive Assessment
                        </div>
                        <p className="leading-relaxed text-slate-300 italic">
                          "{auditResult.executiveSummary}"
                        </p>
                      </div>
                    )}

                    {/* Growth & Optimization Vectors Comparative Chart */}
                    <AuditGrowthVectorChart
                      overallScore={healthScore}
                      findings={auditResult.findings}
                      businessName={lead.business.name}
                      hasWebsite={Boolean(
                        currentAudit?.businessInformation?.websiteUrl &&
                          research?.error?.code !== 'NO_WEBSITE_FOUND' &&
                          research?.isReachable,
                      )}
                    />
                  </div>

                  {/* Audit Diagnostic Sub-Tabs */}
                  <div className="flex items-center gap-1 border-b border-white/10 pb-2 overflow-x-auto text-xs">
                    <button
                      type="button"
                      onClick={() => setActiveAuditTab('findings')}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
                        activeAuditTab === 'findings'
                          ? 'bg-sky-500/20 text-sky-300 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      Findings & Strengths
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveAuditTab('opportunities')}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
                        activeAuditTab === 'opportunities'
                          ? 'bg-sky-500/20 text-sky-300 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <TrendingUp className="h-3.5 w-3.5" />
                      Opportunities ({auditResult.opportunities.length})
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveAuditTab('risks')}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
                        activeAuditTab === 'risks'
                          ? 'bg-sky-500/20 text-sky-300 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Risks & Mitigations ({auditResult.risks.length})
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveAuditTab('recommendations')}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
                        activeAuditTab === 'recommendations'
                          ? 'bg-sky-500/20 text-sky-300 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Zap className="h-3.5 w-3.5" />
                      Prioritized Roadmap ({auditResult.recommendations.length})
                    </button>
                  </div>

                  {/* Diagnostic Tab 1: Findings (Strengths vs Weaknesses) */}
                  {activeAuditTab === 'findings' && (
                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2 text-xs">
                        {/* Strengths Card */}
                        <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/10 p-4 space-y-3">
                          <div className="flex items-center gap-2 text-emerald-400 font-bold uppercase tracking-wider text-[11px]">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Observed Strengths & Advantages</span>
                          </div>
                          {auditResult.findings.strengths.length > 0 ? (
                            <ul className="space-y-2">
                              {auditResult.findings.strengths.map((st, idx) => (
                                <li key={idx} className="flex items-start gap-2 text-slate-200">
                                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                                  <span className="leading-relaxed">{st}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-slate-400 italic">No notable strengths recorded.</p>
                          )}
                        </div>

                        {/* Weaknesses Card */}
                        <div className="rounded-xl border border-rose-500/20 bg-rose-950/10 p-4 space-y-3">
                          <div className="flex items-center gap-2 text-rose-400 font-bold uppercase tracking-wider text-[11px]">
                            <AlertCircle className="h-4 w-4" />
                            <span>Vulnerabilities & Friction Points</span>
                          </div>
                          {auditResult.findings.weaknesses.length > 0 ? (
                            <ul className="space-y-2">
                              {auditResult.findings.weaknesses.map((wk, idx) => (
                                <li key={idx} className="flex items-start gap-2 text-slate-200">
                                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-rose-400 shrink-0" />
                                  <span className="leading-relaxed">{wk}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-slate-400 italic">No notable weaknesses recorded.</p>
                          )}
                        </div>
                      </div>

                      {/* Observations by Category */}
                      <div className="rounded-xl border border-white/10 bg-slate-800/30 p-4 space-y-4 text-xs">
                        <h4 className="font-bold uppercase tracking-wider text-slate-300 text-[11px]">
                          Diagnostic Vector Breakdown
                        </h4>

                        {/* SEO Observations */}
                        {auditResult.findings.seoObservations.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="font-semibold text-sky-400 flex items-center gap-1.5">
                              <Target className="h-3.5 w-3.5" />
                              Search Engine & Indexing Factors
                            </span>
                            <ul className="space-y-1 pl-4 list-disc text-slate-300">
                              {auditResult.findings.seoObservations.map((obs, idx) => (
                                <li key={idx} className="leading-relaxed">
                                  {obs}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* UI/UX Observations */}
                        {auditResult.findings.uiUxObservations.length > 0 && (
                          <div className="space-y-1.5 border-t border-white/5 pt-3">
                            <span className="font-semibold text-amber-400 flex items-center gap-1.5">
                              <Zap className="h-3.5 w-3.5" />
                              User Journey & Interface Experience
                            </span>
                            <ul className="space-y-1 pl-4 list-disc text-slate-300">
                              {auditResult.findings.uiUxObservations.map((obs, idx) => (
                                <li key={idx} className="leading-relaxed">
                                  {obs}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Content Observations */}
                        {auditResult.findings.contentObservations.length > 0 && (
                          <div className="space-y-1.5 border-t border-white/5 pt-3">
                            <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                              <Layers className="h-3.5 w-3.5" />
                              Messaging, Differentiation & Service Clarity
                            </span>
                            <ul className="space-y-1 pl-4 list-disc text-slate-300">
                              {auditResult.findings.contentObservations.map((obs, idx) => (
                                <li key={idx} className="leading-relaxed">
                                  {obs}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Diagnostic Tab 2: Opportunities */}
                  {activeAuditTab === 'opportunities' && (
                    <div className="space-y-4">
                      {auditResult.opportunities.length > 0 && (
                        <AuditOpportunityDistributionChart
                          opportunities={auditResult.opportunities}
                        />
                      )}
                      {auditResult.opportunities.length > 0 ? (
                        auditResult.opportunities.map((opp: AiAuditOpportunity, idx: number) => {
                          const isHigh = opp.impact === 'HIGH';
                          const isMedium = opp.impact === 'MEDIUM';
                          return (
                            <div
                              key={idx}
                              className="rounded-xl border border-white/10 bg-slate-800/40 p-4 space-y-2 hover:border-sky-500/30 transition-colors"
                            >
                              <div className="flex items-start justify-between gap-3 flex-wrap">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 className="font-bold text-white text-sm">{opp.title}</h4>
                                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-mono text-slate-300 border border-white/10">
                                    {opp.category}
                                  </span>
                                </div>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                                    isHigh
                                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                      : isMedium
                                        ? 'bg-sky-500/10 text-sky-400 border-sky-500/30'
                                        : 'bg-slate-700/40 text-slate-300 border-slate-600/30'
                                  }`}
                                >
                                  {opp.impact} IMPACT
                                </span>
                              </div>
                              <p className="text-xs text-slate-300 leading-relaxed">
                                {opp.description}
                              </p>
                            </div>
                          );
                        })
                      ) : (
                        <div className="rounded-xl border border-white/10 bg-slate-800/20 p-8 text-center text-xs text-slate-400">
                          No distinct opportunities cataloged.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Diagnostic Tab 3: Risks & Mitigations */}
                  {activeAuditTab === 'risks' && (
                    <div className="space-y-4">
                      {auditResult.risks.length > 0 && (
                        <AuditRiskSeverityChart risks={auditResult.risks} />
                      )}
                      {auditResult.risks.length > 0 ? (
                        auditResult.risks.map((r: AiAuditRisk, idx: number) => {
                          const isHigh = r.severity === 'HIGH';
                          const isMedium = r.severity === 'MEDIUM';
                          return (
                            <div
                              key={idx}
                              className="rounded-xl border border-white/10 bg-slate-800/40 p-4 space-y-3"
                            >
                              <div className="flex items-start justify-between gap-3 flex-wrap">
                                <div className="flex items-center gap-2">
                                  <AlertTriangle
                                    className={`h-4 w-4 shrink-0 ${
                                      isHigh
                                        ? 'text-rose-400'
                                        : isMedium
                                          ? 'text-amber-400'
                                          : 'text-slate-400'
                                    }`}
                                  />
                                  <h4 className="font-bold text-white text-sm">{r.title}</h4>
                                </div>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                                    isHigh
                                      ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                                      : isMedium
                                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                                        : 'bg-slate-700/40 text-slate-300 border-slate-600/30'
                                  }`}
                                >
                                  {r.severity} SEVERITY
                                </span>
                              </div>

                              <div className="rounded-lg border border-emerald-500/20 bg-emerald-950/20 p-3 text-xs space-y-1">
                                <span className="font-bold text-emerald-400 flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  Actionable Mitigation
                                </span>
                                <p className="text-slate-200 leading-relaxed">{r.mitigation}</p>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="rounded-xl border border-white/10 bg-slate-800/20 p-8 text-center text-xs text-slate-400">
                          No significant operational risks detected.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Diagnostic Tab 4: Prioritized Recommendations / Action Plan */}
                  {activeAuditTab === 'recommendations' && (
                    <div className="space-y-6">
                      {auditResult.recommendations.length > 0 && (
                        <AuditRoadmapVelocityChart
                          recommendations={auditResult.recommendations}
                        />
                      )}

                      {/* Executive Phased Improvement Roadmap Visual Graph */}
                      <ExecutivePhasedRoadmapGraph
                        roadmapPhases={currentStrategy?.implementationRoadmap}
                        currentOverallScore={healthScore}
                        businessName={lead.business.name}
                      />

                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold uppercase tracking-wider text-slate-300 text-[11px] flex items-center gap-1.5">
                            <Zap className="h-3.5 w-3.5 text-sky-400" />
                            Detailed Action Items & Expected ROI Impact
                          </h4>
                          <span className="text-[11px] text-slate-400">
                            Ranked by priority order
                          </span>
                        </div>
                      {auditResult.recommendations.length > 0 ? (
                        auditResult.recommendations
                          .slice()
                          .sort((a, b) => a.priority - b.priority)
                          .map((rec: AiAuditRecommendation, idx: number) => {
                            const isImmediate = rec.timeframe === 'IMMEDIATE';
                            const isShort = rec.timeframe === 'SHORT_TERM';
                            return (
                              <div
                                key={idx}
                                className="rounded-xl border border-white/10 bg-slate-800/40 p-4 space-y-3"
                              >
                                <div className="flex items-start justify-between gap-3 flex-wrap">
                                  <div className="flex items-center gap-2.5">
                                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-bold text-xs">
                                      {rec.priority}
                                    </div>
                                    <h4 className="font-bold text-white text-sm">{rec.action}</h4>
                                  </div>
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                                      isImmediate
                                        ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                                        : isShort
                                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                                          : 'bg-sky-500/10 text-sky-400 border-sky-500/30'
                                    }`}
                                  >
                                    {isImmediate
                                      ? 'Immediate (0-14d)'
                                      : isShort
                                        ? 'Short Term (1-2m)'
                                        : 'Long Term (3-6m)'}
                                  </span>
                                </div>

                                <div className="rounded-lg border border-white/5 bg-slate-900/60 p-3 text-xs space-y-1">
                                  <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px] flex items-center gap-1">
                                    <ArrowUpRight className="h-3 w-3 text-sky-400" />
                                    Expected Business Outcome
                                  </span>
                                  <p className="text-slate-200 leading-relaxed">
                                    {rec.expectedOutcome}
                                  </p>
                                </div>
                              </div>
                            );
                          })
                      ) : (
                        <div className="rounded-xl border border-white/10 bg-slate-800/20 p-8 text-center text-xs text-slate-400">
                          No recommendations available.
                        </div>
                      )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ========================================================================= */}
              {/* VIEW 2: AI GROWTH STRATEGY & ROADMAP (Day 4) */}
              {/* ========================================================================= */}
              {viewMode === 'strategy' && (
                <div className="space-y-5">
                  {/* If Strategy Mutation is pending */}
                  {isStrategyPending && (
                    <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-5 space-y-4">
                      <div className="flex items-center gap-3">
                        <Loader2 className="h-5 w-5 text-indigo-400 animate-spin shrink-0" />
                        <div>
                          <h4 className="text-sm font-semibold text-white">
                            Synthesizing Executive Strategic Growth Roadmap
                          </h4>
                          <p className="text-xs text-slate-400">
                            Aligning multi-page website intelligence, buyer intent, and commercial solutions...
                          </p>
                        </div>
                      </div>
                      <div className="grid gap-2 text-xs text-slate-300 border-t border-indigo-500/20 pt-3">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                          <span>Step 1: Ingesting audit diagnostics & competitive differentiators</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 text-indigo-400 animate-spin shrink-0" />
                          <span className="font-semibold text-white">
                            Step 2: Synthesizing core pillars, market positioning & acquisition channels
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-400">
                          <div className="h-4 w-4 rounded-full border border-slate-600 shrink-0" />
                          <span>Step 3: Engineering solution packages with estimated ROI & complexity</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-400">
                          <div className="h-4 w-4 rounded-full border border-slate-600 shrink-0" />
                          <span>Step 4: Sequencing 12-week phased implementation roadmap</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Empty state if no strategy generated yet */}
                  {!currentStrategy && !isStrategyPending && (
                    <div className="rounded-2xl border border-white/10 bg-slate-800/40 p-8 text-center space-y-4">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/20 to-sky-500/20 border border-indigo-500/30 text-indigo-400">
                        <Rocket className="h-7 w-7" />
                      </div>
                      <div className="max-w-md mx-auto space-y-1">
                        <h3 className="text-base font-bold text-white">
                          Strategic Growth Blueprint Ready to Generate
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          Transform multi-page web diagnostics and business signals into an executive-grade growth plan, high-ROI solution packages, and a 12-week phased implementation timeline.
                        </p>
                      </div>
                      <Button
                        onClick={() => strategyMutation.mutate({})}
                        disabled={isStrategyPending || isPending}
                        className="bg-gradient-to-r from-indigo-500 via-sky-600 to-emerald-600 hover:from-indigo-400 hover:to-emerald-500 text-white font-semibold shadow-lg shadow-indigo-500/20 px-6"
                      >
                        <Sparkles className="mr-2 h-4 w-4" />
                        Generate Growth Strategy & Roadmap
                      </Button>
                    </div>
                  )}

                  {/* Strategy Content */}
                  {currentStrategy && !isStrategyPending && (
                    <div className="space-y-5">
                      {/* Action / Re-generate Header Banner */}
                      <div className="flex items-center justify-between flex-wrap gap-3 rounded-2xl border border-indigo-500/20 bg-gradient-to-r from-indigo-950/40 via-slate-900 to-slate-900 p-4 shadow-lg">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="rounded bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-bold text-indigo-400 border border-indigo-500/20 uppercase tracking-wider flex items-center gap-1">
                              <Rocket className="h-3.5 w-3.5" />
                              Day 4 Strategic Blueprint
                            </span>
                            {(!currentAudit?.businessInformation?.websiteUrl || research?.error?.code === 'NO_WEBSITE_FOUND' || !research?.isReachable) && (
                              <span className="rounded bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 border border-amber-500/20 uppercase tracking-wider flex items-center gap-1">
                                <Globe className="h-3.5 w-3.5" />
                                Online Presence Required
                              </span>
                            )}
                            <span className="text-xs text-slate-400">
                              Generated {new Date(currentStrategy.generatedAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300">
                            Executive positioning, high-impact market opportunities & phased 12-week execution roadmap
                          </p>
                        </div>

                        <Button
                          onClick={() => strategyMutation.mutate({})}
                          disabled={isStrategyPending}
                          size="sm"
                          variant="outline"
                          className="border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/10 hover:text-white"
                        >
                          <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                          Re-generate Strategy
                        </Button>
                      </div>

                      {/* Strategic Overview & Positioning Banner */}
                      <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-800/80 to-slate-900 p-5 shadow-xl space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-indigo-400 font-bold uppercase tracking-wider text-[11px]">
                            <Compass className="h-4 w-4" />
                            <span>Executive Strategic Assessment</span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-normal">
                            {currentStrategy.businessOverview}
                          </p>
                        </div>

                        {/* Market Positioning Statement Box */}
                        {currentStrategy.digitalStrategy?.positioningStatement && (
                          <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/30 p-4 space-y-1.5 text-xs">
                            <span className="font-bold text-indigo-300 flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
                              <Target className="h-3.5 w-3.5" />
                              Target Market Positioning Statement
                            </span>
                            <p className="text-sm font-semibold text-white italic leading-relaxed">
                              "{currentStrategy.digitalStrategy.positioningStatement}"
                            </p>
                          </div>
                        )}

                        {/* Target Audience & Acquisition Channels Grid */}
                        <div className="grid gap-4 sm:grid-cols-2 text-xs border-t border-white/10 pt-4">
                          {/* Target Audience */}
                          <div className="space-y-1.5">
                            <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px] flex items-center gap-1">
                              <Building2 className="h-3.5 w-3.5 text-sky-400" />
                              Ideal Client Profile & Procurement Targets
                            </span>
                            <p className="text-slate-200 leading-relaxed font-medium">
                              {currentStrategy.digitalStrategy?.targetAudience || 'Enterprise Decision Makers'}
                            </p>
                          </div>

                          {/* Acquisition Channels */}
                          <div className="space-y-1.5">
                            <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px] flex items-center gap-1">
                              <Share2 className="h-3.5 w-3.5 text-emerald-400" />
                              Primary Acquisition & Distribution Channels
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {(currentStrategy.digitalStrategy?.channelsToLeverage || []).map((ch, idx) => (
                                <span
                                  key={idx}
                                  className="rounded-md bg-slate-800 border border-white/10 px-2 py-0.5 text-[11px] text-sky-300"
                                >
                                  {ch}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Strategic Pillars Cards */}
                      {currentStrategy.digitalStrategy?.corePillars && currentStrategy.digitalStrategy.corePillars.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="font-bold uppercase tracking-wider text-slate-300 text-[11px] flex items-center gap-1.5">
                            <Layers className="h-3.5 w-3.5 text-indigo-400" />
                            Core Growth Pillars
                          </h4>
                          <div className="grid gap-3 sm:grid-cols-3">
                            {currentStrategy.digitalStrategy.corePillars.map((pillar, idx) => (
                              <div
                                key={idx}
                                className="rounded-xl border border-white/10 bg-slate-800/40 p-3.5 space-y-1 hover:border-indigo-500/30 transition-colors"
                              >
                                <div className="flex items-center gap-2">
                                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-400 font-bold text-[10px]">
                                    {idx + 1}
                                  </div>
                                  <span className="text-xs font-semibold text-white leading-snug">
                                    {pillar}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* High-Impact Market Opportunities & Solution ROI Visual Matrix */}
                      <StrategyOpportunityRoiCharts
                        opportunities={currentStrategy.businessOpportunities || []}
                        solutions={currentStrategy.recommendedSolutions || []}
                      />

                      {/* Phased Implementation Roadmap Visual Timeline Graph */}
                      <ExecutivePhasedRoadmapGraph
                        roadmapPhases={currentStrategy.implementationRoadmap}
                        currentOverallScore={currentAudit?.auditResult?.findings?.overallScore ?? healthScore ?? 45}
                        businessName={lead.business.name}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* ========================================================================= */}
              {/* VIEW 3: RAW WEBSITE CRAWL RESEARCH (Retained from Day 2) */}
              {/* ========================================================================= */}
              {(viewMode === 'research' || (!auditResult && !currentStrategy && viewMode !== 'strategy')) && research && (
                <div className="rounded-xl border border-white/10 bg-slate-800/40 p-4 space-y-4">
                  {/* Research Header Banner */}
                  <div className="flex items-center justify-between flex-wrap gap-2 border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2">
                      {research.isReachable ? (
                        <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Crawled Successfully
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 rounded-full bg-rose-500/10 border border-rose-500/20 px-2.5 py-0.5 text-xs font-semibold text-rose-400">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Crawl Warning
                        </span>
                      )}
                      <span className="text-xs text-slate-400">
                        HTTP {research.statusCode || '---'} · {research.responseTimeMs}ms
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      {research.technicalObservations?.sslValid && (
                        <span className="flex items-center gap-1 text-emerald-400">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          SSL Verified
                        </span>
                      )}
                      <span>{research.pagesScanned} Page(s) Scanned</span>
                    </div>
                  </div>

                  {/* Error or No Website Callout */}
                  {research.error?.code === 'NO_WEBSITE_FOUND' ? (
                    <div className="rounded-xl border border-sky-500/30 bg-gradient-to-r from-sky-500/10 via-indigo-500/10 to-slate-900/60 p-4 text-xs space-y-2">
                      <div className="flex items-center gap-2 text-sky-400 font-bold uppercase tracking-wider text-[11px]">
                        <Globe className="h-4 w-4" />
                        <span>No Active Website Registered for this Business</span>
                      </div>
                      <p className="text-slate-300 leading-relaxed">
                        LeadSphere identified that this lead currently has no registered website or public web URL. The AI Business Audit and Strategic Growth Blueprint have prioritized establishing an online web presence, domain registration, and modern website launch as the essential first step for customer acquisition.
                      </p>
                    </div>
                  ) : research.error ? (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                      <p className="font-semibold">{research.error.code}</p>
                      <p>{research.error.message}</p>
                    </div>
                  ) : null}

                  {/* Research Tabs */}
                  <div className="flex items-center gap-1 border-b border-white/10 pb-2 overflow-x-auto text-xs">
                    <button
                      type="button"
                      onClick={() => setActiveResearchTab('overview')}
                      className={`rounded px-3 py-1 font-medium transition-colors ${
                        activeResearchTab === 'overview'
                          ? 'bg-sky-500/20 text-sky-300 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Overview & Value Prop
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveResearchTab('pages')}
                      className={`rounded px-3 py-1 font-medium transition-colors ${
                        activeResearchTab === 'pages'
                          ? 'bg-sky-500/20 text-sky-300 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Pages Scanned ({research.pages.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveResearchTab('offerings')}
                      className={`rounded px-3 py-1 font-medium transition-colors ${
                        activeResearchTab === 'offerings'
                          ? 'bg-sky-500/20 text-sky-300 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Offerings ({research.services.length + research.products.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveResearchTab('contact')}
                      className={`rounded px-3 py-1 font-medium transition-colors ${
                        activeResearchTab === 'contact'
                          ? 'bg-sky-500/20 text-sky-300 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Contact Signals
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveResearchTab('tech')}
                      className={`rounded px-3 py-1 font-medium transition-colors ${
                        activeResearchTab === 'tech'
                          ? 'bg-sky-500/20 text-sky-300 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Tech Stack ({research.detectedTech.length})
                    </button>
                  </div>

                  {/* Tab 1: Overview */}
                  {activeResearchTab === 'overview' && (
                    <div className="space-y-3 text-xs">
                      {research.headline && (
                        <div>
                          <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">
                            Headline / Value Proposition
                          </span>
                          <p className="mt-1 text-sm font-bold text-white">{research.headline}</p>
                        </div>
                      )}

                      {research.metaDescription && (
                        <div>
                          <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">
                            Meta Description
                          </span>
                          <p className="mt-1 text-slate-300 leading-relaxed">
                            {research.metaDescription}
                          </p>
                        </div>
                      )}

                      {research.extractedHighlights.length > 0 && (
                        <div>
                          <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">
                            Copy Highlights
                          </span>
                          <ul className="mt-1 space-y-1 list-disc list-inside text-slate-300">
                            {research.extractedHighlights.map((hl, idx) => (
                              <li key={idx} className="leading-relaxed">
                                {hl}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 2: Pages Scanned */}
                  {activeResearchTab === 'pages' && (
                    <div className="space-y-2 text-xs">
                      {research.pages.map((p, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-white/5 bg-slate-900/60 p-2.5 space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-mono text-sky-400 uppercase">
                                {p.pageType}
                              </span>
                              <span className="font-semibold text-white truncate max-w-[280px] sm:max-w-md">
                                {p.title || p.url}
                              </span>
                            </div>
                            <span className="font-mono text-emerald-400 text-[11px]">
                              HTTP {p.statusCode}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono text-slate-400 truncate">{p.url}</p>
                          {p.contentSnippet && (
                            <p className="text-slate-400 text-[11px] line-clamp-2">
                              {p.contentSnippet}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Tab 3: Offerings */}
                  {activeResearchTab === 'offerings' && (
                    <div className="space-y-3 text-xs">
                      <div>
                        <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">
                          Services Offered
                        </span>
                        {research.services.length > 0 ? (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {research.services.map((srv, idx) => (
                              <span
                                key={idx}
                                className="rounded-md bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 text-indigo-300"
                              >
                                {srv}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-1 text-slate-500 italic">No distinct services detected.</p>
                        )}
                      </div>

                      <div>
                        <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">
                          Products Offered
                        </span>
                        {research.products.length > 0 ? (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {research.products.map((prd, idx) => (
                              <span
                                key={idx}
                                className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-emerald-300"
                              >
                                {prd}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-1 text-slate-500 italic">No distinct products detected.</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Tab 4: Contact */}
                  {activeResearchTab === 'contact' && (
                    <div className="space-y-3 text-xs">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px] flex items-center gap-1">
                            <Mail className="h-3 w-3" /> Discovered Emails
                          </span>
                          {research.contactInfo.emails.length > 0 ? (
                            <ul className="mt-1 space-y-1 text-slate-200">
                              {research.contactInfo.emails.map((e, idx) => (
                                <li key={idx} className="font-mono text-[11px]">
                                  {e}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-1 text-slate-500 italic">None detected</p>
                          )}
                        </div>

                        <div>
                          <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px] flex items-center gap-1">
                            <Phone className="h-3 w-3" /> Discovered Phones
                          </span>
                          {research.contactInfo.phones.length > 0 ? (
                            <ul className="mt-1 space-y-1 text-slate-200">
                              {research.contactInfo.phones.map((p, idx) => (
                                <li key={idx} className="font-mono text-[11px]">
                                  {p}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-1 text-slate-500 italic">None detected</p>
                          )}
                        </div>
                      </div>

                      {research.contactInfo.socialLinks.length > 0 && (
                        <div>
                          <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px] flex items-center gap-1">
                            <Share2 className="h-3 w-3" /> Social Profiles
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-2">
                            {research.contactInfo.socialLinks.map((s, idx) => (
                              <a
                                key={idx}
                                href={s.url}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[11px] text-sky-400 hover:text-sky-300 border border-white/10"
                              >
                                <span>{s.platform}</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 5: Tech Stack */}
                  {activeResearchTab === 'tech' && (
                    <div className="space-y-3 text-xs">
                      {research.technicalObservations?.cms && (
                        <div>
                          <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">
                            CMS / Web Platform
                          </span>
                          <p className="mt-1 font-semibold text-white">
                            {research.technicalObservations.cms}
                          </p>
                        </div>
                      )}

                      <div>
                        <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">
                          Detected Technologies & Libraries
                        </span>
                        {research.detectedTech.length > 0 ? (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {research.detectedTech.map((t, idx) => (
                              <span
                                key={idx}
                                className="rounded-md bg-slate-800 border border-white/10 px-2 py-0.5 text-sky-300 font-mono text-[11px]"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-1 text-slate-500 italic">Standard HTML / CSS</p>
                        )}
                      </div>

                      {research.technicalObservations?.serverHeader && (
                        <div>
                          <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">
                            Server / Hosting Signal
                          </span>
                          <p className="mt-1 font-mono text-[11px] text-slate-300">
                            {research.technicalObservations.serverHeader}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-slate-900/95 px-5 py-3 backdrop-blur">
          <p className="text-[11px] text-slate-400">
            {currentAudit
              ? `Last analyzed: ${new Date(currentAudit.createdAt).toLocaleString()} · LeadSphere Intelligence Engine`
              : 'Ready to perform AI audit'}
          </p>
          <Button onClick={onClose} variant="outline" size="sm">
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
