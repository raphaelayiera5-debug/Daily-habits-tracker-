import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AccentColorKey,
  ActivityLog,
  CalendarEvent,
  EventRecurrence,
  Habit,
} from '../types/dailyflow';
import {
  ACCENT_COLORS,
  DAY_NAMES_SHORT,
  MONTH_NAMES,
  addDays,
  doesEventOccurOnDate,
  formatDurationMinutes,
  formatReadableDate,
  formatTimeDisplay,
  getActivityDurationMinutes,
  getTodayString,
  getWeekStart,
  isHabitScheduledOnDate,
  parseDateString,
  timeToMinutes,
  toDateString,
} from '../utils/dateUtils';
import { BottomSheetModal } from './BottomSheetModal';

interface CalendarViewProps {
  habits: Habit[];
  activities: ActivityLog[];
  events: CalendarEvent[];
  onToggleHabitCompletion: (id: string, dateStr: string) => void;
  onAddEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  onUpdateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  onDeleteEvent: (id: string) => void;
  onAddActivity: (activity: Omit<ActivityLog, 'id'>) => void;
}

export function CalendarView({
  habits,
  activities,
  events,
  onToggleHabitCompletion,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  onAddActivity,
}: CalendarViewProps) {
  const todayStr = getTodayString();
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [cursorDate, setCursorDate] = useState(todayStr);

  // Event modal state
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(todayStr);
  const [evStartTime, setEvStartTime] = useState('10:00');
  const [evEndTime, setEvEndTime] = useState('11:00');
  const [evRecurrence, setEvRecurrence] = useState<EventRecurrence>('none');
  const [evColor, setEvColor] = useState<AccentColorKey>('blue');
  const [evNotes, setEvNotes] = useState('');

  // Quick activity modal inside day detail
  const [quickActOpen, setQuickActOpen] = useState(false);
  const [actTitle, setActTitle] = useState('');
  const [actStart, setActStart] = useState('09:00');
  const [actEnd, setActEnd] = useState('10:00');

  const cursorParsed = parseDateString(cursorDate);
  const currentMonth = cursorParsed.getMonth();
  const currentYear = cursorParsed.getFullYear();

  const monthGridDays = useMemo(() => {
    const firstOfMonth = new Date(currentYear, currentMonth, 1);
    const startOffset = firstOfMonth.getDay();
    const gridStart = toDateString(new Date(currentYear, currentMonth, 1 - startOffset));
    return Array.from({ length: 42 }, (_, idx) => addDays(gridStart, idx));
  }, [currentYear, currentMonth]);

  const weekGridDays = useMemo(() => {
    const start = getWeekStart(cursorDate);
    return Array.from({ length: 7 }, (_, idx) => addDays(start, idx));
  }, [cursorDate]);

  const navigatePeriod = (dir: -1 | 1) => {
    if (viewMode === 'month') {
      const next = new Date(currentYear, currentMonth + dir, 1);
      setCursorDate(toDateString(next));
    } else {
      setCursorDate((d) => addDays(d, dir * 7));
    }
  };

  const openCreateEvent = (forDate = selectedDate) => {
    setEditingEvent(null);
    setEvTitle('');
    setEvDate(forDate);
    setEvStartTime('10:00');
    setEvEndTime('11:00');
    setEvRecurrence('none');
    setEvColor('blue');
    setEvNotes('');
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setEvTitle(ev.title);
    setEvDate(ev.date);
    setEvStartTime(ev.startTime);
    setEvEndTime(ev.endTime);
    setEvRecurrence(ev.recurrence);
    setEvColor(ev.color);
    setEvNotes(ev.notes);
    setEventModalOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    const payload = {
      title: evTitle.trim(),
      date: evDate,
      startTime: evStartTime,
      endTime: evEndTime,
      recurrence: evRecurrence,
      color: evColor,
      notes: evNotes.trim(),
    };
    if (editingEvent) {
      onUpdateEvent(editingEvent.id, payload);
    } else {
      onAddEvent(payload);
    }
    setSelectedDate(evDate);
    setEventModalOpen(false);
  };

  const handleQuickAddActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actTitle.trim()) return;
    onAddActivity({
      title: actTitle.trim(),
      category: 'Personal',
      date: selectedDate,
      startTime: actStart,
      endTime: actEnd,
      notes: '',
    });
    setActTitle('');
    setQuickActOpen(false);
  };

  // Selected day details
  const dayHabits = useMemo(
    () => habits.filter((h) => isHabitScheduledOnDate(h, selectedDate)),
    [habits, selectedDate]
  );

  const dayActivities = useMemo(
    () =>
      activities
        .filter((a) => a.date === selectedDate)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)),
    [activities, selectedDate]
  );

  const dayEvents = useMemo(
    () =>
      events
        .filter((e) => doesEventOccurOnDate(e, selectedDate))
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)),
    [events, selectedDate]
  );

  const headerPeriodLabel =
    viewMode === 'month'
      ? `${MONTH_NAMES[currentMonth]} ${currentYear}`
      : `Week of ${parseDateString(weekGridDays[0]).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })}`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Calendar
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Tap any day to review habits, logged activities, and events.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                viewMode === 'month'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                viewMode === 'week'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Week
            </button>
          </div>

          <button
            type="button"
            onClick={() => openCreateEvent(selectedDate)}
            className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Event</span>
          </button>
        </div>
      </div>

      {/* Main Split: Calendar Grid + Day Detail Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Calendar Grid */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          {/* Period Controls */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {headerPeriodLabel}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCursorDate(todayStr);
                  setSelectedDate(todayStr);
                }}
                className="min-h-[36px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => navigatePeriod(-1)}
                aria-label="Previous period"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigatePeriod(1)}
                aria-label="Next period"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Day of week headers */}
          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {DAY_NAMES_SHORT.map((d) => (
              <div
                key={d}
                className="text-center text-[11px] font-semibold text-slate-400 dark:text-slate-500 py-1"
              >
                {d}
              </div>
            ))}
          </div>

          {viewMode === 'month' ? (
            <div className="grid grid-cols-7 gap-1">
              {monthGridDays.map((dStr) => {
                const d = parseDateString(dStr);
                const inMonth = d.getMonth() === currentMonth;
                const isSelected = dStr === selectedDate;
                const isToday = dStr === todayStr;

                const hasHabitsDone = habits.some((h) => h.completedDates.includes(dStr));
                const hasActivities = activities.some((a) => a.date === dStr);
                const hasEvents = events.some((ev) => doesEventOccurOnDate(ev, dStr));

                return (
                  <button
                    key={dStr}
                    type="button"
                    onClick={() => setSelectedDate(dStr)}
                    className={`min-h-[54px] sm:min-h-[64px] rounded-xl flex flex-col items-center justify-between py-2 px-1 transition-colors border ${
                      isSelected
                        ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                        : isToday
                        ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900 text-slate-900 dark:text-slate-100'
                        : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200'
                    } ${!inMonth && !isSelected ? 'opacity-35' : ''}`}
                  >
                    <span className="font-mono tabular-nums text-xs sm:text-sm font-semibold">
                      {d.getDate()}
                    </span>

                    {/* Indicator dots */}
                    <div className="flex items-center gap-1 h-2">
                      {hasHabitsDone && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-emerald-300' : 'bg-emerald-500'
                          }`}
                          title="Completed habits"
                        />
                      )}
                      {hasActivities && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-blue-200' : 'bg-blue-500'
                          }`}
                          title="Logged activities"
                        />
                      )}
                      {hasEvents && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-amber-300' : 'bg-amber-500'
                          }`}
                          title="Scheduled events"
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1.5">
              {weekGridDays.map((dStr) => {
                const d = parseDateString(dStr);
                const isSelected = dStr === selectedDate;
                const isToday = dStr === todayStr;
                const doneCount = habits.filter((h) => h.completedDates.includes(dStr)).length;
                const actCount = activities.filter((a) => a.date === dStr).length;
                const evList = events.filter((ev) => doesEventOccurOnDate(ev, dStr));

                return (
                  <button
                    key={dStr}
                    type="button"
                    onClick={() => setSelectedDate(dStr)}
                    className={`min-h-[120px] rounded-xl p-2 flex flex-col items-center justify-between border transition-colors ${
                      isSelected
                        ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                        : isToday
                        ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900 text-slate-900 dark:text-slate-100'
                        : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span className="font-mono tabular-nums text-base font-bold">
                      {d.getDate()}
                    </span>

                    <div className="w-full space-y-1 text-[10px] font-mono tabular-nums">
                      {doneCount > 0 && (
                        <div className="flex items-center justify-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span>{doneCount}h</span>
                        </div>
                      )}
                      {actCount > 0 && (
                        <div className="flex items-center justify-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                          <span>{actCount}a</span>
                        </div>
                      )}
                      {evList.length > 0 && (
                        <div className="flex items-center justify-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          <span>{evList.length}e</span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Habits completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              Activities logged
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Events
            </span>
          </div>
        </div>

        {/* Selected Day Details & Editor */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                {formatReadableDate(selectedDate)}
              </h2>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {selectedDate}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCreateEvent(selectedDate)}
              className="min-h-[38px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Event
            </button>
          </div>

          {/* Events on this day */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Events ({dayEvents.length})
            </h3>
            {dayEvents.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500 py-1">
                No events scheduled.
              </p>
            ) : (
              <div className="space-y-2">
                {dayEvents.map((ev) => {
                  const pal = ACCENT_COLORS[ev.color] || ACCENT_COLORS.blue;
                  return (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${pal.dot}`} />
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {ev.title}
                          </p>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 pl-4">
                          <span className="font-mono tabular-nums">
                            {formatTimeDisplay(ev.startTime)} – {formatTimeDisplay(ev.endTime)}
                          </span>
                          {ev.recurrence !== 'none' && (
                            <>
                              {' '}
                              ·{' '}
                              <span className="inline-flex items-center gap-1 capitalize">
                                <Repeat className="w-3 h-3" />
                                {ev.recurrence}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditEvent(ev)}
                        aria-label={`Edit ${ev.title}`}
                        className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Habits on this day (one-tap editable) */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Habits ({dayHabits.filter((h) => h.completedDates.includes(selectedDate)).length}/
              {dayHabits.length})
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {dayHabits.map((h) => {
                const done = h.completedDates.includes(selectedDate);
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onToggleHabitCompletion(h.id, selectedDate)}
                    className="w-full min-h-[44px] py-2 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg px-1.5 transition-colors"
                  >
                    <div className="min-w-0">
                      <span
                        className={`block text-sm font-medium truncate ${
                          done
                            ? 'text-slate-400 dark:text-slate-500 line-through'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {h.name}
                      </span>
                      {(h.categories || []).length > 0 && (
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {h.categories.join(' · ')}
                        </span>
                      )}
                    </div>
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        done
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-300 dark:border-slate-700 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Logged activities on this day */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Activities ({dayActivities.length})
              </h3>
              <button
                type="button"
                onClick={() => setQuickActOpen((v) => !v)}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline py-1"
              >
                {quickActOpen ? 'Close' : '+ Quick Log'}
              </button>
            </div>

            {quickActOpen && (
              <form
                onSubmit={handleQuickAddActivity}
                className="p-3 mb-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2"
              >
                <input
                  type="text"
                  required
                  value={actTitle}
                  onChange={(e) => setActTitle(e.target.value)}
                  placeholder="What did you do?"
                  className="w-full min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={actStart}
                    onChange={(e) => setActStart(e.target.value)}
                    className="flex-1 min-h-[38px] px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                  />
                  <input
                    type="time"
                    value={actEnd}
                    onChange={(e) => setActEnd(e.target.value)}
                    className="flex-1 min-h-[38px] px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    className="min-h-[38px] px-3 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            {dayActivities.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500 py-1">
                No activities logged on this date.
              </p>
            ) : (
              <div className="space-y-2">
                {dayActivities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-2 text-sm py-1.5"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {act.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {act.category} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatTimeDisplay(act.startTime)}
                        </span>
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                      {formatDurationMinutes(
                        getActivityDurationMinutes(act.startTime, act.endTime)
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Event Modal */}
      <BottomSheetModal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title={editingEvent ? 'Edit Event' : 'Add Calendar Event'}
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <div>
            <label
              htmlFor="ev-title"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Event Title
            </label>
            <input
              id="ev-title"
              type="text"
              required
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="e.g., Weekly Planning"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ev-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Date
              </label>
              <input
                id="ev-date"
                type="date"
                required
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="ev-rec"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Recurrence
              </label>
              <select
                id="ev-rec"
                value={evRecurrence}
                onChange={(e) => setEvRecurrence(e.target.value as EventRecurrence)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="none">One-time event</option>
                <option value="daily">Repeats daily</option>
                <option value="weekly">Repeats weekly</option>
                <option value="monthly">Repeats monthly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ev-start"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Start Time
              </label>
              <input
                id="ev-start"
                type="time"
                required
                value={evStartTime}
                onChange={(e) => setEvStartTime(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="ev-end"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                End Time
              </label>
              <input
                id="ev-end"
                type="time"
                required
                value={evEndTime}
                onChange={(e) => setEvEndTime(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Color
            </span>
            <div className="grid grid-cols-8 gap-2">
              {(Object.keys(ACCENT_COLORS) as AccentColorKey[]).map((key) => {
                const c = ACCENT_COLORS[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setEvColor(key)}
                    aria-label={c.name}
                    className={`min-h-[38px] rounded-xl flex items-center justify-center border ${
                      evColor === key
                        ? 'border-slate-900 dark:border-white ring-2 ring-slate-900/20'
                        : 'border-transparent'
                    }`}
                  >
                    <span className={`w-5 h-5 rounded-full ${c.bg}`} />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="ev-notes"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Notes
            </label>
            <textarea
              id="ev-notes"
              rows={2}
              value={evNotes}
              onChange={(e) => setEvNotes(e.target.value)}
              placeholder="Optional event notes..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors"
            >
              {editingEvent ? 'Save Event' : 'Create Event'}
            </button>
            {editingEvent && (
              <button
                type="button"
                onClick={() => {
                  onDeleteEvent(editingEvent.id);
                  setEventModalOpen(false);
                }}
                className="w-full min-h-[44px] rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete Event
              </button>
            )}
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
