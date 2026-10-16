import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileCheck,
  FileSpreadsheet,
  FileText,
  ListTodo,
  MessageSquare,
  Package,
  Plus,
  RotateCcw,
  Save,
  Tag,
  Target,
  Timer,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import type { ActionPlanItem, VisitAttachment, VisitAttachmentCategory } from '@leadsphere/contracts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { SelectDropdown } from '../../components/ui/select-dropdown';
import { toast } from '../../components/ui/toast';
import {
  addVisitActionPlan,
  uploadVisitFileToStorage,
  completeVisitActionPlan,
  convertVisitToSavedLead,
  deleteVisitAttachment,
  getFieldVisit,
  listVisitAttachments,
  rescheduleVisitActionPlan,
  updateActiveVisit,
} from '../../lib/api';
import { CheckoutModal } from './checkout-modal';
import { exportVisitsToExcel } from './visit-exports';
import { LeadDetailDrawer } from '../leads/lead-detail-drawer';

const actionTypeOptions = [
  { value: 'PRICE_QUOTATION', label: '💰 Price Quotation / Proposal' },
  { value: 'FOLLOW_UP_CALL', label: '📞 Follow-up Phone Call' },
  { value: 'MEETING_REVISIT', label: '🤝 Second Meeting / Re-visit' },
  { value: 'DEMO_PRESENTATION', label: '💻 Demo / Product Presentation' },
  { value: 'AUDIT_INSPECTION', label: '🔍 Site Audit / Inspection' },
  { value: 'STRATEGY_MEETING', label: '📋 Contract / Strategy Meeting' },
  { value: 'EMAIL', label: '✉️ Send Formal Email / Docs' },
  { value: 'OTHER', label: '📌 Other Action Plan' },
];

const priorityOptions = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'URGENT', label: 'Urgent 🔥' },
];

interface VisitDetailsPageProps {
  visitIdOverride?: string;
  isDrawer?: boolean;
  onClose?: () => void;
}

