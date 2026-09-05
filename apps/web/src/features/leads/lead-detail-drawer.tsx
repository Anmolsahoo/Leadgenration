import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  PhoneCall,
  Plus,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { LeadFollowUp, WorkAssignment } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { toast } from '../../components/ui/toast';
import { copyToClipboard } from '../../lib/clipboard';
import {
  addLeadNote,
  completeLeadFollowUp,
  getLeadActivities,
  getLeadAssignments,
  getLeadFollowUps,
  getLeadVisits,
  getSavedLead,
  getWorkAssignments,
  updateWorkAssignment,
} from '../../lib/api';
import { LeadActivityModal } from './lead-activity-modal';
import { LeadAssignmentModal } from './lead-assignment-modal';
import { LeadFollowUpModal } from './lead-followup-modal';
import { LeadVisitModal } from './lead-visit-modal';
import { WorkAssignmentModal } from './work-assignment-modal';
import { useCurrentUser } from '../auth/auth-hooks';

interface LeadDetailDrawerProps {
  leadId: string;
  userRole?: string;
  onClose: () => void;
}

export function LeadDetailDrawer({ leadId, userRole, onClose }: LeadDetailDrawerProps) {
  const authQuery = useCurrentUser();
  const currentUserId = authQuery.data?.user.id;
  const [activeTab, setActiveTab] = useState<
    'timeline' | 'visits' | 'assignments' | 'followups' | 'work' | 'notes'
  >('timeline');
  const [showAssignModal, setShowAssignModal] = useState<boolean>(false);
  const [showActivityModal, setShowActivityModal] = useState<boolean>(false);
  const [showVisitModal, setShowVisitModal] = useState<boolean>(false);
  const [showFollowUpModal, setShowFollowUpModal] = useState<boolean>(false);
  const [showWorkAssignmentModal, setShowWorkAssignmentModal] = useState<boolean>(false);
  const [editingWork, setEditingWork] = useState<WorkAssignment | null>(null);
  const [editingFollowUp, setEditingFollowUp] = useState<LeadFollowUp | null>(null);
  const [newNote, setNewNote] = useState<string>('');

  const leadQuery = useQuery({
    queryKey: ['saved-lead', leadId],
    queryFn: ({ signal }) => getSavedLead(leadId, signal),
  });

  const activitiesQuery = useQuery({
    queryKey: ['lead-activities', leadId],
    queryFn: ({ signal }) => getLeadActivities(leadId, undefined, signal),
  });

  const visitsQuery = useQuery({
    queryKey: ['lead-visits', leadId],
    queryFn: ({ signal }) => getLeadVisits(leadId, undefined, signal),
  });

  const assignmentsQuery = useQuery({
    queryKey: ['lead-assignments', leadId],
    queryFn: ({ signal }) => getLeadAssignments(leadId, signal),
  });

  const followUpsQuery = useQuery({
    queryKey: ['lead-followups', leadId],
    queryFn: ({ signal }) => getLeadFollowUps({ leadId }, signal),
  });

  const workAssignmentsQuery = useQuery({
    queryKey: ['work-assignments', leadId],
    queryFn: ({ signal }) => getWorkAssignments({ leadId }, signal),
    refetchInterval: 3000,
  });

  const workStatusMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: 'IN_PROGRESS' | 'PENDING_REVIEW' | 'APPROVED' | 'NEEDS_CORRECTION';
    }) => updateWorkAssignment(id, { status }),
    onSuccess: () => {
      void workAssignmentsQuery.refetch();
      void activitiesQuery.refetch();
    },
  });

  const lead = leadQuery.data;

  const handleAddNote = async () => {
    if (!newNote.trim()) return;
    try {
      await addLeadNote(leadId, newNote.trim());
      setNewNote('');
      void leadQuery.refetch();
      void activitiesQuery.refetch();
      toast.success('Note Added', 'Your note has been saved.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not add note.';
      toast.error('Failed to Add Note', msg);
    }
  };

  const typeIcons: Record<string, typeof Phone> = {
    CALL: PhoneCall,
    EMAIL: Mail,
    WHATSAPP: MessageSquare,
    MEETING: Calendar,
    VISIT: Navigation,
    NOTE: FileText,
    ASSIGNED: UserCheck,
    REASSIGNED: UserCheck,
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col bg-slate-900 border-l border-white/10 shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 p-5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="rounded-md bg-sky-500/10 px-2 py-0.5 text-xs font-semibold text-sky-400">
              {lead?.stage ?? 'LEAD'}
            </span>
            <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
              {lead?.status ?? 'NEW'}
            </span>
            <span className="text-xs font-semibold text-amber-400">
              Priority: {lead?.priority ?? 'MEDIUM'}
            </span>
            {lead?.source && (
              <span className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[11px] font-mono text-emerald-400">
                Source: {lead.source}
              </span>
            )}
          </div>
          <h2 className="mt-1 text-xl font-bold text-white">
            {lead?.business.name || 'Lead Details'}
          </h2>
          <p className="text-xs text-slate-400">
            {lead?.business.category} · {lead?.business.type}
            {lead?.locationSource ? ` · Location: ${lead.locationSource}` : ''}
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* Quick Action Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {(userRole === 'ADMIN' || userRole === 'LEAD_EXECUTIVE_MANAGER') && lead && (
            <Button
              variant="outline"
              className="border-sky-500/30 text-sky-300 hover:bg-sky-500/10 text-xs h-8"
              onClick={() => setShowAssignModal(true)}
            >
              <UserCheck className="mr-1.5 h-3.5 w-3.5" />
              {lead.assignedToUserId ? 'Reassign' : 'Assign Lead'}
            </Button>
          )}
          <Button
            variant="outline"
            className="border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 text-xs h-8"
            onClick={() => setShowVisitModal(true)}
          >
            <Navigation className="mr-1.5 h-3.5 w-3.5" />
            Record Visit
          </Button>
          <Button
            variant="outline"
            className="border-sky-500/30 text-sky-300 hover:bg-sky-500/10 text-xs h-8"
            onClick={() => setShowActivityModal(true)}
          >
            <PhoneCall className="mr-1.5 h-3.5 w-3.5" />
            Log Activity
          </Button>
          <Button
            variant="outline"
            className="border-amber-500/30 text-amber-300 hover:bg-amber-500/10 text-xs h-8"
            onClick={() => setShowFollowUpModal(true)}
          >
            <CalendarPlus className="mr-1.5 h-3.5 w-3.5" />
            Schedule Follow-up
          </Button>
          {userRole === 'LEAD_EXECUTIVE_MANAGER' && lead && (
            <Button
              variant="outline"
              className="border-purple-500/30 text-purple-300 hover:bg-purple-500/10 text-xs h-8"
              onClick={() => {
                setEditingWork(null);
                setShowWorkAssignmentModal(true);
              }}
            >
              <UserCheck className="mr-1.5 h-3.5 w-3.5" />
              Assign Work
            </Button>
          )}
        </div>

        {/* Lead Summary Cards */}
        {lead && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
              <p className="text-[11px] font-medium text-slate-400">Team</p>
              <p className="mt-1 text-sm font-semibold text-indigo-300 flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-indigo-400" />
                {lead.teamName || 'None'}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
              <p className="text-[11px] font-medium text-slate-400">Primary Member</p>
              <p className="mt-1 text-sm font-semibold text-white flex items-center gap-1">
                <User className="h-3.5 w-3.5 text-sky-400" />
                {lead.assignedToName || 'Unassigned'}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
              <p className="text-[11px] font-medium text-slate-400">Lead Score</p>
              <p className="mt-1 text-sm font-semibold text-sky-400">
                {lead.business.leadScore}/100
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
              <p className="text-[11px] font-medium text-slate-400">Next Follow-up</p>
              <p className="mt-1 text-xs font-medium text-amber-300">
                {lead.nextFollowUpAt || lead.followUpAt
                  ? new Date(lead.nextFollowUpAt || lead.followUpAt!).toLocaleString([], {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })
                  : 'None scheduled'}
              </p>
            </div>
          </div>
        )}

        {/* Supporting Team Members list if present */}
        {lead && lead.supportingExecutives && lead.supportingExecutives.length > 0 && (
          <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3 space-y-1.5">
            <p className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" /> Supporting Team Members ({lead.supportingExecutives.length})
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {lead.supportingExecutives.map((se) => (
                <span
                  key={se.userId}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-slate-900/80 px-2.5 py-1 text-xs text-slate-200"
                >
                  <User className="h-3 w-3 text-indigo-400" />
                  {se.userName || se.userId}
                  <span className="text-[10px] text-slate-400">({se.role})</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Business Contact Info */}
        {lead && (
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Contact Info
            </p>
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <button
                type="button"
                className="flex items-center gap-2 text-slate-300 hover:text-white text-left transition"
                onClick={() =>
                  void copyToClipboard(lead.business.phone || lead.business.mobile, 'Phone Number')
                }
                title="Click to copy phone"
              >
                <Phone className="h-3.5 w-3.5 text-slate-500" />
                {lead.business.phone || lead.business.mobile || 'No phone listed'}
              </button>
              <button
                type="button"
                className="flex items-center gap-2 text-slate-300 hover:text-white text-left transition"
                onClick={() => void copyToClipboard(lead.business.email, 'Email Address')}
                title="Click to copy email"
              >
                <Mail className="h-3.5 w-3.5 text-slate-500" />
                {lead.business.email || 'No email listed'}
              </button>
              <button
                type="button"
                className="flex items-center gap-2 text-slate-300 hover:text-white text-left col-span-2 transition"
                onClick={() =>
                  void copyToClipboard(
                    lead.business.address.fullAddress ||
                      `${lead.business.address.city || ''}, ${lead.business.address.state || ''}`,
                    'Address',
                  )
                }
                title="Click to copy address"
              >
                <MapPin className="h-3.5 w-3.5 text-slate-500" />
                {lead.business.address.fullAddress ||
                  `${lead.business.address.city || ''}, ${lead.business.address.state || ''}`}
              </button>
              {lead.business.website && (
                <div className="flex items-center gap-2 text-sky-400 col-span-2">
                  <ExternalLink className="h-3.5 w-3.5" />
                  <a
                    href={lead.business.website}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() =>
                      toast.info('Opening Website', `Opening ${lead.business.website}`)
                    }
                    className="hover:underline truncate"
                  >
                    {lead.business.website}
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div>
          <div className="flex flex-wrap border-b border-white/10 text-xs">
            <button
              onClick={() => setActiveTab('timeline')}
              className={`border-b-2 px-4 py-2 font-medium transition-all ${
                activeTab === 'timeline'
                  ? 'border-sky-400 text-sky-400'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Activity ({activitiesQuery.data?.length ?? 0})
            </button>
            <button
              onClick={() => setActiveTab('visits')}
              className={`border-b-2 px-4 py-2 font-medium transition-all ${
                activeTab === 'visits'
                  ? 'border-sky-400 text-sky-400'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Visits ({visitsQuery.data?.length ?? 0})
            </button>
            <button
              onClick={() => setActiveTab('followups')}
              className={`border-b-2 px-4 py-2 font-medium transition-all ${
                activeTab === 'followups'
                  ? 'border-amber-400 text-amber-400'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Follow-ups ({followUpsQuery.data?.length ?? 0})
            </button>
            {(userRole === 'ADMIN' || userRole === 'LEAD_EXECUTIVE_MANAGER') && (
              <button
                onClick={() => setActiveTab('assignments')}
                className={`border-b-2 px-4 py-2 font-medium transition-all ${
                  activeTab === 'assignments'
                    ? 'border-sky-400 text-sky-400'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                Assignments ({assignmentsQuery.data?.length ?? 0})
              </button>
            )}
            <button
              onClick={() => setActiveTab('work')}
              className={`border-b-2 px-4 py-2 font-medium transition-all ${
                activeTab === 'work'
                  ? 'border-purple-400 text-purple-400'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Team Work ({workAssignmentsQuery.data?.length ?? 0})
            </button>
            <button
              onClick={() => setActiveTab('notes')}
              className={`border-b-2 px-4 py-2 font-medium transition-all ${
                activeTab === 'notes'
                  ? 'border-sky-400 text-sky-400'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Notes ({lead?.notes.length ?? 0})
            </button>
          </div>

          <div className="mt-4">
            {/* Timeline Tab */}
            {activeTab === 'timeline' && (
              <div className="space-y-3">
                {activitiesQuery.data?.length === 0 && (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No activity recorded yet.
                  </p>
                )}
                {activitiesQuery.data?.map((act) => {
                  const Icon = typeIcons[act.activityType] || FileText;
                  return (
                    <div
                      key={act.id}
                      className="rounded-xl border border-white/10 bg-slate-950/40 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-semibold text-white">
                          <Icon className="h-3.5 w-3.5 text-sky-400" />
                          {act.title}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {new Date(act.occurredAt).toLocaleString([], {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </span>
                      </div>
                      {act.description && (
                        <p className="text-xs text-slate-300 whitespace-pre-wrap">
                          {act.description}
                        </p>
                      )}
                      <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                        <span>By {act.userName}</span>
                        {act.outcome && (
                          <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-300 font-medium">
                            {act.outcome}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Visits Tab */}
            {activeTab === 'visits' && (
              <div className="space-y-3">
                {visitsQuery.data?.length === 0 && (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No field visits recorded yet.
                  </p>
                )}
                {visitsQuery.data?.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-xl border border-white/10 bg-slate-950/40 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                        <Navigation className="h-3.5 w-3.5" />
                        {v.purpose}
                      </span>
                      <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-300 text-[11px]">
                        {v.outcome}
                      </span>
                    </div>
                    {v.contactPerson && (
                      <p className="text-xs text-slate-400">Person met: {v.contactPerson}</p>
                    )}
                    {v.notes && (
                      <p className="text-xs text-slate-300 whitespace-pre-wrap">{v.notes}</p>
                    )}
                    {v.nextAction && (
                      <p className="text-xs text-amber-300">Next Action: {v.nextAction}</p>
                    )}
                    <div className="flex items-center justify-between border-t border-white/5 pt-2 text-[11px] text-slate-500">
                      <span>Executive: {v.executiveName}</span>
                      <span>{v.visitDate}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Follow-ups Tab */}
            {activeTab === 'followups' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">Scheduled Follow-ups</span>
                  <Button
                    variant="outline"
                    className="h-7 text-xs border-amber-500/30 text-amber-300 hover:bg-amber-500/10 px-2"
                    onClick={() => setShowFollowUpModal(true)}
                  >
                    <CalendarPlus className="mr-1 h-3 w-3" />
                    Add Follow-up
                  </Button>
                </div>

                {followUpsQuery.data?.length === 0 && (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No follow-ups scheduled for this lead yet.
                  </p>
                )}

                {followUpsQuery.data?.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-xl border border-white/10 bg-slate-950/40 p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-semibold text-white">
                        <Clock className="h-3.5 w-3.5 text-amber-400" />
                        {new Date(f.dueAt).toLocaleString([], {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          f.status === 'COMPLETED'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : f.status === 'OVERDUE'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {f.status}
                      </span>
                    </div>

                    {f.reason && <p className="text-slate-300 whitespace-pre-wrap">{f.reason}</p>}

                    <div className="flex items-center justify-between border-t border-white/5 pt-2 text-[11px] text-slate-500">
                      <span>Assigned to: {f.assignedToName || 'Executive'}</span>
                      <div className="flex items-center gap-2">
                        {f.status !== 'COMPLETED' && (
                          <Button
                            className="h-6 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white px-2"
                            onClick={() => {
                              void (async () => {
                                try {
                                  await completeLeadFollowUp(f.id);
                                  void followUpsQuery.refetch();
                                  void leadQuery.refetch();
                                  toast.success('Completed', 'Follow-up marked as completed.');
                                } catch (err) {
                                  toast.error(
                                    'Error',
                                    err instanceof Error ? err.message : 'Failed',
                                  );
                                }
                              })();
                            }}
                          >
                            <CheckCircle2 className="mr-1 h-3 w-3" /> Mark Done
                          </Button>
                        )}
                        <button
                          className="text-slate-400 hover:text-white"
                          onClick={() => setEditingFollowUp(f)}
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Assignments Tab */}
            {activeTab === 'assignments' && (
              <div className="space-y-3">
                {assignmentsQuery.data?.length === 0 && (
                  <p className="py-6 text-center text-xs text-slate-500">No assignment history.</p>
                )}
                {assignmentsQuery.data?.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-white/10 bg-slate-950/40 p-3 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-white">
                        Assigned to <span className="text-sky-400">{a.assignedToName}</span>
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          a.status === 'ACTIVE'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">Assigned by {a.assignedByName}</p>
                    {a.reason && <p className="text-slate-300">Reason: {a.reason}</p>}
                    {a.note && <p className="text-slate-300">Note: {a.note}</p>}
                    <p className="text-[10px] text-slate-500">
                      From {new Date(a.assignedAt).toLocaleDateString()}{' '}
                      {a.endedAt ? `to ${new Date(a.endedAt).toLocaleDateString()}` : '(Current)'}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Team Work Tab */}
            {activeTab === 'work' && (
              <div className="space-y-3">
                {workAssignmentsQuery.data?.length === 0 && (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No team work assigned for this lead.
                  </p>
                )}
                {workAssignmentsQuery.data?.map((work) => (
                  <div
                    key={work.id}
                    className="rounded-xl border border-white/10 bg-slate-950/40 p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        {work.type.replace('_', ' ')}
                      </span>
                      <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 bg-sky-500/15">
                        {work.status}
                      </span>
                    </div>
                    <p className="text-slate-300">
                      Assigned to: {work.assignedToName ?? 'Sub-Executive'}
                    </p>
                    {work.instructions && (
                      <p className="text-slate-400 whitespace-pre-wrap">{work.instructions}</p>
                    )}
                    <p className="text-[10px] text-slate-500">
                      {work.dueAt ? `Due ${new Date(work.dueAt).toLocaleString()}` : 'No due date'}
                    </p>
                    {userRole === 'LEAD_EXECUTIVE_MANAGER' &&
                      !['COMPLETED', 'APPROVED', 'CANCELLED'].includes(work.status) && (
                        <Button
                          variant="outline"
                          className="h-7 px-2 text-[11px] border-purple-500/30 text-purple-300"
                          onClick={() => {
                            setEditingWork(work);
                            setShowWorkAssignmentModal(true);
                          }}
                        >
                          Reassign
                        </Button>
                      )}
                    {userRole === 'LEAD_EXECUTIVE_MANAGER' && work.status === 'PENDING_REVIEW' && (
                      <div className="flex gap-2">
                        <Button
                          className="h-7 px-2 text-[11px] bg-emerald-600 hover:bg-emerald-500"
                          onClick={() =>
                            workStatusMutation.mutate({ id: work.id, status: 'APPROVED' })
                          }
                        >
                          Approve
                        </Button>
                        <Button
                          variant="outline"
                          className="h-7 px-2 text-[11px] border-amber-500/30 text-amber-300"
                          onClick={() =>
                            workStatusMutation.mutate({ id: work.id, status: 'NEEDS_CORRECTION' })
                          }
                        >
                          Request Correction
                        </Button>
                      </div>
                    )}
                    {(userRole === 'FIELD_EXECUTIVE' || userRole === 'EXECUTIVE') &&
                      work.assignedToUserId === currentUserId &&
                      !['COMPLETED', 'APPROVED', 'CANCELLED'].includes(work.status) && (
                        <Button
                          className="h-7 px-2 text-[11px]"
                          onClick={() =>
                            workStatusMutation.mutate({
                              id: work.id,
                              status: work.status === 'ASSIGNED' ? 'IN_PROGRESS' : 'PENDING_REVIEW',
                            })
                          }
                        >
                          {work.status === 'ASSIGNED' ? 'Start Work' : 'Submit for Review'}
                        </Button>
                      )}
                  </div>
                ))}
              </div>
            )}

            {/* Notes Tab */}
            {activeTab === 'notes' && (
              <div className="space-y-4">
                <div className="flex gap-2">
                  <input
                    className="flex-1 rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                    placeholder="Add a new note..."
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleAddNote();
                    }}
                  />
                  <Button
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => void handleAddNote()}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="space-y-2">
                  {lead?.notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-white/10 bg-slate-950/40 p-3 text-xs"
                    >
                      <p className="text-slate-200 whitespace-pre-wrap">{n.body}</p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Child Modals */}
      {showAssignModal && lead && (
        <LeadAssignmentModal
          lead={lead}
          onClose={() => setShowAssignModal(false)}
          onSuccess={() => {
            void leadQuery.refetch();
            void assignmentsQuery.refetch();
            void activitiesQuery.refetch();
            toast.success('Assignment Updated', 'The lead has been assigned successfully.');
          }}
        />
      )}
      {showActivityModal && lead && (
        <LeadActivityModal
          lead={lead}
          onClose={() => setShowActivityModal(false)}
          onSuccess={() => {
            void leadQuery.refetch();
            void activitiesQuery.refetch();
            toast.success('Activity Logged', 'The executive activity has been recorded.');
          }}
        />
      )}
      {showVisitModal && lead && (
        <LeadVisitModal
          lead={lead}
          onClose={() => setShowVisitModal(false)}
          onSuccess={() => {
            void leadQuery.refetch();
            void visitsQuery.refetch();
            void activitiesQuery.refetch();
            toast.success('Visit Recorded', 'The field visit details have been saved.');
          }}
        />
      )}
      {(showFollowUpModal || editingFollowUp) && lead && (
        <LeadFollowUpModal
          lead={lead}
          existingFollowUp={editingFollowUp ?? undefined}
          onClose={() => {
            setShowFollowUpModal(false);
            setEditingFollowUp(null);
          }}
          onSuccess={() => {
            void leadQuery.refetch();
            void followUpsQuery.refetch();
            void activitiesQuery.refetch();
            toast.success('Follow-up Saved', 'The follow-up schedule has been updated.');
          }}
        />
      )}
      {showWorkAssignmentModal && lead && (
        <WorkAssignmentModal
          lead={lead}
          {...(editingWork ? { existingWork: editingWork } : {})}
          onClose={() => {
            setShowWorkAssignmentModal(false);
            setEditingWork(null);
          }}
          onSuccess={() => {
            void workAssignmentsQuery.refetch();
            void activitiesQuery.refetch();
          }}
        />
      )}
    </div>
  );
}
