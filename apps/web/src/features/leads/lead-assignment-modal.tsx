import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, ShieldCheck, UserCheck, Users, X } from 'lucide-react';
import { useState } from 'react';
import type { LeadPriority, SavedLead } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { assignLead, getExecutives } from '../../lib/api';
import { useCurrentUser } from '../auth/auth-hooks';

interface LeadAssignmentModalProps {
  lead: SavedLead;
  onClose: () => void;
  onSuccess?: () => void;
}

export function LeadAssignmentModal({ lead, onClose, onSuccess }: LeadAssignmentModalProps) {
  const queryClient = useQueryClient();
  const authQuery = useCurrentUser();
  const user = authQuery.data?.user;
  const isManager = user?.role === 'LEAD_EXECUTIVE_MANAGER';

  const [selectedExecutiveId, setSelectedExecutiveId] = useState<string>(
    lead.assignedToUserId ?? '',
  );
  const [priority, setPriority] = useState<LeadPriority>(lead.priority);
  const [reason, setReason] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [nextFollowUpAt, setNextFollowUpAt] = useState<string>('');

  const executivesQuery = useQuery({
    queryKey: ['executives'],
    queryFn: ({ signal }) => getExecutives(signal),
  });

  const mutation = useMutation({
    mutationFn: () =>
      assignLead(lead.id, {
        executiveUserId: selectedExecutiveId,
        priority,
        reason: reason.trim() || undefined,
        note: note.trim() || undefined,
        nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt).toISOString() : undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-performance'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-activities', lead.id] });
      void queryClient.invalidateQueries({ queryKey: ['lead-assignments', lead.id] });
      onSuccess?.();
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">
                {isManager ? 'Assign to Sub-Executive' : lead.assignedToUserId ? 'Reassign Lead' : 'Assign Lead'}
              </h2>
              <p className="text-xs text-slate-400">{lead.business.name}</p>
            </div>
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
              {isManager ? 'Select Team Executive' : 'Select Assignee (Manager or Executive)'}
            </label>
            <div className="mt-2 space-y-2 max-h-48 overflow-y-auto pr-1">
              {executivesQuery.data?.map((exec) => {
                const isSelected = selectedExecutiveId === exec.id;
                const isLeadManager = exec.role === 'LEAD_EXECUTIVE_MANAGER';
                return (
                  <button
                    key={exec.id}
                    type="button"
                    onClick={() => setSelectedExecutiveId(exec.id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-sky-500 bg-sky-500/10 text-white'
                        : 'border-white/10 bg-slate-950/50 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div>
                      <p className="font-medium text-sm text-white flex items-center gap-1.5">
                        {exec.displayName}
                        {isLeadManager && (
                          <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.2 text-[10px] font-semibold bg-purple-500/20 text-purple-300">
                            <Briefcase className="h-3 w-3" /> Manager
                          </span>
                        )}
                        {exec.role === 'ADMIN' && (
                          <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.2 text-[10px] font-semibold bg-amber-500/20 text-amber-300">
                            <ShieldCheck className="h-3 w-3" /> Admin
                          </span>
                        )}
                        {exec.role === 'FIELD_EXECUTIVE' && (
                          <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.2 text-[10px] font-semibold bg-sky-500/20 text-sky-300">
                            <Users className="h-3 w-3" /> Sub-Executive
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-400">{exec.email}</p>
                    </div>
                    <div className="text-right">
                      <span className="inline-block rounded-lg bg-slate-800 px-2 py-0.5 text-xs font-medium text-sky-300">
                        {exec.activeLeads} active leads
                      </span>
                    </div>
                  </button>
                );
              })}
              {executivesQuery.data?.length === 0 && (
                <p className="text-xs text-slate-500 py-3 text-center">No executives found in team.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as LeadPriority)}
                className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-sm text-white"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Expected Follow-up</label>
              <Input
                type="datetime-local"
                className="mt-1 h-10"
                value={nextFollowUpAt}
                onChange={(e) => setNextFollowUpAt(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">Assignment Reason</label>
            <Input
              className="mt-1"
              placeholder="e.g. Territory match, client outreach"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">Instructions / Note</label>
            <textarea
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 p-3 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              rows={2}
              placeholder="Add instructions or goals for the executive..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {mutation.error ? (
            <p className="text-xs text-rose-400">
              {mutation.error instanceof Error ? mutation.error.message : 'Could not assign lead.'}
            </p>
          ) : null}
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-white/10 pt-4">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!selectedExecutiveId || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'Assigning…' : isManager ? 'Assign to Sub-Executive' : 'Confirm Assignment'}
          </Button>
        </div>
      </div>
    </div>
  );
}
