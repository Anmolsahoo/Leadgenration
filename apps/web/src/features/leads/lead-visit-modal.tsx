import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Clock, MapPin, Navigation, User, X } from 'lucide-react';
import { useState } from 'react';
import type { LeadVisitOutcome, SavedLead } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { toast } from '../../components/ui/toast';
import { recordLeadVisit } from '../../lib/api';

interface LeadVisitModalProps {
  lead: SavedLead;
  onClose: () => void;
  onSuccess?: () => void;
}

export function LeadVisitModal({ lead, onClose, onSuccess }: LeadVisitModalProps) {
  const queryClient = useQueryClient();
  const defaultVisitDateTime = (() => {
    const now = new Date();
    const tzOffset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - tzOffset).toISOString().slice(0, 16);
  })();

  const [visitDate, setVisitDate] = useState<string>(defaultVisitDateTime);
  const [address, setAddress] = useState<string>(lead.business.address.fullAddress || '');
  const [contactPerson, setContactPerson] = useState<string>('');
  const [purpose, setPurpose] = useState<string>('Product Demo & Pricing Discussion');
  const [outcome, setOutcome] = useState<LeadVisitOutcome>('FOLLOW_UP_REQUIRED');
  const [notes, setNotes] = useState<string>('');
  const [nextAction, setNextAction] = useState<string>('');
  const [nextFollowUpAt, setNextFollowUpAt] = useState<string>('');

  const mutation = useMutation({
    mutationFn: () =>
      recordLeadVisit(lead.id, {
        visitDate,
        checkInAt: visitDate ? new Date(visitDate).toISOString() : undefined,
        visitType: 'IN_PERSON',
        address: address.trim() || undefined,
        contactPerson: contactPerson.trim() || undefined,
        purpose: purpose.trim() || 'Client Visit',
        outcome,
        notes: notes.trim(),
        nextAction: nextAction.trim() || undefined,
        nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt).toISOString() : undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-visits', lead.id] });
      void queryClient.invalidateQueries({ queryKey: ['lead-activities', lead.id] });
      void queryClient.invalidateQueries({ queryKey: ['lead-followups'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-performance'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['field-ops-activity-logs'] });
      toast.success('Visit Recorded', 'The client visit details have been saved.');
      onSuccess?.();
      onClose();
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Failed to record visit.';
      toast.error('Action Failed', msg);
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-md sm:max-w-lg rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[80dvh] sm:max-h-[72vh] my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5 sm:px-5 sm:py-3 shrink-0 bg-slate-900/95 backdrop-blur-md">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg sm:rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0">
              <Navigation className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-white truncate max-w-[210px] sm:max-w-xs">
                Record Field Visit
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate max-w-[210px] sm:max-w-xs">
                {lead.business.name}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 sm:p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-3 sm:p-4.5 space-y-2.5 sm:space-y-3 flex-1 overscroll-contain">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
            <div>
              <label className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-emerald-400" /> Visit Date & Time
              </label>
              <Input
                type="datetime-local"
                className="h-8.5 sm:h-9 text-xs sm:text-sm rounded-lg sm:rounded-xl"
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1">
                Contact Person Met
              </label>
              <div className="relative">
                <User className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
                <Input
                  className="h-8.5 sm:h-9 pl-8 sm:pl-8.5 text-xs sm:text-sm rounded-lg sm:rounded-xl"
                  placeholder="Manager / Owner Name"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1">
              Visit Location / Address
            </label>
            <div className="relative">
              <MapPin className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <Input
                className="h-8.5 sm:h-9 pl-8 sm:pl-8.5 text-xs sm:text-sm rounded-lg sm:rounded-xl"
                placeholder="Office or storefront address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
            <div>
              <label className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1">
                Purpose
              </label>
              <Input
                className="h-8.5 sm:h-9 text-xs sm:text-sm rounded-lg sm:rounded-xl"
                placeholder="e.g. In-person meeting"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1">
                Visit Outcome
              </label>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as LeadVisitOutcome)}
                className="h-8.5 sm:h-9 w-full rounded-lg sm:rounded-xl border border-white/10 bg-slate-950 px-2.5 text-xs sm:text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="SUCCESSFUL">SUCCESSFUL</option>
                <option value="FOLLOW_UP_REQUIRED">FOLLOW_UP_REQUIRED</option>
                <option value="PROPOSAL_REQUESTED">PROPOSAL_REQUESTED</option>
                <option value="MEETING_REQUIRED">MEETING_REQUIRED</option>
                <option value="CLOSED_WON">CLOSED_WON</option>
                <option value="CLOSED_LOST">CLOSED_LOST</option>
                <option value="NO_RESPONSE">NO_RESPONSE</option>
                <option value="NOT_INTERESTED">NOT_INTERESTED</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1">
              Visit Summary & Discussion Notes
            </label>
            <textarea
              className="w-full rounded-lg sm:rounded-xl border border-white/10 bg-slate-950 p-2 sm:p-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              rows={2}
              placeholder="Record details of what was demonstrated, buyer interest, and next steps..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="border-t border-white/10 pt-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400 mb-1">
              Next Action & Follow-up
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
              <Input
                className="h-8.5 sm:h-9 text-xs sm:text-sm rounded-lg sm:rounded-xl"
                placeholder="Action item (e.g. Send Contract)"
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
              />
              <Input
                type="datetime-local"
                className="h-8.5 sm:h-9 text-xs sm:text-sm rounded-lg sm:rounded-xl"
                value={nextFollowUpAt}
                onChange={(e) => setNextFollowUpAt(e.target.value)}
              />
            </div>
          </div>

          {mutation.error ? (
            <p className="text-xs text-rose-400">
              {mutation.error instanceof Error ? mutation.error.message : 'Could not record visit.'}
            </p>
          ) : null}
        </div>

        <div className="border-t border-white/10 px-3.5 py-2 sm:px-5 sm:py-2.5 flex items-center justify-end gap-2 shrink-0 bg-slate-900/95 backdrop-blur-md">
          <Button variant="outline" size="sm" onClick={onClose} className="h-8 sm:h-8.5 text-xs sm:text-sm">
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
            className="h-8 sm:h-8.5 text-xs sm:text-sm px-3.5 sm:px-4 bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20"
          >
            {mutation.isPending ? 'Saving…' : 'Record Visit'}
          </Button>
        </div>
      </div>
    </div>
  );
}
