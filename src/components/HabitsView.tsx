import { Check, Flame, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AccentColorKey, Habit, HabitFrequency, HabitIconName } from '../types/dailyflow';
import {
  ACCENT_COLORS,
  ACTIVITY_CATEGORIES,
  DAY_NAMES_SHORT,
  DAY_NAMES_TINY,
  addDays,
  formatReadableDate,
  getHabitStats,
  getTodayString,
  isHabitScheduledOnDate,
  parseDateString,
} from '../utils/dateUtils';
import { BottomSheetModal } from './BottomSheetModal';
import { HabitCardD3Spark, HabitsD3AnalyticsPanel } from './HabitD3Charts';
import { HABIT_ICON_OPTIONS, HabitIcon } from './HabitIcon';

interface HabitsViewProps {
  habits: Habit[];
  onToggleCompletion: (id: string, dateStr: string) => void;
  onAddHabit: (habit: Omit<Habit, 'id' | 'completedDates' | 'createdAt'>) => void;
  onUpdateHabit: (id: string, patch: Partial<Habit>) => void;
  onDeleteHabit: (id: string) => void;
}

export function HabitsView({
  habits,
  onToggleCompletion,
  onAddHabit,
  onUpdateHabit,
  onDeleteHabit,
}: HabitsViewProps) {
  const todayStr = getTodayString();
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [filterMode, setFilterMode] = useState<'scheduled' | 'all'>('scheduled');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<HabitIconName>('sun');
  const [color, setColor] = useState<AccentColorKey>('blue');
  const [categories, setCategories] = useState<string[]>(['Health']);
  const [customTagInput, setCustomTagInput] = useState('');
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');
  const [weeklyTarget, setWeeklyTarget] = useState(3);
  const [customDays, setCustomDays] = useState<number[]>([1, 3, 5]);

  // 7-day horizontal strip ending today
  const dateStrip = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(todayStr, i - 6));
  }, [todayStr]);

  const presetCategoryNames = useMemo(
    () => ACTIVITY_CATEGORIES.map((c) => c.name as string),
    []
  );

  const allCategoryFilterOptions = useMemo(() => {
    const set = new Set<string>(presetCategoryNames);
    habits.forEach((h) => (h.categories || []).forEach((c) => set.add(c)));
    return Array.from(set);
  }, [habits, presetCategoryNames]);

  const modalTagOptions = useMemo(() => {
    const set = new Set<string>([...presetCategoryNames, ...categories]);
    habits.forEach((h) => (h.categories || []).forEach((c) => set.add(c)));
    return Array.from(set);
  }, [presetCategoryNames, categories, habits]);

  const openCreateModal = () => {
    setEditingHabit(null);
    setConfirmDelete(false);
    setName('');
    setIcon('sun');
    setColor('blue');
    setCategories(selectedCategory !== 'All' ? [selectedCategory] : ['Health']);
    setCustomTagInput('');
    setFrequency('daily');
    setWeeklyTarget(3);
    setCustomDays([1, 3, 5]);
    setModalOpen(true);
  };

  const openEditModal = (habit: Habit) => {
    setEditingHabit(habit);
    setConfirmDelete(false);
    setName(habit.name);
    setIcon(habit.icon);
    setColor(habit.color);
    setCategories(habit.categories || []);
    setCustomTagInput('');
    setFrequency(habit.frequency);
    setWeeklyTarget(habit.weeklyTarget || 3);
    setCustomDays(habit.customDays.length > 0 ? habit.customDays : [1, 3, 5]);
    setModalOpen(true);
  };

  const toggleCategoryTag = (tag: string) => {
    setCategories((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomTag = () => {
    const cleaned = customTagInput.trim();
    if (!cleaned) return;
    if (!categories.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      setCategories((prev) => [...prev, cleaned]);
    }
    setCustomTagInput('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const payload = {
      name: trimmed,
      icon,
      color,
      categories,
      frequency,
      weeklyTarget: frequency === 'weekly' ? weeklyTarget : 7,
      customDays: frequency === 'custom' ? (customDays.length > 0 ? customDays : [1]) : [],
    };
    if (editingHabit) {
      onUpdateHabit(editingHabit.id, payload);
    } else {
      onAddHabit(payload);
    }
    setModalOpen(false);
  };

  const toggleCustomDay = (dayIndex: number) => {
    setCustomDays((prev) =>
      prev.includes(dayIndex) ? prev.filter((d) => d !== dayIndex) : [...prev, dayIndex].sort()
    );
  };

  const visibleHabits = useMemo(() => {
    return habits.filter((h) => {
      if (filterMode === 'scheduled' && !isHabitScheduledOnDate(h, selectedDate)) {
        return false;
      }
      if (selectedCategory !== 'All') {
        return (h.categories || []).includes(selectedCategory);
      }
      return true;
    });
  }, [habits, filterMode, selectedDate, selectedCategory]);

  const completedOnSelected = visibleHabits.filter((h) =>
    h.completedDates.includes(selectedDate)
  ).length;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Habits
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {formatReadableDate(selectedDate)} ·{' '}
            <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
              {completedOnSelected}/{visibleHabits.length}
            </span>{' '}
            completed
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setFilterMode('scheduled')}
              className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filterMode === 'scheduled'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Due Today
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filterMode === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              All ({habits.length})
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Habit</span>
          </button>
        </div>
      </div>

      {/* Horizontal 7-Day Date Scroller */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 sm:p-3">
        {dateStrip.map((dStr) => {
          const d = parseDateString(dStr);
          const isSelected = dStr === selectedDate;
          const isToday = dStr === todayStr;
          const scheduledForDay = habits.filter((h) => isHabitScheduledOnDate(h, dStr));
          const doneForDay = scheduledForDay.filter((h) => h.completedDates.includes(dStr)).length;
          const allDone = scheduledForDay.length > 0 && doneForDay === scheduledForDay.length;

          return (
            <button
              key={dStr}
              type="button"
              onClick={() => setSelectedDate(dStr)}
              className={`min-h-[60px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors ${
                isSelected
                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span
                className={`text-[11px] font-medium ${
                  isSelected ? 'text-slate-300 dark:text-blue-100' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {DAY_NAMES_TINY[d.getDay()]}
              </span>
              <span className="font-mono tabular-nums text-sm font-semibold">
                {d.getDate()}
              </span>
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  allDone
                    ? isSelected
                      ? 'bg-emerald-400'
                      : 'bg-emerald-500'
                    : doneForDay > 0
                    ? isSelected
                      ? 'bg-blue-300'
                      : 'bg-blue-500'
                    : isToday
                    ? 'bg-slate-400'
                    : 'bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
        <button
          type="button"
          onClick={() => setSelectedCategory('All')}
          className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            selectedCategory === 'All'
              ? 'bg-slate-900 dark:bg-blue-600 text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          All Categories ({habits.length})
        </button>
        {allCategoryFilterOptions.map((cat) => {
          const count = habits.filter((h) => (h.categories || []).includes(cat)).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Habit List */}
      {visibleHabits.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {selectedCategory !== 'All'
              ? `No ${selectedCategory} habits in this view`
              : 'No habits scheduled for this view'}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Add a daily, weekly, or custom-day habit to start building consistency.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {selectedCategory !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold transition-colors"
              >
                Show All Categories
              </button>
            )}
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              {selectedCategory !== 'All' ? `New ${selectedCategory} Habit` : 'Create First Habit'}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {visibleHabits.map((habit) => {
            const isCompleted = habit.completedDates.includes(selectedDate);
            const stats = getHabitStats(habit, todayStr);
            const palette = ACCENT_COLORS[habit.color] || ACCENT_COLORS.blue;

            const freqLabel =
              habit.frequency === 'daily'
                ? 'Daily'
                : habit.frequency === 'weekly'
                ? `${habit.weeklyTarget}x / week (${stats.weekCompletedCount}/${habit.weeklyTarget} done)`
                : habit.customDays.map((d) => DAY_NAMES_SHORT[d]).join(', ');

            return (
              <div
                key={habit.id}
                className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 transition-colors ${
                  isCompleted
                    ? 'border-emerald-200 dark:border-emerald-900/60'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  {/* One-tap check-off button */}
                  <button
                    type="button"
                    onClick={() => onToggleCompletion(habit.id, selectedDate)}
                    aria-label={isCompleted ? `Uncheck ${habit.name}` : `Complete ${habit.name}`}
                    className={`min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center transition-all active:scale-95 shrink-0 ${
                      isCompleted
                        ? `${palette.bg} text-white shadow-xs`
                        : `${palette.softBg} ${palette.text} hover:opacity-85`
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="w-5 h-5 stroke-[2.5]" />
                    ) : (
                      <HabitIcon name={habit.icon} className="w-5 h-5" />
                    )}
                  </button>

                  {/* Title & unboxed metadata */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`font-display font-semibold text-base truncate ${
                          isCompleted
                            ? 'text-slate-500 dark:text-slate-400 line-through decoration-slate-400/60'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {habit.name}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {(habit.categories || []).length > 0 && (
                        <>
                          <span className={`font-medium ${palette.text}`}>
                            {habit.categories.join(' · ')}
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>{freqLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-700 dark:text-slate-300 font-medium">
                        <Flame className="w-3.5 h-3.5 text-amber-500" />
                        {stats.currentStreak}
                        {habit.frequency === 'weekly' ? 'w' : 'd'} streak
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{stats.completionRate}%</span>
                    </div>

                    {/* D3 4-week trend sparkbars & radial success rate */}
                    <HabitCardD3Spark
                      habit={habit}
                      todayStr={todayStr}
                      successRate={stats.completionRate}
                    />
                  </div>

                  {/* Edit button */}
                  <button
                    type="button"
                    onClick={() => openEditModal(habit)}
                    aria-label={`Edit ${habit.name}`}
                    className="min-h-[44px] min-w-[44px] -mr-1 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* D3 Weekly Completion Trends & Individual Success Rates */}
      {habits.length > 0 && (
        <HabitsD3AnalyticsPanel habits={habits} todayStr={todayStr} />
      )}

      {/* Add / Edit Habit Modal */}
      <BottomSheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHabit ? 'Edit Habit' : 'New Habit'}
      >
        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <label
              htmlFor="habit-name"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Habit Name
            </label>
            <input
              id="habit-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Read 20 pages"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Icon picker */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Icon
            </span>
            <div className="grid grid-cols-6 gap-2">
              {HABIT_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setIcon(opt.key)}
                  title={opt.label}
                  className={`min-h-[44px] rounded-xl flex items-center justify-center border transition-all ${
                    icon === opt.key
                      ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <HabitIcon name={opt.key} className="w-5 h-5" />
                </button>
              ))}
            </div>
          </div>

          {/* Color picker */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Color
            </span>
            <div className="grid grid-cols-8 gap-2">
              {(Object.keys(ACCENT_COLORS) as AccentColorKey[]).map((key) => {
                const c = ACCENT_COLORS[key];
                const selected = color === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setColor(key)}
                    aria-label={c.name}
                    className={`min-h-[40px] rounded-xl flex items-center justify-center border transition-all ${
                      selected
                        ? 'border-slate-900 dark:border-white ring-2 ring-slate-900/20 dark:ring-white/30'
                        : 'border-transparent'
                    }`}
                  >
                    <span className={`w-6 h-6 rounded-full ${c.bg}`} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Categories / Tags */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Categories &amp; Tags
            </span>
            <div className="flex flex-wrap gap-2">
              {modalTagOptions.map((tag) => {
                const selected = categories.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleCategoryTag(tag)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      selected
                        ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="text"
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomTag();
                  }
                }}
                placeholder="Add custom tag (e.g., Finance)"
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="button"
                onClick={handleAddCustomTag}
                className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 whitespace-nowrap"
              >
                Add Tag
              </button>
            </div>
          </div>

          {/* Frequency */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Frequency
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {(['daily', 'weekly', 'custom'] as HabitFrequency[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFrequency(f)}
                  className={`min-h-[40px] rounded-lg text-xs font-semibold capitalize transition-colors ${
                    frequency === f
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {f === 'custom' ? 'Custom Days' : f}
                </button>
              ))}
            </div>

            {frequency === 'weekly' && (
              <div className="mt-3 flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 rounded-xl px-4 py-3 border border-slate-200 dark:border-slate-700">
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  Target days per week
                </span>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setWeeklyTarget(n)}
                      className={`w-9 h-9 rounded-lg font-mono text-xs font-semibold transition-colors ${
                        weeklyTarget === n
                          ? 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {frequency === 'custom' && (
              <div className="mt-3 grid grid-cols-7 gap-1.5">
                {DAY_NAMES_SHORT.map((label, idx) => {
                  const active = customDays.includes(idx);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => toggleCustomDay(idx)}
                      className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors border ${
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
            )}
          </div>

          {/* Actions */}
          <div className="pt-2 flex flex-col gap-2.5">
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors"
            >
              {editingHabit ? 'Save Changes' : 'Create Habit'}
            </button>

            {editingHabit && !confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="w-full min-h-[44px] rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete Habit
              </button>
            )}

            {editingHabit && confirmDelete && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                  Delete this habit and its history?
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteHabit(editingHabit.id);
                      setModalOpen(false);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white"
                  >
                    Confirm
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
