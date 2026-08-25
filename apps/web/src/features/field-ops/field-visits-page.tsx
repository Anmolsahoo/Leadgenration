import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, CheckCircle2, Clock, MapPin, Plus, UserCheck, XCircle } from "lucide-react";
import { useState } from "react";
import { approveFieldVisit, cancelFieldVisit, completeFieldVisit, createFieldVisit, listExecutives, listFieldVisits, listManagers } from "../../lib/api";
import type { CreateFieldVisitRequest, FieldVisit } from "@leadsphere/contracts";
import { useCurrentUser } from "../auth/auth-hooks";
import { ManualLeadModal } from "../leads/manual-lead-modal";

const statusConfig: Record<FieldVisit["status"], { label: string; icon: React.ElementType; color: string; bg: string }> = {
  SCHEDULED: { label: "Scheduled", icon: Calendar, color: "text-blue-400", bg: "bg-blue-500/15" },
  PENDING: { label: "Pending", icon: Clock, color: "text-amber-400", bg: "bg-amber-500/15" },
  PENDING_APPROVAL: { label: "Pending Manager Review", icon: Clock, color: "text-amber-300", bg: "bg-amber-500/20 border border-amber-500/30" },
  COMPLETED: { label: "Completed", icon: CheckCircle2, color: "text-emerald-400", bg: "bg-emerald-500/15" },
  CANCELLED: { label: "Cancelled", icon: XCircle, color: "text-red-400", bg: "bg-red-500/15" },
};

