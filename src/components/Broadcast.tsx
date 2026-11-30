import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  Megaphone,
  RefreshCw,
  Send,
  Users,
  Volume2,
} from 'lucide-react';

// ======================================================
// BROADCAST MESSAGES (11th feature)
//  - AdminBroadcastMessages : admin tab (publish, history, status, archive)
//  - EmployeeBroadcastPopup : popup + voice for employees, mounted once
//                             in EmployeeDashboard so it shows on every tab
// ======================================================

export type BroadcastPriority = 'general' | 'urgent';

export interface BroadcastMessage {
  id: string;
  title: string;
  message: string;
  priority: BroadcastPriority;
  status: 'published' | 'archived';
  createdAt: string;
  archivedAt?: string | null;
  ackCount: number;
}

interface BroadcastRecipient {
  employeeId: string;
  name: string;
  email: string;
  acknowledged: boolean;
  acknowledgedAt: string | null;
}

export type ApiRequest = (path: string, init?: RequestInit) => Promise<Response>;

const JSON_HEADERS = { 'Content-Type': 'application/json' };
const MAX_TITLE = 150;
const MAX_MESSAGE = 4000;

const readJson = async (res: Response) => {
  try {
    return await res.json();
  } catch {
    return {};
  }
};

const fmtDateTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
};

