import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, KeyRound, Plus, Sparkles, Users, X, Ban } from 'lucide-react';
import { useState } from 'react';
import { createManager, disableManager, listManagers, resetUserPassword, updateManager } from '../../lib/api';
import type { CreateManagerRequest, FieldOpManager } from '@leadsphere/contracts';
import { toast } from '../../components/ui/toast';

function generateSecurePassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const special = '!@#$%^&*';
  const rand = (chars: string) => chars.charAt(Math.floor(Math.random() * chars.length));

  let pwd =
    rand(upper) +
    rand(upper) +
    rand(lower) +
    rand(lower) +
    rand(lower) +
    rand(digits) +
    rand(digits) +
    rand(special);
  const all = upper + lower + digits + special;
  while (pwd.length < 14) pwd += rand(all);
  return pwd;
}

function CreateManagerModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (rawCode: string, name: string) => void;
}) {
  const [form, setForm] = useState<CreateManagerRequest & { password: string }>({
    email: '',
    displayName: '',
    password: '',
    phone: '',
    employeeId: '',
  });

  const mutation = useMutation({
    mutationFn: createManager,
    onSuccess: (data) => {
      toast.success('Manager Created', `${data.manager.displayName} has been created.`);
      onCreated(data.rawCode, data.manager.displayName);
    },
    onError: (err) => {
      toast.error(
        'Creation Failed',
        err instanceof Error ? err.message : 'Could not create manager.',
      );
    },
  });

  const suggestedNames = ['Rajesh Sharma', 'Priya Patel', 'Ananya Mishra', 'Suresh Das'];
  const suggestedDomains = ['@leadsphere.io', '@company.com', '@salesforce.net'];

  const handleSuggestId = () => {
    const randomNum = Math.floor(100 + Math.random() * 900);
    setForm((f) => ({ ...f, employeeId: `MGR-${randomNum}` }));
  };

  const handleSuggestPassword = () => {
    setForm((f) => ({ ...f, password: generateSecurePassword() }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-6 overflow-hidden">
      <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between border-b border-white/10 p-4 sm:p-5 shrink-0 bg-slate-900">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Create Lead Executive Manager
              </h2>
              <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] sm:text-xs font-medium text-sky-400 border border-sky-500/20">
                Admin Only
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-1">
              Managers supervise teams, field executives, and visit workflows.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition shrink-0 ml-2"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6 space-y-4 flex-1">
          {/* Full Name */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs sm:text-sm font-medium text-slate-300">
                Full Name <span className="text-red-400">*</span>
              </label>
              <span className="text-[10px] text-slate-500">Lead Executive Manager</span>
            </div>
            <input
              type="text"
              placeholder="e.g. Rajesh Sharma"
              className="w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
              value={form.displayName}
              onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-slate-500 font-medium">Recommended:</span>
              {suggestedNames.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, displayName: name }))}
                  className="rounded-md bg-white/[.04] px-2 py-0.5 text-[10px] sm:text-[11px] text-slate-400 hover:bg-sky-500/15 hover:text-sky-300 transition"
                >
                  + {name}
                </button>
              ))}
            </div>
          </div>

          {/* Email Address */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs sm:text-sm font-medium text-slate-300">
                Official Email Address <span className="text-red-400">*</span>
              </label>
              <span className="text-[10px] text-slate-500">Corporate email</span>
            </div>
            <input
              type="email"
              placeholder="e.g. rajesh.sharma@leadsphere.io"
              className="w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-slate-500 font-medium">Quick Domain:</span>
              {suggestedDomains.map((dom) => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => {
                    const prefix = form.email.includes('@')
                      ? form.email.split('@')[0]
                      : form.displayName
                        ? form.displayName.toLowerCase().replace(/\s+/g, '.')
                        : 'manager';
                    setForm((f) => ({ ...f, email: `${prefix}${dom}` }));
                  }}
                  className="rounded-md bg-white/[.04] px-2 py-0.5 text-[10px] sm:text-[11px] text-slate-400 hover:bg-sky-500/15 hover:text-sky-300 transition"
                >
                  {dom}
                </button>
              ))}
            </div>
          </div>

          {/* Password */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs sm:text-sm font-medium text-slate-300">
                Password <span className="text-red-400">*</span>
              </label>
              <button
                type="button"
                onClick={handleSuggestPassword}
                className="flex items-center gap-1 text-[10px] sm:text-[11px] text-sky-400 hover:text-sky-300 transition font-medium"
              >
                <Sparkles className="h-3 w-3" /> Suggest Password
              </button>
            </div>
            <input
              type="text"
              placeholder="Min 12 characters (upper, lower, digit)"
              className="w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 font-mono text-xs sm:text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
            <p className="mt-1 text-[10px] text-slate-500">
              At least 12 characters with lowercase, uppercase, and numbers.
            </p>
          </div>

          {/* Phone & Employee ID row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs sm:text-sm font-medium text-slate-300">
                  Phone Number
                </label>
                <span className="text-[10px] text-slate-500">Optional</span>
              </div>
              <input
                type="text"
                placeholder="e.g. +91 98765 43210"
                className="w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                value={form.phone ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs sm:text-sm font-medium text-slate-300">Employee ID</label>
                <button
                  type="button"
                  onClick={handleSuggestId}
                  className="flex items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300 font-medium"
                >
                  <Sparkles className="h-2.5 w-2.5" /> Suggest ID
                </button>
              </div>
              <input
                type="text"
                placeholder="e.g. MGR-101"
                className="w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 font-mono text-xs sm:text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none uppercase"
                value={form.employeeId ?? ''}
                onChange={(e) =>
                  setForm((f) => ({ ...f, employeeId: e.target.value.toUpperCase() }))
                }
              />
              <p className="mt-1 text-[10px] text-slate-500">Format: MGR-xxx (Unique)</p>
            </div>
          </div>

          {/* Fixed Access Code */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs sm:text-sm font-medium text-slate-300">
                Fixed Access Code / Token
              </label>
              <button
                type="button"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    accessCode: f.employeeId
                      ? `MGR-${f.employeeId}`
                      : `MGR-${Math.floor(100 + Math.random() * 900)}`,
                  }))
                }
                className="flex items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300 font-medium"
              >
                <Sparkles className="h-2.5 w-2.5" /> Auto-Fill Fixed Code
              </button>
            </div>
            <input
              type="text"
              placeholder="e.g. MGR-101 or MGR-TOKEN-2026"
              className="w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 font-mono text-xs sm:text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
              value={form.accessCode ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, accessCode: e.target.value }))}
            />
            <p className="mt-1 text-[10px] text-slate-500">
              Leave blank to auto-generate or set a memorable code.
            </p>
          </div>

          {mutation.error && (
            <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
              {mutation.error.message}
            </div>
          )}
        </div>

        <div className="border-t border-white/10 p-4 sm:p-5 flex gap-3 shrink-0 bg-slate-900/95 backdrop-blur-md">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-white/10 py-2.5 text-xs sm:text-sm font-medium text-slate-300 hover:bg-white/5 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => mutation.mutate(form)}
            disabled={mutation.isPending || !form.email || !form.displayName || !form.password}
            className="flex-1 rounded-xl bg-sky-500 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-sky-400 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-sky-500/20"
          >
            {mutation.isPending ? 'Creating...' : 'Create Manager'}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditManagerModal({
  manager,
  onClose,
  onUpdated,
}: {
  manager: FieldOpManager;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [displayName, setDisplayName] = useState(manager.displayName);
  const [phone, setPhone] = useState(manager.phone ?? '');
  const [employeeId, setEmployeeId] = useState(manager.employeeId ?? '');
  const [status, setStatus] = useState(manager.status);

  const mutation = useMutation({
    mutationFn: () =>
      updateManager(manager.id, {
        displayName,
        phone: phone.trim() || null,
        employeeId: employeeId.trim() || null,
        status,
      }),
    onSuccess: () => {
      toast.success('Manager Updated', `${displayName} updated successfully.`);
      onUpdated();
      onClose();
    },
    onError: (err) => {
      toast.error('Update Failed', err instanceof Error ? err.message : 'Could not update manager.');
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 overflow-hidden">
      <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between border-b border-white/10 p-4 sm:p-5 shrink-0 bg-slate-900">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">Edit Manager</h2>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-1">{manager.email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-4 sm:p-6 space-y-4 flex-1">
          <div>
            <label className="text-xs sm:text-sm font-medium text-slate-300 mb-1 block">Full Name</label>
            <input
              type="text"
              className="w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-white focus:border-sky-500 focus:outline-none"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs sm:text-sm font-medium text-slate-300 mb-1 block">Phone</label>
            <input
              type="text"
              className="w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-white focus:border-sky-500 focus:outline-none"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs sm:text-sm font-medium text-slate-300 mb-1 block">Employee ID</label>
            <input
              type="text"
              className="w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 font-mono text-xs sm:text-sm text-white focus:border-sky-500 focus:outline-none uppercase"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
            />
          </div>
          <div>
            <label className="text-xs sm:text-sm font-medium text-slate-300 mb-1 block">Status</label>
            <select
              className="w-full rounded-xl border border-white/10 bg-slate-800 px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-white focus:border-sky-500 focus:outline-none"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'SUSPENDED' | 'DELETED')}
            >
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended (Disabled)</option>
              <option value="DELETED">Deleted</option>
            </select>
          </div>
        </div>
        <div className="border-t border-white/10 p-4 sm:p-5 bg-slate-900/60 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs sm:text-sm text-slate-300 hover:text-white">
            Cancel
          </button>
          <button
            type="button"
            disabled={mutation.isPending || !displayName.trim()}
            onClick={() => mutation.mutate()}
            className="rounded-xl bg-sky-500 px-5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ManagersPage() {
  const { data: managers = [], isLoading } = useQuery({
    queryKey: ['managers'],
    queryFn: listManagers,
  });
  const [showCreate, setShowCreate] = useState(false);
  const [editingManager, setEditingManager] = useState<FieldOpManager | null>(null);
  const [resettingUser, setResettingUser] = useState<{ id: string; name: string } | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);
  const [rawCodeInfo, setRawCodeInfo] = useState<{ code: string; name: string } | null>(null);
  const queryClient = useQueryClient();

  const disableMutation = useMutation({
    mutationFn: (id: string) => disableManager(id),
    onSuccess: (data) => {
      toast.success('Manager Suspended', `${data.displayName} has been disabled.`);
      void queryClient.invalidateQueries({ queryKey: ['managers'] });
    },
    onError: (err) => {
      toast.error('Action Failed', err instanceof Error ? err.message : 'Could not disable manager.');
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({ userId, password }: { userId: string; password: string }) =>
      resetUserPassword(userId, password),
    onSuccess: () => {
      setResetSuccessMessage('Password updated successfully!');
      toast.success('Password Updated', 'Manager password has been reset.');
      setTimeout(() => {
        setResettingUser(null);
        setNewPasswordInput('');
        setResetSuccessMessage(null);
      }, 1500);
    },
    onError: (err) => {
      toast.error('Reset Failed', err instanceof Error ? err.message : 'Could not reset password.');
    },
  });

  return (
    <div className="p-6 lg:p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Managers</h1>
          <p className="mt-1 text-slate-400">Team Managers (Supervise teams, members & visits)</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-400"
        >
          <Plus className="h-4 w-4" /> Add Manager
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {managers.map((m) => (
            <div
              key={m.id}
              className={`rounded-2xl border ${m.status === 'SUSPENDED' ? 'border-red-500/20 bg-red-500/[.02]' : 'border-white/10 bg-white/[.03]'} p-5 space-y-4`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-500/20 text-sky-400 font-semibold text-sm">
                    {m.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{m.displayName}</p>
                    <p className="truncate text-xs text-slate-400">{m.email}</p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                    m.status === 'ACTIVE'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20'
                      : 'bg-red-500/15 text-red-400 border-red-500/20'
                  }`}
                >
                  {m.status === 'ACTIVE' ? 'Active' : 'Disabled'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-white/[.04] px-3 py-2">
                  <p className="text-slate-500 text-xs">Teams</p>
                  <p className="font-semibold text-white">{m.teamCount}</p>
                </div>
                <div className="rounded-lg bg-white/[.04] px-3 py-2">
                  <p className="text-slate-500 text-xs">Members</p>
                  <p className="font-semibold text-white">{m.executiveCount}</p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-white/5 pt-3 gap-2 flex-wrap">
                {m.employeeId ? (
                  <span className="font-mono text-xs text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded">
                    {m.employeeId}
                  </span>
                ) : (
                  <span className="text-xs text-slate-500">—</span>
                )}
                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => setEditingManager(m)}
                    className="flex items-center gap-1 text-xs text-slate-400 hover:text-white font-medium px-2 py-1 rounded bg-white/[.04] hover:bg-white/[.08]"
                    title="Edit Manager Details"
                  >
                    <Edit2 className="h-3 w-3" /> Edit
                  </button>
                  {m.status === 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Are you sure you want to disable ${m.displayName}?`)) {
                          disableMutation.mutate(m.id);
                        }
                      }}
                      className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 font-medium px-2 py-1 rounded bg-red-500/10 hover:bg-red-500/20"
                      title="Disable Manager"
                    >
                      <Ban className="h-3 w-3" /> Disable
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setResettingUser({ id: m.id, name: m.displayName });
                      setNewPasswordInput('');
                    }}
                    className="flex items-center gap-1 text-xs text-slate-400 hover:text-sky-300 font-medium px-2 py-1 rounded bg-white/[.04] hover:bg-white/[.08]"
                    title="Reset Password"
                  >
                    <KeyRound className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {managers.length === 0 && (
            <p className="text-slate-500 py-8 text-center col-span-3">
              No managers yet. Create one to get started.
            </p>
          )}
        </div>
      )}

      {/* EDIT MANAGER MODAL */}
      {editingManager && (
        <EditManagerModal
          manager={editingManager}
          onClose={() => setEditingManager(null)}
          onUpdated={() => {
            void queryClient.invalidateQueries({ queryKey: ['managers'] });
          }}
        />
      )}

      {/* RESET PASSWORD MODAL */}
      {resettingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 overflow-hidden">
          <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between border-b border-white/10 p-4 sm:p-5 shrink-0 bg-slate-900">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">Reset Password</h2>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                  Set a new password for{' '}
                  <strong className="text-white">{resettingUser.name}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResettingUser(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6 space-y-4 flex-1">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300">New Password</label>
                  <button
                    type="button"
                    onClick={() => setNewPasswordInput(generateSecurePassword())}
                    className="flex items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300 font-medium"
                  >
                    <Sparkles className="h-2.5 w-2.5" /> Suggest Password
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Min 12 chars (upper, lower, digit)"
                  className="w-full rounded-xl border border-white/10 bg-white/[.05] px-3.5 py-2 sm:py-2.5 font-mono text-xs sm:text-sm text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNewPasswordInput('PreetiOditech@1')}
                    className="rounded-md bg-white/[.05] px-2 py-0.5 text-[10px] sm:text-[11px] text-slate-400 hover:text-white"
                  >
                    + PreetiOditech@1
                  </button>
                </div>
              </div>

              {resetPasswordMutation.error && (
                <p className="text-xs text-red-400">{resetPasswordMutation.error.message}</p>
              )}
              {resetSuccessMessage && (
                <p className="text-xs text-emerald-400 font-medium">{resetSuccessMessage}</p>
              )}
            </div>

            <div className="border-t border-white/10 p-4 sm:p-5 flex gap-3 shrink-0 bg-slate-900/95 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setResettingUser(null)}
                className="flex-1 rounded-xl border border-white/10 py-2.5 text-xs sm:text-sm text-slate-400 hover:bg-white/5 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  resetPasswordMutation.mutate({
                    userId: resettingUser.id,
                    password: newPasswordInput,
                  })
                }
                disabled={resetPasswordMutation.isPending || !newPasswordInput.trim()}
                className="flex-1 rounded-xl bg-sky-500 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-50 shadow-lg shadow-sky-500/20"
              >
                {resetPasswordMutation.isPending ? 'Saving...' : 'Update Password'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <CreateManagerModal
          onClose={() => setShowCreate(false)}
          onCreated={(code, name) => {
            setShowCreate(false);
            setRawCodeInfo({ code, name });
            void queryClient.invalidateQueries({ queryKey: ['managers'] });
          }}
        />
      )}

      {rawCodeInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 overflow-hidden">
          <div className="w-full max-w-md rounded-2xl border border-emerald-500/30 bg-slate-900 p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20">
                <Users className="h-5 w-5 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">Manager Created!</h2>
                <p className="text-xs text-slate-400">Security access code generated</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-300">
              Save this access code for <strong className="text-white">{rawCodeInfo.name}</strong>.
              It will never be shown again.
            </p>
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-4 py-3.5 font-mono text-base sm:text-lg font-bold text-emerald-400 tracking-widest text-center select-all shadow-inner">
              {rawCodeInfo.code}
            </div>
            <p className="text-[11px] text-amber-400/90">
              ⚠️ Share this code with the manager to log into their dashboard.
            </p>
            <button
              onClick={() => setRawCodeInfo(null)}
              className="w-full rounded-xl bg-sky-500 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-sky-400 transition"
            >
              Done & Saved
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