export function FieldVisitsPage() {
  const currentUser = useCurrentUser();
  const role = currentUser.data?.user?.role;
  const userId = currentUser.data?.user?.id;
  const [statusFilter, setStatusFilter] = useState("all");
  const [managerFilter, setManagerFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [showManualLead, setShowManualLead] = useState(false);
  const [completeVisitId, setCompleteVisitId] = useState<string | null>(null);
  const [completionNotes, setCompletionNotes] = useState("");
  const queryClient = useQueryClient();

  const { data: managers = [] } = useQuery({
    queryKey: ["field-ops-managers"],
    queryFn: listManagers,
    enabled: role === "ADMIN",
  });

  const { data: visits = [], isLoading } = useQuery({
    queryKey: ["field-visits", statusFilter, managerFilter],
    queryFn: () =>
      listFieldVisits({
        status: statusFilter,
        managerId: managerFilter !== "all" ? managerFilter : undefined,
      }),
  });

  const { data: executives = [] } = useQuery({
    queryKey: ["field-ops-executives"],
    queryFn: listExecutives,
    enabled: role === "ADMIN" || role === "LEAD_EXECUTIVE_MANAGER",
  });

  const [form, setForm] = useState<CreateFieldVisitRequest>({
    executiveId: "",
    scheduledDate: new Date().toISOString().slice(0, 10),
    purpose: "Client Visit",
    notes: "",
  });

  const createMutation = useMutation({
    mutationFn: createFieldVisit,
    onSuccess: () => {
      setShowCreate(false);
      setForm({
        executiveId: "",
        scheduledDate: new Date().toISOString().slice(0, 10),
        purpose: "Client Visit",
        notes: "",
      });
      void queryClient.invalidateQueries({ queryKey: ["field-visits"] });
    },
  });

  const completeMutation = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) => completeFieldVisit(id, { completionNotes: notes }),
    onSuccess: () => { setCompleteVisitId(null); setCompletionNotes(""); void queryClient.invalidateQueries({ queryKey: ["field-visits"] }); },
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => approveFieldVisit(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["field-visits"] }),
  });

  const cancelMutation = useMutation({
    mutationFn: cancelFieldVisit,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["field-visits"] }),
  });

  const handleOpenCreate = () => {
    setShowCreate(true);
    if (!form.executiveId && executives.length > 0) {
      setForm((f) => ({ ...f, executiveId: executives[0]!.id }));
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Field Visits</h1>
          <p className="text-sm text-slate-400">Track and manage client visits assigned to field executives.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowManualLead(true)}
            className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 transition shadow-lg shadow-emerald-600/20"
          >
            <Plus className="h-4 w-4" /> Capture On-Site Lead
          </button>
          {(role === "ADMIN" || role === "LEAD_EXECUTIVE_MANAGER") && (
            <button
              onClick={handleOpenCreate}
              className="flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400 transition shadow-lg shadow-sky-500/20"
            >
              <Plus className="h-4 w-4" /> Schedule Visit
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-xl bg-white/[.04] p-1 border border-white/5">
          {["all", "SCHEDULED", "PENDING_APPROVAL", "COMPLETED", "CANCELLED"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                statusFilter === st ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              {st === "all" ? "All" : st === "PENDING_APPROVAL" ? "Pending Review" : st.charAt(0) + st.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        {role === "ADMIN" && managers.length > 0 && (
          <select
            value={managerFilter}
            onChange={(e) => setManagerFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-white/[.05] px-3 py-1.5 text-xs text-white focus:outline-none"
          >
            <option value="all">All Managers</option>
            {managers.map((m) => (
              <option key={m.id} value={m.id}>{m.displayName}</option>
            ))}
          </select>
        )}
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-slate-500">Loading visits...</div>
      ) : (
        <div className="space-y-3">
          {visits.map((visit) => {
            const cfg = statusConfig[visit.status] ?? statusConfig.SCHEDULED;
            const Icon = cfg.icon;
            return (
              <div key={visit.id} className="rounded-2xl border border-white/10 bg-white/[.03] p-4 hover:border-white/20 transition">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${cfg.bg}`}>
                      <Icon className={`h-4 w-4 ${cfg.color}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-white text-sm">{visit.purpose || "Client Visit"}</span>
                        {visit.executiveName && <span className="text-xs text-slate-400">· Assigned: {visit.executiveName}</span>}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                        <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{visit.scheduledDate} {visit.scheduledTime ?? ""}</span>
                        {visit.visitAddress && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{visit.visitAddress}</span>}
                        {visit.teamName && <span>Team: {visit.teamName}</span>}
                        {visit.managerName && <span className="rounded bg-white/[.06] px-1.5 py-0.5 text-[11px] text-slate-300">Manager: {visit.managerName}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg.bg} ${cfg.color}`}>{cfg.label}</span>
                    {visit.status === "PENDING_APPROVAL" && (role === "ADMIN" || role === "LEAD_EXECUTIVE_MANAGER") && (
                      <button
                        onClick={() => approveMutation.mutate(visit.id)}
                        disabled={approveMutation.isPending}
                        className="rounded-lg bg-emerald-500/20 border border-emerald-500/30 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30 flex items-center gap-1"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve Visit
                      </button>
                    )}
                    {visit.status !== "COMPLETED" && visit.status !== "CANCELLED" && visit.status !== "PENDING_APPROVAL" && role === "FIELD_EXECUTIVE" && visit.executiveId === userId && (
                      <button onClick={() => setCompleteVisitId(visit.id)} className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-400 hover:bg-emerald-500/25">
                        Mark Complete
                      </button>
                    )}
                    {visit.status !== "COMPLETED" && visit.status !== "CANCELLED" && (role === "ADMIN" || role === "LEAD_EXECUTIVE_MANAGER") && (
                      <button onClick={() => cancelMutation.mutate(visit.id)} className="rounded-lg bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/20">Cancel</button>
                    )}
                  </div>
                </div>
                {visit.notes && <p className="mt-2 text-sm text-slate-500 border-t border-white/5 pt-2">{visit.notes}</p>}
                {(visit.status === "COMPLETED" || visit.status === "PENDING_APPROVAL") && visit.completionNotes && (
                  <p className="mt-2 text-sm text-emerald-400/80 border-t border-white/5 pt-2">
                    {visit.status === "COMPLETED" ? "✓ Approved Outcome: " : "Submitted Notes: "}
                    {visit.completionNotes}
                  </p>
                )}
              </div>
            );
          })}
          {visits.length === 0 && <div className="rounded-2xl border border-white/10 bg-white/[.03] p-12 text-center"><p className="text-slate-500">No visits found.</p></div>}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl space-y-5 my-8">
            <div className="border-b border-white/10 pb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">Schedule Field Visit</h2>
                <p className="text-xs text-slate-400 mt-0.5">Assign an in-person meeting to an executive.</p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                <UserCheck className="h-5 w-5" />
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Assigned Field Executive <span className="text-red-400">*</span>
                </label>

                {executives.length > 0 ? (
                  <div className="space-y-2">
                    <select
                      className="w-full rounded-xl border border-white/10 bg-slate-800 px-4 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                      value={form.executiveId}
                      onChange={(e) => setForm((f) => ({ ...f, executiveId: e.target.value }))}
                    >
                      <option value="">-- Select Field Executive --</option>
                      {executives.map((exec) => (
                        <option key={exec.id} value={exec.id}>
                          {exec.displayName} ({exec.employeeId ?? "FE"}) · {exec.teamName ?? "No Team"} ({exec.email})
                        </option>
                      ))}
                    </select>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-slate-500 font-medium">Quick Pick:</span>
                      {executives.map((exec) => (
                        <button
                          key={exec.id}
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, executiveId: exec.id }))}
                          className={`rounded-md px-2 py-0.5 text-[11px] transition ${
                            form.executiveId === exec.id
                              ? "bg-sky-500 text-white font-medium shadow-sm"
                              : "bg-white/[.04] text-slate-400 hover:bg-sky-500/15 hover:text-sky-300"
                          }`}
                        >
                          {exec.displayName} ({exec.employeeId ?? "FE"})
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    <input
                      placeholder="e.g. FE-101, amit@leadsphere.io, or User ID"
                      className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                      value={form.executiveId}
                      onChange={(e) => setForm((f) => ({ ...f, executiveId: e.target.value }))}
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Enter Executive's Employee ID, Email, or MongoDB ID.
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Visit Purpose <span className="text-red-400">*</span>
                </label>
                <input
                  placeholder="e.g. Client Demo & Discovery"
                  className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  value={form.purpose ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, purpose: e.target.value }))}
                />
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] text-slate-500 font-medium">Recommended:</span>
                  {[
                    "Client Discovery & Pitch",
                    "Product Demo",
                    "Contract Closing",
                    "Onboarding & Support",
                    "Follow-up Review",
                  ].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, purpose: p }))}
                      className="rounded-md bg-white/[.04] px-2 py-0.5 text-[11px] text-slate-400 hover:bg-sky-500/15 hover:text-sky-300 transition"
                    >
                      + {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Date & Time with Recommendations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Scheduled Date <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                    value={form.scheduledDate}
                    onChange={(e) => setForm((f) => ({ ...f, scheduledDate: e.target.value }))}
                  />
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, scheduledDate: new Date().toISOString().slice(0, 10) }))}
                      className="text-[10px] text-sky-400 hover:underline"
                    >
                      Today
                    </button>
                    <span className="text-slate-600">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        const d = new Date();
                        d.setDate(d.getDate() + 1);
                        setForm((f) => ({ ...f, scheduledDate: d.toISOString().slice(0, 10) }));
                      }}
                      className="text-[10px] text-sky-400 hover:underline"
                    >
                      Tomorrow
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Time (optional)
                  </label>
                  <input
                    type="time"
                    className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                    value={form.scheduledTime ?? ""}
                    onChange={(e) => setForm((f) => ({ ...f, scheduledTime: e.target.value }))}
                  />
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {["10:00", "14:00", "16:30"].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, scheduledTime: t }))}
                        className="text-[10px] text-slate-400 hover:text-sky-300"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Visit Location / Address</label>
                <input
                  placeholder="e.g. Unit 402, DLF Cybercity, Patia, Bhubaneswar"
                  className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  value={form.visitAddress ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, visitAddress: e.target.value }))}
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Briefing Notes (optional)</label>
                <textarea
                  placeholder="e.g. Key contact: Mr. Mohanty. Discuss annual enterprise tier..."
                  rows={2}
                  className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2 text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none resize-none"
                  value={form.notes ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>
            </div>

            {createMutation.error && (
              <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
                {(createMutation.error).message}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="flex-1 rounded-xl border border-white/10 py-2.5 text-sm text-slate-400 hover:bg-white/5 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => createMutation.mutate(form)}
                disabled={createMutation.isPending || !form.executiveId || !form.scheduledDate}
                className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white hover:bg-sky-400 transition disabled:opacity-50 shadow-lg shadow-sky-500/20"
              >
                {createMutation.isPending ? "Scheduling..." : "Schedule Visit"}
              </button>
            </div>
          </div>
        </div>
      )}

      {completeVisitId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-semibold text-white">Complete Field Visit</h2>
            <p className="text-xs text-slate-400">Record visit outcome and client feedback:</p>
            <textarea
              placeholder="e.g. Met decision maker. Agreed on 15% discount for annual contract. Follow up on Monday..."
              rows={4}
              className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none resize-none"
              value={completionNotes}
              onChange={(e) => setCompletionNotes(e.target.value)}
            />
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCompleteVisitId(null)}
                className="flex-1 rounded-xl border border-white/10 py-2.5 text-sm text-slate-400 hover:bg-white/5 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => completeMutation.mutate({ id: completeVisitId, notes: completionNotes })}
                disabled={completeMutation.isPending}
                className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-white hover:bg-emerald-400 transition disabled:opacity-50"
              >
                {completeMutation.isPending ? "Saving..." : "Mark Complete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showManualLead && (
        <ManualLeadModal
          defaultSource="field_visit"
          onClose={() => setShowManualLead(false)}
          onSuccess={() => {
            void queryClient.invalidateQueries({ queryKey: ["field-visits"] });
            void queryClient.invalidateQueries({ queryKey: ["saved-leads"] });
          }}
        />
      )}
    </div>
  );
}
