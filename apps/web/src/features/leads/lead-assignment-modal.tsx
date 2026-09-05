import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, ShieldCheck, UserCheck, Users, X } from 'lucide-react';
import { useState } from 'react';
import type { LeadPriority, SavedLead } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { SelectDropdown } from '../../components/ui/select-dropdown';
import { assignLead, getExecutives, listTeams } from '../../lib/api';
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
  const isManager = user?.role === 'MANAGER' || user?.role === 'LEAD_EXECUTIVE_MANAGER';
  const isAdmin = user?.role === 'ADMIN';

  const [selectedExecutiveId, setSelectedExecutiveId] = useState<string>(
    lead.assignedToUserId ?? '',
  );
  const [selectedTeamId, setSelectedTeamId] = useState<string>(lead.teamId ?? '');
  const [selectedSupportingIds, setSelectedSupportingIds] = useState<string[]>(
    lead.supportingExecutives?.map((se) => se.userId) ?? [],
  );
  const [priority, setPriority] = useState<LeadPriority>(lead.priority);
  const [reason, setReason] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [nextFollowUpAt, setNextFollowUpAt] = useState<string>('');

  const executivesQuery = useQuery({
    queryKey: ['executives'],
    queryFn: ({ signal }) => getExecutives(signal),
  });

  const teamsQuery = useQuery({
    queryKey: ['teams'],
    queryFn: () => listTeams(),
  });

  const mutation = useMutation({
    mutationFn: () =>
      assignLead(lead.id, {
        executiveUserId: selectedExecutiveId,
        teamId: selectedTeamId || undefined,
        supportingExecutiveIds: selectedSupportingIds.length > 0 ? selectedSupportingIds : undefined,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-6 overflow-hidden">
      <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-white/10 p-4 sm:p-5 shrink-0 bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400 shrink-0">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-white">
                {isManager
                  ? 'Assign to Sub-Executive'
                  : lead.assignedToUserId
                    ? 'Reassign Lead'
                    : 'Assign Lead'}
              </h2>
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
          {/* Team Selection (Admin or Manager with teams) */}
          {(isAdmin || (teamsQuery.data && teamsQuery.data.length > 0)) && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Assigned Team
              </label>
              <select
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="">No specific team</option>
                {teamsQuery.data?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              {isManager ? 'Select Primary Member / Executive' : 'Select Primary Assignee'}
            </label>
            <div className="mt-2 space-y-2 max-h-40 border border-white/5 rounded-xl p-1 overflow-y-auto pr-1">
              {executivesQuery.data?.map((exec) => {
                const isSelected = selectedExecutiveId === exec.id;
                const isLeadManager = exec.role === 'MANAGER' || exec.role === 'LEAD_EXECUTIVE_MANAGER';
                const isFieldAdmin = exec.role === 'ADMIN';
                const isMember = exec.role === 'MEMBER' || exec.role === 'FIELD_EXECUTIVE' || exec.role === 'EXECUTIVE';

                return (
                  <button
                    key={exec.id}
                    type="button"
                    onClick={() => setSelectedExecutiveId(exec.id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left transition-all ${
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
                        {isFieldAdmin && (
                          <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.2 text-[10px] font-semibold bg-amber-500/20 text-amber-300">
                            <ShieldCheck className="h-3 w-3" /> Admin
                          </span>
                        )}
                        {isMember && (
                          <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.2 text-[10px] font-semibold bg-sky-500/20 text-sky-300">
                            <Users className="h-3 w-3" /> Member
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-400">{exec.email}</p>
                    </div>
                    {isSelected ? (
                      <span className="text-xs font-semibold text-sky-400">Selected</span>
                    ) : null}
                  </button>
                );
              })}
              {executivesQuery.isLoading ? (
                <div className="flex justify-center py-6">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
                </div>
              ) : null}
              {executivesQuery.data && executivesQuery.data.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  {isManager
                    ? 'No field executives assigned to your team yet.'
                    : 'No team members registered yet.'}
                </p>
              ) : null}
            </div>
          </div>

          {/* Supporting Team Members (Multi-select) */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Supporting Members (Optional Cross-Team Support)
            </label>
            <div className="mt-2 space-y-1.5 max-h-32 border border-white/5 rounded-xl p-1.5 overflow-y-auto">
              {executivesQuery.data
                ?.filter((exec) => exec.id !== selectedExecutiveId)
                .map((exec) => {
                  const isChecked = selectedSupportingIds.includes(exec.id);
                  return (
                    <label
                      key={exec.id}
                      className={`flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer transition ${
                        isChecked
                          ? 'border-indigo-500/50 bg-indigo-500/10 text-white'
                          : 'border-white/5 bg-slate-950/40 text-slate-400 hover:bg-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedSupportingIds([...selectedSupportingIds, exec.id]);
                            } else {
                              setSelectedSupportingIds(
                                selectedSupportingIds.filter((id) => id !== exec.id),
                              );
                            }
                          }}
                          className="rounded border-white/20 bg-slate-900 text-sky-500 focus:ring-0"
                        />
                        <span className="font-medium text-slate-200">{exec.displayName}</span>
                      </span>
                      <span className="text-[10px] text-slate-500 uppercase">{exec.role}</span>
                    </label>
                  );
                })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Priority</label>
              <SelectDropdown
                value={priority}
                onChange={(val) => setPriority(val as LeadPriority)}
                size="default"
                className="w-full"
                buttonClassName="w-full justify-between bg-slate-950 border-white/10 px-3.5 py-2.5 text-sm"
                menuClassName="w-full max-w-full"
                align="left"
                options={[
                  { value: 'LOW', label: 'Low', badge: 'LOW' },
                  { value: 'MEDIUM', label: 'Medium', badge: 'MEDIUM' },
                  { value: 'HIGH', label: 'High', badge: 'HIGH' },
                  { value: 'CRITICAL', label: 'Critical', badge: 'CRITICAL' },
                  { value: 'URGENT', label: 'Urgent', badge: 'URGENT' },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Expected Follow-up
              </label>
              <Input
                type="datetime-local"
                className="h-10"
                value={nextFollowUpAt}
                onChange={(e) => setNextFollowUpAt(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">
              Reason for Assignment
            </label>
            <input
              type="text"
              placeholder="e.g. Territory alignment, specialized follow-up..."
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">
              Instructions / Note
            </label>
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

        <div className="border-t border-white/10 p-4 sm:p-5 flex justify-end gap-3 shrink-0 bg-slate-900/95 backdrop-blur-md">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!selectedExecutiveId || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending
              ? 'Assigning…'
              : isManager
                ? 'Assign to Sub-Executive'
                : 'Confirm Assignment'}
          </Button>
        </div>
      </div>
    </div>
  );
}
