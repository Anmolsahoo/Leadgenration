import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, KeyRound, Plus, RefreshCw, ShieldCheck, ShieldOff } from "lucide-react";
import { useState } from "react";
import { createAccessCode, listAccessCodes, regenerateAccessCode, setFixedAccessCode, updateAccessCodeStatus } from "../../lib/api";
import type { AccessCode, CreateAccessCodeRequest } from "@leadsphere/contracts";

export function AccessCodesPage() {
  const { data: codes = [], isLoading } = useQuery({ queryKey: ["access-codes"], queryFn: listAccessCodes });
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [editingCode, setEditingCode] = useState<{ id: string; name: string; current: string } | null>(null);
  const [customCodeInput, setCustomCodeInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [rawCodeInfo, setRawCodeInfo] = useState<{ code: string } | null>(null);
  const [form, setForm] = useState<CreateAccessCodeRequest>({ assignedTo: "", assignedType: "FIELD_EXECUTIVE", customCode: "" });

  const createMutation = useMutation({
    mutationFn: createAccessCode,
    onSuccess: (data) => {
      setShowCreate(false);
      setRawCodeInfo({ code: data.accessCode.rawCode });
      void queryClient.invalidateQueries({ queryKey: ["access-codes"] });
    },
  });

  const setCodeMutation = useMutation({
    mutationFn: ({ id, code }: { id: string; code: string }) => setFixedAccessCode(id, code),
    onSuccess: (data) => {
      setEditingCode(null);
      setCustomCodeInput("");
      setRawCodeInfo({ code: data.accessCode.rawCode });
      void queryClient.invalidateQueries({ queryKey: ["access-codes"] });
    },
  });

  const regenMutation = useMutation({
    mutationFn: (id: string) => regenerateAccessCode(id),
    onSuccess: (data) => {
      setRawCodeInfo({ code: data.accessCode.rawCode });
      void queryClient.invalidateQueries({ queryKey: ["access-codes"] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "ACTIVE" | "REVOKED" }) => updateAccessCodeStatus(id, status),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["access-codes"] }),
  });

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const statusColors: Record<AccessCode["status"], string> = {
    ACTIVE: "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20",
    REVOKED: "bg-red-500/15 text-red-400 border border-red-500/20",
    EXPIRED: "bg-amber-500/15 text-amber-400 border border-amber-500/20",
  };

  return (
    <div className="p-6 lg:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Access Codes & Fixed Tokens</h1>
          <p className="mt-1 text-slate-400">
            Manage permanent fixed access tokens for Lead Executive Managers and Sub-Executives
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-400 shadow-lg shadow-sky-500/20"
        >
          <Plus className="h-4 w-4" /> Generate / Set Code
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-white/[.03] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/[.02]">
                {["User", "Role Type", "Fixed Access Code", "Status", "Last Used", "Actions"].map((h) => (
                  <th key={h} className="px-4 py-3.5 text-left text-xs font-medium uppercase tracking-wide text-slate-400">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {codes.map((c) => (
                <tr key={c.id} className="hover:bg-white/[.02] transition">
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-white">{c.assignedToName ?? "—"}</p>
                    <p className="text-xs text-slate-400">{c.assignedToEmail}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="rounded-md bg-white/[.06] px-2 py-0.5 text-xs text-slate-300">
                      {c.assignedType === "MANAGER" ? "Lead Manager" : "Field Executive"}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-sky-400 bg-sky-500/10 px-2 py-1 rounded-lg border border-sky-500/20">
                        {c.displayIdentifier}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(c.id, c.displayIdentifier)}
                        className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                        title="Copy Code"
                      >
                        {copiedId === c.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[c.status]}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-slate-400 text-xs">
                    {c.lastUsedAt ? new Date(c.lastUsedAt).toLocaleDateString() : "Never"}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setEditingCode({ id: c.id, name: c.assignedToName ?? c.assignedToEmail ?? "User", current: c.displayIdentifier });
                          setCustomCodeInput(c.displayIdentifier);
                        }}
                        title="Set Fixed Access Code"
                        className="flex items-center gap-1 rounded-lg bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-400 hover:bg-sky-500/20"
                      >
                        <KeyRound className="h-3.5 w-3.5" /> Set Code
                      </button>
                      <button
                        onClick={() => regenMutation.mutate(c.id)}
                        title="Auto-Regenerate Code"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-sky-400"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                      {c.status === "ACTIVE" ? (
                        <button
                          onClick={() => statusMutation.mutate({ id: c.id, status: "REVOKED" })}
                          title="Revoke Access"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                        >
                          <ShieldOff className="h-4 w-4" />
                        </button>
                      ) : (
                        <button
                          onClick={() => statusMutation.mutate({ id: c.id, status: "ACTIVE" })}
                          title="Re-enable Access"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-500/10 hover:text-emerald-400"
                        >
                          <ShieldCheck className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {codes.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No access codes found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* SET FIXED ACCESS CODE MODAL */}
      {editingCode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-white">Set Fixed Access Code</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Assign a fixed, permanent login code for <strong className="text-white">{editingCode.name}</strong>.
              </p>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300">Custom Fixed Code / Token</label>
              <input
                type="text"
                placeholder="e.g. MGR-TOKEN-2026 or EXEC-101"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 font-mono text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                value={customCodeInput}
                onChange={(e) => setCustomCodeInput(e.target.value)}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCustomCodeInput(`MGR-${Math.floor(100 + Math.random() * 900)}`)}
                  className="rounded bg-white/[.05] px-2 py-0.5 text-[11px] text-slate-400 hover:text-white"
                >
                  + MGR-Random
                </button>
                <button
                  type="button"
                  onClick={() => setCustomCodeInput(`EXEC-${Math.floor(100 + Math.random() * 900)}`)}
                  className="rounded bg-white/[.05] px-2 py-0.5 text-[11px] text-slate-400 hover:text-white"
                >
                  + EXEC-Random
                </button>
                <button
                  type="button"
                  onClick={() => setCustomCodeInput("TOKEN-2026")}
                  className="rounded bg-white/[.05] px-2 py-0.5 text-[11px] text-slate-400 hover:text-white"
                >
                  + TOKEN-2026
                </button>
              </div>
            </div>
            {setCodeMutation.error && (
              <p className="text-xs text-red-400">{(setCodeMutation.error as Error).message}</p>
            )}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingCode(null)}
                className="flex-1 rounded-xl border border-white/10 py-2.5 text-sm text-slate-400 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setCodeMutation.mutate({ id: editingCode.id, code: customCodeInput })}
                disabled={setCodeMutation.isPending || !customCodeInput.trim()}
                className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
              >
                {setCodeMutation.isPending ? "Saving..." : "Set Code"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GENERATE ACCESS CODE MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-semibold text-white">Generate / Set Access Code</h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-300">User ID (MongoDB _id)</label>
                <input
                  placeholder="e.g. 660f..."
                  className="mt-1 w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  value={form.assignedTo}
                  onChange={(e) => setForm((f) => ({ ...f, assignedTo: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-300">Role Type</label>
                <select
                  className="mt-1 w-full rounded-xl border border-white/10 bg-slate-800 px-4 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                  value={form.assignedType}
                  onChange={(e) => setForm((f) => ({ ...f, assignedType: e.target.value as "MANAGER" | "FIELD_EXECUTIVE" }))}
                >
                  <option value="FIELD_EXECUTIVE">Field Executive</option>
                  <option value="MANAGER">Lead Executive Manager</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-300">Custom Fixed Code (Optional)</label>
                <input
                  placeholder="Leave empty to auto-generate"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  value={form.customCode ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, customCode: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowCreate(false)}
                className="flex-1 rounded-xl border border-white/10 py-2.5 text-sm text-slate-400 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                onClick={() => createMutation.mutate(form)}
                disabled={createMutation.isPending || !form.assignedTo}
                className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
              >
                {createMutation.isPending ? "Generating..." : "Save Code"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CODE REVEAL MODAL */}
      {rawCodeInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-emerald-500/30 bg-slate-900 p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-semibold text-white">Access Code Ready!</h2>
            <p className="text-xs text-slate-400">
              This fixed access code is now active for the user to log in via the Field Executive & Manager portal.
            </p>
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-4 py-3 font-mono text-lg font-bold text-emerald-400 tracking-widest text-center select-all">
              {rawCodeInfo.code}
            </div>
            <button
              onClick={() => setRawCodeInfo(null)}
              className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white hover:bg-sky-400"
            >
              Done / Copied
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
