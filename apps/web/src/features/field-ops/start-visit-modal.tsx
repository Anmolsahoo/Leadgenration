import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarCheck, Clock, Search, X } from 'lucide-react';
import { useState } from 'react';
import type { FieldVisit, SavedLead } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { SelectDropdown } from '../../components/ui/select-dropdown';
import { toast } from '../../components/ui/toast';
import { getSavedLeads, listExecutives, startVisit } from '../../lib/api';
import { useCurrentUser } from '../auth/auth-hooks';

interface StartVisitModalProps {
  initialLeadId?: string | undefined;
  initialLeadName?: string | undefined;
  preselectedLead?: {
    id: string;
    name: string;
    company?: string | undefined;
    phone?: string | undefined;
  } | undefined;
  onClose: () => void;
  onSuccess?: ((visit: FieldVisit) => void) | undefined;
  onCreated?: ((visit: FieldVisit) => void) | undefined;
}

export function StartVisitModal({
  initialLeadId,
  initialLeadName,
  preselectedLead,
  onClose,
  onSuccess,
  onCreated,
}: StartVisitModalProps) {
  const queryClient = useQueryClient();
  const authQuery = useCurrentUser();
  const user = authQuery.data?.user;
  const isExecutiveOnly = user?.role === 'FIELD_EXECUTIVE' || user?.role === 'EXECUTIVE';

  const effectiveLeadId = preselectedLead?.id || initialLeadId;
  const effectiveLeadName = preselectedLead?.name || initialLeadName;

  const [leadMode, setLeadMode] = useState<'saved' | 'direct'>(effectiveLeadId ? 'saved' : 'saved');
  const [selectedLeadId, setSelectedLeadId] = useState<string>(effectiveLeadId ?? '');
  const [leadSearch, setLeadSearch] = useState<string>('');
  const [selectedExecutiveId, setSelectedExecutiveId] = useState<string>(user?.id ?? '');

  const [clientName, setClientName] = useState<string>(effectiveLeadName ?? '');
  const [clientCompany, setClientCompany] = useState<string>(preselectedLead?.company ?? '');
  const [clientPhone, setClientPhone] = useState<string>(preselectedLead?.phone ?? '');
  const [clientAddress, setClientAddress] = useState<string>('');
  const [purpose, setPurpose] = useState<string>('Client Meeting / Inspection');
  const [notes, setNotes] = useState<string>('');

  const leadsQuery = useQuery({
    queryKey: ['saved-leads', 'all-lookup'],
    queryFn: ({ signal }) => getSavedLeads({}, signal),
  });

  const executivesQuery = useQuery({
    queryKey: ['field-ops-executives'],
    queryFn: listExecutives,
    enabled: !isExecutiveOnly,
  });

  const allLeads: SavedLead[] = leadsQuery.data ?? [];
  const filteredLeads = leadSearch.trim()
    ? allLeads.filter(
        (l) =>
          l.business.name.toLowerCase().includes(leadSearch.toLowerCase()) ||
          l.business.address.city?.toLowerCase().includes(leadSearch.toLowerCase()) ||
          l.business.phone?.toLowerCase().includes(leadSearch.toLowerCase()),
      )
    : allLeads.slice(0, 20);

  const startMutation = useMutation({
    mutationFn: () => {
      const effectiveClientName =
        leadMode === 'direct'
          ? clientName.trim()
          : (allLeads.find((l) => l.id === selectedLeadId)?.business.name ?? '').trim();
      return startVisit({
        leadId: leadMode === 'saved' && selectedLeadId ? selectedLeadId : undefined,
        clientName: effectiveClientName || undefined,
        clientCompany: leadMode === 'direct' ? clientCompany.trim() : undefined,
        clientPhone: leadMode === 'direct' ? clientPhone.trim() : undefined,
        clientAddress: leadMode === 'direct' ? clientAddress.trim() : undefined,
        executiveId: isExecutiveOnly ? user?.id : selectedExecutiveId || user?.id,
        purpose: purpose.trim() || 'Client Meeting',
        notes: notes.trim() || undefined,
      });
    },
    onSuccess: (newVisit) => {
      toast.success('Visit Started', `Checked in for ${newVisit.leadName || 'Client Visit'}.`);
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-visits'] });
      onSuccess?.(newVisit);
      onCreated?.(newVisit);
      onClose();
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Error starting visit';
      const isDuplicate =
        msg.toLowerCase().includes('already there in the field operation') ||
        msg.toLowerCase().includes('duplicate');
      if (isDuplicate) {
        toast.error(
          'Client Already Exists',
          'The client is already there in the field operation page.',
        );
      } else {
        toast.error('Failed to Start Visit', msg);
      }
    },
  });

  return (
    <div
      aria-modal="true"
      role="dialog"
      className="fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-sm transition-opacity"
    >
      {/* Dimmed backdrop dismiss button */}
      <button
        aria-label="Close drawer"
        className="fixed inset-0 h-full w-full cursor-default border-0 bg-transparent p-0"
        onClick={onClose}
        type="button"
      />

      <aside
        aria-label="Start Field Visit"
        className="relative flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-slate-900 shadow-2xl overflow-hidden animate-in slide-in-from-right duration-200 z-10"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5 sm:px-5 shrink-0 bg-slate-900/95 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              aria-label="Back"
              onClick={onClose}
              size="sm"
              variant="outline"
              className="h-8 gap-1 px-2 text-xs text-slate-300 hover:text-white shrink-0 border-white/15 bg-white/5 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Back</span>
            </Button>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
              <CalendarCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white truncate">Start Field Visit</h2>
              <p className="text-[11px] text-slate-400 truncate">Initiate and record client visit</p>
            </div>
          </div>
          <button
            aria-label="Close drawer"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {/* Mode Switcher */}
          {!initialLeadId && (
            <div className="flex rounded-xl bg-slate-950/60 p-1 border border-white/5">
              <button
                type="button"
                onClick={() => setLeadMode('saved')}
                className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition ${
                  leadMode === 'saved'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Saved CRM Lead
              </button>
              <button
                type="button"
                onClick={() => setLeadMode('direct')}
                className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition ${
                  leadMode === 'direct'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Direct / Walk-in Client
              </button>
            </div>
          )}

          {/* Saved Lead Selection */}
          {leadMode === 'saved' ? (
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-300">
                Select Lead <span className="text-emerald-400">*</span>
              </label>
              {!effectiveLeadId ? (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
                    <Input
                      placeholder="Search saved leads by name, city, phone..."
                      value={leadSearch}
                      onChange={(e) => setLeadSearch(e.target.value)}
                      className="pl-8 h-8 text-xs bg-slate-950/60 border-white/10"
                    />
                  </div>
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-white/10 bg-slate-950/40 p-1 space-y-1">
                    {filteredLeads.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          setSelectedLeadId(l.id);
                          setClientName(l.business.name);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between text-xs transition ${
                          selectedLeadId === l.id
                            ? 'bg-sky-500/20 text-sky-200 border border-sky-500/30'
                            : 'hover:bg-white/5 text-slate-300'
                        }`}
                      >
                        <span className="font-medium truncate">{l.business.name}</span>
                        <span className="text-[10px] text-slate-500 shrink-0 ml-2">
                          {l.business.address.city || 'Lead'}
                        </span>
                      </button>
                    ))}
                    {filteredLeads.length === 0 && (
                      <p className="py-3 text-center text-slate-500 text-[11px]">No leads found.</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-white/10 bg-slate-950/50 p-2.5 text-xs text-slate-200 flex items-center justify-between">
                  <span className="font-semibold text-white">{effectiveLeadName}</span>
                  <span className="text-[10px] rounded bg-emerald-500/20 text-emerald-300 px-2 py-0.5 font-medium">
                    Pre-selected
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div>
                <label className="text-[11px] font-medium text-slate-300">Client / Contact Name</label>
                <Input
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="h-8 text-xs bg-slate-950/60 border-white/10 mt-1"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-300">Company Name</label>
                <Input
                  value={clientCompany}
                  onChange={(e) => setClientCompany(e.target.value)}
                  placeholder="e.g. Apex Logistics Ltd."
                  className="h-8 text-xs bg-slate-950/60 border-white/10 mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-medium text-slate-300">Phone</label>
                  <Input
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+91..."
                    className="h-8 text-xs bg-slate-950/60 border-white/10 mt-1"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-slate-300">Address / Location</label>
                  <Input
                    value={clientAddress}
                    onChange={(e) => setClientAddress(e.target.value)}
                    placeholder="Warehouse / Office location"
                    className="h-8 text-xs bg-slate-950/60 border-white/10 mt-1"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Assigned Executive (if Admin / Manager) */}
          {!isExecutiveOnly && (
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-300">Executive</label>
              <SelectDropdown
                value={selectedExecutiveId}
                onChange={setSelectedExecutiveId}
                options={[
                  { value: user?.id ?? '', label: `${user?.displayName ?? 'Me'} (Self)` },
                  ...(executivesQuery.data ?? [])
                    .filter((ex) => ex.id !== user?.id)
                    .map((ex) => ({
                      value: ex.id,
                      label: `${ex.displayName} (${ex.teamName || 'Field'})`,
                    })),
                ]}
                className="w-full"
              />
            </div>
          )}

          {/* Purpose */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-300">
              Visit Purpose <span className="text-emerald-400">*</span>
            </label>
            <Input
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. Requirement Gathering, Load Discussion, Contract Negotiation"
              className="h-8 text-xs bg-slate-950/60 border-white/10"
            />
          </div>

          {/* Initial Notes */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-300">Initial Notes (Optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Any pre-meeting context or objective..."
              className="w-full rounded-xl border border-white/10 bg-slate-950/60 p-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          {/* Check-In Notice Banner */}
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-2.5 flex items-center gap-2.5">
            <Clock className="h-4 w-4 text-emerald-400 shrink-0" />
            <p className="text-[11px] text-emerald-300">
              Check-in will be recorded at <strong>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>. Live duration timer will start automatically.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 px-4 py-3.5 sm:px-5 bg-slate-900/95 flex items-center justify-between gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={onClose} disabled={startMutation.isPending}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={() => startMutation.mutate()}
            disabled={
              startMutation.isPending ||
              (leadMode === 'saved' && !selectedLeadId) ||
              (leadMode === 'direct' && !clientName.trim() && !clientCompany.trim()) ||
              !purpose.trim()
            }
            className="bg-emerald-600 hover:bg-emerald-500 text-white gap-1.5 shadow-lg shadow-emerald-900/30 font-medium"
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            {startMutation.isPending ? 'Starting Visit...' : 'Start Visit'}
          </Button>
        </div>
      </aside>
    </div>
  );
}
