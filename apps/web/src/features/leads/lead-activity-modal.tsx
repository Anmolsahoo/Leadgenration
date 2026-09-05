import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Phone } from 'lucide-react';
import { Calendar, Clock, FileText, Mail, MessageSquare, PhoneCall, X } from 'lucide-react';
import { useState } from 'react';
import type { LeadActivityType, LeadStage, LeadStatus, SavedLead } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { createLeadActivity } from '../../lib/api';

interface LeadActivityModalProps {
  lead: SavedLead;
  defaultType?: LeadActivityType;
  onClose: () => void;
  onSuccess?: () => void;
}

export function LeadActivityModal({
  lead,
  defaultType = 'CALL',
  onClose,
  onSuccess,
}: LeadActivityModalProps) {
  const queryClient = useQueryClient();
  const [activityType, setActivityType] = useState<LeadActivityType>(defaultType);
  const [title, setTitle] = useState<string>('');
  const [outcome, setOutcome] = useState<string>('Connected - Discussed Requirement');
  const [description, setDescription] = useState<string>('');
  const [stageChange, setStageChange] = useState<string>(lead.stage);
  const [statusChange, setStatusChange] = useState<string>(lead.status);
  const [nextFollowUpAt, setNextFollowUpAt] = useState<string>('');
  const [nextFollowUpReason, setNextFollowUpReason] = useState<string>('');

  const mutation = useMutation({
    mutationFn: () =>
      createLeadActivity(lead.id, {
        activityType,
        title: title.trim() || `${activityType} with ${lead.business.name}`,
        outcome: outcome.trim() || undefined,
        description: description.trim(),
        stageChange: stageChange !== lead.stage ? (stageChange as LeadStage) : undefined,
        statusChange: statusChange !== lead.status ? (statusChange as LeadStatus) : undefined,
        nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt).toISOString() : undefined,
        nextFollowUpReason: nextFollowUpReason.trim() || undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-activities'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-activities', lead.id] });
      void queryClient.invalidateQueries({ queryKey: ['lead-followups'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-performance'] });
      onSuccess?.();
      onClose();
    },
  });

  const typeIcons: Record<string, typeof Phone> = {
    CALL: PhoneCall,
    EMAIL: Mail,
    WHATSAPP: MessageSquare,
    MEETING: Calendar,
    NOTE: FileText,
    FOLLOW_UP: Clock,
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-6 overflow-hidden">
      <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-white/10 p-4 sm:p-5 shrink-0 bg-slate-900">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-white">Record Activity</h2>
            <p className="text-xs text-slate-400">{lead.business.name}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6 space-y-4 flex-1">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Activity Type
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {(
                ['CALL', 'EMAIL', 'WHATSAPP', 'MEETING', 'NOTE', 'FOLLOW_UP'] as LeadActivityType[]
              ).map((type) => {
                const Icon = typeIcons[type] || FileText;
                const isSelected = activityType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setActivityType(type)}
                    className={`flex flex-col items-center justify-center rounded-xl border p-2 text-xs font-medium transition-all ${
                      isSelected
                        ? 'border-sky-500 bg-sky-500/10 text-white'
                        : 'border-white/10 bg-slate-950/40 text-slate-400 hover:border-white/20 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="mb-1 h-4 w-4" />
                    {type}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">Summary / Title</label>
            <Input
              className="mt-1"
              placeholder={`e.g. Discussed pricing quotation with owner`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">Outcome</label>
            <Input
              className="mt-1"
              placeholder="e.g. Interested, Requested demo next Tuesday..."
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">
              Notes & Discussion Summary
            </label>
            <textarea
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 p-3 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              rows={3}
              placeholder="Add key highlights, budget discussion, decision maker notes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Pipeline Stage</label>
              <select
                value={stageChange}
                onChange={(e) => setStageChange(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-sm text-white"
              >
                <option value="PROSPECT">PROSPECT</option>
                <option value="CONTACTED">CONTACTED</option>
                <option value="QUALIFIED">QUALIFIED</option>
                <option value="PROPOSAL">PROPOSAL</option>
                <option value="NEGOTIATION">NEGOTIATION</option>
                <option value="CLOSED_WON">CLOSED_WON</option>
                <option value="CLOSED_LOST">CLOSED_LOST</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Update Status</label>
              <select
                value={statusChange}
                onChange={(e) => setStatusChange(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-sm text-white"
              >
                <option value="NEW">NEW</option>
                <option value="CONTACTED">CONTACTED</option>
                <option value="INTERESTED">INTERESTED</option>
                <option value="FOLLOW_UP">FOLLOW_UP</option>
                <option value="PROPOSAL">PROPOSAL</option>
                <option value="WON">WON</option>
                <option value="LOST">LOST</option>
              </select>
            </div>
          </div>

          <div className="border-t border-white/10 pt-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
              Schedule Follow-up (Optional)
            </p>
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                type="datetime-local"
                className="h-10"
                value={nextFollowUpAt}
                onChange={(e) => setNextFollowUpAt(e.target.value)}
              />
              <Input
                className="h-10"
                placeholder="Follow-up reason / action"
                value={nextFollowUpReason}
                onChange={(e) => setNextFollowUpReason(e.target.value)}
              />
            </div>
          </div>

          {mutation.error ? (
            <p className="text-xs text-rose-400">
              {mutation.error instanceof Error
                ? mutation.error.message
                : 'Could not record activity.'}
            </p>
          ) : null}
        </div>

        <div className="border-t border-white/10 p-4 sm:p-5 flex justify-end gap-3 shrink-0 bg-slate-900/95 backdrop-blur-md">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending ? 'Saving…' : 'Save Activity'}
          </Button>
        </div>
      </div>
    </div>
  );
}
