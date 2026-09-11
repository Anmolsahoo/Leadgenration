import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Clock, Flag, User, X } from 'lucide-react';
import { useState } from 'react';
import type { LeadFollowUp, LeadPriority, SavedLead } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { toast } from '../../components/ui/toast';
import { createLeadFollowUp, getExecutives, updateLeadFollowUp } from '../../lib/api';

interface LeadFollowUpModalProps {
  lead?: SavedLead | undefined;
  existingFollowUp?: LeadFollowUp | undefined;
  availableLeads?: SavedLead[] | undefined;
  onClose: () => void;
  onSuccess?: () => void;
}

export function LeadFollowUpModal({
  lead,
  existingFollowUp,
  availableLeads,
  onClose,
  onSuccess,
}: LeadFollowUpModalProps) {
  const queryClient = useQueryClient();

  const isEditing = Boolean(existingFollowUp);

  // Format default due date/time (tomorrow 10:00 AM or existing)
  const defaultDue = existingFollowUp?.dueAt
    ? new Date(existingFollowUp.dueAt).toISOString().slice(0, 16)
    : (() => {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        d.setHours(10, 0, 0, 0);
        return d.toISOString().slice(0, 16);
      })();

  const [selectedLeadId, setSelectedLeadId] = useState<string>(
    existingFollowUp?.leadId || lead?.id || availableLeads?.[0]?.id || '',
  );
  const [dueAt, setDueAt] = useState<string>(defaultDue);
  const [priority, setPriority] = useState<LeadPriority>(
    existingFollowUp?.priority || lead?.priority || 'MEDIUM',
  );
  const [reason, setReason] = useState<string>(
    existingFollowUp?.reason || 'Follow up on proposal & feedback',
  );
  const [assignedToUserId, setAssignedToUserId] = useState<string>(
    existingFollowUp?.assignedToUserId || lead?.assignedToUserId || '',
  );
  const [status, setStatus] = useState<'PENDING' | 'COMPLETED' | 'CANCELLED'>(
    existingFollowUp?.status === 'COMPLETED' ? 'COMPLETED' : 'PENDING',
  );

  const executivesQuery = useQuery({
    queryKey: ['executives'],
    queryFn: () => getExecutives(),
  });

  const mutation = useMutation({
    mutationFn: async () => {
      if (isEditing && existingFollowUp) {
        return updateLeadFollowUp(existingFollowUp.id, {
          dueAt: dueAt ? new Date(dueAt).toISOString() : undefined,
          priority,
          reason: reason.trim(),
          status,
          assignedToUserId: assignedToUserId || undefined,
        });
      }

      if (!selectedLeadId) throw new Error('Please select a lead to schedule a follow-up.');
      return createLeadFollowUp({
        leadId: selectedLeadId,
        dueAt: new Date(dueAt).toISOString(),
        priority,
        reason: reason.trim(),
        assignedToUserId: assignedToUserId || undefined,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-followups'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-activities'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-performance'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['field-ops-activity-logs'] });
      if (selectedLeadId) {
        void queryClient.invalidateQueries({ queryKey: ['lead-followups', selectedLeadId] });
        void queryClient.invalidateQueries({ queryKey: ['lead-activities', selectedLeadId] });
      }
      toast.success(
        isEditing ? 'Follow-up Updated' : 'Follow-up Scheduled',
        isEditing
          ? 'The follow-up details have been updated.'
          : 'The follow-up has been scheduled.',
      );
      onSuccess?.();
      onClose();
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Failed to save follow-up.';
      toast.error('Action Failed', msg);
    },
  });

  const activeLead = lead || availableLeads?.find((l) => l.id === selectedLeadId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-6 overflow-hidden">
      <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-white/10 p-4 sm:p-5 shrink-0 bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 shrink-0">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-white">
                {isEditing ? 'Reschedule / Edit Follow-up' : 'Schedule Follow-up'}
              </h2>
              <p className="text-xs text-slate-400">
                {activeLead ? activeLead.business.name : 'Target Lead'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6 space-y-4 text-xs flex-1">
          {!lead && availableLeads && availableLeads.length > 0 && !isEditing && (
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Select Lead</label>
              <select
                className="w-full rounded-xl border border-white/10 bg-slate-800 px-3 py-2 text-white outline-none focus:border-amber-400"
                value={selectedLeadId}
                onChange={(e) => setSelectedLeadId(e.target.value)}
              >
                {availableLeads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.business.name} ({l.business.address.city || 'City'})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-300 mb-1 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-amber-400" /> Due Date & Time
              </label>
              <Input
                type="datetime-local"
                className="h-10"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1 flex items-center gap-1">
                <Flag className="h-3.5 w-3.5 text-rose-400" /> Priority Level
              </label>
              <select
                className="w-full h-10 rounded-xl border border-white/10 bg-slate-800 px-3 text-white outline-none focus:border-amber-400"
                value={priority}
                onChange={(e) => setPriority(e.target.value as LeadPriority)}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent / Critical</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1 flex items-center gap-1">
              <User className="h-3.5 w-3.5 text-sky-400" /> Assignee
            </label>
            <select
              className="w-full h-10 rounded-xl border border-white/10 bg-slate-800 px-3 text-white outline-none focus:border-sky-400"
              value={assignedToUserId}
              onChange={(e) => setAssignedToUserId(e.target.value)}
            >
              <option value="">Default (Lead Assignee / Self)</option>
              {executivesQuery.data?.map((exec) => (
                <option key={exec.id} value={exec.id}>
                  {exec.displayName} ({exec.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1">
              Follow-up Purpose / Action Note
            </label>
            <textarea
              className="w-full rounded-xl border border-white/10 bg-slate-800 p-3 text-white outline-none focus:border-amber-400 min-h-[90px] placeholder:text-slate-500"
              placeholder="e.g. Call client to review enterprise tier proposal, discuss discounts, schedule demo..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          {isEditing && (
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Status</label>
              <select
                className="w-full h-10 rounded-xl border border-white/10 bg-slate-800 px-3 text-white outline-none focus:border-emerald-400"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'PENDING' | 'COMPLETED' | 'CANCELLED')}
              >
                <option value="PENDING">Pending</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          )}
        </div>

        <div className="border-t border-white/10 p-4 sm:p-5 flex items-center justify-end gap-2.5 shrink-0 bg-slate-900/95 backdrop-blur-md">
          <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            className="bg-amber-600 hover:bg-amber-500 text-white font-medium px-4 h-9 shadow-lg shadow-amber-600/20"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || !dueAt || !reason.trim()}
          >
            {mutation.isPending ? 'Saving…' : isEditing ? 'Save Changes' : 'Schedule Follow-up'}
          </Button>
        </div>
      </div>
    </div>
  );
}