const PriorityBadge: React.FC<{ priority: BroadcastPriority }> = ({ priority }) => (
  <span
    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${
      priority === 'urgent'
        ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
        : 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
    }`}
  >
    {priority}
  </span>
);

// ======================================================
// ADMIN
// ======================================================

const ADMIN_REFRESH_MS = 15000;

export const AdminBroadcastMessages: React.FC<{ request: ApiRequest }> = ({ request }) => {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<BroadcastPriority>('general');
  const [publishing, setPublishing] = useState(false);

  const [items, setItems] = useState<BroadcastMessage[]>([]);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [recipients, setRecipients] = useState<BroadcastRecipient[]>([]);
  const [recipientsLoading, setRecipientsLoading] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const expandedRef = useRef<string | null>(null);
  expandedRef.current = expandedId;

  const loadRecipients = useCallback(
    async (id: string, silent = false) => {
      if (!silent) setRecipientsLoading(true);
      try {
        const res = await request(`/api/admin/broadcasts/${encodeURIComponent(id)}/status`);
        const data = await readJson(res);
        if (res.ok && data.success && expandedRef.current === id) {
          setRecipients(Array.isArray(data.recipients) ? data.recipients : []);
        }
      } catch {
        // keep the previous list on a temporary network error
      } finally {
        if (!silent) setRecipientsLoading(false);
      }
    },
    [request]
  );

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await request(
          `/api/admin/broadcasts${showArchived ? '?includeArchived=1' : ''}`
        );
        const data = await readJson(res);
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Could not load announcements.');
        }
        setItems(Array.isArray(data.broadcasts) ? data.broadcasts : []);
        setTotalEmployees(Number(data.totalEmployees) || 0);
        if (!silent) setError('');
        if (expandedRef.current) void loadRecipients(expandedRef.current, true);
      } catch (e) {
        if (!silent) setError(e instanceof Error ? e.message : 'Could not load announcements.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [request, showArchived, loadRecipients]
  );

  // Initial load + acknowledgement counts refresh every 15 s while this tab is open.
  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(true), ADMIN_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [load]);

  const publish = async () => {
    setError('');
    setNotice('');
    const t = title.trim();
    const m = message.trim();
    if (!t) return setError('Please enter an announcement title.');
    if (!m) return setError('Please write the announcement message.');

    setPublishing(true);
    try {
      const res = await request('/api/admin/broadcasts', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ title: t, message: m, priority }),
      });
      const data = await readJson(res);
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not publish the announcement.');
      }
      setTitle('');
      setMessage('');
      setPriority('general');
      setNotice('Announcement published. Employees will see it within about 30 seconds.');
      await load(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not publish the announcement.');
    } finally {
      setPublishing(false);
    }
  };

  const archive = async (item: BroadcastMessage) => {
    if (!window.confirm(`Archive "${item.title}"? Employees who have not acknowledged it will no longer see it.`)) {
      return;
    }
    setError('');
    try {
      const res = await request(`/api/admin/broadcasts/${encodeURIComponent(item.id)}/archive`, {
        method: 'POST',
      });
      const data = await readJson(res);
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not archive.');
      if (expandedId === item.id) setExpandedId(null);
      await load(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not archive.');
    }
  };

  const toggleStatus = (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    expandedRef.current = id;
    setRecipients([]);
    void loadRecipients(id);
  };

  const card =
    'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-5 space-y-4';
  const input =
    'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500';
  const smallBtn =
    'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold';

  return (
    <div className="space-y-6">
      {/* CREATE */}
      <section className={`${card} border-indigo-200 dark:border-indigo-900`}>
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">Create Broadcast Announcement</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Publish a message for all approved employees. It appears as a popup on every screen of
              their dashboard and stays pending until they acknowledge it.
            </p>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Announcement title
          </label>
          <input
            className={input}
            value={title}
            maxLength={MAX_TITLE}
            placeholder="e.g. Important team update"
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Message</label>
          <textarea
            className={`${input} min-h-[110px] resize-y`}
            value={message}
            maxLength={MAX_MESSAGE}
            placeholder="Write the announcement for your team..."
            onChange={(e) => setMessage(e.target.value)}
          />
          <div className="text-right text-[10px] text-slate-400">
            {message.length}/{MAX_MESSAGE}
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Priority</label>
            <div className="flex items-center gap-3">
              <select
                className={`${input} w-40`}
                value={priority}
                onChange={(e) => setPriority(e.target.value as BroadcastPriority)}
              >
                <option value="general">General</option>
                <option value="urgent">Urgent</option>
              </select>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <Users className="w-3.5 h-3.5" />
                All approved employees · Acknowledgement required for every message
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={publish}
            disabled={publishing}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2.5 text-sm font-bold text-white"
          >
            <Send className="w-4 h-4" />
            {publishing ? 'Publishing…' : 'Publish Announcement'}
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            {notice}
          </div>
        )}
      </section>

      {/* HISTORY */}
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">Announcement History</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Acknowledgement counts refresh every 15 seconds while this tab is open.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
              />
              Show archived
            </label>
            <button
              type="button"
              onClick={() => void load()}
              className={`${smallBtn} border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {!loading && items.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-sm text-slate-500">
            No announcements yet.
          </div>
        )}

        <div className="space-y-3">
          {items.map((item) => {
            const archived = item.status === 'archived';
            return (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-bold text-slate-900 dark:text-white break-words">
                        {item.title}
                      </h4>
                      <PriorityBadge priority={item.priority} />
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          archived
                            ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        }`}
                      >
                        {archived ? 'Archived' : 'Published'}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
                      {item.message}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {fmtDateTime(item.createdAt)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        {item.ackCount}/{totalEmployees} acknowledged
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleStatus(item.id)}
                      className={`${smallBtn} border-indigo-300 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300`}
                    >
                      View status
                    </button>
                    {!archived && (
                      <button
                        type="button"
                        onClick={() => void archive(item)}
                        className={`${smallBtn} border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200`}
                      >
                        <Archive className="w-3.5 h-3.5" />
                        Archive
                      </button>
                    )}
                  </div>
                </div>

                {expandedId === item.id && (
                  <div className="mt-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                    {recipientsLoading && recipients.length === 0 && (
                      <div className="p-3 text-xs text-slate-500">Loading…</div>
                    )}
                    {!recipientsLoading && recipients.length === 0 && (
                      <div className="p-3 text-xs text-slate-500">No approved employees.</div>
                    )}
                    {recipients.map((r) => (
                      <div
                        key={r.employeeId}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {r.name}
                          </div>
                          <div className="text-slate-500 truncate">{r.email}</div>
                        </div>
                        {r.acknowledged ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold whitespace-nowrap">
                            Acknowledged · {r.acknowledgedAt ? fmtDateTime(r.acknowledgedAt) : ''}
                          </span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-semibold">Pending</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};

// ======================================================
// EMPLOYEE POPUP + VOICE
// ======================================================

const POLL_MS = 30000;
const CLAIM_MS = 60000;
const SPOKEN_KEEP = 100;
const MAX_SPOKEN_CHARS = 300;

export const EmployeeBroadcastPopup: React.FC<{
  employeeId: string;
  request: ApiRequest;
}> = ({ employeeId, request }) => {
  const [queue, setQueue] = useState<BroadcastMessage[]>([]);
  const [acknowledging, setAcknowledging] = useState(false);
  const [error, setError] = useState('');

  const ackedRef = useRef<Set<string>>(new Set());
  const retrySpeechIdRef = useRef<string | null>(null);
  const currentRef = useRef<BroadcastMessage | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const current = queue[0] || null;
  currentRef.current = current;

  const spokenKey = `wm-broadcast-spoken:${employeeId}`;

  const getSpoken = useCallback((): string[] => {
    try {
      const parsed = JSON.parse(localStorage.getItem(spokenKey) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [spokenKey]);

  const markSpoken = useCallback(
    (id: string) => {
      try {
        const list = getSpoken();
        if (!list.includes(id)) {
          list.push(id);
          localStorage.setItem(spokenKey, JSON.stringify(list.slice(-SPOKEN_KEEP)));
        }
      } catch {
        // storage unavailable - voice may repeat after refresh, popup still works
      }
    },
    [getSpoken, spokenKey]
  );

  // Another open tab of the same employee may already be speaking this message.
  const claimSpeech = useCallback(
    (id: string) => {
      try {
        const key = `wm-broadcast-claim:${employeeId}:${id}`;
        const now = Date.now();
        const previous = Number(localStorage.getItem(key) || 0);
        if (previous && now - previous < CLAIM_MS) return false;
        localStorage.setItem(key, String(now));
        return true;
      } catch {
        return true;
      }
    },
    [employeeId]
  );

  // Returns true when speech was started or is not possible (nothing to retry).
  const speak = useCallback(
    (msg: BroadcastMessage, force = false) => {
      try {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return true;
        const synth = window.speechSynthesis;

        if (!force && getSpoken().includes(msg.id)) return true;
        if (!force && !claimSpeech(msg.id)) return true;
        // Never overlap with something already being spoken.
        if (synth.speaking || synth.pending) return false;

        const body = msg.message.replace(/\s+/g, ' ').trim().slice(0, MAX_SPOKEN_CHARS);
        const utterance = new SpeechSynthesisUtterance(
          `Special announcement for all employees. ${msg.title}. ${body}`
        );
        utterance.rate = 1;
        utterance.volume = 1;
        utterance.onstart = () => {
          markSpoken(msg.id);
          if (retrySpeechIdRef.current === msg.id) retrySpeechIdRef.current = null;
        };
        utterance.onerror = (event) => {
          const reason = (event as SpeechSynthesisErrorEvent).error;
          // Blocked until the page gets a click/keypress: retry on first interaction.
          if (reason !== 'canceled' && reason !== 'interrupted') {
            retrySpeechIdRef.current = msg.id;
          }
        };
        synth.speak(utterance);
        return true;
      } catch {
        retrySpeechIdRef.current = msg.id;
        return false;
      }
    },
    [claimSpeech, getSpoken, markSpoken]
  );

  const poll = useCallback(async () => {
    if (!employeeId) return;
    try {
      const res = await request(`/api/broadcasts/pending/${encodeURIComponent(employeeId)}`);
      const data = await readJson(res);
      if (!res.ok || !data.success) return;
      const fresh: BroadcastMessage[] = (Array.isArray(data.broadcasts) ? data.broadcasts : []).filter(
        (b: BroadcastMessage) => !ackedRef.current.has(b.id)
      );
      setQueue((previous) => {
        const same =
          previous.length === fresh.length && previous.every((p, i) => p.id === fresh[i].id);
        return same ? previous : fresh;
      });
    } catch {
      // offline / temporary error: try again on the next poll
    }
  }, [employeeId, request]);

  // Polling: now, every 30 s, and whenever the employee comes back to the tab.
  useEffect(() => {
    void poll();
    const id = window.setInterval(() => void poll(), POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void poll();
    };
    window.addEventListener('focus', onVisible);
    window.addEventListener('online', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onVisible);
      window.removeEventListener('online', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [poll]);

  // Keep other open tabs in sync when one of them acknowledges.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined' || !employeeId) return;
    const channel = new BroadcastChannel(`wm-broadcast-${employeeId}`);
    channelRef.current = channel;
    channel.onmessage = (event) => {
      const id = event?.data?.ackedId;
      if (typeof id !== 'string') return;
      ackedRef.current.add(id);
      setQueue((previous) => previous.filter((m) => m.id !== id));
    };
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, [employeeId]);

  // Voice: once per announcement when the popup appears.
  const currentId = current?.id;
  useEffect(() => {
    if (!currentId || !currentRef.current) return;
    if (!speak(currentRef.current)) retrySpeechIdRef.current = currentId;
  }, [currentId, speak]);

  // If the browser blocked speech, retry on the first click / key press.
  useEffect(() => {
    const retry = () => {
      const msg = currentRef.current;
      if (msg && retrySpeechIdRef.current === msg.id) {
        if (speak(msg, true)) retrySpeechIdRef.current = null;
      }
    };
    window.addEventListener('pointerdown', retry);
    window.addEventListener('keydown', retry);
    return () => {
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
    };
  }, [speak]);

  // Stop speaking if the popup goes away or the component unmounts.
  useEffect(() => {
    return () => {
      try {
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    };
  }, []);

  const acknowledge = async () => {
    if (!current || acknowledging) return;
    setAcknowledging(true);
    setError('');
    try {
      const res = await request(`/api/broadcasts/${encodeURIComponent(current.id)}/acknowledge`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ employeeId }),
      });
      const data = await readJson(res);
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not acknowledge. Please try again.');
      }
      ackedRef.current.add(current.id);
      markSpoken(current.id);
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // ignore
      }
      channelRef.current?.postMessage({ ackedId: current.id });
      setQueue((previous) => previous.filter((m) => m.id !== current.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not acknowledge. Please try again.');
    } finally {
      setAcknowledging(false);
    }
  };

  if (!current) return null;

  const urgent = current.priority === 'urgent';

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="wm-broadcast-title"
    >
      <div
        className={`w-full max-w-lg rounded-2xl border-2 bg-white dark:bg-slate-900 shadow-2xl ${
          urgent ? 'border-rose-500' : 'border-indigo-500'
        }`}
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`p-2 rounded-xl ${
                urgent
                  ? 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300'
                  : 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300'
              }`}
            >
              <Megaphone className="w-5 h-5" />
            </div>
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Special announcement
            </div>
          </div>
          <div className="flex items-center gap-2">
            {queue.length > 1 && (
              <span className="text-[11px] text-slate-500">1 of {queue.length}</span>
            )}
            <PriorityBadge priority={current.priority} />
          </div>
        </div>

        <div className="px-5 py-4 space-y-3">
          <h3
            id="wm-broadcast-title"
            className="text-lg font-extrabold text-slate-900 dark:text-white break-words"
          >
            {current.title}
          </h3>
          <div className="max-h-64 overflow-y-auto text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
            {current.message}
          </div>
          <div className="text-[11px] text-slate-400">{fmtDateTime(current.createdAt)}</div>
          {error && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 pb-5">
          <button
            type="button"
            onClick={() => speak(current, true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <Volume2 className="w-4 h-4" />
            Replay voice
          </button>
          <button
            type="button"
            onClick={acknowledge}
            disabled={acknowledging}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60 ${
              urgent ? 'bg-rose-600 hover:bg-rose-500' : 'bg-indigo-600 hover:bg-indigo-500'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {acknowledging ? 'Saving…' : 'Acknowledge'}
          </button>
        </div>
      </div>
    </div>
  );
};
