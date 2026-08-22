import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  Phone} from 'lucide-react';
import {
  Calendar,
  Clock,
  FileText,
  Mail,
  MessageSquare,
  PhoneCall,
  X,
} from 'lucide-react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Record Activity</h2>
            <p className="text-xs text-slate-400">{lead.business.name}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Activity Type
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {(['CALL', 'EMAIL', 'WHATSAPP', 'MEETING', 'NOTE', 'FOLLOW_UP'] as LeadActivityType[]).map(
                (type) => {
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
                },
              )}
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

          {['CALL', 'EMAIL', 'WHATSAPP', 'MEETING'].includes(activityType) && (
            <div>
              <label className="block text-xs font-semibold text-slate-300">Outcome</label>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-sm text-white"
              >
                <option value="Connected - Highly Interested">Connected - Highly Interested</option>
                <option value="Connected - Discussed Requirement">Connected - Discussed Requirement</option>
                <option value="Requested Proposal / Quote">Requested Proposal / Quote</option>
                <option value="Scheduled In-Person Visit">Scheduled In-Person Visit</option>
                <option value="Call Back Later">Call Back Later</option>
                <option value="No Answer / Left Message">No Answer / Left Message</option>
                <option value="Not Interested">Not Interested</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300">Notes & Details</label>
            <textarea
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 p-3 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              rows={3}
              placeholder="What was discussed? Any specific requirements or objections?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Update Stage</label>
              <select
                value={stageChange}
                onChange={(e) => setStageChange(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-sm text-white"
              >
                <option value="NEW">NEW</option>
                <option value="CONTACTED">CONTACTED</option>
                <option value="QUALIFIED">QUALIFIED</option>
                <option value="MEETING_SCHEDULED">MEETING_SCHEDULED</option>
                <option value="PROPOSAL">PROPOSAL</option>
                <option value="NEGOTIATION">NEGOTIATION</option>
                <option value="WON">WON</option>
                <option value="LOST">LOST</option>
                <option value="ON_HOLD">ON_HOLD</option>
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
            <div className="mt-2 grid grid-cols-2 gap-3">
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
              {mutation.error instanceof Error ? mutation.error.message : 'Could not record activity.'}
            </p>
          ) : null}
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-white/10 pt-4">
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
