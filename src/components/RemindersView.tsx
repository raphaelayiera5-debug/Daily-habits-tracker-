import {
  Bell,
  BellRing,
  Check,
  Clock,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
  CalendarEvent,
  Habit,
  Reminder,
  ReminderTargetType,
  Routine,
} from '../types/dailyflow';
import {
  DAY_NAMES_SHORT,
  formatRepeatDays,
  formatTimeDisplay,
  getTodayString,
} from '../utils/dateUtils';
import { BottomSheetModal } from './BottomSheetModal';

interface RemindersViewProps {
  reminders: Reminder[];
  habits: Habit[];
  routines: Routine[];
  events: CalendarEvent[];
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestPermission: () => void;
  onAddReminder: (reminder: Omit<Reminder, 'id' | 'completedDates'>) => void;
  onUpdateReminder: (id: string, patch: Partial<Reminder>) => void;
  onDeleteReminder: (id: string) => void;
  onMarkDone: (id: string) => void;
  onSnooze: (id: string, minutes: number) => void;
  onTestReminder: (reminder: Reminder) => void;
}

export function RemindersView({
  reminders,
  habits,
  routines,
  events,
  notificationPermission,
  onRequestPermission,
  onAddReminder,
  onUpdateReminder,
  onDeleteReminder,
  onMarkDone,
  onSnooze,
  onTestReminder,
}: RemindersViewProps) {
  const todayStr = getTodayString();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);

  const [targetType, setTargetType] = useState<ReminderTargetType>('habit');
  const [targetId, setTargetId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [time, setTime] = useState('09:00');
  const [repeatDays, setRepeatDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  const getTargetOptions = (tType: ReminderTargetType) => {
    if (tType === 'habit') return habits.map((h) => ({ id: h.id, label: h.name }));
    if (tType === 'routine') return routines.map((r) => ({ id: r.id, label: r.name }));
    if (tType === 'event') return events.map((e) => ({ id: e.id, label: e.title }));
    return [];
  };

  const openCreateModal = () => {
    setEditingReminder(null);
    const defaultHabit = habits[0];
    setTargetType(defaultHabit ? 'habit' : 'custom');
    setTargetId(defaultHabit ? defaultHabit.id : '');
    setTitle(defaultHabit ? defaultHabit.name : '');
    setMessage('');
    setTime('09:00');
    setRepeatDays([0, 1, 2, 3, 4, 5, 6]);
    setModalOpen(true);
  };

  const openEditModal = (rem: Reminder) => {
    setEditingReminder(rem);
    setTargetType(rem.targetType);
    setTargetId(rem.targetId || '');
    setTitle(rem.title);
    setMessage(rem.message);
    setTime(rem.time);
    setRepeatDays(rem.repeatDays);
    setModalOpen(true);
  };

  const handleTargetTypeChange = (nextType: ReminderTargetType) => {
    setTargetType(nextType);
    const opts = getTargetOptions(nextType);
    if (opts.length > 0) {
      setTargetId(opts[0].id);
      setTitle(opts[0].label);
    } else {
      setTargetId('');
      if (nextType !== 'custom') setTitle('');
    }
  };

  const handleTargetIdChange = (nextId: string) => {
    setTargetId(nextId);
    const opts = getTargetOptions(targetType);
    const match = opts.find((o) => o.id === nextId);
    if (match) setTitle(match.label);
  };

  const toggleRepeatDay = (idx: number) => {
    setRepeatDays((prev) =>
      prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx].sort()
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTitle = title.trim() || 'Reminder';
    const payload = {
      targetType,
      targetId: targetType === 'custom' ? undefined : targetId || undefined,
      title: resolvedTitle,
      message: message.trim(),
      time,
      repeatDays,
      enabled: editingReminder ? editingReminder.enabled : true,
    };
    if (editingReminder) {
      onUpdateReminder(editingReminder.id, payload);
    } else {
      onAddReminder(payload);
    }
    setModalOpen(false);
  };

  const targetOptions = getTargetOptions(targetType);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Reminders
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Attach timed nudges to habits, routines, events, or standalone tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Reminder</span>
        </button>
      </div>

      {/* Browser Notification Permission Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Browser Notifications:{' '}
              <span className="capitalize">
                {notificationPermission === 'default' ? 'Not requested' : notificationPermission}
              </span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              In-app reminders always appear live; enable browser alerts for background tabs.
            </p>
          </div>
        </div>

        {notificationPermission === 'default' && (
          <button
            type="button"
            onClick={onRequestPermission}
            className="min-h-[40px] px-4 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Enable Browser Alerts
          </button>
        )}
      </div>

      {/* Reminders List */}
      {reminders.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <Bell className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            No reminders configured
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create reminders for your daily habits, routines, or upcoming events.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reminders.map((rem) => {
            const doneToday = rem.completedDates.includes(todayStr);

            return (
              <div
                key={rem.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-slate-100">
                        {formatTimeDisplay(rem.time)}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs font-medium text-blue-600 dark:text-blue-400 capitalize">
                        {rem.targetType}
                      </span>
                      {doneToday && (
                        <>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            Done today
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      {rem.title}
                    </h3>

                    {rem.message && (
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                        {rem.message}
                      </p>
                    )}

                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                      {formatRepeatDays(rem.repeatDays)}
                    </p>
                  </div>

                  {/* Enable toggle */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={rem.enabled}
                    aria-label={`Toggle reminder ${rem.title}`}
                    onClick={() => onUpdateReminder(rem.id, { enabled: !rem.enabled })}
                    className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                      rem.enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        rem.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Action strip */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onMarkDone(rem.id)}
                    disabled={doneToday}
                    className="min-h-[38px] px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {doneToday ? 'Done Today' : 'Mark Done'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onSnooze(rem.id, 10)}
                    className="min-h-[38px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Snooze 10m
                  </button>

                  <button
                    type="button"
                    onClick={() => onTestReminder(rem)}
                    className="min-h-[38px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    Test Alert
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(rem)}
                    aria-label={`Edit reminder ${rem.title}`}
                    className="ml-auto min-h-[38px] px-3 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Reminder Modal */}
      <BottomSheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingReminder ? 'Edit Reminder' : 'New Reminder'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Attach To
            </span>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {(['habit', 'routine', 'event', 'custom'] as ReminderTargetType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTargetTypeChange(t)}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold capitalize transition-colors ${
                    targetType === t
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {targetType !== 'custom' && targetOptions.length > 0 && (
            <div>
              <label
                htmlFor="rem-target"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Select {targetType}
              </label>
              <select
                id="rem-target"
                value={targetId}
                onChange={(e) => handleTargetIdChange(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              >
                {targetOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="rem-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Reminder Title
              </label>
              <input
                id="rem-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Reminder title"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="rem-time"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Time
              </label>
              <input
                id="rem-time"
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="rem-msg"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Custom Message
            </label>
            <input
              id="rem-msg"
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g., Time to refill your water bottle"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Repeat Days (leave empty for one-time / daily)
            </span>
            <div className="grid grid-cols-7 gap-1.5">
              {DAY_NAMES_SHORT.map((label, idx) => {
                const active = repeatDays.includes(idx);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleRepeatDay(idx)}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors"
            >
              {editingReminder ? 'Save Reminder' : 'Create Reminder'}
            </button>
            {editingReminder && (
              <button
                type="button"
                onClick={() => {
                  onDeleteReminder(editingReminder.id);
                  setModalOpen(false);
                }}
                className="w-full min-h-[44px] rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete Reminder
              </button>
            )}
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
