import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  MessageSquare,
  Navigation,
  PhoneCall,
  Plus,
  Sparkles,
  Timer,
  UserCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import type { LeadFollowUp, LeadStatus, WorkAssignment } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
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
  listFieldVisits,
  updateSavedLead,
  updateWorkAssignment,
} from '../../lib/api';
import { LeadActivityModal } from './lead-activity-modal';
import { LeadAssignmentModal } from './lead-assignment-modal';
import { LeadFollowUpModal } from './lead-followup-modal';
import { LeadVisitModal } from './lead-visit-modal';
import { WorkAssignmentModal } from './work-assignment-modal';
import { PhoneActionDropdown } from '../search/phone-action-dropdown';
import { useCurrentUser } from '../auth/auth-hooks';
import { StartVisitModal } from '../field-ops/start-visit-modal';
import { VisitDetailsPage } from '../field-ops/visit-details-page';
import { AiBusinessIntelligenceModal } from '../ai-intelligence/ai-business-intelligence-modal';

const statuses: LeadStatus[] = [
  'NEW',
  'CONTACTED',
  'INTERESTED',
  'FOLLOW_UP',
  'PROPOSAL',
  'WON',
  'LOST',
  'OPEN',
  'ACTIVE',
  'CLOSED',
  'ARCHIVED',
];

function websiteUrl(value: string): string {
  return value.startsWith('http://') || value.startsWith('https://') ? value : `https://${value}`;
}

interface LeadDetailDrawerProps {
  leadId: string;
  userRole?: string;
  onClose: () => void;
}

