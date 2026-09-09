import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Timer, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FieldVisit } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { SelectDropdown } from '../../components/ui/select-dropdown';
import { toast } from '../../components/ui/toast';
import { checkoutVisit } from '../../lib/api';

interface CheckoutModalProps {
  visit: FieldVisit;
  onClose: () => void;
  onSuccess?: (updated: FieldVisit) => void;
}

const outcomeOptions = [
  { value: 'Interested', label: 'Interested - High Potential' },
  { value: 'Deal Closed / Won', label: 'Deal Closed / Won' },
  { value: 'Follow-up Required', label: 'Follow-up Required' },
  { value: 'Quote Requested', label: 'Quote / Pricing Requested' },
  { value: 'Demo Scheduled', label: 'Demo / Trial Scheduled' },
  { value: 'Requirements Captured', label: 'Requirements Captured' },
  { value: 'Not Interested', label: 'Not Interested / Lost' },
  { value: 'Other', label: 'Other' },
];

const actionTypeOptions = [
  { value: 'PRICE_QUOTATION', label: '💰 Price Quotation / Proposal' },
  { value: 'FOLLOW_UP_CALL', label: '📞 Follow-up Phone Call' },
  { value: 'MEETING_REVISIT', label: '🤝 Second Meeting / Re-visit' },
  { value: 'DEMO_PRESENTATION', label: '💻 Demo / Product Presentation' },
  { value: 'AUDIT_INSPECTION', label: '🔍 Site Audit / Inspection' },
  { value: 'STRATEGY_MEETING', label: '📋 Contract / Strategy Meeting' },
  { value: 'EMAIL', label: '✉️ Send Formal Email / Docs' },
  { value: 'OTHER', label: '📌 Other Action Plan' },
];

const priorityOptions = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'URGENT', label: 'Urgent 🔥' },
];