export function VisitDetailsPage({ visitIdOverride, isDrawer, onClose }: VisitDetailsPageProps) {
  const params = useParams<{ visitId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const visitId = visitIdOverride || params.visitId;

  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'notes' | 'action-plan' | 'photos' | 'audit' | 'strategy-plan' | 'summary'
  >('notes');

  // Visit notes and feedback form state
  const [clientRequirements, setClientRequirements] = useState('');
  const [discussionNotes, setDiscussionNotes] = useState('');
  const [clientFeedback, setClientFeedback] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  // Preview lightbox state
  const [previewAttachment, setPreviewAttachment] = useState<VisitAttachment | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isDocDragOver, setIsDocDragOver] = useState(false);

  // Document dropdown state
  const [isDocDropdownOpen, setIsDocDropdownOpen] = useState(false);
  const docDropdownBtnRef = useRef<HTMLButtonElement | null>(null);
  const docDropdownRef = useRef<HTMLDivElement | null>(null);
  const [dropdownCoords, setDropdownCoords] = useState<{ top: number; left: number } | null>(null);

  const toggleDocDropdown = () => {
    if (!isDocDropdownOpen && docDropdownBtnRef.current) {
      const rect = docDropdownBtnRef.current.getBoundingClientRect();
      const menuWidth = 260;
      let left = rect.left;
      if (left + menuWidth > window.innerWidth - 16) {
        left = Math.max(16, rect.right - menuWidth);
      }
      setDropdownCoords({
        top: rect.bottom + 6,
        left,
      });
      setIsDocDropdownOpen(true);
    } else {
      setIsDocDropdownOpen(false);
    }
  };

  // Outside click & window scroll/resize to close doc dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        docDropdownRef.current &&
        !docDropdownRef.current.contains(target) &&
        docDropdownBtnRef.current &&
        !docDropdownBtnRef.current.contains(target)
      ) {
        setIsDocDropdownOpen(false);
      }
    }
    function handleScrollOrResize() {
      if (isDocDropdownOpen) {
        setIsDocDropdownOpen(false);
      }
    }
    if (isDocDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('scroll', handleScrollOrResize, true);
      window.addEventListener('resize', handleScrollOrResize);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        window.removeEventListener('scroll', handleScrollOrResize, true);
        window.removeEventListener('resize', handleScrollOrResize);
      };
    }
    return undefined;
  }, [isDocDropdownOpen]);

  // Saved Lead integration state
  const [selectedLeadIdForDrawer, setSelectedLeadIdForDrawer] = useState<string | null>(null);
  const [isConvertingLead, setIsConvertingLead] = useState(false);

  // Phase 2: Action Plan states
  const [showAddActionModal, setShowAddActionModal] = useState(false);
  const [actionForm, setActionForm] = useState({
    actionType: 'FOLLOW_UP_CALL',
    title: '',
    dueAt: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
    priority: 'MEDIUM' as 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT',
    notes: '',
  });

  const [rescheduleTarget, setRescheduleTarget] = useState<ActionPlanItem | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    newDueAt: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
    reason: '',
  });

  const [completeTarget, setCompleteTarget] = useState<ActionPlanItem | null>(null);
  const [completionNotes, setCompletionNotes] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const auditFileInputRef = useRef<HTMLInputElement | null>(null);
  const strategyFileInputRef = useRef<HTMLInputElement | null>(null);

  const { data: visit, isLoading, error } = useQuery({
    queryKey: ['field-visit', visitId],
    queryFn: () => getFieldVisit(visitId!),
    enabled: Boolean(visitId),
  });

  const { data: attachments = [] } = useQuery({
    queryKey: ['field-visit-attachments', visitId],
    queryFn: () => listVisitAttachments(visitId!),
    enabled: Boolean(visitId),
  });

  // Sync state when visit loads
  useEffect(() => {
    if (visit) {
      setClientRequirements(visit.clientRequirements || '');
      setDiscussionNotes(visit.discussionNotes || '');
      setClientFeedback(visit.clientFeedback || '');
      setIsDirty(false);
    }
  }, [visit]);

  // Live timer for active visits
  const [nowTime, setNowTime] = useState(Date.now());
  useEffect(() => {
    if (visit?.status !== 'ACTIVE') return undefined;
    const interval = setInterval(() => setNowTime(Date.now()), 15000);
    return () => clearInterval(interval);
  }, [visit?.status]);

  const activeDurationMinutes = useMemo(() => {
    if (!visit?.checkInTime) return 0;
    const start = new Date(visit.checkInTime).getTime();
    return Math.max(1, Math.round((nowTime - start) / 60000));
  }, [visit?.checkInTime, nowTime]);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateActiveVisit(visitId!, {
        clientRequirements,
        discussionNotes,
        clientFeedback,
      }),
    onSuccess: () => {
      setIsDirty(false);
      toast.success('Notes & Feedback Saved', 'Discussion notes, feedback, and requirements saved.');
      void queryClient.invalidateQueries({ queryKey: ['field-visit', visitId] });
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
    },
    onError: (err) => {
      toast.error('Save Failed', err instanceof Error ? err.message : 'Could not save changes.');
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (payload: { file: File; category: VisitAttachmentCategory }) =>
      uploadVisitFileToStorage(visitId!, payload.file, payload.category),
    onSuccess: (newAtt) => {
      toast.success('File Uploaded', `${newAtt.name} saved to cloud storage.`);
      void queryClient.invalidateQueries({ queryKey: ['field-visit-attachments', visitId] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit', visitId] });
    },
    onError: (err) => {
      toast.error('Upload Failed', err instanceof Error ? err.message : 'Could not upload file.');
    },
  });

  const deleteAttachmentMutation = useMutation({
    mutationFn: (attachmentId: string) => deleteVisitAttachment(visitId!, attachmentId),
    onSuccess: () => {
      toast.success('Deleted', 'Attachment removed.');
      void queryClient.invalidateQueries({ queryKey: ['field-visit-attachments', visitId] });
      void queryClient.invalidateQueries({ queryKey: ['field-visit', visitId] });
    },
    onError: (err) => {
      toast.error('Delete Failed', err instanceof Error ? err.message : 'Could not delete attachment.');
    },
  });

  const addActionMutation = useMutation({
    mutationFn: () =>
      addVisitActionPlan(visitId!, {
        actionType: actionForm.actionType as any,
        title: actionForm.title.trim(),
        dueAt: actionForm.dueAt,
        priority: actionForm.priority,
        notes: actionForm.notes.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Action Plan Added', 'New follow-up action scheduled.');
      setShowAddActionModal(false);
      setActionForm({
        actionType: 'FOLLOW_UP_CALL',
        title: '',
        dueAt: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
        priority: 'MEDIUM',
        notes: '',
      });
      void queryClient.invalidateQueries({ queryKey: ['field-visit', visitId] });
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
    },
    onError: (err) => {
      toast.error('Failed to Add Action', err instanceof Error ? err.message : 'Could not add action plan.');
    },
  });

  const completeActionMutation = useMutation({
    mutationFn: () =>
      completeVisitActionPlan(visitId!, completeTarget!.id, {
        completionNotes: completionNotes.trim(),
      }),
    onSuccess: () => {
      toast.success('Action Completed', 'Action marked as completed.');
      setCompleteTarget(null);
      setCompletionNotes('');
      void queryClient.invalidateQueries({ queryKey: ['field-visit', visitId] });
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
    },
    onError: (err) => {
      toast.error('Failed to Complete', err instanceof Error ? err.message : 'Could not complete action.');
    },
  });

  const rescheduleActionMutation = useMutation({
    mutationFn: () =>
      rescheduleVisitActionPlan(visitId!, rescheduleTarget!.id, {
        newDueAt: rescheduleForm.newDueAt,
        reason: rescheduleForm.reason.trim(),
      }),
    onSuccess: () => {
      toast.success('Action Rescheduled', 'Due date updated with audit history.');
      setRescheduleTarget(null);
      setRescheduleForm({
        newDueAt: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
        reason: '',
      });
      void queryClient.invalidateQueries({ queryKey: ['field-visit', visitId] });
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
    },
    onError: (err) => {
      toast.error('Reschedule Failed', err instanceof Error ? err.message : 'Could not reschedule action.');
    },
  });

  const handlePhotoUpload = (file: File) => {
    if (file.size > 20 * 1024 * 1024) {
      toast.error('File Too Large', `${file.name} exceeds maximum size of 20MB.`);
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('Invalid File Type', `${file.name} is not an image file (JPG, PNG, WebP).`);
      return;
    }
    uploadMutation.mutate({
      file,
      category: 'PHOTO',
    });
  };

  const handleMultiplePhotos = (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    list.forEach((file) => handlePhotoUpload(file));
  };

  const handleDownloadAllPhotos = () => {
    if (photos.length === 0) return;
    photos.forEach((photo, idx) => {
      const targetUrl = photo.url || photo.dataUrl;
      if (!targetUrl) return;
      setTimeout(() => {
        const a = document.createElement('a');
        a.href = targetUrl;
        a.download = photo.name || `visit-photo-${idx + 1}.jpg`;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }, idx * 250);
    });
    toast.success('Downloading', `Extracting ${photos.length} photo(s) to your local downloads folder.`);
  };

  const handleDocumentUpload = (file: File, category: 'AUDIT' | 'STRATEGY_PLAN') => {
    if (file.size > 50 * 1024 * 1024) {
      toast.error('File Too Large', `${file.name} exceeds maximum size of 50MB.`);
      return;
    }
    uploadMutation.mutate({
      file,
      category,
    });
  };

  const handleMultipleDocuments = (files: FileList | File[], category: 'AUDIT' | 'STRATEGY_PLAN') => {
    const list = Array.from(files);
    if (list.length === 0) return;
    list.forEach((file) => handleDocumentUpload(file, category));
  };

  const handleDownloadAllDocuments = (docs: VisitAttachment[], label: string) => {
    if (docs.length === 0) return;
    docs.forEach((doc, idx) => {
      const targetUrl = doc.url || doc.dataUrl;
      if (!targetUrl) return;
      setTimeout(() => {
        const a = document.createElement('a');
        a.href = targetUrl;
        a.download = doc.name || `${label.toLowerCase()}-doc-${idx + 1}`;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }, idx * 250);
    });
    toast.success('Downloading', `Extracting ${docs.length} ${label} file(s) to your local downloads folder.`);
  };

  const handleConvertToLead = async () => {
    if (!visit?.id) return;
    try {
      setIsConvertingLead(true);
      const res = await convertVisitToSavedLead(visit.id);
      toast.success('Lead Created & Connected', `${res.visit.leadName || 'Lead'} is now in your Saved Leads CRM.`);
      void queryClient.invalidateQueries({ queryKey: ['field-visit', visitId] });
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      void queryClient.invalidateQueries({ queryKey: ['saved-leads'] });
      if (res.leadId) {
        setSelectedLeadIdForDrawer(res.leadId);
      }
    } catch (err) {
      toast.error('Conversion Failed', err instanceof Error ? err.message : 'Could not create lead.');
    } finally {
      setIsConvertingLead(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-sky-400 border-t-transparent mx-auto" />
          <p className="text-xs text-slate-400">Loading visit details...</p>
        </div>
      </div>
    );
  }

  if (error || !visit) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-rose-400">Visit not found or access denied.</p>
        <Button size="sm" variant="outline" onClick={() => (onClose ? onClose() : navigate('/field-ops/visits'))}>
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Visits
        </Button>
      </div>
    );
  }

  const isActive = visit.status === 'ACTIVE';
  const isCompleted = visit.status === 'COMPLETED';

  const photos = attachments.filter((a) => a.category === 'PHOTO');
  const auditDocs = attachments.filter((a) => a.category === 'AUDIT');
  const strategyDocs = attachments.filter((a) => a.category === 'STRATEGY_PLAN');

  const handleBack = () => {
    if (onClose) {
      onClose();
    } else {
      void navigate('/field-ops/visits');
    }
  };

  const content = (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100 overflow-hidden">
      {/* Top Banner & Header */}
      <div className="shrink-0 border-b border-white/10 bg-slate-900/90 backdrop-blur-md px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={handleBack}
              className="rounded-xl border border-white/10 bg-white/5 p-1.5 text-slate-400 hover:text-white hover:bg-white/10 transition"
              title="Back to previous screen"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-sky-500/20 px-2 py-0.5 font-mono text-xs font-bold text-sky-300 border border-sky-500/30">
                  {visit.visitId || 'VIS-XXXX'}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold border ${
                    isActive
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 animate-pulse'
                      : isCompleted
                        ? 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                        : 'bg-red-500/20 text-red-300 border-red-500/30'
                  }`}
                >
                  {isActive ? '● Active Visit' : visit.status}
                </span>
                {isActive && (
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                    <Timer className="h-3 w-3" />
                    {activeDurationMinutes} mins
                  </span>
                )}
                {isCompleted && visit.durationMinutes && (
                  <span className="text-[11px] font-medium text-slate-400">
                    Duration: <strong className="text-slate-200">{visit.durationMinutes} mins</strong>
                  </span>
                )}
              </div>
              <h1 className="text-base sm:text-lg font-bold text-white truncate mt-0.5">
                {visit.leadName || visit.clientName || 'Client Visit'}
              </h1>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                try {
                  await exportVisitsToExcel([visit], (visit.visitId || visit.id).toLowerCase());
                  toast.success('Excel Downloaded', 'Exported visit details to Excel.');
                } catch (err) {
                  toast.error('Export Failed', err instanceof Error ? err.message : 'Error generating Excel file');
                }
              }}
              className="text-xs border-white/10 text-slate-300 hover:bg-white/5 hover:text-emerald-300 gap-1.5 h-8 rounded-lg"
              title="Export this visit to Excel (.xlsx)"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Export</span> Excel
            </Button>
            {isDirty && (
              <Button
                size="sm"
                onClick={() => updateMutation.mutate()}
                disabled={updateMutation.isPending}
                className="text-xs bg-sky-600 hover:bg-sky-500 text-white gap-1.5 h-8 font-semibold shadow-md"
              >
                <Save className="h-3.5 w-3.5" />
                {updateMutation.isPending ? 'Saving...' : 'Save Notes'}
              </Button>
            )}
            {isActive && (
              <Button
                size="sm"
                onClick={() => setShowCheckoutModal(true)}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold gap-1.5 shadow-lg shadow-emerald-900/40 text-xs px-3.5 h-8"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Complete Visit
              </Button>
            )}
            {onClose && (
              <button
                onClick={onClose}
                className="rounded-xl border border-white/10 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Metadata summary chips */}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-400 border-t border-white/5 pt-2.5">
          <span className="flex items-center gap-1">
            <User className="h-3.5 w-3.5 text-slate-500" />
            Executive: <strong className="text-slate-200">{visit.executiveName || 'Executive'}</strong>
          </span>
          {visit.teamName && (
            <span className="flex items-center gap-1">
              <Package className="h-3.5 w-3.5 text-slate-500" />
              Team: <span className="text-slate-300">{visit.teamName}</span>
            </span>
          )}
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-slate-500" />
            Date: <span className="text-slate-300">{visit.scheduledDate}</span>
          </span>
          {visit.completedAt && (
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-emerald-400" />
              Completed: <span className="text-slate-300">{new Date(visit.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </span>
          )}
          {visit.outcome && (
            <span className="rounded bg-sky-500/10 px-2 py-0.5 text-sky-300 font-semibold border border-sky-500/20">
              {visit.outcome}
            </span>
          )}
        </div>

        {/* CRM Saved Lead Connection Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/20 bg-gradient-to-r from-sky-950/40 via-slate-900/60 to-slate-900/40 p-2.5 sm:px-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400">
              <Briefcase className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-200 truncate">
                  {visit.leadId ? (visit.leadName || 'Connected CRM Lead') : (visit.clientCompany || visit.clientName || 'Direct Walk-in Client')}
                </span>
                {visit.leadId ? (
                  <span className="rounded bg-sky-500/15 border border-sky-500/30 px-2 py-0.5 text-[10px] font-semibold text-sky-300 uppercase tracking-wider">
                    CRM Lead
                  </span>
                ) : (
                  <span className="rounded bg-slate-800 border border-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                    Not in CRM
                  </span>
                )}
              </div>
              <div className="flex items-center flex-wrap gap-2 text-[11px] text-slate-400 mt-0.5">
                {visit.leadId ? (
                  <>
                    <span>CRM Stage: <strong className="text-slate-200">{visit.leadStage || 'QUALIFIED'}</strong></span>
                    {visit.leadStatus && <span>• Status: <span className="text-slate-300 font-medium">{visit.leadStatus}</span></span>}
                    {visit.leadPriority && (
                      <span className="flex items-center gap-1">
                        • Priority:{' '}
                        <span
                          className={`rounded px-1.5 py-0.2 text-[10px] font-semibold ${
                            visit.leadPriority === 'HIGH'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              : visit.leadPriority === 'URGENT'
                                ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                                : 'bg-slate-700/60 text-slate-300'
                          }`}
                        >
                          {visit.leadPriority}
                        </span>
                      </span>
                    )}
                  </>
                ) : (
                  <span>Direct client visit without CRM lead record. Convert to track pipeline & follow-ups.</span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {visit.leadId ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setSelectedLeadIdForDrawer(visit.leadId)}
                className="h-7 text-xs border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/25 hover:text-sky-100 gap-1.5 rounded-lg shadow-sm"
              >
                <ExternalLink className="h-3 w-3" />
                View CRM Lead Details
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={handleConvertToLead}
                disabled={isConvertingLead}
                className="h-7 text-xs bg-sky-600 hover:bg-sky-500 text-white font-medium gap-1.5 rounded-lg shadow-sm"
              >
                <Plus className="h-3 w-3" />
                {isConvertingLead ? 'Saving...' : 'Save as CRM Lead'}
              </Button>
            )}
          </div>
        </div>
      </div>
      {/* Tabs */}
      <div className="shrink-0 border-b border-white/10 bg-slate-900/90 px-4 sm:px-6 relative z-30">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 py-2">
          <button
            type="button"
            onClick={() => setActiveTab('notes')}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition border ${
              activeTab === 'notes'
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/30 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border-transparent'
            }`}
          >
            📝 Discussion & Notes
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('action-plan')}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition border ${
              activeTab === 'action-plan'
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/30 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border-transparent'
            }`}
          >
            🎯 Action Plan ({(visit.actionPlans || []).length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('photos')}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition border ${
              activeTab === 'photos'
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/30 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border-transparent'
            }`}
          >
            📷 Photos ({photos.length})
          </button>

          {/* Right side of Photos: Document Dropdown Button (Audit & Strategy Plan) */}
          <div className="relative inline-block">
            <button
              ref={docDropdownBtnRef}
              type="button"
              onClick={toggleDocDropdown}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition border ${
                activeTab === 'audit' || activeTab === 'strategy-plan'
                  ? 'bg-sky-500/25 text-sky-200 border-sky-500/40 shadow-sm ring-1 ring-sky-400/20'
                  : isDocDropdownOpen
                    ? 'bg-slate-800 text-white border-white/25 shadow-sm'
                    : 'text-slate-300 hover:text-white bg-slate-800/60 hover:bg-slate-800 border-white/10'
              }`}
            >
              <FileText className="h-3.5 w-3.5 text-sky-400" />
              <span>
                {activeTab === 'audit'
                  ? `📋 Audit (${auditDocs.length})`
                  : activeTab === 'strategy-plan'
                    ? `📊 Strategy Plan (${strategyDocs.length})`
                    : `📑 Docs & Plans (${auditDocs.length + strategyDocs.length})`}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${
                  isDocDropdownOpen ? 'rotate-180 text-sky-300' : ''
                }`}
              />
            </button>
          </div>

          {isCompleted && (
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition border ${
                activeTab === 'summary'
                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border-transparent'
              }`}
            >
              Visit Summary
            </button>
          )}
        </div>
      </div>

      {/* Document Portal Dropdown (Audit & Strategy Plan) - Rendered into body with z-[99999] so it can never be clipped or hidden */}
      {isDocDropdownOpen &&
        dropdownCoords &&
        createPortal(
          <div
            ref={docDropdownRef}
            style={{
              position: 'fixed',
              top: `${dropdownCoords.top}px`,
              left: `${dropdownCoords.left}px`,
              zIndex: 99999,
            }}
            className="w-64 rounded-xl border border-white/20 bg-slate-900/98 p-2 shadow-2xl backdrop-blur-2xl ring-1 ring-black/80 animate-in fade-in-0 zoom-in-95 duration-100"
          >
            <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-white/10 mb-1 flex items-center justify-between">
              <span>Upload Documents</span>
              <span className="text-[9px] font-normal text-slate-500">Local format</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTab('audit');
                setIsDocDropdownOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                activeTab === 'audit'
                  ? 'bg-sky-500/20 text-sky-300 font-semibold'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <FileCheck className="h-4 w-4" />
                </div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-white">Audit</div>
                  <div className="text-[10px] text-slate-400">Reports & Compliance</div>
                </div>
              </div>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-300 font-mono">
                {auditDocs.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('strategy-plan');
                setIsDocDropdownOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition mt-1 ${
                activeTab === 'strategy-plan'
                  ? 'bg-sky-500/20 text-sky-300 font-semibold'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  <FileSpreadsheet className="h-4 w-4" />
                </div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-white">Strategy Plan</div>
                  <div className="text-[10px] text-slate-400">Proposals & Roadmaps</div>
                </div>
              </div>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-300 font-mono">
                {strategyDocs.length}
              </span>
            </button>
          </div>,
          document.body,
        )}

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
        {/* TAB 1: DISCUSSION NOTES, CLIENT FEEDBACK & REQUIREMENTS */}
        {activeTab === 'notes' && (
          <div className="space-y-5 max-w-4xl">
            {/* Header with Save Button */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-sky-400" />
                  Visit Discussion, Client Feedback & Notes
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Type and update your meeting notes, customer feedback, and requirements anytime.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => updateMutation.mutate()}
                disabled={updateMutation.isPending}
                className="h-8 text-xs bg-sky-600 hover:bg-sky-500 text-white font-semibold gap-1.5 shadow-md shrink-0"
              >
                <Save className="h-3.5 w-3.5" />
                {updateMutation.isPending ? 'Saving...' : isDirty ? 'Save Changes' : 'Save Notes'}
              </Button>
            </div>

            {/* Discussion Notes */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-white flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-sky-400" />
                  Discussion Notes
                </label>
                <span className="text-[11px] text-slate-400">Meeting minutes & key points</span>
              </div>
              <textarea
                value={discussionNotes}
                onChange={(e) => {
                  setDiscussionNotes(e.target.value);
                  setIsDirty(true);
                }}
                rows={5}
                placeholder="Type discussion notes here: What was discussed? Client queries, project background, pricing/service terms reviewed, agreed points..."
                className="w-full rounded-xl border border-white/10 bg-slate-950/80 p-3.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none leading-relaxed transition"
              />
            </div>

            {/* Client Feedback */}
            <div className="rounded-2xl border border-emerald-500/20 bg-slate-900/60 p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-white flex items-center gap-2">
                  <Tag className="h-4 w-4 text-emerald-400" />
                  Client Feedback & Sentiment
                </label>
                <span className="text-[11px] text-emerald-400/80">Direct client quotes & reactions</span>
              </div>
              <textarea
                value={clientFeedback}
                onChange={(e) => {
                  setClientFeedback(e.target.value);
                  setIsDirty(true);
                }}
                rows={4}
                placeholder="Type client feedback here: Client reaction, objections, pricing expectations, vendor satisfaction, competitor mentions..."
                className="w-full rounded-xl border border-emerald-500/20 bg-slate-950/80 p-3.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none leading-relaxed transition"
              />
            </div>

            {/* Client Requirements */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-white flex items-center gap-2">
                  <FileText className="h-4 w-4 text-sky-400" />
                  Client Requirements & Specifications
                </label>
                <span className="text-[11px] text-slate-400">Technical & business needs</span>
              </div>
              <textarea
                value={clientRequirements}
                onChange={(e) => {
                  setClientRequirements(e.target.value);
                  setIsDirty(true);
                }}
                rows={4}
                placeholder="Type client requirements here: Volume needs, vehicle types, route frequency, special loading/packaging constraints..."
                className="w-full rounded-xl border border-white/10 bg-slate-950/80 p-3.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none leading-relaxed transition"
              />
            </div>

            {/* Visit Details Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-slate-900/40 p-3.5 space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Visit Purpose</span>
                <p className="text-xs font-medium text-slate-200">{visit.purpose || 'Client Meeting'}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/40 p-3.5 space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Visit Location</span>
                <p className="text-xs font-medium text-slate-200">{visit.visitAddress || visit.clientAddress || 'Client Location'}</p>
              </div>
            </div>
          </div>
        )}
        {/* TAB 4: PHOTOS & CAPTURED IMAGES */}
        {activeTab === 'photos' && (
          <div className="space-y-4 max-w-4xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Photos & Field Images</h3>
                <p className="text-xs text-slate-400">
                  Site photos, sample showcases, warehouse inspections, and business cards extracted from your local system or camera.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleMultiplePhotos(e.target.files);
                    e.target.value = '';
                  }}
                />
                <input
                  type="file"
                  ref={cameraInputRef}
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleMultiplePhotos(e.target.files);
                    e.target.value = '';
                  }}
                />

                {photos.length > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadAllPhotos}
                    className="h-8 text-xs border-sky-500/30 text-sky-300 hover:bg-sky-500/10 gap-1.5"
                    title="Extract and download all photos to your local computer"
                  >
                    <Download className="h-3.5 w-3.5" /> Extract All ({photos.length})
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => cameraInputRef.current?.click()}
                  className="h-8 text-xs border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 gap-1.5"
                >
                  <Camera className="h-3.5 w-3.5" /> Capture Photo
                </Button>

                <Button
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 text-xs bg-sky-600 hover:bg-sky-500 text-white gap-1.5 shadow-md"
                >
                  <Upload className="h-3.5 w-3.5" /> Extract from Local System
                </Button>
              </div>
            </div>

            {/* Drag and Drop Zone for Local Files */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDragOver(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOver(false);
                if (e.dataTransfer.files) {
                  handleMultiplePhotos(e.dataTransfer.files);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 ${
                isDragOver
                  ? 'border-sky-400 bg-sky-500/10 text-sky-300'
                  : 'border-white/15 bg-slate-900/40 hover:border-sky-500/40 hover:bg-slate-900/60 text-slate-400'
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20">
                <Upload className="h-5 w-5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-white">
                  Drag & drop photos from your local device or <span className="text-sky-400 underline">browse files</span>
                </p>
                <p className="text-[11px] text-slate-500">
                  Select multiple photos (JPG, PNG, WebP) up to 20MB each
                </p>
              </div>
            </div>

            {photos.length === 0 ? (
              <div className="rounded-xl border border-white/5 p-6 text-center space-y-1.5 bg-slate-900/20">
                <Camera className="h-7 w-7 text-slate-600 mx-auto" />
                <p className="text-xs font-medium text-slate-400">No photos added yet.</p>
                <p className="text-[11px] text-slate-500">Use the dropzone above or click &quot;Extract from Local System&quot; to add site photos.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {photos.map((photo) => {
                  const photoUrl = photo.url || photo.dataUrl;
                  return (
                  <div
                    key={photo.id}
                    className="group relative rounded-xl border border-white/10 bg-slate-900/60 overflow-hidden hover:border-sky-500/40 transition shadow-sm"
                  >
                    <div
                      onClick={() => setPreviewAttachment(photo)}
                      className="aspect-square w-full bg-slate-950 flex items-center justify-center cursor-pointer overflow-hidden relative"
                    >
                      {photoUrl ? (
                        <img
                          src={photoUrl}
                          alt={photo.name}
                          className="h-full w-full object-cover group-hover:scale-105 transition duration-200"
                        />
                      ) : (
                        <Camera className="h-8 w-8 text-slate-600" />
                      )}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewAttachment(photo);
                          }}
                          className="rounded-lg bg-white/20 hover:bg-white/30 p-2 text-white backdrop-blur-sm transition"
                          title="Preview full image"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {photoUrl && (
                          <a
                            href={photoUrl}
                            download={photo.name || 'field-visit-photo.jpg'}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="rounded-lg bg-sky-600/80 hover:bg-sky-500 p-2 text-white backdrop-blur-sm transition"
                            title="Extract / Download to local system"
                          >
                            <Download className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="p-2 text-xs flex items-center justify-between bg-slate-900/90 gap-1">
                      <span className="truncate text-[11px] font-medium text-slate-200" title={photo.name}>
                        {photo.name}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {photoUrl && (
                          <a
                            href={photoUrl}
                            download={photo.name || 'field-visit-photo.jpg'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-sky-400 p-1 rounded transition"
                            title="Extract to local device"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() => deleteAttachmentMutation.mutate(photo.id)}
                          className="text-slate-500 hover:text-rose-400 p-1 rounded transition"
                          title="Delete photo"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="px-2 pb-1.5 text-[10px] text-slate-500 flex justify-between">
                      <span>{Math.round(photo.size / 1024)} KB</span>
                      <span>{photo.uploadedByName || 'User'}</span>
                    </div>
                  </div>
                );
              })}
              </div>
            )}
          </div>
        )}

        {/* TAB: AUDIT REPORTS & INSPECTIONS */}
        {activeTab === 'audit' && (
          <div className="space-y-4 max-w-4xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <FileCheck className="h-4 w-4 text-emerald-400" />
                  Audit Reports & Compliance Documents
                </h3>
                <p className="text-xs text-slate-400">
                  Technical site audits, compliance checklists, inspection reports, and verification documents uploaded from your local system.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  ref={auditFileInputRef}
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleMultipleDocuments(e.target.files, 'AUDIT');
                    e.target.value = '';
                  }}
                />

                {auditDocs.length > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownloadAllDocuments(auditDocs, 'Audit')}
                    className="h-8 text-xs border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 gap-1.5"
                    title="Extract and download all audit documents to your local computer"
                  >
                    <Download className="h-3.5 w-3.5" /> Extract All ({auditDocs.length})
                  </Button>
                )}

                <Button
                  size="sm"
                  onClick={() => auditFileInputRef.current?.click()}
                  className="h-8 text-xs bg-emerald-600 hover:bg-emerald-500 text-white gap-1.5 shadow-md"
                >
                  <Upload className="h-3.5 w-3.5" /> Upload from Local System
                </Button>
              </div>
            </div>

            {/* Drag and Drop Zone for Local Files */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDocDragOver(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDocDragOver(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDocDragOver(false);
                if (e.dataTransfer.files) {
                  handleMultipleDocuments(e.dataTransfer.files, 'AUDIT');
                }
              }}
              onClick={() => auditFileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 ${
                isDocDragOver
                  ? 'border-emerald-400 bg-emerald-500/10 text-emerald-300'
                  : 'border-white/15 bg-slate-900/40 hover:border-emerald-500/40 hover:bg-slate-900/60 text-slate-400'
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <Upload className="h-5 w-5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-white">
                  Drag & drop audit reports or <span className="text-emerald-400 underline">browse files</span>
                </p>
                <p className="text-[11px] text-slate-500">
                  Supports PDF, Word (.doc, .docx), Excel (.xls, .xlsx), PowerPoint (.ppt, .pptx), Text (.txt) up to 50MB
                </p>
              </div>
            </div>

            {auditDocs.length === 0 ? (
              <div className="rounded-xl border border-white/5 p-6 text-center space-y-1.5 bg-slate-900/20">
                <FileCheck className="h-7 w-7 text-slate-600 mx-auto" />
                <p className="text-xs font-medium text-slate-400">No audit documents uploaded yet.</p>
                <p className="text-[11px] text-slate-500">
                  Use the dropzone above or click &quot;Upload from Local System&quot; to upload audit inspection files.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {auditDocs.map((doc) => {
                  const isPdf = doc.name.toLowerCase().endsWith('.pdf');
                  const isExcel = doc.name.toLowerCase().endsWith('.xls') || doc.name.toLowerCase().endsWith('.xlsx');
                  const isDoc = doc.name.toLowerCase().endsWith('.doc') || doc.name.toLowerCase().endsWith('.docx');
                  const isPpt = doc.name.toLowerCase().endsWith('.ppt') || doc.name.toLowerCase().endsWith('.pptx');

                  return (
                    <div
                      key={doc.id}
                      className="group relative rounded-xl border border-white/10 bg-slate-900/60 p-3 hover:border-emerald-500/40 transition shadow-sm flex flex-col justify-between"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`shrink-0 flex h-10 w-10 items-center justify-center rounded-lg border ${
                            isPdf
                              ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                              : isExcel
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                : isDoc
                                  ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                                  : isPpt
                                    ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                    : 'bg-slate-800 text-slate-300 border-white/10'
                          }`}
                        >
                          {isExcel ? (
                            <FileSpreadsheet className="h-5 w-5" />
                          ) : (
                            <FileText className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-white" title={doc.name}>
                            {doc.name}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {doc.size >= 1024 * 1024
                              ? (doc.size / (1024 * 1024)).toFixed(1) + ' MB'
                              : Math.round(doc.size / 1024) + ' KB'}{' '}
                            • {new Date(doc.createdAt).toLocaleDateString()}
                          </p>
                          <p className="text-[10px] text-slate-500">By {doc.uploadedByName || 'User'}</p>
                        </div>
                      </div>

                      <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase text-emerald-400/80 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                          Audit
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewAttachment(doc)}
                            className="rounded p-1 text-slate-400 hover:text-white hover:bg-white/5 transition"
                            title="Preview file"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {(doc.url || doc.dataUrl) && (
                            <a
                              href={doc.url || doc.dataUrl}
                              download={doc.name}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded p-1 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 transition"
                              title="Extract / Download to local system"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteAttachmentMutation.mutate(doc.id)}
                            className="rounded p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                            title="Delete file"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB: STRATEGY PLAN & PROPOSALS */}
        {activeTab === 'strategy-plan' && (
          <div className="space-y-4 max-w-4xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-indigo-400" />
                  Strategy Plan & Commercial Proposals
                </h3>
                <p className="text-xs text-slate-400">
                  Strategic proposals, pricing structures, growth plans, roadmaps, and presentation decks uploaded from your local system.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  ref={strategyFileInputRef}
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleMultipleDocuments(e.target.files, 'STRATEGY_PLAN');
                    e.target.value = '';
                  }}
                />

                {strategyDocs.length > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownloadAllDocuments(strategyDocs, 'Strategy-Plan')}
                    className="h-8 text-xs border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/10 gap-1.5"
                    title="Extract and download all strategy documents to your local computer"
                  >
                    <Download className="h-3.5 w-3.5" /> Extract All ({strategyDocs.length})
                  </Button>
                )}

                <Button
                  size="sm"
                  onClick={() => strategyFileInputRef.current?.click()}
                  className="h-8 text-xs bg-indigo-600 hover:bg-indigo-500 text-white gap-1.5 shadow-md"
                >
                  <Upload className="h-3.5 w-3.5" /> Upload from Local System
                </Button>
              </div>
            </div>

            {/* Drag and Drop Zone for Local Files */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDocDragOver(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDocDragOver(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDocDragOver(false);
                if (e.dataTransfer.files) {
                  handleMultipleDocuments(e.dataTransfer.files, 'STRATEGY_PLAN');
                }
              }}
              onClick={() => strategyFileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 ${
                isDocDragOver
                  ? 'border-indigo-400 bg-indigo-500/10 text-indigo-300'
                  : 'border-white/15 bg-slate-900/40 hover:border-indigo-500/40 hover:bg-slate-900/60 text-slate-400'
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <Upload className="h-5 w-5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-white">
                  Drag & drop strategy plan files or <span className="text-indigo-400 underline">browse files</span>
                </p>
                <p className="text-[11px] text-slate-500">
                  Supports PDF, Word (.doc, .docx), Excel (.xls, .xlsx), PowerPoint (.ppt, .pptx), Text (.txt) up to 50MB
                </p>
              </div>
            </div>

            {strategyDocs.length === 0 ? (
              <div className="rounded-xl border border-white/5 p-6 text-center space-y-1.5 bg-slate-900/20">
                <FileSpreadsheet className="h-7 w-7 text-slate-600 mx-auto" />
                <p className="text-xs font-medium text-slate-400">No strategy plan files uploaded yet.</p>
                <p className="text-[11px] text-slate-500">
                  Use the dropzone above or click &quot;Upload from Local System&quot; to attach strategy plans and proposals.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {strategyDocs.map((doc) => {
                  const isPdf = doc.name.toLowerCase().endsWith('.pdf');
                  const isExcel = doc.name.toLowerCase().endsWith('.xls') || doc.name.toLowerCase().endsWith('.xlsx');
                  const isDoc = doc.name.toLowerCase().endsWith('.doc') || doc.name.toLowerCase().endsWith('.docx');
                  const isPpt = doc.name.toLowerCase().endsWith('.ppt') || doc.name.toLowerCase().endsWith('.pptx');

                  return (
                    <div
                      key={doc.id}
                      className="group relative rounded-xl border border-white/10 bg-slate-900/60 p-3 hover:border-indigo-500/40 transition shadow-sm flex flex-col justify-between"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`shrink-0 flex h-10 w-10 items-center justify-center rounded-lg border ${
                            isPdf
                              ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                              : isExcel
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                : isDoc
                                  ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                                  : isPpt
                                    ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                    : 'bg-slate-800 text-slate-300 border-white/10'
                          }`}
                        >
                          {isExcel ? (
                            <FileSpreadsheet className="h-5 w-5" />
                          ) : (
                            <FileText className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-white" title={doc.name}>
                            {doc.name}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {doc.size >= 1024 * 1024
                              ? (doc.size / (1024 * 1024)).toFixed(1) + ' MB'
                              : Math.round(doc.size / 1024) + ' KB'}{' '}
                            • {new Date(doc.createdAt).toLocaleDateString()}
                          </p>
                          <p className="text-[10px] text-slate-500">By {doc.uploadedByName || 'User'}</p>
                        </div>
                      </div>

                      <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase text-indigo-400/80 bg-indigo-500/10 px-1.5 py-0.5 rounded">
                          Strategy Plan
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewAttachment(doc)}
                            className="rounded p-1 text-slate-400 hover:text-white hover:bg-white/5 transition"
                            title="Preview file"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {(doc.url || doc.dataUrl) && (
                            <a
                              href={doc.url || doc.dataUrl}
                              download={doc.name}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded p-1 text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10 transition"
                              title="Extract / Download to local system"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteAttachmentMutation.mutate(doc.id)}
                            className="rounded p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                            title="Delete file"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB: ACTION PLAN & FOLLOW-UPS */}
        {activeTab === 'action-plan' && (
          <div className="space-y-5 max-w-4xl">
            {/* Header & Quick Add */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Target className="h-4 w-4 text-sky-400" />
                  Action Plan & Follow-up Pipeline
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Schedule next actions, track follow-up progress, reschedule with reason history, and close deals.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => setShowAddActionModal(true)}
                className="h-8 text-xs bg-sky-600 hover:bg-sky-500 text-white gap-1.5 shadow-md shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Schedule Next Action
              </Button>
            </div>

            {/* Active / Current Follow-up Card */}
            {visit.nextActionDueAt && (
              <div className="rounded-2xl border border-sky-500/30 bg-gradient-to-br from-sky-950/40 via-slate-900/70 to-slate-900/40 p-4 sm:p-5 relative overflow-hidden shadow-lg shadow-sky-950/20">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="rounded-md bg-sky-500/20 px-2.5 py-1 text-xs font-bold text-sky-300 border border-sky-500/30">
                      🎯 Current Target Action
                    </span>
                    {visit.nextActionType && (
                      <span className="rounded-md bg-slate-800/80 px-2 py-0.5 text-xs font-semibold text-slate-200 border border-white/10">
                        {actionTypeOptions.find((o) => o.value === visit.nextActionType)?.label || visit.nextActionType}
                      </span>
                    )}
                    {visit.nextActionPriority && (
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                          visit.nextActionPriority === 'URGENT'
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : visit.nextActionPriority === 'HIGH'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : 'bg-slate-700/60 text-slate-300'
                        }`}
                      >
                        {visit.nextActionPriority} Priority
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                    <CalendarClock className="h-4 w-4 text-sky-400" />
                    Due:{' '}
                    <strong className="text-white">
                      {new Date(visit.nextActionDueAt).toLocaleDateString(undefined, {
                        weekday: 'short',
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </strong>
                  </div>
                </div>

                <div className="pt-3.5 space-y-2">
                  <h4 className="text-base font-bold text-white">
                    {visit.nextAction || 'Follow-up with client'}
                  </h4>
                  {visit.actionPlans?.find((a) => a.status === 'PENDING')?.notes && (
                    <p className="text-xs text-slate-300 bg-slate-950/40 p-3 rounded-xl border border-white/5 whitespace-pre-wrap">
                      {visit.actionPlans.find((a) => a.status === 'PENDING')?.notes}
                    </p>
                  )}
                </div>

                {/* 1-click Quick Complete / Reschedule on current pending */}
                {visit.actionPlans?.find((a) => a.status === 'PENDING') && (
                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-end gap-2 flex-wrap">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const pending = visit.actionPlans?.find((a) => a.status === 'PENDING');
                        if (pending) {
                          setRescheduleTarget(pending);
                          setRescheduleForm({
                            newDueAt: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
                            reason: '',
                          });
                        }
                      }}
                      className="h-8 text-xs border-amber-500/30 text-amber-300 hover:bg-amber-500/10 gap-1.5 rounded-lg"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reschedule
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        const pending = visit.actionPlans?.find((a) => a.status === 'PENDING');
                        if (pending) {
                          setCompleteTarget(pending);
                          setCompletionNotes('');
                        }
                      }}
                      className="h-8 text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-medium gap-1.5 rounded-lg shadow-sm"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Mark Completed
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Complete Action Plans Timeline / History */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Action Plan History ({(visit.actionPlans || []).length})
                </h4>
              </div>

              {!visit.actionPlans || visit.actionPlans.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 p-8 text-center space-y-2 bg-slate-950/30">
                  <ListTodo className="h-8 w-8 text-slate-600 mx-auto" />
                  <p className="text-xs font-medium text-slate-300">No action plans scheduled yet.</p>
                  <p className="text-[11px] text-slate-500">
                    Click "Schedule Next Action" to plan a follow-up call, quotation, or review meeting.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {visit.actionPlans.map((item, idx) => {
                    const isPending = item.status === 'PENDING';
                    const isCompletedItem = item.status === 'COMPLETED';
                    const isRescheduledItem = item.status === 'RESCHEDULED';

                    return (
                      <div
                        key={item.id || idx}
                        className={`rounded-xl border p-3.5 transition ${
                          isPending
                            ? 'border-sky-500/30 bg-slate-950/60'
                            : isCompletedItem
                              ? 'border-emerald-500/20 bg-emerald-950/10'
                              : 'border-white/5 bg-slate-950/30 opacity-80'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                isCompletedItem
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                  : isRescheduledItem
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                    : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                              }`}
                            >
                              {item.status}
                            </span>
                            <span className="rounded bg-slate-800/80 px-2 py-0.5 text-[11px] font-medium text-slate-200 border border-white/5">
                              {actionTypeOptions.find((o) => o.value === item.actionType)?.label || item.actionType}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              Priority: <strong className="text-slate-200">{item.priority}</strong>
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-slate-400">
                            <span>Due: <strong className="text-white">{item.dueAt}</strong></span>
                            {item.completedAt && (
                              <span className="text-emerald-400">
                                • Done: {new Date(item.completedAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-2 text-xs">
                          <p className="font-semibold text-white">{item.title || item.actionType}</p>
                          {item.notes && <p className="text-slate-300 mt-1">{item.notes}</p>}
                          {item.completionNotes && (
                            <p className="text-emerald-300 bg-emerald-950/40 border border-emerald-500/20 rounded-lg p-2 mt-2">
                              ✓ Completion Remarks: {item.completionNotes}
                            </p>
                          )}
                          {item.rescheduleReason && (
                            <p className="text-amber-300 bg-amber-950/30 border border-amber-500/20 rounded-lg p-2 mt-2">
                              🔁 Reschedule Reason: {item.rescheduleReason}
                            </p>
                          )}
                        </div>

                        {/* Actions for pending item */}
                        {isPending && (
                          <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setRescheduleTarget(item);
                                setRescheduleForm({
                                  newDueAt: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
                                  reason: '',
                                });
                              }}
                              className="h-7 text-[11px] border-amber-500/30 text-amber-300 hover:bg-amber-500/10 gap-1 rounded-lg"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Reschedule
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => {
                                setCompleteTarget(item);
                                setCompletionNotes('');
                              }}
                              className="h-7 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white font-medium gap-1 rounded-lg"
                            >
                              <Check className="h-3 w-3" />
                              Complete
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 6: VISIT SUMMARY (Completed Visits) */}
        {activeTab === 'summary' && isCompleted && (
          <div className="space-y-4 max-w-4xl">
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    Visit Completed Successfully
                  </h3>
                  <p className="text-xs text-slate-400">
                    Completed at {visit.completedAt ? new Date(visit.completedAt).toLocaleString() : 'Completed'}
                  </p>
                </div>
                <span className="rounded-lg bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300 border border-emerald-500/30">
                  {visit.outcome || 'Completed'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-white/5 bg-slate-950/40 p-3">
                  <span className="text-[10px] uppercase font-semibold text-slate-500">Duration</span>
                  <p className="text-sm font-bold text-emerald-400 mt-0.5">{visit.durationMinutes ?? 0} mins</p>
                </div>
                <div className="rounded-xl border border-white/5 bg-slate-950/40 p-3">
                  <span className="text-[10px] uppercase font-semibold text-slate-500">Next Action</span>
                  <p className="text-xs font-medium text-amber-300 mt-0.5">{visit.nextAction || 'None specified'}</p>
                </div>
                <div className="rounded-xl border border-white/5 bg-slate-950/40 p-3">
                  <span className="text-[10px] uppercase font-semibold text-slate-500">Follow-up Date</span>
                  <p className="text-xs font-medium text-slate-200 mt-0.5">{visit.followUpDate || 'None'}</p>
                </div>
              </div>

              {visit.summary && (
                <div className="space-y-1 pt-1">
                  <span className="text-[11px] font-semibold text-slate-400">Final Summary</span>
                  <div className="rounded-xl border border-white/5 bg-slate-950/60 p-3.5 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {visit.summary}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* End of Form Responsive Navigation */}
        <div className="pt-6 mt-6 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            className="w-full sm:w-auto h-10 sm:h-9 text-xs sm:text-sm font-medium border-white/15 bg-white/5 text-slate-200 hover:text-white hover:bg-white/10 gap-2 justify-center active:scale-[0.98] transition shadow-sm"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span>Back to Previous Screen</span>
          </Button>

          <div className="flex items-center gap-2">
            {isDirty && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => updateMutation.mutate()}
                disabled={updateMutation.isPending}
                className="flex-1 sm:flex-none h-10 sm:h-9 text-xs border-sky-500/30 text-sky-300 hover:bg-sky-500/10 gap-1.5 justify-center"
              >
                <Save className="h-3.5 w-3.5" />
                {isActive ? 'Save Draft' : 'Save Changes'}
              </Button>
            )}
            {isActive && (
              <Button
                size="sm"
                onClick={() => setShowCheckoutModal(true)}
                className="flex-1 sm:flex-none h-10 sm:h-9 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold gap-1.5 shadow-lg shadow-emerald-900/40 text-xs px-4 justify-center"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Complete Visit
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox Modal for Photo & Document Preview */}
      {previewAttachment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
          <div className="relative max-w-3xl max-h-[90vh] flex flex-col items-center w-full">
            <button
              onClick={() => setPreviewAttachment(null)}
              className="absolute -top-10 right-0 p-1 text-slate-400 hover:text-white"
            >
              <X className="h-6 w-6" />
            </button>
            {(() => {
              const previewUrl = previewAttachment.url || previewAttachment.dataUrl;
              return (
                <>
                  {previewUrl &&
                  (previewAttachment.category === 'PHOTO' || previewAttachment.mimeType.startsWith('image/')) ? (
                    <img
                      src={previewUrl}
                      alt={previewAttachment.name}
                      className="max-h-[80vh] max-w-full rounded-xl object-contain shadow-2xl border border-white/10"
                    />
                  ) : previewUrl && previewAttachment.mimeType === 'application/pdf' ? (
                    <div className="w-full h-[70vh] rounded-xl overflow-hidden border border-white/10 bg-slate-900 shadow-2xl">
                      <iframe
                        src={previewUrl}
                        title={previewAttachment.name}
                        className="w-full h-full border-0"
                      />
                    </div>
                  ) : (
                    <div className="p-8 text-center text-slate-300 rounded-2xl border border-white/10 bg-slate-900 shadow-2xl max-w-md w-full space-y-3">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-400 border border-sky-500/20 mx-auto">
                        <FileText className="h-7 w-7" />
                      </div>
                      <p className="text-sm font-semibold text-white truncate">{previewAttachment.name}</p>
                      <p className="text-xs text-slate-400">
                        {previewAttachment.size >= 1024 * 1024
                          ? (previewAttachment.size / (1024 * 1024)).toFixed(1) + ' MB'
                          : Math.round(previewAttachment.size / 1024) + ' KB'}{' '}
                        • Document ready for extraction to local system.
                      </p>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 w-full px-2">
                    <div className="text-left min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{previewAttachment.name}</p>
                      <p className="text-[11px] text-slate-400">
                        Uploaded by {previewAttachment.uploadedByName || 'User'} on{' '}
                        {new Date(previewAttachment.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {previewUrl && (
                      <a
                        href={previewUrl}
                        download={previewAttachment.name || 'document'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition shadow-sm"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Extract / Download</span>
                      </a>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {showCheckoutModal && visit && (
        <CheckoutModal
          visit={visit}
          onClose={() => setShowCheckoutModal(false)}
          onSuccess={() => {
            setShowCheckoutModal(false);
            void queryClient.invalidateQueries({ queryKey: ['field-visit', visitId] });
          }}
        />
      )}

      {/* Phase 2: Add Action Plan Modal */}
      {showAddActionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4 overflow-y-auto">
          <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 bg-slate-900/95">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Target className="h-4 w-4 text-sky-400" /> Schedule Action Plan / Next Step
              </h3>
              <button
                onClick={() => setShowAddActionModal(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-300">Action Type *</label>
                <SelectDropdown
                  value={actionForm.actionType}
                  onChange={(val) => setActionForm((f) => ({ ...f, actionType: val }))}
                  options={actionTypeOptions}
                  className="w-full text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-300">Action Title / Objective *</label>
                <Input
                  value={actionForm.title}
                  onChange={(e) => setActionForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Call CFO for final commercial proposal signoff"
                  className="h-8 text-xs bg-slate-950/60 border-white/10"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-300">Due Date *</label>
                  <Input
                    type="date"
                    value={actionForm.dueAt}
                    onChange={(e) => setActionForm((f) => ({ ...f, dueAt: e.target.value }))}
                    className="h-8 text-xs bg-slate-950/60 border-white/10"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-300">Priority</label>
                  <SelectDropdown
                    value={actionForm.priority}
                    onChange={(val) => setActionForm((f) => ({ ...f, priority: val as any }))}
                    options={priorityOptions}
                    className="w-full text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-300">Action Notes (Optional)</label>
                <textarea
                  value={actionForm.notes}
                  onChange={(e) => setActionForm((f) => ({ ...f, notes: e.target.value }))}
                  rows={3}
                  placeholder="Specific client requirements, talking points, pricing limits..."
                  className="w-full rounded-xl border border-white/10 bg-slate-950/60 p-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="border-t border-white/10 px-4 py-3 bg-slate-900/95 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowAddActionModal(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => addActionMutation.mutate()}
                disabled={addActionMutation.isPending || !actionForm.dueAt}
                className="bg-sky-600 hover:bg-sky-500 text-white"
              >
                {addActionMutation.isPending ? 'Scheduling...' : 'Save Action Plan'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Phase 2: Complete Action Plan Modal */}
      {completeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4 overflow-y-auto">
          <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 bg-slate-900/95">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Complete Action Plan
              </h3>
              <button
                onClick={() => setCompleteTarget(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="rounded-xl border border-white/5 bg-slate-950/40 p-3">
                <span className="text-[10px] uppercase font-semibold text-slate-500">Action</span>
                <p className="text-sm font-semibold text-white mt-0.5">{completeTarget.title || completeTarget.actionType}</p>
                <p className="text-[11px] text-slate-400 mt-1">Due Date: {completeTarget.dueAt}</p>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-300">Completion Remarks / Outcome Notes *</label>
                <textarea
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                  rows={3}
                  placeholder="Record what happened (e.g. Sent revised quote with 5% discount, client agreed to review on Friday)..."
                  className="w-full rounded-xl border border-white/10 bg-slate-950/60 p-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="border-t border-white/10 px-4 py-3 bg-slate-900/95 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setCompleteTarget(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => completeActionMutation.mutate()}
                disabled={completeActionMutation.isPending}
                className="bg-emerald-600 hover:bg-emerald-500 text-white gap-1.5"
              >
                <Check className="h-3.5 w-3.5" />
                {completeActionMutation.isPending ? 'Marking...' : 'Mark Completed'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Phase 2: Reschedule Action Plan Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4 overflow-y-auto">
          <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 bg-slate-900/95">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-amber-400" /> Reschedule Action Plan
              </h3>
              <button
                onClick={() => setRescheduleTarget(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="rounded-xl border border-white/5 bg-slate-950/40 p-3">
                <span className="text-[10px] uppercase font-semibold text-slate-500">Action</span>
                <p className="text-sm font-semibold text-white mt-0.5">{rescheduleTarget.title || rescheduleTarget.actionType}</p>
                <p className="text-[11px] text-amber-300/80 mt-0.5">Current Due: {rescheduleTarget.dueAt}</p>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-300">New Due Date *</label>
                <Input
                  type="date"
                  value={rescheduleForm.newDueAt}
                  onChange={(e) => setRescheduleForm((f) => ({ ...f, newDueAt: e.target.value }))}
                  className="h-8 text-xs bg-slate-950/60 border-white/10"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-300">Reason for Reschedule *</label>
                <textarea
                  value={rescheduleForm.reason}
                  onChange={(e) => setRescheduleForm((f) => ({ ...f, reason: e.target.value }))}
                  rows={3}
                  placeholder="Why is this action being postponed? (e.g. Client requested callback next Monday, Decision maker travelling)..."
                  className="w-full rounded-xl border border-white/10 bg-slate-950/60 p-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="border-t border-white/10 px-4 py-3 bg-slate-900/95 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setRescheduleTarget(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => rescheduleActionMutation.mutate()}
                disabled={rescheduleActionMutation.isPending || !rescheduleForm.newDueAt}
                className="bg-amber-600 hover:bg-amber-500 text-white gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {rescheduleActionMutation.isPending ? 'Rescheduling...' : 'Confirm Reschedule'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Lead Detail Drawer for Connected CRM Lead */}
      {selectedLeadIdForDrawer && (
        <LeadDetailDrawer
          leadId={selectedLeadIdForDrawer}
          onClose={() => {
            setSelectedLeadIdForDrawer(null);
            void queryClient.invalidateQueries({ queryKey: ['field-visit', visitId] });
            void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
          }}
        />
      )}
    </div>
  );

  if (isDrawer) {
    return (
      <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="w-full max-w-4xl h-full shadow-2xl border-l border-white/10 flex flex-col bg-slate-950">
          {content}
        </div>
      </div>
    );
  }

  return content;
}
