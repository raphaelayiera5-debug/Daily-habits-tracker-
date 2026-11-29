import { BellRing, Check, Download, FileSpreadsheet, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DailyFlowState } from '../types/dailyflow';
import {
  filterByDateRange,
  generateActivityLogsCsv,
  generateCombinedDailyLogsCsv,
  generateHabitLogsCsv,
  triggerCsvDownload,
} from '../utils/csvExport';
import { addDays, getTodayString } from '../utils/dateUtils';
import {
  playAlarmSoundOnce,
  playHabitChime,
  playReminderChime,
} from '../utils/soundEngine';

interface SettingsViewProps {
  state: DailyFlowState;
  notificationPermission: NotificationPermission | 'unsupported';
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onRequestBrowserNotifications: () => void;
}

type ExportRangePreset = 'all' | '30d' | '7d' | 'custom';

export function SettingsView({
  state,
  notificationPermission,
  onToggleTheme,
  onToggleSound,
  onRequestBrowserNotifications,
}: SettingsViewProps) {
  const todayStr = getTodayString();
  const [rangePreset, setRangePreset] = useState<ExportRangePreset>('all');
  const [customStart, setCustomStart] = useState(addDays(todayStr, -30));
  const [customEnd, setCustomEnd] = useState(todayStr);
  const [lastExportedInfo, setLastExportedInfo] = useState<{
    key: 'combined' | 'habits' | 'activities';
    rows: number;
  } | null>(null);

  const { startDate, endDate } = useMemo(() => {
    if (rangePreset === '7d') {
      return { startDate: addDays(todayStr, -6), endDate: todayStr };
    }
    if (rangePreset === '30d') {
      return { startDate: addDays(todayStr, -29), endDate: todayStr };
    }
    if (rangePreset === 'custom') {
      return { startDate: customStart || undefined, endDate: customEnd || undefined };
    }
    return { startDate: undefined, endDate: undefined };
  }, [rangePreset, todayStr, customStart, customEnd]);

  const matchingCounts = useMemo(() => {
    let habitLogs = 0;
    state.habits.forEach((h) => {
      h.completedDates.forEach((d) => {
        if (filterByDateRange(d, startDate, endDate)) habitLogs++;
      });
    });
    const activityLogs = state.activities.filter((a) =>
      filterByDateRange(a.date, startDate, endDate)
    ).length;

    return {
      habitLogs,
      activityLogs,
      total: habitLogs + activityLogs,
    };
  }, [state.habits, state.activities, startDate, endDate]);

  const showFeedback = (key: 'combined' | 'habits' | 'activities', rows: number) => {
    setLastExportedInfo({ key, rows });
    window.setTimeout(() => {
      setLastExportedInfo((cur) => (cur?.key === key ? null : cur));
    }, 3000);
  };

  const handleExportCombined = () => {
    const { csv, rowCount } = generateCombinedDailyLogsCsv(
      state.habits,
      state.activities,
      startDate,
      endDate
    );
    triggerCsvDownload(`dailyflow-daily-logs-${todayStr}.csv`, csv);
    showFeedback('combined', rowCount);
  };

  const handleExportHabits = () => {
    const { csv, rowCount } = generateHabitLogsCsv(state.habits, startDate, endDate);
    triggerCsvDownload(`dailyflow-habit-history-${todayStr}.csv`, csv);
    showFeedback('habits', rowCount);
  };

  const handleExportActivities = () => {
    const { csv, rowCount } = generateActivityLogsCsv(state.activities, startDate, endDate);
    triggerCsvDownload(`dailyflow-activity-logs-${todayStr}.csv`, csv);
    showFeedback('activities', rowCount);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Export your daily records, manage preferences, and configure notifications.
        </p>
      </div>

      {/* Export Daily Logs Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Export Activity Logs &amp; Habit History (CSV)
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Download UTF-8 CSV spreadsheets with habit streaks, categories, durations, and notes for backup or external analysis.
            </p>
          </div>
        </div>

        {/* Date Range Selector */}
        <div className="space-y-3 pt-1">
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Date Range
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: '30d', label: 'Last 30 Days' },
                { id: '7d', label: 'Last 7 Days' },
                { id: 'custom', label: 'Custom Range' },
              ] as { id: ExportRangePreset; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRangePreset(opt.id)}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  rangePreset === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {rangePreset === 'custom' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label
                  htmlFor="export-start"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  From Date
                </label>
                <input
                  id="export-start"
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="export-end"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  To Date
                </label>
                <input
                  id="export-end"
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ready to export:{' '}
            <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
              {matchingCounts.habitLogs}
            </span>{' '}
            habit check-offs ·{' '}
            <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
              {matchingCounts.activityLogs}
            </span>{' '}
            activity logs
          </p>
        </div>

        {/* Export Actions */}
        <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={handleExportCombined}
            disabled={matchingCounts.total === 0}
            className="min-h-[48px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 active:scale-[0.99] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap"
          >
            {lastExportedInfo?.key === 'combined' ? (
              <>
                <Check className="w-4 h-4" />
                <span>Downloaded {lastExportedInfo.rows} Rows</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Export Combined CSV</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportHabits}
            disabled={matchingCounts.habitLogs === 0}
            className="min-h-[48px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            {lastExportedInfo?.key === 'habits' ? (
              <>
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Exported {lastExportedInfo.rows} Habit Rows</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Habit History (.csv)</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportActivities}
            disabled={matchingCounts.activityLogs === 0}
            className="min-h-[48px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            {lastExportedInfo?.key === 'activities' ? (
              <>
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Exported {lastExportedInfo.rows} Activity Rows</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Activity Logs (.csv)</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Appearance & Notifications */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
              {state.theme === 'dark' ? (
                <Moon className="w-5 h-5" />
              ) : (
                <Sun className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Color Theme
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Currently using {state.theme === 'dark' ? 'Dark' : 'Light'} mode
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={state.theme === 'dark'}
            aria-label="Toggle dark mode"
            onClick={onToggleTheme}
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
              state.theme === 'dark' ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                state.theme === 'dark' ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Browser Notifications
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                Status:{' '}
                {notificationPermission === 'default'
                  ? 'Not requested'
                  : notificationPermission}
              </p>
            </div>
          </div>

          {notificationPermission === 'default' && (
            <button
              type="button"
              onClick={onRequestBrowserNotifications}
              className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 text-white text-xs font-semibold shrink-0 whitespace-nowrap"
            >
              Enable
            </button>
          )}
        </section>
      </div>

      {/* Gentle Sound Notifications (Web Audio API) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              {state.soundEnabled ? (
                <Volume2 className="w-5 h-5" />
              ) : (
                <VolumeX className="w-5 h-5 text-slate-400" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Gentle Sound Notifications
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Web Audio API chimes when habits are checked off, reminders fire, or alarms ring.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={state.soundEnabled}
            aria-label="Toggle gentle sound notifications"
            onClick={onToggleSound}
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
              state.soundEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                state.soundEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
            Preview chimes:
          </span>
          <button
            type="button"
            onClick={() => playHabitChime(true)}
            className="min-h-[38px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Habit Check-off</span>
          </button>
          <button
            type="button"
            onClick={() => playReminderChime(true)}
            className="min-h-[38px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Reminder</span>
          </button>
          <button
            type="button"
            onClick={() => playAlarmSoundOnce('chime', true)}
            className="min-h-[38px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <Volume2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            <span>Alarm</span>
          </button>
        </div>
      </section>

      {/* Stored Records Summary */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
          Local Storage Overview
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Habits', count: state.habits.length },
            {
              label: 'Habit Check-offs',
              count: state.habits.reduce((s, h) => s + h.completedDates.length, 0),
            },
            { label: 'Activities', count: state.activities.length },
            { label: 'Routines', count: state.routines.length },
            { label: 'Events', count: state.events.length },
            { label: 'Alarms', count: state.alarms.length },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800"
            >
              <div className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-slate-100">
                {stat.count}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