export function CheckoutModal({ visit, onClose, onSuccess }: CheckoutModalProps) {
  const queryClient = useQueryClient();

  const [summary, setSummary] = useState<string>(visit.summary || '');
  const [clientFeedback, setClientFeedback] = useState<string>(visit.clientFeedback || '');
  const [outcome, setOutcome] = useState<string>(visit.outcome || 'Interested');
  const [actionType, setActionType] = useState<string>(
    visit.nextActionType ||
      (visit.outcome === 'Quote Requested' ? 'PRICE_QUOTATION' : 'FOLLOW_UP_CALL'),
  );
  const [nextAction, setNextAction] = useState<string>(visit.nextAction || '');
  const [followUpDate, setFollowUpDate] = useState<string>(
    visit.followUpDate ||
      (visit.nextActionDueAt ? new Date(visit.nextActionDueAt).toISOString().slice(0, 10) : ''),
  );
  const [actionPriority, setActionPriority] = useState<string>(visit.nextActionPriority || 'MEDIUM');
  const [actionNotes, setActionNotes] = useState<string>('');

  const now = useMemo(() => new Date(), []);
  const checkInDate = useMemo(() => {
    return visit.checkInTime ? new Date(visit.checkInTime) : new Date(visit.createdAt);
  }, [visit.checkInTime, visit.createdAt]);

  const durationMinutes = useMemo(() => {
    const diffMs = now.getTime() - checkInDate.getTime();
    return Math.max(1, Math.round(diffMs / 60000));
  }, [now, checkInDate]);

  const formattedDuration = useMemo(() => {
    if (durationMinutes < 60) return `${durationMinutes} mins`;
    const hrs = Math.floor(durationMinutes / 60);
    const mins = durationMinutes % 60;
    return `${hrs}h ${mins > 0 ? `${mins}m` : ''}`;
  }, [durationMinutes]);

  const checkoutMutation = useMutation({
    mutationFn: () =>
      checkoutVisit(visit.id, {
        summary: summary.trim(),
        clientFeedback: clientFeedback.trim() || undefined,
        outcome,
        nextAction: nextAction.trim() || undefined,
        followUpDate: followUpDate || undefined,
        actionType: (actionType as any) || undefined,
        actionTitle: nextAction.trim() || undefined,
        actionPriority: (actionPriority as any) || undefined,
        actionNotes: actionNotes.trim() || undefined,
      }),
    onSuccess: (updated) => {
      toast.success('Visit Completed', `Successfully completed with duration ${updated.durationMinutes ?? durationMinutes} mins.`);
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit', visit.id] });
      void queryClient.invalidateQueries({ queryKey: ['lead-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
      onSuccess?.(updated);
      onClose();
    },
    onError: (err) => {
      toast.error('Completion Failed', err instanceof Error ? err.message : 'Could not complete visit.');
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-md sm:max-w-lg rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[85dvh] sm:max-h-[80vh] my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 shrink-0 bg-slate-900/95 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Complete Visit</h2>
              <p className="text-[11px] text-slate-400">
                {visit.visitId || 'Visit'} • {visit.leadName || 'Client'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Duration Banner */}
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-center">
            <div>
              <p className="text-[10px] uppercase font-semibold text-slate-500">Started</p>
              <p className="mt-0.5 text-xs font-semibold text-slate-200">
                {checkInDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-semibold text-slate-500">Completed</p>
              <p className="mt-0.5 text-xs font-semibold text-slate-200">
                {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-semibold text-slate-500">Duration</p>
              <p className="mt-0.5 text-xs font-bold text-emerald-400 flex items-center justify-center gap-1">
                <Timer className="h-3.5 w-3.5" />
                {formattedDuration}
              </p>
            </div>
          </div>

          {/* Outcome */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-300">
              Meeting Outcome <span className="text-emerald-400">*</span>
            </label>
            <SelectDropdown
              value={outcome}
              onChange={setOutcome}
              options={outcomeOptions}
              className="w-full"
            />
          </div>

          {/* Final Summary */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-300">
              Final Summary <span className="text-emerald-400">*</span>
            </label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={3}
              placeholder="Key conclusions, decisions made, client reaction..."
              className="w-full rounded-xl border border-white/10 bg-slate-950/60 p-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          {/* Client Feedback */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-300">Client Feedback / Quotes</label>
            <textarea
              value={clientFeedback}
              onChange={(e) => setClientFeedback(e.target.value)}
              rows={2}
              placeholder="Direct feedback or concerns expressed by the client..."
              className="w-full rounded-xl border border-white/10 bg-slate-950/60 p-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          {/* Next Action Plan & Follow-up */}
          <div className="rounded-xl border border-sky-500/20 bg-sky-950/20 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-sky-400 flex items-center gap-1.5">
                🎯 Scheduled Action Plan / Next Step
              </span>
              <span className="text-[10px] text-slate-400">Phase 2 Follow-up</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-slate-400">Action Plan Type</label>
                <SelectDropdown
                  value={actionType}
                  onChange={setActionType}
                  options={actionTypeOptions}
                  className="w-full text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-slate-400">Priority</label>
                <SelectDropdown
                  value={actionPriority}
                  onChange={setActionPriority}
                  options={priorityOptions}
                  className="w-full text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] font-medium text-slate-400">Action Title / What to do</label>
                <Input
                  value={nextAction}
                  onChange={(e) => setNextAction(e.target.value)}
                  placeholder="e.g. Send formal price quotation"
                  className="h-8 text-xs bg-slate-950/60 border-white/10 mt-1"
                />
              </div>
              <div>
                <label className="text-[10px] font-medium text-slate-400">Follow-up Due Date</label>
                <Input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="h-8 text-xs bg-slate-950/60 border-white/10 mt-1"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-medium text-slate-400">Action Notes / Strategy</label>
              <textarea
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                rows={2}
                placeholder="Specific instructions, discount approval needed, contact person..."
                className="w-full rounded-lg border border-white/10 bg-slate-950/60 p-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none mt-1"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 px-4 py-3 bg-slate-900/95 flex justify-end gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={onClose} disabled={checkoutMutation.isPending}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={() => checkoutMutation.mutate()}
            disabled={checkoutMutation.isPending || !summary.trim() || !outcome}
            className="bg-emerald-600 hover:bg-emerald-500 text-white gap-1.5 shadow-lg shadow-emerald-900/30"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {checkoutMutation.isPending ? 'Completing visit...' : 'Confirm & Complete Visit'}
          </Button>
        </div>
      </div>
    </div>
  );
}
