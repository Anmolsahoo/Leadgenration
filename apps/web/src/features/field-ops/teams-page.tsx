import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Mail, Phone, Plus, Shield, Sparkles, Users, X } from 'lucide-react';
import { useState } from 'react';
import {
  createTeam,
  listManagers,
  listTeams,
  addExecutiveToTeam,
  listExecutives,
} from '../../lib/api';
import type { CreateTeamRequest, CreateFieldExecutiveRequest, Team } from '@leadsphere/contracts';
import { useCurrentUser } from '../auth/auth-hooks';
import { SelectDropdown } from '../../components/ui/select-dropdown';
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

export function TeamsPage() {
  const { data: teams = [], isLoading } = useQuery({ queryKey: ['teams'], queryFn: listTeams });
  const { data: managersData } = useQuery({ queryKey: ['managers'], queryFn: listManagers });
  const { data: executivesData = [] } = useQuery({
    queryKey: ['executives'],
    queryFn: listExecutives,
  });
  const currentUser = useCurrentUser();
  const role = currentUser.data?.user?.role;
  const userId = currentUser.data?.user?.id;
  const isManager = role === 'MANAGER' || role === 'LEAD_EXECUTIVE_MANAGER';
  const isAdmin = role === 'ADMIN';
  const isLeader = isAdmin || isManager;
  const [showCreate, setShowCreate] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [viewingTeam, setViewingTeam] = useState<Team | null>(null);
  const [rawCodeInfo, setRawCodeInfo] = useState<{ code: string; name: string } | null>(null);
  const [execForm, setExecForm] = useState<CreateFieldExecutiveRequest>({
    email: '',
    displayName: '',
    password: '',
    phone: '',
    employeeId: '',
    teamId: '',
  });
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: createTeam,
    onSuccess: () => {
      setShowCreate(false);
      toast.success('Team Created', 'The new team has been created successfully.');
      void queryClient.invalidateQueries({ queryKey: ['teams'] });
    },
    onError: (err) => {
      toast.error(
        'Team Creation Failed',
        err instanceof Error ? err.message : 'Could not create team.',
      );
    },
  });

  const addExecMutation = useMutation({
    mutationFn: ({ teamId, input }: { teamId: string; input: CreateFieldExecutiveRequest }) =>
      addExecutiveToTeam(teamId, input),
    onSuccess: (data) => {
      setSelectedTeam(null);
      const execName =
        typeof data.user?.displayName === 'string' ? data.user.displayName : 'Executive';
      setRawCodeInfo({
        code: data.rawCode,
        name: execName,
      });
      toast.success('Executive Added', `${execName} added to team.`);
      void queryClient.invalidateQueries({ queryKey: ['teams'] });
    },
    onError: (err) => {
      toast.error(
        'Failed to Add Executive',
        err instanceof Error ? err.message : 'Could not add executive.',
      );
    },
  });

  const [teamForm, setTeamForm] = useState<CreateTeamRequest>({
    name: '',
    code: '',
    managerId: isManager ? (userId ?? '') : '',
    description: '',
  });

  const recommendedTeamNames = [
    'North Zone Alpha',
    'East Territory Squad',
    'Metro Field Force',
    'Downtown Hunters',
    'South Corridor Team',
  ];
  const recommendedExecutiveNames = [
    'Amit Panda',
    'Rohan Verma',
    'Sneha Nayak',
    'Vikram Jena',
    'Kavita Rao',
  ];
  const suggestedDomains = ['@leadsphere.io', '@company.com'];

  const handleSuggestTeamCode = () => {
    if (teamForm.name) {
      const words = teamForm.name.trim().split(/\s+/);
      const acronym = words.map((w) => w.charAt(0).toUpperCase()).join('');
      const randNum = Math.floor(10 + Math.random() * 90);
      setTeamForm((f) => ({ ...f, code: `${acronym}-${randNum}` }));
    } else {
      const randNum = Math.floor(100 + Math.random() * 900);
      setTeamForm((f) => ({ ...f, code: `TEAM-${randNum}` }));
    }
  };

  const handleSuggestExecId = () => {
    const randomNum = Math.floor(100 + Math.random() * 900);
    setExecForm((f) => ({ ...f, employeeId: `FE-${randomNum}` }));
  };

  const handleSuggestExecPassword = () => {
    setExecForm((f) => ({ ...f, password: generateSecurePassword() }));
  };

  return (
    <div className="p-6 lg:p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Teams</h1>
          <p className="mt-1 text-slate-400">Manage field executive teams and personnel</p>
        </div>
        {isLeader && (
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-400 transition shadow-lg shadow-sky-500/20"
          >
            <Plus className="h-4 w-4" /> Create Team
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {teams.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl border border-white/10 bg-white/[.03] p-5 space-y-3 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-white">{t.name}</h3>
                  <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-medium text-sky-400 border border-sky-500/20">
                    {t.code}
                  </span>
                </div>
                {t.managerName && (
                  <p className="text-sm text-slate-400 mt-1">
                    Manager: <span className="text-slate-300 font-medium">{t.managerName}</span>
                  </p>
                )}
                {t.description && <p className="text-xs text-slate-500 mt-2">{t.description}</p>}
              </div>

              <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <Users className="h-4 w-4 text-slate-500" />
                  <span>{t.executiveCount} members</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setViewingTeam(t)}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition flex items-center gap-1.5"
                  >
                    <Eye className="h-3.5 w-3.5 text-sky-400" />
                    View Details
                  </button>
                  {isLeader && (
                    <button
                      onClick={() => {
                        setSelectedTeam(t.id);
                        setExecForm((f) => ({ ...f, teamId: t.id }));
                      }}
                      className="rounded-lg bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-400 hover:bg-sky-500/20 transition"
                    >
                      + Add Member
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          {teams.length === 0 && (
            <p className="col-span-3 py-8 text-center text-slate-500">No teams yet.</p>
          )}
        </div>
      )}

      {/* CREATE TEAM MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-6 overflow-hidden">
          <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-white/10 p-4 sm:p-5 shrink-0 bg-slate-900">
              <div>
                <h2 className="text-lg sm:text-xl font-semibold text-white">Create New Team</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Define a territory or squad for field executives.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6 space-y-4 flex-1">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-medium text-slate-300">
                    Team Name <span className="text-red-400">*</span>
                  </label>
                  <span className="text-[11px] text-slate-500">e.g. North Zone Alpha</span>
                </div>
                <input
                  type="text"
                  placeholder="e.g. North Zone Alpha"
                  className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 text-sm sm:text-base text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  value={teamForm.name}
                  onChange={(e) => setTeamForm((f) => ({ ...f, name: e.target.value }))}
                />
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] text-slate-500 font-medium">Recommended:</span>
                  {recommendedTeamNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setTeamForm((f) => ({ ...f, name }))}
                      className="rounded-md bg-white/[.04] px-2 py-0.5 text-[11px] text-slate-400 hover:bg-sky-500/15 hover:text-sky-300 transition"
                    >
                      + {name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-medium text-slate-300">
                    Team Code <span className="text-red-400">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleSuggestTeamCode}
                    className="flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 font-medium"
                  >
                    <Sparkles className="h-3 w-3" /> Suggest Code
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="e.g. NZ-ALPHA or EAST-01"
                  className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 font-mono text-sm sm:text-base text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none uppercase"
                  value={teamForm.code}
                  onChange={(e) =>
                    setTeamForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))
                  }
                />
                <p className="mt-1 text-[10px] text-slate-500">
                  Recommendation: Unique 3-8 uppercase alphanumeric code.
                </p>
              </div>

              {isAdmin && (
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    Assigning Manager <span className="text-red-400">*</span>
                  </label>
                  <SelectDropdown
                    value={teamForm.managerId ?? ''}
                    onChange={(val) => setTeamForm((f) => ({ ...f, managerId: val }))}
                    placeholder="Select Manager"
                    size="default"
                    className="w-full"
                    buttonClassName="w-full justify-between bg-slate-800 px-4 py-2.5 text-sm sm:text-base"
                    menuClassName="w-full max-w-full"
                    align="left"
                    options={[
                      { value: '', label: 'Select Manager' },
                      ...(managersData ?? []).map((m) => ({
                        value: m.id,
                        label: m.displayName,
                        subtitle: m.email,
                      })),
                    ]}
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Description (optional)
                </label>
                <textarea
                  placeholder="e.g. Focuses on downtown B2B leads and enterprise outreach..."
                  rows={2}
                  className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2 text-sm sm:text-base text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none resize-none"
                  value={teamForm.description ?? ''}
                  onChange={(e) => setTeamForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>

              {createMutation.error && (
                <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
                  {createMutation.error.message}
                </div>
              )}
            </div>

            <div className="border-t border-white/10 p-4 sm:p-5 flex gap-3 shrink-0 bg-slate-900/95 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="flex-1 rounded-xl border border-white/10 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => createMutation.mutate(teamForm)}
                disabled={
                  createMutation.isPending ||
                  !teamForm.name ||
                  !teamForm.code ||
                  !teamForm.managerId
                }
                className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white hover:bg-sky-400 transition disabled:opacity-50 shadow-lg shadow-sky-500/20"
              >
                {createMutation.isPending ? 'Creating...' : 'Create Team'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD FIELD EXECUTIVE MODAL */}
      {selectedTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-6 overflow-hidden">
          <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-white/10 p-4 sm:p-5 shrink-0 bg-slate-900">
              <div>
                <h2 className="text-lg sm:text-xl font-semibold text-white">Add Field Executive</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Register a field executive and generate their access code.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTeam(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6 space-y-4 flex-1">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-medium text-slate-300">
                    Full Name <span className="text-red-400">*</span>
                  </label>
                  <span className="text-[11px] text-slate-500">Field Executive</span>
                </div>
                <input
                  type="text"
                  placeholder="e.g. Amit Panda"
                  className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 text-sm sm:text-base text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  value={execForm.displayName}
                  onChange={(e) => setExecForm((f) => ({ ...f, displayName: e.target.value }))}
                />
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] text-slate-500 font-medium">Recommended:</span>
                  {recommendedExecutiveNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setExecForm((f) => ({ ...f, displayName: name }))}
                      className="rounded-md bg-white/[.04] px-2 py-0.5 text-[11px] text-slate-400 hover:bg-sky-500/15 hover:text-sky-300 transition"
                    >
                      + {name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-medium text-slate-300">
                    Email Address <span className="text-red-400">*</span>
                  </label>
                  <span className="text-[11px] text-slate-500">Executive login identity</span>
                </div>
                <input
                  type="email"
                  placeholder="e.g. amit.panda@leadsphere.io"
                  className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 text-sm sm:text-base text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  value={execForm.email}
                  onChange={(e) => setExecForm((f) => ({ ...f, email: e.target.value }))}
                />
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] text-slate-500 font-medium">Quick Domain:</span>
                  {suggestedDomains.map((dom) => (
                    <button
                      key={dom}
                      type="button"
                      onClick={() => {
                        const prefix = execForm.email.includes('@')
                          ? execForm.email.split('@')[0]
                          : execForm.displayName
                            ? execForm.displayName.toLowerCase().replace(/\s+/g, '.')
                            : 'exec';
                        setExecForm((f) => ({ ...f, email: `${prefix}${dom}` }));
                      }}
                      className="rounded-md bg-white/[.04] px-2 py-0.5 text-[11px] text-slate-400 hover:bg-sky-500/15 hover:text-sky-300 transition"
                    >
                      {dom}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-medium text-slate-300">
                    Password <span className="text-red-400">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleSuggestExecPassword}
                    className="flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 font-medium"
                  >
                    <Sparkles className="h-3 w-3" /> Suggest Strong Password
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Min 12 characters (upper, lower, digit)"
                  className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 font-mono text-sm sm:text-base text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  value={execForm.password}
                  onChange={(e) => setExecForm((f) => ({ ...f, password: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-sm font-medium text-slate-300">Phone</label>
                    <span className="text-[10px] text-slate-500">Optional</span>
                  </div>
                  <input
                    type="text"
                    placeholder="e.g. +91 91234 56789"
                    className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 text-sm sm:text-base text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                    value={execForm.phone ?? ''}
                    onChange={(e) => setExecForm((f) => ({ ...f, phone: e.target.value }))}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-sm font-medium text-slate-300">Employee ID</label>
                    <button
                      type="button"
                      onClick={handleSuggestExecId}
                      className="flex items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300 font-medium"
                    >
                      <Sparkles className="h-2.5 w-2.5" /> Suggest ID
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="e.g. FE-101"
                    className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 font-mono text-sm sm:text-base text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none uppercase"
                    value={execForm.employeeId ?? ''}
                    onChange={(e) =>
                      setExecForm((f) => ({ ...f, employeeId: e.target.value.toUpperCase() }))
                    }
                  />
                  <p className="mt-1 text-[10px] text-slate-500">Format: FE-xxx (Unique)</p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-medium text-slate-300">
                    Fixed Access Code / Token
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setExecForm((f) => ({
                        ...f,
                        accessCode: f.employeeId
                          ? `EXEC-${f.employeeId}`
                          : `EXEC-${Math.floor(100 + Math.random() * 900)}`,
                      }))
                    }
                    className="flex items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300 font-medium"
                  >
                    <Sparkles className="h-2.5 w-2.5" /> Auto-Fill Fixed Code
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="e.g. EXEC-101 or EXEC-TOKEN-2026"
                  className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 font-mono text-sm sm:text-base text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  value={execForm.accessCode ?? ''}
                  onChange={(e) => setExecForm((f) => ({ ...f, accessCode: e.target.value }))}
                />
              </div>

              {addExecMutation.error && (
                <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
                  {addExecMutation.error.message}
                </div>
              )}
            </div>

            <div className="border-t border-white/10 p-4 sm:p-5 flex gap-3 shrink-0 bg-slate-900/95 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setSelectedTeam(null)}
                className="flex-1 rounded-xl border border-white/10 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => addExecMutation.mutate({ teamId: selectedTeam, input: execForm })}
                disabled={
                  addExecMutation.isPending ||
                  !execForm.email ||
                  !execForm.displayName ||
                  !execForm.password
                }
                className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white hover:bg-sky-400 transition disabled:opacity-50 shadow-lg shadow-sky-500/20"
              >
                {addExecMutation.isPending ? 'Adding...' : 'Add Executive'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RAW ACCESS CODE MODAL */}
      {rawCodeInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-2xl border border-emerald-500/30 bg-slate-900 p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20">
                <Users className="h-5 w-5 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">Executive Created!</h2>
                <p className="text-xs text-slate-400">Security access code generated</p>
              </div>
            </div>
            <p className="text-sm text-slate-300">
              Access code for <strong className="text-white">{rawCodeInfo.name}</strong>. Share this
              with the executive to log in:
            </p>
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-4 py-3.5 font-mono text-lg font-bold text-emerald-400 tracking-widest text-center select-all shadow-inner">
              {rawCodeInfo.code}
            </div>
            <p className="text-[11px] text-amber-400/90">
              ⚠️ This code is revealed <strong>once only</strong> and is not stored in plaintext.
            </p>
            <button
              type="button"
              onClick={() => setRawCodeInfo(null)}
              className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white hover:bg-sky-400 transition"
            >
              Done & Saved
            </button>
          </div>
        </div>
      )}

      {/* TEAM DETAILS MODAL (MANAGER & MEMBERS) */}
      {viewingTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-6 overflow-hidden">
          <div className="relative w-full max-w-2xl rounded-2xl border border-white/10 bg-slate-900 shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between border-b border-white/10 p-4 sm:p-5 shrink-0 bg-slate-900">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg sm:text-xl font-bold text-white">{viewingTeam.name}</h2>
                  <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-mono font-medium text-sky-400 border border-sky-500/20">
                    {viewingTeam.code}
                  </span>
                </div>
                {viewingTeam.description && (
                  <p className="text-xs text-slate-400 mt-1">{viewingTeam.description}</p>
                )}
              </div>
              <button
                onClick={() => setViewingTeam(null)}
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6 space-y-6 flex-1">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                  <Shield className="h-4 w-4" /> Assigned Manager Information
                </h3>
                {(() => {
                  const mgr = managersData?.find(
                    (m) =>
                      m.id === viewingTeam.managerId || m.displayName === viewingTeam.managerName,
                  );
                  return (
                    <div className="rounded-xl border border-white/10 bg-white/[.03] p-4 flex items-center justify-between flex-wrap gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-sky-500/20 text-sky-400 font-bold text-base">
                          {(viewingTeam.managerName ?? mgr?.displayName ?? 'M')
                            .charAt(0)
                            .toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">
                            {viewingTeam.managerName ?? mgr?.displayName ?? 'Unassigned'}
                          </p>
                          <p className="text-xs text-slate-400">{mgr?.email ?? 'No email'}</p>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Members List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Users className="h-4 w-4" /> Team Executives
                  </h3>
                </div>
                <div className="grid gap-3">
                  {executivesData
                    .filter((e) => e.teamId === viewingTeam.id)
                    .map((member) => (
                      <div
                        key={member.id}
                        className="rounded-xl border border-white/10 bg-white/[.03] p-3.5 flex items-center justify-between flex-wrap gap-3 hover:bg-white/[.05] transition"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-800 text-slate-200 font-semibold text-xs border border-white/10">
                            {member.displayName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-white text-sm">{member.displayName}</p>
                            <p className="text-xs text-slate-400 flex items-center gap-1">
                              <Mail className="h-3 w-3 text-slate-500" /> {member.email}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-xs">
                          {member.employeeId && (
                            <span className="font-mono text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded border border-sky-500/20">
                              {member.employeeId}
                            </span>
                          )}
                          {member.phone && (
                            <span className="text-slate-400 flex items-center gap-1">
                              <Phone className="h-3 w-3 text-slate-500" /> {member.phone}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  {executivesData.filter((e) => e.teamId === viewingTeam.id).length === 0 && (
                    <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-500">
                      No field executives assigned to this team yet. Use "+ Add Executive" to
                      register team members.
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 p-4 sm:p-5 flex justify-end shrink-0 bg-slate-900/95 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setViewingTeam(null)}
                className="rounded-xl bg-sky-500 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-400 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
