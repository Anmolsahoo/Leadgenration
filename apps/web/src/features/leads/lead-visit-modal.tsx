import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MapPin, Navigation, User, X } from 'lucide-react';
import { useState } from 'react';
import type { LeadVisitOutcome, SavedLead } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { recordLeadVisit } from '../../lib/api';

interface LeadVisitModalProps {
  lead: SavedLead;
  onClose: () => void;
  onSuccess?: () => void;
}

export function LeadVisitModal({ lead, onClose, onSuccess }: LeadVisitModalProps) {
  const queryClient = useQueryClient();
  const todayDate = new Date().toISOString().split('T')[0];

  const [visitDate, setVisitDate] = useState<string>(todayDate || '');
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
      onSuccess?.();
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-6 overflow-hidden">
      <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-white/10 p-4 sm:p-5 shrink-0 bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0">
              <Navigation className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-white">Record Field Visit</h2>
              <p className="text-xs text-slate-400">{lead.business.name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6 space-y-4 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Visit Date</label>
              <Input
                type="date"
                className="mt-1 h-10"
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                Contact Person Met
              </label>
              <div className="relative mt-1">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <Input
                  className="h-10 pl-9"
                  placeholder="Manager / Owner Name"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">
              Visit Location / Address
            </label>
            <div className="relative mt-1">
              <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <Input
                className="h-10 pl-9"
                placeholder="Office or storefront address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Purpose</label>
              <Input
                className="mt-1 h-10"
                placeholder="e.g. In-person meeting"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Visit Outcome</label>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as LeadVisitOutcome)}
                className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-xs text-white"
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
            <label className="block text-xs font-semibold text-slate-300">
              Visit Summary & Discussion Notes
            </label>
            <textarea
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 p-3 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              rows={3}
              placeholder="Record details of what was demonstrated, buyer interest, and next steps..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="border-t border-white/10 pt-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Next Action & Follow-up
            </p>
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                className="h-10"
                placeholder="Action item (e.g. Send Contract)"
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
              />
              <Input
                type="datetime-local"
                className="h-10"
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

        <div className="border-t border-white/10 p-4 sm:p-5 flex justify-end gap-3 shrink-0 bg-slate-900/95 backdrop-blur-md">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
            className="bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20"
          >
            {mutation.isPending ? 'Saving…' : 'Record Visit'}
          </Button>
        </div>
      </div>
    </div>
  );
}
