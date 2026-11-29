import { Bell, Check, Clock, X } from 'lucide-react';
import { ActiveReminderNotification } from '../types/dailyflow';
import { formatTimeDisplay } from '../utils/dateUtils';

interface ReminderToastStackProps {
  notifications: ActiveReminderNotification[];
  onMarkDone: (reminderId: string) => void;
  onSnooze: (reminderId: string, minutes: number) => void;
  onDismiss: (notifId: string) => void;
}

export function ReminderToastStack({
  notifications,
  onMarkDone,
  onSnooze,
  onDismiss,
}: ReminderToastStackProps) {
  if (notifications.length === 0) return null;

  return (
    <div
      className="fixed top-3 left-3 right-3 sm:left-auto sm:right-5 sm:top-5 sm:w-96 z-50 flex flex-col gap-2.5 pointer-events-none"
      aria-live="polite"
    >
      {notifications.map((n) => (
        <div
          key={n.id}
          className="pointer-events-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-4 flex flex-col gap-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                  {n.title}
                </p>
                <button
                  type="button"
                  onClick={() => onDismiss(n.id)}
                  aria-label="Dismiss notification"
                  className="p-1.5 -mr-1.5 -mt-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {n.targetType.charAt(0).toUpperCase() + n.targetType.slice(1)} ·{' '}
                <span className="font-mono tabular-nums">{formatTimeDisplay(n.time)}</span>
              </p>
              {n.message && (
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-1.5 leading-snug">
                  {n.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onMarkDone(n.reminderId)}
              className="flex-1 min-h-[40px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Check className="w-4 h-4" />
              Mark Done
            </button>
            <button
              type="button"
              onClick={() => onSnooze(n.reminderId, 5)}
              className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5" />
              5m
            </button>
            <button
              type="button"
              onClick={() => onSnooze(n.reminderId, 15)}
              className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center justify-center transition-colors whitespace-nowrap"
            >
              15m
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
