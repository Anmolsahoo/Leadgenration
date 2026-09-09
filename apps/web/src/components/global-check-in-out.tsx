import {
  CheckCircle2,
  Clock,
  History,
  LogIn,
  LogOut,
  MapPin,
  Timer,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCurrentUser } from '../features/auth/auth-hooks';
import {
  checkInAttendance,
  checkOutAttendance,
  getAttendanceHistory,
  getCurrentAttendance,
} from '../lib/api';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { toast } from './ui/toast';

export interface AttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  checkInTime: string; // ISO string
  checkInNotes?: string | undefined;
  checkOutTime?: string | null | undefined; // ISO string
  checkOutNotes?: string | undefined;
  durationMinutes?: number | undefined;
  date: string; // YYYY-MM-DD
}

interface ActiveSession {
  id: string;
  checkInTime: string;
  checkInNotes?: string | undefined;
}

const STORAGE_ACTIVE_KEY_PREFIX = 'leadsphere:active-attendance:';
const STORAGE_HISTORY_KEY_PREFIX = 'leadsphere:attendance-history:';

function formatElapsed(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

export function GlobalCheckInOut({ compact = false }: { compact?: boolean }) {
  const queryClient = useQueryClient();
  const currentUser = useCurrentUser();
  const user = currentUser.data?.user;
  const userId = user?.id || user?.email || 'default-user';
  const userName = user?.displayName || user?.email || 'Field Executive';

  const activeKey = `${STORAGE_ACTIVE_KEY_PREFIX}${userId}`;
  const historyKey = `${STORAGE_HISTORY_KEY_PREFIX}${userId}`;

  const [activeSession, setActiveSession] = useState<ActiveSession | null>(() => {
    try {
      const saved = localStorage.getItem(activeKey);
      return saved ? (JSON.parse(saved) as ActiveSession) : null;
    } catch {
      return null;
    }
  });

  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [showCheckOutModal, setShowCheckOutModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [serverHistory, setServerHistory] = useState<AttendanceRecord[] | null>(null);

  // Form states
  const [checkInNote, setCheckInNote] = useState('');
  const [checkOutNote, setCheckOutNote] = useState('');

  // Sync with MongoDB backend on mount / user change
  useEffect(() => {
    if (!user?.id) return;
    let isMounted = true;
    getCurrentAttendance()
      .then((current) => {
        if (!isMounted) return;
        if (current && current.status === 'CHECKED_IN') {
          const session: ActiveSession = {
            id: current.id,
            checkInTime: current.checkInTime,
            checkInNotes: current.checkInNotes || undefined,
          };
          setActiveSession(session);
          try {
            localStorage.setItem(activeKey, JSON.stringify(session));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // Fallback silently to localStorage session
      });

    return () => {
      isMounted = false;
    };
  }, [user?.id, activeKey]);

  // Keep activeSession synced with localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(activeKey);
      setActiveSession(saved ? (JSON.parse(saved) as ActiveSession) : null);
    } catch {
      setActiveSession(null);
    }
  }, [activeKey]);

  // Live timer tick
  useEffect(() => {
    if (!activeSession?.checkInTime) {
      setElapsedSeconds(0);
      return;
    }

    const startMs = new Date(activeSession.checkInTime).getTime();
    const updateElapsed = () => {
      const nowMs = Date.now();
      const diffSecs = Math.max(0, Math.floor((nowMs - startMs) / 1000));
      setElapsedSeconds(diffSecs);
    };

    updateElapsed();
    const interval = setInterval(updateElapsed, 1000);
    return () => clearInterval(interval);
  }, [activeSession?.checkInTime]);

  // Check In handler
  const handleCheckIn = useCallback(async () => {
    const now = new Date();
    const fallbackSession: ActiveSession = {
      id: `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      checkInTime: now.toISOString(),
      checkInNotes: checkInNote.trim() || undefined,
    };

    // Optimistic local update
    try {
      localStorage.setItem(activeKey, JSON.stringify(fallbackSession));
      setActiveSession(fallbackSession);
      setShowCheckInModal(false);
      setCheckInNote('');
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      toast.success(
        'Checked In Successfully',
        `Shift started at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Timer running.`,
      );
    } catch {
      toast.error('Check-In Failed', 'Could not save check-in state to storage.');
    }

    // Persist to MongoDB backend
    try {
      const record = await checkInAttendance({
        notes: fallbackSession.checkInNotes,
      });
      if (record) {
        const syncedSession: ActiveSession = {
          id: record.id,
          checkInTime: record.checkInTime,
          checkInNotes: record.checkInNotes || undefined,
        };
        localStorage.setItem(activeKey, JSON.stringify(syncedSession));
        setActiveSession(syncedSession);
        void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
      }
    } catch {
      // Retain optimistic local state if server unreachable
    }
  }, [activeKey, checkInNote, queryClient]);

  // Check Out handler
  const handleCheckOut = useCallback(async () => {
    if (!activeSession) return;

    const checkOutDate = new Date();
    const checkInDate = new Date(activeSession.checkInTime);
    const diffMs = checkOutDate.getTime() - checkInDate.getTime();
    const durationMinutes = Math.max(1, Math.round(diffMs / 60000));

    const completedRecord: AttendanceRecord = {
      id: activeSession.id,
      userId,
      userName,
      checkInTime: activeSession.checkInTime,
      checkInNotes: activeSession.checkInNotes,
      checkOutTime: checkOutDate.toISOString(),
      checkOutNotes: checkOutNote.trim() || undefined,
      durationMinutes,
      date: checkInDate.toISOString().slice(0, 10),
    };

    try {
      // Append to history in local storage
      const existingHistoryJson = localStorage.getItem(historyKey);
      const existingHistory: AttendanceRecord[] = existingHistoryJson
        ? (JSON.parse(existingHistoryJson) as AttendanceRecord[])
        : [];
      const updatedHistory = [completedRecord, ...existingHistory].slice(0, 50);
      localStorage.setItem(historyKey, JSON.stringify(updatedHistory));

      // Remove active session
      localStorage.removeItem(activeKey);
      setActiveSession(null);
      setShowCheckOutModal(false);
      setCheckOutNote('');
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });

      const hrs = Math.floor(durationMinutes / 60);
      const mins = durationMinutes % 60;
      const durationDisplay = `${hrs > 0 ? `${hrs}h ` : ''}${mins}m`;

      toast.success(
        'Checked Out Successfully',
        `Shift completed. Total duration: ${durationDisplay}.`,
      );
    } catch {
      toast.error('Check-Out Failed', 'Could not record check-out.');
    }

    // Persist to MongoDB backend
    try {
      await checkOutAttendance({
        notes: completedRecord.checkOutNotes,
      });
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] });
    } catch {
      // Stored locally
    }
  }, [activeKey, activeSession, checkOutNote, historyKey, queryClient, userId, userName]);

  // Formatted check-in time
  const formattedCheckInTime = useMemo(() => {
    if (!activeSession?.checkInTime) return '';
    return new Date(activeSession.checkInTime).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [activeSession?.checkInTime]);

  // Load server attendance history when modal opens
  useEffect(() => {
    if (!showHistoryModal) return;
    let isMounted = true;
    getAttendanceHistory()
      .then((records) => {
        if (!isMounted) return;
        if (records && records.length > 0) {
          setServerHistory(
            records.map((r) => ({
              id: r.id,
              userId: r.userId,
              userName: r.userName,
              checkInTime: r.checkInTime,
              checkInNotes: r.checkInNotes || undefined,
              checkOutTime: r.checkOutTime || undefined,
              checkOutNotes: r.checkOutNotes || undefined,
              durationMinutes: r.durationMinutes ?? undefined,
              date: r.date,
            })),
          );
        }
      })
      .catch(() => {
        // Fall back to local
      });
    return () => {
      isMounted = false;
    };
  }, [showHistoryModal]);

  // Fetch history for modal (merged server + local)
  const historyList = useMemo(() => {
    if (serverHistory && serverHistory.length > 0) {
      return serverHistory;
    }
    try {
      const saved = localStorage.getItem(historyKey);
      return saved ? (JSON.parse(saved) as AttendanceRecord[]) : [];
    } catch {
      return [];
    }
  }, [historyKey, serverHistory]);

  // If compact (e.g. mobile header)
  if (compact) {
    if (activeSession) {
      return (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCheckOutModal(true)}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2 py-1 text-xs font-semibold text-emerald-300 hover:bg-rose-500/20 hover:border-rose-500/40 hover:text-rose-300 transition group"
            title={`Checked in at ${formattedCheckInTime} · Click to Check Out`}
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse group-hover:bg-rose-400 shrink-0" />
            <span className="font-mono text-[11px]">{formatElapsed(elapsedSeconds)}</span>
            <span className="hidden xs:inline text-[10px] text-slate-400 group-hover:text-rose-300">Out</span>
          </button>

          {showCheckOutModal && (
            <CheckOutModalDialog
              activeSession={activeSession}
              elapsedSeconds={elapsedSeconds}
              note={checkOutNote}
              onClose={() => setShowCheckOutModal(false)}
              onConfirm={handleCheckOut}
              onNoteChange={setCheckOutNote}
            />
          )}
        </div>
      );
    }

    return (
      <div className="flex items-center gap-1">
        <Button
          size="sm"
          onClick={() => setShowCheckInModal(true)}
          className="h-8 text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-2.5 gap-1 shadow-sm shadow-emerald-900/30"
          title="Check In for your shift"
        >
          <LogIn className="h-3.5 w-3.5" />
          <span>Check In</span>
        </Button>

        {showCheckInModal && (
          <CheckInModalDialog
            userName={userName}
            note={checkInNote}
            onClose={() => setShowCheckInModal(false)}
            onConfirm={handleCheckIn}
            onNoteChange={setCheckInNote}
          />
        )}
      </div>
    );
  }

  // Desktop full widget
  return (
    <div className="flex items-center gap-2.5">
      {activeSession ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-3 py-1.5 shadow-sm">
          {/* Status & Check-In Time */}
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 leading-none">
                Checked In
              </span>
              <span className="text-[11px] text-slate-300 font-medium leading-tight">
                Since {formattedCheckInTime}
              </span>
            </div>
          </div>

          <div className="h-5 w-px bg-white/10 mx-0.5" />

          {/* Running Clock Timer */}
          <div className="flex items-center gap-1 text-slate-200 font-mono text-xs font-semibold px-1">
            <Timer className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
            <span>{formatElapsed(elapsedSeconds)}</span>
          </div>

          {/* Check Out Button */}
          <Button
            size="sm"
            onClick={() => setShowCheckOutModal(true)}
            className="h-7 text-xs bg-rose-600 hover:bg-rose-500 text-white font-medium px-2.5 gap-1 rounded-lg shadow-sm"
          >
            <LogOut className="h-3.5 w-3.5" />
            Check Out
          </Button>

          {/* History Icon */}
          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white transition ml-0.5"
            title="View Attendance History"
          >
            <History className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            onClick={() => setShowCheckInModal(true)}
            className="h-8.5 text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-3.5 gap-1.5 rounded-xl shadow-md shadow-emerald-950/40"
          >
            <LogIn className="h-4 w-4" />
            <span>Check In</span>
          </Button>

          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
            title="Attendance Logs"
          >
            <History className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Check In Dialog */}
      {showCheckInModal && (
        <CheckInModalDialog
          userName={userName}
          note={checkInNote}
          onClose={() => setShowCheckInModal(false)}
          onConfirm={handleCheckIn}
          onNoteChange={setCheckInNote}
        />
      )}

      {/* Check Out Dialog */}
      {showCheckOutModal && activeSession && (
        <CheckOutModalDialog
          activeSession={activeSession}
          elapsedSeconds={elapsedSeconds}
          note={checkOutNote}
          onClose={() => setShowCheckOutModal(false)}
          onConfirm={handleCheckOut}
          onNoteChange={setCheckOutNote}
        />
      )}

      {/* History Dialog */}
      {showHistoryModal && (
        <AttendanceHistoryDialog
          records={historyList}
          onClose={() => setShowHistoryModal(false)}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Check In Modal
// ─────────────────────────────────────────────────────────────────────────────
function CheckInModalDialog({
  userName,
  note,
  onNoteChange,
  onConfirm,
  onClose,
}: {
  userName: string;
  note: string;
  onNoteChange: (val: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const currentTimeStr = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const todayDateStr = new Date().toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 shadow-2xl p-5 overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <LogIn className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Start Work Shift / Check In</h3>
              <p className="text-xs text-slate-400">{todayDateStr}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div className="rounded-xl bg-slate-950/60 border border-white/5 p-3 flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-400 font-medium">Executive</span>
              <p className="text-sm font-semibold text-white">{userName}</p>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-slate-400 font-medium">Check-In Time</span>
              <p className="text-sm font-semibold text-emerald-400">{currentTimeStr}</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Starting Location or Work Notes (Optional)
            </label>
            <div className="relative">
              <MapPin className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
              <Input
                className="pl-8 text-xs sm:text-sm h-9"
                placeholder="e.g. Starting South Delhi territory visits"
                value={note}
                onChange={(e) => onNoteChange(e.target.value)}
                autoFocus
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-white/10 pt-3">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs h-8.5">
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={onConfirm}
            className="text-xs h-8.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold gap-1.5 shadow-md shadow-emerald-950/40"
          >
            <CheckCircle2 className="h-4 w-4" />
            Confirm Check In
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Check Out Modal
// ─────────────────────────────────────────────────────────────────────────────
function CheckOutModalDialog({
  activeSession,
  elapsedSeconds,
  note,
  onNoteChange,
  onConfirm,
  onClose,
}: {
  activeSession: ActiveSession;
  elapsedSeconds: number;
  note: string;
  onNoteChange: (val: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const checkInTimeStr = new Date(activeSession.checkInTime).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const checkOutTimeStr = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const hrs = Math.floor(elapsedSeconds / 3600);
  const mins = Math.floor((elapsedSeconds % 3600) / 60);
  const durationText = `${hrs > 0 ? `${hrs} hrs ` : ''}${mins} mins`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 shadow-2xl p-5 overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30">
              <LogOut className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">End Shift / Check Out</h3>
              <p className="text-xs text-slate-400">Finalize your working hours for today</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          {/* Shift timing stats */}
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-950/60 border border-white/5 p-3 text-center">
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-500">Check In</span>
              <p className="text-xs font-bold text-emerald-400 mt-0.5">{checkInTimeStr}</p>
            </div>
            <div className="border-x border-white/5">
              <span className="text-[10px] uppercase font-semibold text-slate-500">Check Out</span>
              <p className="text-xs font-bold text-rose-400 mt-0.5">{checkOutTimeStr}</p>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-500">Total Duration</span>
              <p className="text-xs font-bold text-sky-400 mt-0.5">{durationText}</p>
            </div>
          </div>

          {activeSession.checkInNotes && (
            <div className="rounded-lg bg-white/[0.02] border border-white/5 p-2.5 text-xs">
              <span className="text-slate-500 font-medium">Start Note:</span>{' '}
              <span className="text-slate-300">{activeSession.checkInNotes}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              End-of-Shift Summary or Notes (Optional)
            </label>
            <textarea
              className="w-full rounded-xl border border-white/10 bg-slate-950 p-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              rows={2}
              placeholder="Completed client visits, follow-ups done, tasks summarized..."
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              autoFocus
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-white/10 pt-3">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs h-8.5">
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={onConfirm}
            className="text-xs h-8.5 px-4 bg-rose-600 hover:bg-rose-500 text-white font-semibold gap-1.5 shadow-md shadow-rose-950/40"
          >
            <LogOut className="h-4 w-4" />
            Confirm & Check Out
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Attendance History Modal
// ─────────────────────────────────────────────────────────────────────────────
function AttendanceHistoryDialog({
  records,
  onClose,
}: {
  records: AttendanceRecord[];
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 shadow-2xl p-5 overflow-hidden flex flex-col max-h-[80vh]">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/30">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Attendance Logs</h3>
              <p className="text-xs text-slate-400">Recent check-in and check-out records</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 overflow-y-auto space-y-2.5 flex-1 pr-1">
          {records.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs">
              <Clock className="h-8 w-8 mx-auto mb-2 text-slate-500" />
              No past attendance records found yet.
            </div>
          ) : (
            records.map((rec) => {
              const inTime = new Date(rec.checkInTime).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              const outTime = rec.checkOutTime
                ? new Date(rec.checkOutTime).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '—';
              const hrs = rec.durationMinutes ? Math.floor(rec.durationMinutes / 60) : 0;
              const mins = rec.durationMinutes ? rec.durationMinutes % 60 : 0;
              const durationStr =
                rec.durationMinutes !== undefined
                  ? `${hrs > 0 ? `${hrs}h ` : ''}${mins}m`
                  : '—';

              return (
                <div
                  key={rec.id}
                  className="rounded-xl border border-white/5 bg-slate-950/60 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{rec.date}</span>
                    <span className="font-mono text-sky-400 font-medium">{durationStr}</span>
                  </div>
                  <div className="flex items-center gap-4 text-[11px] text-slate-400">
                    <span className="text-emerald-400">In: {inTime}</span>
                    <span className="text-rose-400">Out: {outTime}</span>
                  </div>
                  {(rec.checkInNotes || rec.checkOutNotes) && (
                    <div className="text-[11px] text-slate-400 border-t border-white/5 pt-1 mt-1">
                      {rec.checkInNotes && (
                        <p>
                          <span className="text-slate-500">Start:</span> {rec.checkInNotes}
                        </p>
                      )}
                      {rec.checkOutNotes && (
                        <p>
                          <span className="text-slate-500">End:</span> {rec.checkOutNotes}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="mt-4 flex items-center justify-end border-t border-white/10 pt-3 shrink-0">
          <Button size="sm" variant="outline" onClick={onClose} className="text-xs h-8">
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
