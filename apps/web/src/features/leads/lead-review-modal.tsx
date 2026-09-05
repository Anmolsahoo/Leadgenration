import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ShieldCheck, User, X, XCircle } from 'lucide-react';
import { useState } from 'react';
import type { SavedLead } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { approveLeadWork, rejectLeadWork } from '../../lib/api';

interface LeadReviewModalProps {
  lead: SavedLead;
  onClose: () => void;
  onSuccess?: () => void;
}

export function LeadReviewModal({ lead, onClose, onSuccess }: LeadReviewModalProps) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState<string>('');
  const [rejectReason, setRejectReason] = useState<string>('');
  const [mode, setMode] = useState<'approve' | 'reject'>('approve');

  const approveMutation = useMutation({
    mutationFn: () => approveLeadWork(lead.id, note.trim() || undefined),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-performance'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-activities', lead.id] });
      onSuccess?.();
      onClose();
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () =>
      rejectLeadWork(lead.id, rejectReason.trim() || 'Please re-verify client visit requirements.'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-performance'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-activities', lead.id] });
      onSuccess?.();
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-6 overflow-hidden">
      <div className="relative w-full max-w-lg rounded-2xl border border-amber-500/30 bg-slate-900 shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 p-4 sm:p-5 shrink-0 bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-white">
                Manager Review & Approval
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
          {/* Lead Details Summary */}
          <div className="rounded-xl bg-white/[.04] p-3.5 border border-white/5 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Completing Executive:</span>
              <span className="font-semibold text-white flex items-center gap-1">
                <User className="h-3.5 w-3.5 text-sky-400" /> {lead.assignedToName || 'Executive'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Current Stage & Status:</span>
              <div className="flex items-center gap-1.5">
                <span className="rounded bg-sky-500/20 px-2 py-0.5 font-bold text-sky-300">
                  {lead.stage}
                </span>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-bold text-emerald-300">
                  {lead.status}
                </span>
              </div>
            </div>
            {lead.estimatedValue ? (
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Estimated Deal Value:</span>
                <span className="font-bold text-emerald-400">
                  ${lead.estimatedValue.toLocaleString()}
                </span>
              </div>
            ) : null}
          </div>

          {/* Mode Selector */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode('approve')}
              className={`flex-1 rounded-xl py-2 text-xs font-semibold border transition ${
                mode === 'approve'
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-white/[.03] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              ✓ Approve Completion
            </button>
            <button
              type="button"
              onClick={() => setMode('reject')}
              className={`flex-1 rounded-xl py-2 text-xs font-semibold border transition ${
                mode === 'reject'
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                  : 'bg-white/[.03] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              ✕ Request Revision
            </button>
          </div>

          {mode === 'approve' ? (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Manager Approval Note (optional)
              </label>
              <textarea
                className="w-full rounded-xl border border-white/10 bg-slate-950 p-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                rows={3}
                placeholder="e.g. All requirements verified and approved. Excellent outreach."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Reason for Revision <span className="text-red-400">*</span>
              </label>
              <textarea
                className="w-full rounded-xl border border-rose-500/30 bg-slate-950 p-3 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                rows={3}
                placeholder="e.g. Please upload visit notes and verify contact phone before final closure."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>
          )}

          {(approveMutation.error || rejectMutation.error) && (
            <p className="text-xs text-red-400">
              {((approveMutation.error || rejectMutation.error) as Error).message}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 p-4 sm:p-5 flex gap-3 shrink-0 bg-slate-900/95 backdrop-blur-md">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          {mode === 'approve' ? (
            <Button
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20"
              disabled={approveMutation.isPending}
              onClick={() => approveMutation.mutate()}
            >
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
              {approveMutation.isPending ? 'Approving…' : 'Approve Completion'}
            </Button>
          ) : (
            <Button
              className="flex-1 bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/20"
              disabled={rejectMutation.isPending || !rejectReason.trim()}
              onClick={() => rejectMutation.mutate()}
            >
              <XCircle className="mr-1.5 h-4 w-4" />
              {rejectMutation.isPending ? 'Sending…' : 'Send for Revision'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
