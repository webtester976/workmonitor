import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

// Feature 14: Admin -> Date-wise Activity -> Tracker Event History
// Lists the selected employee's Start / Pause / Resume / Stop events for one date.

interface TrackerEventRow {
  id: string;
  eventType: string;
  eventAt: string;
}

interface TrackerEventsResponse {
  success: boolean;
  error?: string;
  events?: TrackerEventRow[];
}

interface TrackerEventHistoryPanelProps {
  employeeId?: string;
  employeeName?: string;
  dateKey?: string;
  /** Changing this value refetches (e.g. after the page-level Refresh). */
  refreshSignal?: number | string;
}

const EVENT_LABELS: Record<string, string> = {
  start: 'Start',
  pause: 'Pause',
  resume: 'Resume',
  stop: 'Stop',
  logout: 'Logout',
};

const EVENT_STYLES: Record<string, string> = {
  start: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  pause: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  resume: 'bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  stop: 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
  logout: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

// The project shows every date/time in IST, so event times are shown in IST too.
const formatEventTime = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
};

export const TrackerEventHistoryPanel: React.FC<TrackerEventHistoryPanelProps> = ({
  employeeId,
  employeeName,
  dateKey,
  refreshSignal,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [events, setEvents] = useState<TrackerEventRow[]>([]);
  const [loadedFor, setLoadedFor] = useState('');

  const hasSelection = Boolean(employeeId && dateKey);

  const load = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      if (!employeeId || !dateKey) return;

      setLoading(true);
      setError('');

      try {
        const response = await apiFetch(
          `/api/admin/tracker-events/${encodeURIComponent(employeeId)}/${encodeURIComponent(dateKey)}`,
          { headers: { 'Content-Type': 'application/json' } }
        );
        const data: TrackerEventsResponse | null = await response
          .json()
          .catch(() => null);

        if (isCancelled()) return;

        if (!response.ok || !data?.success) {
          throw new Error(data?.error || 'Could not load timer events.');
        }

        const rows = Array.isArray(data.events) ? [...data.events] : [];
        rows.sort((a, b) => Date.parse(a.eventAt) - Date.parse(b.eventAt)); // oldest first
        setEvents(rows);
        setLoadedFor(`${employeeId}|${dateKey}`);
      } catch (err) {
        if (isCancelled()) return;
        setError(err instanceof Error ? err.message : 'Could not load timer events.');
      } finally {
        if (!isCancelled()) setLoading(false);
      }
    },
    [employeeId, dateKey]
  );

  useEffect(() => {
    let cancelled = false;
    // Clear the old employee/date immediately so wrong events are never shown.
    setEvents([]);
    setLoadedFor('');
    setError('');
    void load(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load, refreshSignal]);

  // Keep a live day up to date while the panel is open.
  useEffect(() => {
    if (!expanded || !hasSelection) return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      void load(() => cancelled);
    }, 30 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [expanded, hasSelection, load]);

  const ready = loadedFor === `${employeeId}|${dateKey}`;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
      <div className="p-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base font-black">Tracker Event History</div>
          {hasSelection && (
            <div className="text-xs text-slate-500 mt-1">
              {employeeName ? `${employeeName} • ` : ''}
              {dateKey} • Exact times of Start, Pause, Resume and Stop (IST)
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasSelection && (
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 disabled:opacity-50"
            >
              {loading ? 'Loading...' : 'Refresh'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="px-4 py-2 rounded-xl border border-indigo-300 dark:border-indigo-700 text-xs font-bold text-indigo-600"
          >
            {expanded ? 'Hide Events ▲' : 'Show Events ▼'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-slate-200 dark:border-slate-800">
          {!hasSelection ? (
            <div className="p-5 text-sm text-slate-500">
              Select an employee and a date to view Start, Pause, Resume and Stop events.
            </div>
          ) : error ? (
            <div className="p-5 text-sm text-red-600">
              {error}{' '}
              <button type="button" onClick={() => void load()} className="underline font-bold">
                Retry
              </button>
            </div>
          ) : !ready ? (
            <div className="p-5 text-sm text-slate-500">Loading timer events...</div>
          ) : events.length === 0 ? (
            <div className="p-5 text-sm text-slate-500">
              No timer events recorded for this date.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase text-slate-500">
                    <th className="px-5 py-3 font-bold">Time (IST)</th>
                    <th className="px-5 py-3 font-bold">Event</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => {
                    const type = String(event.eventType || '').toLowerCase();
                    return (
                      <tr key={event.id} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="px-5 py-3 font-semibold tabular-nums">
                          {formatEventTime(event.eventAt)}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                              EVENT_STYLES[type] || EVENT_STYLES.logout
                            }`}
                          >
                            {EVENT_LABELS[type] || event.eventType}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
