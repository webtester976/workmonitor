import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

// Feature 13: Admin -> Date-wise Activity -> Task List
// Shows the selected employee's task-wise time + screenshot count for one date.

export interface TaskSummaryRow {
  taskName: string;
  seconds: number;
  screenshots: number;
}

interface TaskSummaryResponse {
  success: boolean;
  error?: string;
  tasks?: TaskSummaryRow[];
  unassignedScreenshots?: number;
  totalTaskSeconds?: number;
}

interface TaskSummaryPanelProps {
  employeeId: string;
  employeeName?: string;
  dateKey: string;
  /** Day's total tracked seconds (existing timer), used to show un-tasked time. */
  trackedSeconds?: number;
  /** Changing this value refetches (e.g. the screenshot count after Refresh). */
  refreshSignal?: number | string;
  formatDuration: (seconds: number) => string;
}

// Differences smaller than this are timer/interval rounding, not real untasked time.
const UNASSIGNED_TIME_MIN_SECONDS = 10;

export const TaskSummaryPanel: React.FC<TaskSummaryPanelProps> = ({
  employeeId,
  employeeName,
  dateKey,
  trackedSeconds = 0,
  refreshSignal,
  formatDuration,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tasks, setTasks] = useState<TaskSummaryRow[]>([]);
  const [unassignedScreenshots, setUnassignedScreenshots] = useState(0);
  const [totalTaskSeconds, setTotalTaskSeconds] = useState(0);
  const [loadedFor, setLoadedFor] = useState('');

  const load = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      if (!employeeId || !dateKey) return;

      setLoading(true);
      setError('');

      try {
        const response = await apiFetch(
          `/api/admin/task-summary/${encodeURIComponent(employeeId)}/${encodeURIComponent(dateKey)}`,
          { headers: { 'Content-Type': 'application/json' } }
        );
        const data: TaskSummaryResponse | null = await response
          .json()
          .catch(() => null);

        if (isCancelled()) return;

        if (!response.ok || !data?.success) {
          throw new Error(data?.error || 'Could not load task summary.');
        }

        setTasks(Array.isArray(data.tasks) ? data.tasks : []);
        setUnassignedScreenshots(Number(data.unassignedScreenshots) || 0);
        setTotalTaskSeconds(Number(data.totalTaskSeconds) || 0);
        setLoadedFor(`${employeeId}|${dateKey}`);
      } catch (err) {
        if (isCancelled()) return;
        setError(err instanceof Error ? err.message : 'Could not load task summary.');
      } finally {
        if (!isCancelled()) setLoading(false);
      }
    },
    [employeeId, dateKey]
  );

  // Refetch when employee / date / refresh signal changes; stale responses are ignored.
  useEffect(() => {
    let cancelled = false;
    // Clear the old employee/date immediately so wrong data is never shown.
    setTasks([]);
    setUnassignedScreenshots(0);
    setTotalTaskSeconds(0);
    setLoadedFor('');
    void load(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load, refreshSignal]);

  // Keep a live day up to date while the panel is open.
  useEffect(() => {
    if (!expanded) return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      void load(() => cancelled);
    }, 30 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [expanded, load]);

  const untaskedSeconds = Math.max(0, Math.floor(trackedSeconds) - totalTaskSeconds);
  const showUnassigned =
    unassignedScreenshots > 0 || untaskedSeconds >= UNASSIGNED_TIME_MIN_SECONDS;
  const hasAnyRows = tasks.length > 0 || showUnassigned;
  const ready = loadedFor === `${employeeId}|${dateKey}`;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
      <div className="p-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base font-black">Task List</div>
          <div className="text-xs text-slate-500 mt-1">
            {employeeName ? `${employeeName} • ` : ''}
            {dateKey} • Time is calculated from the task saved by the employee (IST)
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="px-4 py-2 rounded-xl border border-indigo-300 dark:border-indigo-700 text-xs font-bold text-indigo-600"
          >
            {expanded ? 'Hide Tasks ▲' : 'Show Tasks ▼'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-slate-200 dark:border-slate-800">
          {error ? (
            <div className="p-5 text-sm text-red-600">
              {error}{' '}
              <button type="button" onClick={() => void load()} className="underline font-bold">
                Retry
              </button>
            </div>
          ) : !ready ? (
            <div className="p-5 text-sm text-slate-500">Loading task summary...</div>
          ) : !hasAnyRows ? (
            <div className="p-5 text-sm text-slate-500">
              No task records for this date. Tasks appear here after the employee saves a
              task and tracks time on it.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase text-slate-500">
                    <th className="px-5 py-3 font-bold">Task / Project</th>
                    <th className="px-5 py-3 font-bold">Total Time</th>
                    <th className="px-5 py-3 font-bold">Screenshots</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((task) => (
                    <tr
                      key={task.taskName.toLowerCase()}
                      className="border-t border-slate-100 dark:border-slate-800"
                    >
                      <td className="px-5 py-3 font-semibold">{task.taskName}</td>
                      <td className="px-5 py-3">{formatDuration(task.seconds)}</td>
                      <td className="px-5 py-3 font-bold text-indigo-600">{task.screenshots}</td>
                    </tr>
                  ))}

                  {showUnassigned && (
                    <tr className="border-t border-slate-100 dark:border-slate-800 text-slate-500">
                      <td className="px-5 py-3 italic">No task assigned</td>
                      <td className="px-5 py-3">
                        {untaskedSeconds >= UNASSIGNED_TIME_MIN_SECONDS
                          ? formatDuration(untaskedSeconds)
                          : '—'}
                      </td>
                      <td className="px-5 py-3 font-bold">{unassignedScreenshots}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
