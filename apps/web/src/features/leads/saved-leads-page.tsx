import { useQuery } from '@tanstack/react-query';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import {
  addLeadNote,
  addLeadTag,
  deleteSavedLead,
  getSavedLeads,
  updateSavedLead,
} from '../../lib/api';
import { formatDistance } from '../search/lead-map';

const statuses = [
  'NEW',
  'CONTACTED',
  'INTERESTED',
  'FOLLOW_UP',
  'PROPOSAL',
  'WON',
  'LOST',
] as const;
const priorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;

export function SavedLeadsPage() {
  const query = useQuery({
    queryKey: ['saved-leads'],
    queryFn: ({ signal }) => getSavedLeads(signal),
  });
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});
  const [assignedDrafts, setAssignedDrafts] = useState<Record<string, string>>({});
  const [followUpDrafts, setFollowUpDrafts] = useState<Record<string, string>>({});
  const [valueDrafts, setValueDrafts] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string>();
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-white sm:px-6">
      <section className="mx-auto max-w-6xl py-10">
        <p className="text-xs font-semibold uppercase tracking-[.2em] text-sky-300">CRM</p>
        <h1 className="mt-2 text-3xl font-bold">Saved leads</h1>
        <p className="mt-2 text-slate-400">
          Your application-owned statuses, notes, tags, and priorities.
        </p>
        {message ? <p className="mt-3 text-sm text-sky-300">{message}</p> : null}
        {query.isPending ? <p className="mt-8 text-slate-400">Loading saved leads…</p> : null}
        <div className="mt-7 grid gap-4 lg:grid-cols-2">
          {query.data?.map((lead) => (
            <Card className="p-5" key={lead.id}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">{lead.business.name}</h2>
                  <p className="text-sm text-slate-400">
                    {lead.business.category} · {formatDistance(lead.business.distanceMeters)}
                  </p>
                </div>
                <span className="font-bold text-sky-300">{lead.business.leadScore}/100</span>
              </div>
              <p className="mt-3 text-sm text-slate-300">
                {lead.business.address.fullAddress || 'Address not listed'}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <select
                  aria-label={`Status for ${lead.business.name}`}
                  className="h-11 rounded-xl border border-white/10 bg-slate-950 px-3 text-sm"
                  onChange={(event) =>
                    void updateSavedLead(lead.id, {
                      status: event.target.value as (typeof statuses)[number],
                    }).then(() => query.refetch())
                  }
                  value={lead.status}
                >
                  {statuses.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
                <select
                  aria-label={`Priority for ${lead.business.name}`}
                  className="h-11 rounded-xl border border-white/10 bg-slate-950 px-3 text-sm"
                  onChange={(event) =>
                    void updateSavedLead(lead.id, {
                      priority: event.target.value as (typeof priorities)[number],
                    }).then(() => query.refetch())
                  }
                  value={lead.priority}
                >
                  {priorities.map((priority) => (
                    <option key={priority}>{priority}</option>
                  ))}
                </select>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-slate-400">
                  Assigned person
                  <Input
                    className="mt-1"
                    onChange={(event) =>
                      setAssignedDrafts((current) => ({
                        ...current,
                        [lead.id]: event.target.value,
                      }))
                    }
                    placeholder="Owner or salesperson"
                    value={assignedDrafts[lead.id] ?? lead.assignedPerson ?? ''}
                  />
                </label>
                <label className="text-xs text-slate-400">
                  Follow-up date
                  <Input
                    className="mt-1"
                    onChange={(event) =>
                      setFollowUpDrafts((current) => ({
                        ...current,
                        [lead.id]: event.target.value,
                      }))
                    }
                    type="datetime-local"
                    value={
                      followUpDrafts[lead.id] ??
                      (lead.followUpAt ? toLocalDateTimeValue(lead.followUpAt) : '')
                    }
                  />
                </label>
                <label className="text-xs text-slate-400">
                  Estimated value
                  <Input
                    className="mt-1"
                    min="0"
                    onChange={(event) =>
                      setValueDrafts((current) => ({ ...current, [lead.id]: event.target.value }))
                    }
                    placeholder="0"
                    step="0.01"
                    type="number"
                    value={valueDrafts[lead.id] ?? lead.estimatedValue?.toString() ?? ''}
                  />
                </label>
                <Button
                  className="self-end"
                  onClick={() => {
                    const followUp =
                      followUpDrafts[lead.id] ??
                      (lead.followUpAt ? toLocalDateTimeValue(lead.followUpAt) : '');
                    const estimatedValue =
                      valueDrafts[lead.id] ?? lead.estimatedValue?.toString() ?? '';
                    void updateSavedLead(lead.id, {
                      assignedPerson:
                        (assignedDrafts[lead.id] ?? lead.assignedPerson ?? '').trim() || null,
                      followUpAt: followUp ? new Date(followUp).toISOString() : null,
                      estimatedValue: estimatedValue === '' ? null : Number(estimatedValue),
                    }).then(() => {
                      setMessage(`${lead.business.name} CRM details saved.`);
                      return query.refetch();
                    });
                  }}
                  variant="outline"
                >
                  <Save className="h-4 w-4" />
                  Save CRM details
                </Button>
              </div>
              <div className="mt-4 flex gap-2">
                <Input
                  onChange={(event) =>
                    setNoteDrafts((current) => ({ ...current, [lead.id]: event.target.value }))
                  }
                  placeholder="Add a note"
                  value={noteDrafts[lead.id] ?? ''}
                />
                <Button
                  disabled={!noteDrafts[lead.id]?.trim()}
                  onClick={() =>
                    void addLeadNote(lead.id, noteDrafts[lead.id] ?? '').then(() => {
                      setNoteDrafts((current) => ({ ...current, [lead.id]: '' }));
                      return query.refetch();
                    })
                  }
                  size="icon"
                  variant="outline"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="mt-3 flex gap-2">
                <Input
                  onChange={(event) =>
                    setTagDrafts((current) => ({ ...current, [lead.id]: event.target.value }))
                  }
                  placeholder="Add a tag"
                  value={tagDrafts[lead.id] ?? ''}
                />
                <Button
                  disabled={!tagDrafts[lead.id]?.trim()}
                  onClick={() =>
                    void addLeadTag(lead.id, tagDrafts[lead.id] ?? '').then(() => {
                      setTagDrafts((current) => ({ ...current, [lead.id]: '' }));
                      return query.refetch();
                    })
                  }
                  size="icon"
                  variant="outline"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {lead.tags.length ? (
                <p className="mt-3 text-xs text-sky-300">
                  {lead.tags.map((tag) => `#${tag.name}`).join(' ')}
                </p>
              ) : null}
              {lead.notes.map((note) => (
                <p className="mt-2 rounded-lg bg-white/5 p-2 text-sm text-slate-300" key={note.id}>
                  {note.body}
                </p>
              ))}
              <Button
                className="mt-4 text-rose-300"
                onClick={() => {
                  if (!window.confirm(`Remove ${lead.business.name} from saved leads?`)) return;
                  void deleteSavedLead(lead.id).then(() => {
                    setMessage(`${lead.business.name} removed from saved leads.`);
                    return query.refetch();
                  });
                }}
                variant="ghost"
              >
                <Trash2 className="h-4 w-4" />
                Remove lead
              </Button>
            </Card>
          ))}
        </div>
        {!query.isPending && !query.data?.length ? (
          <Card className="mt-7 p-8 text-center text-slate-400">
            Save a business from search results to begin your CRM list.
          </Card>
        ) : null}
      </section>
    </main>
  );
}

function toLocalDateTimeValue(value: string): string {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
