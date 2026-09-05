import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, X } from 'lucide-react';
import { useState } from 'react';
import type {
  CreateWorkAssignmentRequest,
  LeadPriority,
  SavedLead,
  WorkAssignment,
} from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { SelectDropdown } from '../../components/ui/select-dropdown';
import { createWorkAssignment, getExecutives, updateWorkAssignment } from '../../lib/api';

export function WorkAssignmentModal({
  lead,
  existingWork,
  onClose,
  onSuccess,
}: {
  lead: SavedLead;
  existingWork?: WorkAssignment;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const queryClient = useQueryClient();
  const executivesQuery = useQuery({
    queryKey: ['executives'],
    queryFn: ({ signal }) => getExecutives(signal),
  });
  const [form, setForm] = useState<CreateWorkAssignmentRequest>({
    leadId: lead.id,
    assignedToUserId: existingWork?.assignedToUserId ?? '',
    type: existingWork?.type ?? 'TASK',
    priority: existingWork?.priority ?? 'MEDIUM',
    dueAt: existingWork?.dueAt ?? undefined,
    instructions: existingWork?.instructions ?? '',
  });
  const mutation = useMutation({
    mutationFn: () =>
      existingWork
        ? updateWorkAssignment(existingWork.id, {
            assignedToUserId: form.assignedToUserId,
            dueAt: form.dueAt,
            instructions: form.instructions,
            priority: form.priority,
          })
        : createWorkAssignment(form),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['work-assignments'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-activities', lead.id] });
      onSuccess?.();
      onClose();
    },
  });
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-md p-2.5 sm:p-6 overflow-hidden">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 p-4 sm:p-5 shadow-2xl max-h-[92dvh] sm:max-h-[85vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-sky-400" />
            <h2 className="font-semibold text-white">
              {existingWork ? 'Reassign Work' : 'Assign Work'}
            </h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-400">{lead.business.name}</p>
        <div className="mt-5 space-y-4">
          <SelectDropdown
            value={form.type}
            onChange={(value) =>
              setForm((current) => ({
                ...current,
                type: value as CreateWorkAssignmentRequest['type'],
              }))
            }
            options={[
              { value: 'VISIT', label: 'Visit' },
              { value: 'CALL', label: 'Phone Call' },
              { value: 'FOLLOW_UP', label: 'Follow-up' },
              { value: 'EMAIL', label: 'Email' },
              { value: 'WHATSAPP', label: 'WhatsApp' },
              { value: 'TASK', label: 'General Task' },
            ]}
            buttonClassName="w-full justify-between bg-slate-950 px-3 py-2.5 text-sm"
          />
          <SelectDropdown
            value={form.assignedToUserId}
            onChange={(value) => setForm((current) => ({ ...current, assignedToUserId: value }))}
            placeholder="Select Sub-Executive"
            options={(executivesQuery.data ?? [])
              .filter((item) => item.role === 'FIELD_EXECUTIVE')
              .map((item) => ({ value: item.id, label: `${item.displayName} (${item.email})` }))}
            buttonClassName="w-full justify-between bg-slate-950 px-3 py-2.5 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <SelectDropdown
              value={form.priority}
              onChange={(value) =>
                setForm((current) => ({ ...current, priority: value as LeadPriority }))
              }
              options={['LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'URGENT'].map((value) => ({
                value,
                label: value,
              }))}
              buttonClassName="w-full justify-between bg-slate-950 px-3 py-2.5 text-sm"
            />
            <Input
              type="datetime-local"
              value={form.dueAt ? form.dueAt.slice(0, 16) : ''}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  dueAt: event.target.value
                    ? new Date(event.target.value).toISOString()
                    : undefined,
                }))
              }
            />
          </div>
          <textarea
            value={form.instructions}
            onChange={(event) =>
              setForm((current) => ({ ...current, instructions: event.target.value }))
            }
            placeholder="Instructions for the Sub-Executive"
            rows={4}
            className="w-full rounded-xl border border-white/10 bg-slate-950 p-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
          {mutation.error && (
            <p className="text-xs text-rose-400">
              {mutation.error instanceof Error ? mutation.error.message : 'Could not assign work.'}
            </p>
          )}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!form.assignedToUserId || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'Saving…' : existingWork ? 'Reassign Work' : 'Assign Work'}
          </Button>
        </div>
      </div>
    </div>
  );
}
