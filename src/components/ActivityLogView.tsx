import { ChevronLeft, ChevronRight, Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ActivityCategory, ActivityLog } from '../types/dailyflow';
import {
  ACCENT_COLORS,
  ACTIVITY_CATEGORIES,
  addDays,
  formatDurationMinutes,
  formatReadableDate,
  formatTimeDisplay,
  getActivityDurationMinutes,
  getTodayString,
  timeToMinutes,
} from '../utils/dateUtils';
import { BottomSheetModal } from './BottomSheetModal';

interface ActivityLogViewProps {
  activities: ActivityLog[];
  onAddActivity: (activity: Omit<ActivityLog, 'id'>) => void;
  onUpdateActivity: (id: string, patch: Partial<ActivityLog>) => void;
  onDeleteActivity: (id: string) => void;
}

export function ActivityLogView({
  activities,
  onAddActivity,
  onUpdateActivity,
  onDeleteActivity,
}: ActivityLogViewProps) {
  const todayStr = getTodayString();
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [categoryFilter, setCategoryFilter] = useState<ActivityCategory | 'All'>('All');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ActivityLog | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('Work');
  const [date, setDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [notes, setNotes] = useState('');

  const dayActivities = useMemo(() => {
    return activities
      .filter((a) => a.date === selectedDate)
      .filter((a) => categoryFilter === 'All' || a.category === categoryFilter)
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }, [activities, selectedDate, categoryFilter]);

  const totalMinutesLogged = useMemo(() => {
    return dayActivities.reduce(
      (sum, a) => sum + getActivityDurationMinutes(a.startTime, a.endTime),
      0
    );
  }, [dayActivities]);

  const openCreateModal = () => {
    setEditingActivity(null);
    setTitle('');
    setCategory('Work');
    setDate(selectedDate);
    setStartTime('09:00');
    setEndTime('10:00');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (act: ActivityLog) => {
    setEditingActivity(act);
    setTitle(act.title);
    setCategory(act.category);
    setDate(act.date);
    setStartTime(act.startTime);
    setEndTime(act.endTime);
    setNotes(act.notes);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      category,
      date,
      startTime,
      endTime,
      notes: notes.trim(),
    };
    if (editingActivity) {
      onUpdateActivity(editingActivity.id, payload);
    } else {
      onAddActivity(payload);
    }
    setSelectedDate(date);
    setModalOpen(false);
  };

  const getCategoryColor = (catName: ActivityCategory) => {
    const match = ACTIVITY_CATEGORIES.find((c) => c.name === catName);
    return ACCENT_COLORS[match?.color ?? 'slate'];
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Activity Timeline
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {formatReadableDate(selectedDate)} ·{' '}
            <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
              {formatDurationMinutes(totalMinutesLogged)}
            </span>{' '}
            logged across {dayActivities.length}{' '}
            {dayActivities.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Log Activity</span>
        </button>
      </div>

      {/* Date Navigation & Category Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 w-fit">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => addDays(d, -1))}
            aria-label="Previous day"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            aria-label="Select timeline date"
            className="min-h-[40px] px-2 bg-transparent text-sm font-medium font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSelectedDate((d) => addDays(d, 1))}
            aria-label="Next day"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {selectedDate !== todayStr && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className="min-h-[36px] px-2.5 mr-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              Today
            </button>
          )}
        </div>

        {/* Category Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setCategoryFilter('All')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === 'All'
                ? 'bg-slate-900 dark:bg-blue-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            All
          </button>
          {ACTIVITY_CATEGORIES.map((cat) => (
            <button
              key={cat.name}
              type="button"
              onClick={() => setCategoryFilter(cat.name)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat.name
                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Daily Timeline */}
      {dayActivities.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <Clock className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            No activities logged for {formatReadableDate(selectedDate)}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Record work sessions, workouts, reading, or personal time to build your daily timeline.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Log First Activity
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6">
          <div className="relative space-y-0">
            {dayActivities.map((act, index) => {
              const catPalette = getCategoryColor(act.category);
              const duration = getActivityDurationMinutes(act.startTime, act.endTime);
              const isLast = index === dayActivities.length - 1;

              return (
                <div key={act.id} className="relative flex gap-4 sm:gap-6 pb-6 last:pb-0">
                  {/* Time column */}
                  <div className="w-20 sm:w-24 shrink-0 pt-0.5 text-right">
                    <div className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {formatTimeDisplay(act.startTime)}
                    </div>
                    <div className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                      {formatTimeDisplay(act.endTime)}
                    </div>
                  </div>

                  {/* Timeline rail & dot */}
                  <div className="relative flex flex-col items-center">
                    <div className={`w-3 h-3 rounded-full mt-1.5 shrink-0 ${catPalette.dot}`} />
                    {!isLast && (
                      <div className="w-px flex-1 bg-slate-200 dark:bg-slate-800 mt-2" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 pb-2 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 leading-snug">
                          {act.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
                          <span className={`font-medium ${catPalette.text}`}>
                            {act.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatDurationMinutes(duration)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 -mr-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(act)}
                          aria-label={`Edit ${act.title}`}
                          className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {act.notes && (
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                        {act.notes}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add / Edit Activity Modal */}
      <BottomSheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingActivity ? 'Edit Activity' : 'Log Activity'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label
              htmlFor="act-title"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Activity Title
            </label>
            <input
              id="act-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Deep focus coding session"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Category
            </span>
            <div className="grid grid-cols-3 gap-2">
              {ACTIVITY_CATEGORIES.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setCategory(cat.name)}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold border transition-colors ${
                    category === cat.name
                      ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="act-date"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Date
            </label>
            <input
              id="act-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="act-start"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Start Time
              </label>
              <input
                id="act-start"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label
                htmlFor="act-end"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                End Time
              </label>
              <input
                id="act-end"
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Calculated duration:{' '}
            <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
              {formatDurationMinutes(getActivityDurationMinutes(startTime, endTime))}
            </span>
          </p>

          <div>
            <label
              htmlFor="act-notes"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Notes
            </label>
            <textarea
              id="act-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional reflection, key details, or outcomes..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors"
            >
              {editingActivity ? 'Save Activity' : 'Add to Timeline'}
            </button>
            {editingActivity && (
              <button
                type="button"
                onClick={() => {
                  onDeleteActivity(editingActivity.id);
                  setModalOpen(false);
                }}
                className="w-full min-h-[44px] rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete Activity
              </button>
            )}
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