export function LeadDetailDrawer({ leadId, userRole, onClose }: LeadDetailDrawerProps) {
  const queryClient = useQueryClient();
  const authQuery = useCurrentUser();
  const currentUserId = authQuery.data?.user.id;
  const [activeTab, setActiveTab] = useState<
    'timeline' | 'visits' | 'assignments' | 'followups' | 'work' | 'notes'
  >('timeline');
  const [showAssignModal, setShowAssignModal] = useState<boolean>(false);
  const [showActivityModal, setShowActivityModal] = useState<boolean>(false);
  const [showVisitModal, setShowVisitModal] = useState<boolean>(false);
  const [showStartVisitModal, setShowStartVisitModal] = useState<boolean>(false);
  const [selectedFieldVisitId, setSelectedFieldVisitId] = useState<string | null>(null);
  const [showFollowUpModal, setShowFollowUpModal] = useState<boolean>(false);
  const [showWorkAssignmentModal, setShowWorkAssignmentModal] = useState<boolean>(false);
  const [editingWork, setEditingWork] = useState<WorkAssignment | null>(null);
  const [editingFollowUp, setEditingFollowUp] = useState<LeadFollowUp | null>(null);
  const [showAiModal, setShowAiModal] = useState<boolean>(false);
  const [newNote, setNewNote] = useState<string>('');

  const leadQuery = useQuery({
    queryKey: ['saved-lead', leadId],
    queryFn: ({ signal }) => getSavedLead(leadId, signal),
  });

  const activitiesQuery = useQuery({
    queryKey: ['lead-activities', leadId],
    queryFn: ({ signal }) => getLeadActivities(leadId, undefined, signal),
  });

  const fieldVisitsQuery = useQuery({
    queryKey: ['field-visits', 'lead', leadId],
    queryFn: ({ signal }) => listFieldVisits({ leadId }, signal),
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
      void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] });
    },
  });

  const lead = leadQuery.data;

  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);

  const handleAddNote = async () => {
    if (!newNote.trim()) return;
    try {
      await addLeadNote(leadId, newNote.trim());
      setNewNote('');
      void leadQuery.refetch();
      void activitiesQuery.refetch();
      void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] });
      toast.success('Note Added', 'Your note has been saved.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not add note.';
      toast.error('Failed to Add Note', msg);
    }
  };

  const handleStatusChange = async (nextStatus: LeadStatus) => {
    try {
      setIsUpdatingStatus(true);
      await updateSavedLead(leadId, { status: nextStatus });
      void leadQuery.refetch();
      void activitiesQuery.refetch();
      void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] });
      toast.success('Status Updated', `Lead status updated to ${nextStatus}.`);
    } catch (err) {
      toast.error('Update Failed', err instanceof Error ? err.message : 'Could not update status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const typeIcons: Record<string, LucideIcon> = {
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
    <div
      aria-modal="true"
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/80 backdrop-blur-sm transition-opacity"
      role="dialog"
    >
      <button
        aria-label="Close drawer"
        className="fixed inset-0 h-full w-full cursor-default border-0 bg-transparent p-0"
        onClick={onClose}
        type="button"
      />

      <aside
        aria-label={`Lead details for ${lead?.business.name || 'Lead'}`}
        className="relative flex h-full w-full max-w-2xl flex-col border-l border-white/10 bg-slate-900 shadow-2xl"
      >
        {/* Sticky Mobile-First Header with Back Navigation & Close */}
        <div className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/10 bg-slate-900/95 px-4 py-3 sm:px-6 sm:py-4 backdrop-blur">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              aria-label="Back to saved leads"
              onClick={onClose}
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 px-2.5 text-xs text-slate-300 hover:text-white sm:h-9 sm:px-3 sm:text-sm shrink-0 border-white/15 bg-white/5 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-400 uppercase tracking-wider">
                  {lead?.stage ?? 'LEAD'}
                </span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                  {lead?.status ?? 'NEW'}
                </span>
                <span className="text-[10px] font-semibold text-amber-400">
                  {lead?.priority ?? 'MEDIUM'}
                </span>
              </div>
              <p className="truncate text-sm font-bold text-white max-w-[170px] sm:max-w-[320px]">
                {lead?.business.name || 'Lead Details'}
              </p>
            </div>
          </div>
          <Button
            aria-label="Close lead details"
            onClick={onClose}
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-slate-400 hover:bg-white/10 hover:text-white shrink-0 sm:h-9 sm:w-9"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Scrollable Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Main Title & Overview Header inside body */}
          <div className="border-b border-white/10 pb-4 space-y-2">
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
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              {lead?.business.name || 'Lead Details'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              {lead?.business.category} · {lead?.business.type}
              {lead?.locationSource ? ` · Location: ${lead.locationSource}` : ''}
            </p>
          </div>
          {/* Metrics Grid */}
          {lead && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Metric label="Lead Score" value={`${lead.business.leadScore}/100`} />
              <Metric label="Data Quality" value={`${lead.business.dataQuality}%`} />
              <Metric label="Assigned To" value={lead.assignedToName || 'Unassigned'} />
              <Metric label="Manager" value={lead.assignedManagerName || '—'} />
              <Metric label="Stage" value={lead.stage} />
              <Metric
                label="Next Follow-up"
                value={
                  lead.nextFollowUpAt || lead.followUpAt
                    ? new Date(lead.nextFollowUpAt || lead.followUpAt!).toLocaleString([], {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })
                    : 'None scheduled'
                }
              />
            </div>
          )}

          {/* Contact Details Section */}
          {lead && (
            <Section title="Contact & Address">
              <Detail label="Phone" value={lead.business.phone} />
              <Detail label="Mobile" value={lead.business.mobile} />
              <Detail label="Email" value={lead.business.email} />
              <Detail label="Website" value={lead.business.website} />
              <Detail label="Full Address" value={lead.business.address.fullAddress} />
              <Detail label="Locality" value={lead.business.address.locality} />
              <Detail label="City / District" value={`${lead.business.address.city || ''} ${lead.business.address.district ? `(${lead.business.address.district})` : ''}`} />
              <Detail label="State / Pincode" value={`${lead.business.address.state || ''} ${lead.business.address.pincode || ''}`} />
            </Section>
          )}

          {/* Source & Metadata Section */}
          {lead && (
            <Section title="Source & Tracking">
              <Detail label="Tags" value={lead.tags.length ? lead.tags.map((t) => t.name).join(', ') : 'Not listed'} />
              <Detail label="Source" value={lead.source} />
              <Detail label="Provider ID" value={lead.business.providerId} />
              <Detail label="Search Location" value={lead.business.searchLocation} />
              <Detail label="Search Radius" value={`${lead.business.searchRadiusMeters / 1000} KM`} />
              <Detail label="Saved Date" value={lead.createdAt ? new Date(lead.createdAt).toLocaleString() : 'Recently'} />
            </Section>
          )}

          {/* AI Business Intelligence Section */}
          <div className="rounded-xl border border-indigo-500/30 bg-gradient-to-r from-indigo-500/10 via-sky-500/10 to-slate-900/40 p-4 space-y-3 shadow-inner">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 shrink-0">
                  <Sparkles className="h-4 w-4 text-sky-400" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-xs font-bold text-white tracking-wide">
                      AI Business Intelligence
                    </h4>
                    <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-sky-300 border border-sky-500/30 uppercase">
                      New
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Automated website research, signal discovery & audit
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => setShowAiModal(true)}
                className="bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-semibold shadow-md shadow-sky-500/20 text-xs gap-1.5 h-8"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI Business Intelligence</span>
              </Button>
            </div>
          </div>

          {/* Quick Actions Grid matching BusinessDetailsDrawer & Screenshot */}
          <div className="pt-2 border-t border-white/10 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-[.16em] text-sky-300">
              Quick Actions
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                variant="outline"
                className="border-indigo-500/40 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 hover:text-white"
                onClick={() => setShowAiModal(true)}
              >
                <Sparkles className="mr-1.5 h-4 w-4 text-sky-400" />
                AI Business Intelligence
              </Button>
              <PhoneActionDropdown
                businessName={lead?.business.name}
                phone={lead?.business.phone || lead?.business.mobile}
              />
              <Button
                disabled={!(lead?.business.phone || lead?.business.mobile)}
                onClick={() =>
                  void copyToClipboard(
                    lead?.business.phone || lead?.business.mobile,
                    'Phone Number',
                  )
                }
                variant="outline"
              >
                Copy Phone
              </Button>
              <Button
                disabled={!lead?.business.email}
                onClick={() => void copyToClipboard(lead?.business.email, 'Email Address')}
                variant="outline"
              >
                Copy Email
              </Button>
              <Button
                disabled={!lead?.business.address.fullAddress}
                onClick={() =>
                  void copyToClipboard(lead?.business.address.fullAddress, 'Address')
                }
                variant="outline"
              >
                Copy Address
              </Button>
              <Button
                disabled={!lead?.business.website}
                asChild={Boolean(lead?.business.website)}
                variant="outline"
              >
                {lead?.business.website ? (
                  <a
                    href={websiteUrl(lead.business.website)}
                    rel="noreferrer"
                    target="_blank"
                    onClick={() =>
                      toast.info('Opening Website', `Opening ${lead.business.website}`)
                    }
                  >
                    <ExternalLink className="h-4 w-4" />
                    Visit Website
                  </a>
                ) : (
                  <span>Visit Website</span>
                )}
              </Button>
              <Button asChild variant="outline">
                <a
                  href={
                    lead
                      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          `${lead.business.name}, ${lead.business.address.fullAddress || lead.business.address.city || ''}`,
                        )}`
                      : '#'
                  }
                  rel="noreferrer"
                  target="_blank"
                  onClick={() =>
                    toast.info(
                      'Opening Google Maps',
                      `Navigating to ${lead?.business.name}...`,
                    )
                  }
                >
                  <MapPin className="h-4 w-4" />
                  View on Google Maps
                </a>
              </Button>

              {/* Lead Operations Actions */}
              {(userRole === 'ADMIN' || userRole === 'LEAD_EXECUTIVE_MANAGER') && (
                <Button
                  variant="outline"
                  className="border-sky-500/30 text-sky-300 hover:bg-sky-500/10"
                  onClick={() => setShowAssignModal(true)}
                >
                  <UserCheck className="mr-1.5 h-4 w-4" />
                  {lead?.assignedToUserId ? 'Reassign Lead' : 'Assign Lead'}
                </Button>
              )}
              <Button
                variant="outline"
                className="border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10"
                onClick={() => setShowStartVisitModal(true)}
              >
                <CalendarCheck className="mr-1.5 h-4 w-4" />
                Start Visit
              </Button>
              <Button
                variant="outline"
                className="border-sky-500/30 text-sky-300 hover:bg-sky-500/10"
                onClick={() => setShowActivityModal(true)}
              >
                <PhoneCall className="mr-1.5 h-4 w-4" />
                Log Activity
              </Button>
              <Button
                variant="outline"
                className="border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
                onClick={() => setShowFollowUpModal(true)}
              >
                <CalendarPlus className="mr-1.5 h-4 w-4" />
                Schedule Follow-up
              </Button>
              {userRole === 'LEAD_EXECUTIVE_MANAGER' && (
                <Button
                  variant="outline"
                  className="border-purple-500/30 text-purple-300 hover:bg-purple-500/10"
                  onClick={() => {
                    setEditingWork(null);
                    setShowWorkAssignmentModal(true);
                  }}
                >
                  <UserCheck className="mr-1.5 h-4 w-4" />
                  Assign Work
                </Button>
              )}

              {/* Status Select Dropdown */}
              <select
                className="h-11 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm text-white focus:border-sky-500 focus:outline-none"
                value={lead?.status ?? 'NEW'}
                onChange={(event) => void handleStatusChange(event.target.value as LeadStatus)}
                disabled={isUpdatingStatus}
              >
                {statuses.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {/* Add Note Bar */}
            <div className="mt-3 flex gap-2">
              <Input
                placeholder="Add a note (press Enter to save)"
                value={newNote}
                onChange={(event) => setNewNote(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void handleAddNote();
                  }
                }}
              />
              <Button
                disabled={!newNote.trim()}
                onClick={() => void handleAddNote()}
              >
                Add Note
              </Button>
            </div>
          </div>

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
                  ? 'border-emerald-400 text-emerald-400'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Visits ({(fieldVisitsQuery.data?.length ?? 0) + (visitsQuery.data?.length ?? 0)})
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
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">Field Visits</span>
                  <Button
                    variant="outline"
                    className="h-7 text-xs border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 px-2"
                    onClick={() => setShowStartVisitModal(true)}
                  >
                    <Plus className="mr-1 h-3 w-3" />
                    Start Visit
                  </Button>
                </div>

                {fieldVisitsQuery.data?.length === 0 && (!visitsQuery.data || visitsQuery.data.length === 0) && (
                  <div className="rounded-xl border border-dashed border-white/10 p-6 text-center">
                    <CalendarCheck className="mx-auto h-8 w-8 text-slate-600 mb-2" />
                    <p className="text-xs text-slate-400 font-medium">No visits recorded for this lead yet.</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Start a visit to check-in, record load requirements, client notes, and photos.
                    </p>
                    <Button
                      size="sm"
                      className="mt-3 text-xs bg-emerald-600 hover:bg-emerald-500 text-white"
                      onClick={() => setShowStartVisitModal(true)}
                    >
                      <Plus className="mr-1 h-3 w-3" />
                      Start Visit
                    </Button>
                  </div>
                )}

                {/* Field Visits list */}
                {fieldVisitsQuery.data?.map((v) => (
                  <div
                    key={v.id}
                    onClick={() => setSelectedFieldVisitId(v.id)}
                    className="rounded-xl border border-white/10 bg-slate-950/40 p-3.5 space-y-2 hover:border-emerald-500/40 hover:bg-slate-900/60 transition cursor-pointer group"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-sky-400 bg-sky-500/10 px-1.5 py-0.5 rounded border border-sky-500/20">
                          {v.visitId ?? 'VIS-XXXX'}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 font-semibold text-[11px] border ${
                            v.status === 'ACTIVE'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 animate-pulse'
                              : v.status === 'COMPLETED'
                                ? 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                                : 'bg-red-500/20 text-red-300 border-red-500/30'
                          }`}
                        >
                          {v.status === 'ACTIVE' ? '● Active' : v.status}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 group-hover:text-emerald-400 transition flex items-center gap-1 font-medium">
                        View Details →
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">{v.purpose || 'Client Visit'}</span>
                      {v.durationMinutes ? (
                        <span className="flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                          <Timer className="h-3 w-3 text-slate-500" />
                          {v.durationMinutes} mins
                        </span>
                      ) : null}
                    </div>

                    {(v.outcome || v.summary) && (
                      <p className="text-xs text-slate-300 bg-white/5 rounded-lg p-2 mt-1">
                        {v.summary || v.outcome}
                      </p>
                    )}

                    <div className="flex items-center justify-between border-t border-white/5 pt-1.5 text-[11px] text-slate-500">
                      <span>
                        Executive: <strong className="text-slate-400">{v.executiveName}</strong>
                      </span>
                      <span>{v.scheduledDate}</span>
                    </div>
                  </div>
                ))}

                {/* Legacy visits fallback */}
                {visitsQuery.data?.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-xl border border-white/10 bg-slate-950/40 p-3.5 space-y-2 opacity-80"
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
                      <span className="flex items-center gap-1 text-slate-400">
                        <Clock className="h-3 w-3 text-emerald-400" />
                        {v.visitDate && v.visitDate.includes('T')
                          ? new Date(v.visitDate).toLocaleString([], {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : v.visitDate || 'Recorded'}
                      </span>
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
                                  void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
                                  void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
                                  void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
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
                  <Input
                    placeholder="Add a new note..."
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleAddNote();
                      }
                    }}
                  />
                  <Button
                    size="icon"
                    className="h-9 w-9 shrink-0"
                    onClick={() => void handleAddNote()}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <div className="space-y-2">
                  {lead?.notes.length === 0 && (
                    <p className="py-4 text-center text-xs text-slate-500">No notes yet.</p>
                  )}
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

        {/* Bottom Back Button specifically matching the design in screenshot */}
        <div className="pt-3 border-t border-white/10">
          <Button
            variant="outline"
            onClick={onClose}
            className="w-full flex items-center justify-center gap-2 py-3 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Saved Leads
          </Button>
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
            void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
            void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
            void queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] });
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
            void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
            void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
            void queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
            void queryClient.invalidateQueries({ queryKey: ['field-ops-activity-logs'] });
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
            void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
            void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
            void queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
            void queryClient.invalidateQueries({ queryKey: ['field-ops-activity-logs'] });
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
            void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
            void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
            void queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visit-date-stats'] });
            void queryClient.invalidateQueries({ queryKey: ['field-visit-month-summary'] });
            void queryClient.invalidateQueries({ queryKey: ['field-ops-activity-logs'] });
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
            void queryClient.invalidateQueries({ queryKey: ['lead-overview'] });
            void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
            void queryClient.invalidateQueries({ queryKey: ['saved-leads-dashboard'] });
          }}
        />
      )}
      {showStartVisitModal && lead && (
        <StartVisitModal
          preselectedLead={{
            id: lead.id,
            name: lead.business.name,
            ...(lead.business.name ? { company: lead.business.name } : {}),
            ...(lead.business.phone ? { phone: lead.business.phone } : {}),
          }}
          onClose={() => setShowStartVisitModal(false)}
          onCreated={(created) => {
            setShowStartVisitModal(false);
            void fieldVisitsQuery.refetch();
            void activitiesQuery.refetch();
            void leadQuery.refetch();
            setSelectedFieldVisitId(created.id);
          }}
        />
      )}
      {selectedFieldVisitId && (
        <VisitDetailsPage
          visitIdOverride={selectedFieldVisitId}
          isDrawer
          onClose={() => {
            setSelectedFieldVisitId(null);
            void fieldVisitsQuery.refetch();
            void activitiesQuery.refetch();
            void leadQuery.refetch();
          }}
        />
      )}
      {/* AI Business Intelligence Modal */}
      {showAiModal && lead && (
        <AiBusinessIntelligenceModal
          lead={lead}
          isOpen={showAiModal}
          onClose={() => setShowAiModal(false)}
        />
      )}
      </aside>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4 pt-4 border-t border-white/10">
      <h3 className="text-xs font-bold uppercase tracking-[.16em] text-sky-300">{title}</h3>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">{children}</dl>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
      <p className="text-[11px] font-medium text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold text-white">{value}</p>
    </div>
  );
}

function Detail({
  label,
  value,
  missing = 'Not listed',
}: {
  label: string;
  value: string | null | undefined;
  missing?: string;
}) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 break-words text-xs text-slate-200">{value || missing}</dd>
    </div>
  );
}
