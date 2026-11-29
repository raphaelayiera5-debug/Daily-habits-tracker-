import {
  AlarmClock,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  History,
  Lock,
  Moon,
  Pencil,
  Play,
  Plus,
  Sun,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ActivityCategory,
  ActivityLog,
  Alarm,
  CalendarEvent,
  Habit,
  JournalEntry,
  MonthlyGoal,
  Reminder,
  Routine,
  RoutineCompletion,
  TabId,
} from '../types/dailyflow';
import {
  ACCENT_COLORS,
  ACTIVITY_CATEGORIES,
  DAY_NAMES_SHORT,
  MONTH_NAMES,
  addDays,
  doesEventOccurOnDate,
  formatDurationMinutes,
  formatDurationSeconds,
  formatReadableDate,
  formatTimeDisplay,
  getActivityDurationMinutes,
  getHabitStats,
  getTodayString,
  isHabitScheduledOnDate,
  parseDateString,
  timeToMinutes,
} from '../utils/dateUtils';
import { AchievementIconKey, computeAchievements } from '../utils/achievements';
import { BottomSheetModal } from './BottomSheetModal';
import { HabitIcon } from './HabitIcon';

function BadgeEmblem({ icon, className }: { icon: AchievementIconKey; className?: string }) {
  switch (icon) {
    case 'flame':
      return <Flame className={className} />;
    case 'sun':
      return <Sun className={className} />;
    case 'clock':
      return <Clock className={className} />;
    case 'moon':
      return <Moon className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'target':
      return <Target className={className} />;
  }
}

interface DashboardViewProps {
  habits: Habit[];
  activities: ActivityLog[];
  routines: Routine[];
  routineCompletions: RoutineCompletion[];
  monthlyGoals: MonthlyGoal[];
  journalEntries: JournalEntry[];
  events: CalendarEvent[];
  reminders: Reminder[];
  alarms: Alarm[];
  onNavigate: (tab: TabId) => void;
  onStartRoutine: (routineId: string) => void;
  onToggleHabit: (id: string, dateStr: string) => void;
  onMarkReminderDone: (id: string) => void;
  onAddMonthlyGoal: (goal: Omit<MonthlyGoal, 'id'>) => void;
  onUpdateMonthlyGoal: (id: string, patch: Partial<MonthlyGoal>) => void;
  onDeleteMonthlyGoal: (id: string) => void;
  onUpsertJournalEntry: (date: string, content: string) => void;
  onDeleteJournalEntry: (date: string) => void;
}

export function DashboardView({
  habits,
  activities,
  routines,
  routineCompletions,
  monthlyGoals,
  journalEntries,
  events,
  reminders,
  alarms,
  onNavigate,
  onStartRoutine,
  onToggleHabit,
  onMarkReminderDone,
  onAddMonthlyGoal,
  onUpdateMonthlyGoal,
  onDeleteMonthlyGoal,
  onUpsertJournalEntry,
  onDeleteJournalEntry,
}: DashboardViewProps) {
  const todayStr = getTodayString();
  const currentMonthKey = todayStr.slice(0, 7);
  const [dashboardMode, setDashboardMode] = useState<'overview' | 'focus'>('overview');
  const [chartRange, setChartRange] = useState<'week' | 'month'>('week');
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  const achievements = useMemo(
    () =>
      computeAchievements({
        habits,
        activities,
        routines,
        routineCompletions,
        monthlyGoals,
        journalEntries,
      }),
    [habits, activities, routines, routineCompletions, monthlyGoals, journalEntries]
  );

  const unlockedBadgesCount = useMemo(
    () => achievements.filter((b) => b.unlocked).length,
    [achievements]
  );

  const filteredAchievements = useMemo(() => {
    if (badgeFilter === 'unlocked') return achievements.filter((b) => b.unlocked);
    if (badgeFilter === 'locked') return achievements.filter((b) => !b.unlocked);
    return achievements;
  }, [achievements, badgeFilter]);

  // Daily Journal / Notes state
  const todayJournal = useMemo(
    () => journalEntries.find((j) => j.date === todayStr),
    [journalEntries, todayStr]
  );
  const [journalDraft, setJournalDraft] = useState(() => todayJournal?.content ?? '');
  const [showPastNotes, setShowPastNotes] = useState(false);

  // Sync draft when the calendar date changes
  useEffect(() => {
    setJournalDraft(todayJournal?.content ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayStr]);

  // Debounced auto-save whenever journalDraft differs from stored entry
  useEffect(() => {
    const storedContent = todayJournal?.content ?? '';
    if (journalDraft === storedContent) return;
    const timer = window.setTimeout(() => {
      onUpsertJournalEntry(todayStr, journalDraft);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [journalDraft, todayJournal?.content, todayStr, onUpsertJournalEntry]);

  const pastJournalEntries = useMemo(
    () =>
      journalEntries
        .filter((j) => j.date !== todayStr && j.content.trim().length > 0)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [journalEntries, todayStr]
  );

  const isJournalDirty = journalDraft !== (todayJournal?.content ?? '');
  const journalSavedTimeLabel = useMemo(() => {
    if (!todayJournal?.updatedAt) return null;
    const d = new Date(todayJournal.updatedAt);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, [todayJournal?.updatedAt]);

  const handleSaveJournalNow = () => {
    if (journalDraft !== (todayJournal?.content ?? '')) {
      onUpsertJournalEntry(todayStr, journalDraft);
    }
  };

  const handleClearTodayJournal = () => {
    setJournalDraft('');
    onDeleteJournalEntry(todayStr);
  };

  const handleInsertPrompt = (promptPrefix: string) => {
    setJournalDraft((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return `${promptPrefix} `;
      return `${trimmed}\n\n${promptPrefix} `;
    });
  };

  // Monthly goal modal state
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<MonthlyGoal | null>(null);
  const [goalTargetType, setGoalTargetType] = useState<'habit' | 'routine'>('habit');
  const [goalTargetId, setGoalTargetId] = useState('');
  const [goalTargetCount, setGoalTargetCount] = useState(20);

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const todayDow = now.getDay();

  // Habits due today
  const dueTodayHabits = useMemo(
    () => habits.filter((h) => isHabitScheduledOnDate(h, todayStr)),
    [habits, todayStr]
  );
  const completedTodayCount = useMemo(
    () => dueTodayHabits.filter((h) => h.completedDates.includes(todayStr)).length,
    [dueTodayHabits, todayStr]
  );
  const todayHabitPct =
    dueTodayHabits.length > 0
      ? Math.round((completedTodayCount / dueTodayHabits.length) * 100)
      : 0;

  // Today's activity duration
  const todayActivities = useMemo(
    () => activities.filter((a) => a.date === todayStr),
    [activities, todayStr]
  );
  const todayActivityMinutes = useMemo(
    () =>
      todayActivities.reduce(
        (sum, a) => sum + getActivityDurationMinutes(a.startTime, a.endTime),
        0
      ),
    [todayActivities]
  );

  // Upcoming reminders today
  const upcomingReminders = useMemo(() => {
    return reminders
      .filter((r) => {
        if (!r.enabled) return false;
        if (r.completedDates.includes(todayStr)) return false;
        const matchesDay = r.repeatDays.length === 0 || r.repeatDays.includes(todayDow);
        return matchesDay;
      })
      .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  }, [reminders, todayStr, todayDow]);

  // Next alarm calculation
  const nextAlarmInfo = useMemo(() => {
    const enabled = alarms.filter((a) => a.enabled);
    if (enabled.length === 0) return null;

    let best: { alarm: Alarm; minutesUntil: number; dayLabel: string } | null = null;
    for (const alarm of enabled) {
      const alarmMin = timeToMinutes(alarm.time);
      for (let offset = 0; offset < 7; offset++) {
        const checkDow = (todayDow + offset) % 7;
        const matches = alarm.repeatDays.length === 0 || alarm.repeatDays.includes(checkDow);
        if (!matches) continue;
        const diff = offset * 1440 + (alarmMin - currentMinutes);
        if (diff > 0) {
          const dayLabel =
            offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : DAY_NAMES_SHORT[checkDow];
          if (!best || diff < best.minutesUntil) {
            best = { alarm, minutesUntil: diff, dayLabel };
          }
          break;
        }
      }
    }
    return best;
  }, [alarms, todayDow, currentMinutes]);

  // Chart data: Weekly (7 days) or Monthly (30 days)
  const rangeDaysCount = chartRange === 'week' ? 7 : 30;
  const habitSeries = useMemo(() => {
    return Array.from({ length: rangeDaysCount }, (_, idx) => {
      const dStr = addDays(todayStr, idx - (rangeDaysCount - 1));
      const d = parseDateString(dStr);
      const scheduled = habits.filter((h) => isHabitScheduledOnDate(h, dStr));
      const done = scheduled.filter((h) => h.completedDates.includes(dStr)).length;
      const pct = scheduled.length > 0 ? Math.round((done / scheduled.length) * 100) : 0;
      return {
        date: dStr,
        label:
          chartRange === 'week'
            ? DAY_NAMES_SHORT[d.getDay()]
            : `${d.getMonth() + 1}/${d.getDate()}`,
        pct,
        done,
        scheduled: scheduled.length,
      };
    });
  }, [habits, todayStr, rangeDaysCount, chartRange]);

  const avgRangeCompletion = useMemo(() => {
    if (habitSeries.length === 0) return 0;
    const sum = habitSeries.reduce((acc, item) => acc + item.pct, 0);
    return Math.round(sum / habitSeries.length);
  }, [habitSeries]);

  // Dedicated 7-day Weekly Progress dataset for Recharts
  const weeklyProgressData = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const dStr = addDays(todayStr, idx - 6);
      const d = parseDateString(dStr);
      const scheduled = habits.filter((h) => isHabitScheduledOnDate(h, dStr));
      const done = scheduled.filter((h) => h.completedDates.includes(dStr)).length;
      const completionRate = scheduled.length > 0 ? Math.round((done / scheduled.length) * 100) : 0;
      return {
        date: dStr,
        day: idx === 6 ? 'Today' : DAY_NAMES_SHORT[d.getDay()],
        fullDate: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        completionRate,
        done,
        scheduled: scheduled.length,
      };
    });
  }, [habits, todayStr]);

  const weeklyProgressAvg = useMemo(() => {
    if (weeklyProgressData.length === 0) return 0;
    const sum = weeklyProgressData.reduce((acc, d) => acc + d.completionRate, 0);
    return Math.round(sum / weeklyProgressData.length);
  }, [weeklyProgressData]);

  // Time spent per category over range
  const categoryBreakdown = useMemo(() => {
    const startDate = addDays(todayStr, -(rangeDaysCount - 1));
    const totals = new Map<ActivityCategory, number>();
    ACTIVITY_CATEGORIES.forEach((c) => totals.set(c.name, 0));

    activities.forEach((act) => {
      if (act.date >= startDate && act.date <= todayStr) {
        const mins = getActivityDurationMinutes(act.startTime, act.endTime);
        totals.set(act.category, (totals.get(act.category) || 0) + mins);
      }
    });

    const list = ACTIVITY_CATEGORIES.map((c) => ({
      name: c.name,
      hex: c.hex,
      color: c.color,
      minutes: totals.get(c.name) || 0,
    })).sort((a, b) => b.minutes - a.minutes);

    const totalMinutes = list.reduce((s, i) => s + i.minutes, 0);
    return { list, totalMinutes };
  }, [activities, todayStr, rangeDaysCount]);

  // Best streaks across habits
  const streakLeaderboard = useMemo(() => {
    return habits
      .map((h) => {
        const stats = getHabitStats(h, todayStr);
        return { habit: h, ...stats };
      })
      .sort((a, b) => b.currentStreak - a.currentStreak || b.bestStreak - a.bestStreak);
  }, [habits, todayStr]);

  const topStreak = streakLeaderboard[0];

  // Routine History summaries & last 5 instances
  const sortedRoutineCompletions = useMemo(() => {
    return [...routineCompletions].sort((a, b) =>
      b.completedAt.localeCompare(a.completedAt)
    );
  }, [routineCompletions]);

  const routineSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        routineId: string;
        name: string;
        color: keyof typeof ACCENT_COLORS;
        count: number;
        totalSeconds: number;
        lastDate?: string;
      }
    >();

    routines.forEach((r) => {
      map.set(r.id, {
        routineId: r.id,
        name: r.name,
        color: r.color,
        count: 0,
        totalSeconds: 0,
        lastDate: r.lastCompletedDate,
      });
    });

    sortedRoutineCompletions.forEach((rc) => {
      const existing = map.get(rc.routineId);
      if (existing) {
        existing.count += 1;
        existing.totalSeconds += rc.durationSeconds;
        if (!existing.lastDate || rc.date > existing.lastDate) {
          existing.lastDate = rc.date;
        }
      } else {
        map.set(rc.routineId, {
          routineId: rc.routineId,
          name: rc.routineName,
          color: 'slate',
          count: 1,
          totalSeconds: rc.durationSeconds,
          lastDate: rc.date,
        });
      }
    });

    return Array.from(map.values()).map((item) => ({
      ...item,
      avgDurationSeconds:
        item.count > 0 ? Math.round(item.totalSeconds / item.count) : 0,
    }));
  }, [routines, sortedRoutineCompletions]);

  const lastFiveRoutineRuns = useMemo(
    () => sortedRoutineCompletions.slice(0, 5),
    [sortedRoutineCompletions]
  );

  // Monthly Goals progress for current month
  const currentMonthLabel = `${MONTH_NAMES[now.getMonth()]} ${now.getFullYear()}`;
  const monthlyGoalRows = useMemo(() => {
    return monthlyGoals
      .filter((g) => g.month === currentMonthKey)
      .map((goal) => {
        if (goal.targetType === 'habit') {
          const habit = habits.find((h) => h.id === goal.targetId);
          if (!habit) return null;
          const completedCount = habit.completedDates.filter((d) =>
            d.startsWith(currentMonthKey)
          ).length;
          const pct = Math.min(
            100,
            Math.round((completedCount / Math.max(1, goal.targetCount)) * 100)
          );
          const pal = ACCENT_COLORS[habit.color] || ACCENT_COLORS.blue;
          return {
            goal,
            name: habit.name,
            shortName: habit.name.length > 14 ? `${habit.name.slice(0, 13)}…` : habit.name,
            completedCount,
            targetCount: goal.targetCount,
            pct,
            remaining: Math.max(0, goal.targetCount - completedCount),
            achieved: completedCount >= goal.targetCount,
            palette: pal,
          };
        } else {
          const routine = routines.find((r) => r.id === goal.targetId);
          if (!routine) return null;
          const completedCount = routineCompletions.filter(
            (rc) => rc.routineId === routine.id && rc.date.startsWith(currentMonthKey)
          ).length;
          const pct = Math.min(
            100,
            Math.round((completedCount / Math.max(1, goal.targetCount)) * 100)
          );
          const pal = ACCENT_COLORS[routine.color] || ACCENT_COLORS.blue;
          return {
            goal,
            name: routine.name,
            shortName: routine.name.length > 14 ? `${routine.name.slice(0, 13)}…` : routine.name,
            completedCount,
            targetCount: goal.targetCount,
            pct,
            remaining: Math.max(0, goal.targetCount - completedCount),
            achieved: completedCount >= goal.targetCount,
            palette: pal,
          };
        }
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [monthlyGoals, currentMonthKey, habits, routines, routineCompletions]);

  const achievedGoalsCount = monthlyGoalRows.filter((g) => g.achieved).length;

  const openCreateGoalModal = () => {
    setEditingGoal(null);
    const defaultType = habits.length > 0 ? 'habit' : 'routine';
    setGoalTargetType(defaultType);
    setGoalTargetId(
      defaultType === 'habit' ? habits[0]?.id || '' : routines[0]?.id || ''
    );
    setGoalTargetCount(20);
    setGoalModalOpen(true);
  };

  const openEditGoalModal = (goal: MonthlyGoal) => {
    setEditingGoal(goal);
    setGoalTargetType(goal.targetType);
    setGoalTargetId(goal.targetId);
    setGoalTargetCount(goal.targetCount);
    setGoalModalOpen(true);
  };

  const handleGoalTypeSwitch = (nextType: 'habit' | 'routine') => {
    setGoalTargetType(nextType);
    if (nextType === 'habit') {
      setGoalTargetId(habits[0]?.id || '');
    } else {
      setGoalTargetId(routines[0]?.id || '');
    }
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTargetId) return;
    const count = Math.max(1, Math.min(31, Number(goalTargetCount) || 1));
    if (editingGoal) {
      onUpdateMonthlyGoal(editingGoal.id, {
        targetType: goalTargetType,
        targetId: goalTargetId,
        targetCount: count,
      });
    } else {
      onAddMonthlyGoal({
        targetType: goalTargetType,
        targetId: goalTargetId,
        targetCount: count,
        month: currentMonthKey,
      });
    }
    setGoalModalOpen(false);
  };

  const greeting =
    now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening';

  // Automatic Focus View period based on current time of day (< 15:00 = Morning, >= 15:00 = Evening)
  const focusPeriod: 'morning' | 'evening' = now.getHours() < 15 ? 'morning' : 'evening';
  const isTimeInFocusPeriod = (hhmm: string) => {
    const mins = timeToMinutes(hhmm);
    return focusPeriod === 'morning' ? mins < 15 * 60 : mins >= 15 * 60;
  };

  const focusRoutines = useMemo(
    () =>
      routines
        .filter((r) => isTimeInFocusPeriod(r.preferredTime))
        .sort((a, b) => timeToMinutes(a.preferredTime) - timeToMinutes(b.preferredTime)),
    [routines, focusPeriod]
  );

  const focusReminders = useMemo(
    () =>
      reminders
        .filter((r) => {
          if (!r.enabled) return false;
          const matchesDay = r.repeatDays.length === 0 || r.repeatDays.includes(todayDow);
          return matchesDay && isTimeInFocusPeriod(r.time);
        })
        .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time)),
    [reminders, todayDow, focusPeriod]
  );

  const focusEvents = useMemo(
    () =>
      events
        .filter((ev) => doesEventOccurOnDate(ev, todayStr) && isTimeInFocusPeriod(ev.startTime))
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)),
    [events, todayStr, focusPeriod]
  );

  const dateFormatted = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  // Grounded motivational summary
  const summaryMessage = useMemo(() => {
    if (habits.length === 0 && activities.length === 0) {
      return 'Add your first habit or log an activity to start seeing personal rhythm insights.';
    }
    if (todayHabitPct === 100 && dueTodayHabits.length > 0) {
      return `Every scheduled habit for today is complete. You have logged ${formatDurationMinutes(
        categoryBreakdown.totalMinutes
      )} of intentional time over the past ${rangeDaysCount} days.`;
    }
    if (topStreak && topStreak.currentStreak >= 3) {
      return `Your strongest momentum right now is ${topStreak.habit.name} on a ${
        topStreak.currentStreak
      }-${topStreak.habit.frequency === 'weekly' ? 'week' : 'day'} streak, with ${avgRangeCompletion}% average habit consistency.`;
    }
    return `You have completed ${completedTodayCount} of ${dueTodayHabits.length} habits due today and logged ${formatDurationMinutes(
      todayActivityMinutes
    )} on your timeline.`;
  }, [
    habits.length,
    activities.length,
    todayHabitPct,
    dueTodayHabits.length,
    categoryBreakdown.totalMinutes,
    rangeDaysCount,
    topStreak,
    avgRangeCompletion,
    completedTodayCount,
    todayActivityMinutes,
  ]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {dateFormatted}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {greeting}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Overview / Focus View Switcher */}
          <div className="flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setDashboardMode('overview')}
              className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                dashboardMode === 'overview'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => setDashboardMode('focus')}
              className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                dashboardMode === 'focus'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {focusPeriod === 'morning' ? (
                <Sun className="w-3.5 h-3.5 text-amber-500" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-500" />
              )}
              <span>Focus View</span>
            </button>
          </div>

          {routines.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('routines')}
              className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4 text-blue-600 dark:text-blue-400 fill-current" />
              <span>Routines</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('activities')}
            className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold inline-flex items-center gap-2 transition-all whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Log Activity</span>
          </button>
        </div>
      </div>

      {dashboardMode === 'focus' ? (
        <div className="space-y-6">
          {/* Focus Period Context Banner */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  focusPeriod === 'morning'
                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
                    : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400'
                }`}
              >
                {focusPeriod === 'morning' ? (
                  <Sun className="w-6 h-6" />
                ) : (
                  <Moon className="w-6 h-6" />
                )}
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  {focusPeriod === 'morning' ? 'Morning Focus View' : 'Evening Focus View'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  {focusPeriod === 'morning'
                    ? 'Showing only tasks and routines scheduled for morning (before 3:00 PM).'
                    : 'Showing only tasks and routines scheduled for evening (3:00 PM onward).'}
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100">
                {focusRoutines.length} {focusRoutines.length === 1 ? 'routine' : 'routines'} ·{' '}
                {focusReminders.length + focusEvents.length}{' '}
                {focusReminders.length + focusEvents.length === 1 ? 'task' : 'tasks'}
              </div>
              <button
                type="button"
                onClick={() => setDashboardMode('overview')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline mt-0.5"
              >
                Return to full overview
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Scheduled Routines for Current Period */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {focusPeriod === 'morning' ? 'Morning Routines' : 'Evening Routines'}
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('routines')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  All Routines
                </button>
              </div>

              {focusRoutines.length === 0 ? (
                <div className="py-8 text-center rounded-xl bg-slate-50 dark:bg-slate-800/40 px-4">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    No routines scheduled for this {focusPeriod}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Routines with a preferred time {focusPeriod === 'morning' ? 'before 3:00 PM' : 'from 3:00 PM onward'} appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {focusRoutines.map((routine) => {
                    const totalMin = Math.max(
                      1,
                      Math.round(
                        routine.steps.reduce((s, st) => s + st.durationSeconds, 0) / 60
                      )
                    );
                    const pal = ACCENT_COLORS[routine.color] || ACCENT_COLORS.blue;
                    const doneToday = routine.lastCompletedDate === todayStr;

                    return (
                      <div
                        key={routine.id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${pal.dot}`} />
                            <h4 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 truncate">
                              {routine.name}
                            </h4>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 pl-4">
                            <span className="font-mono tabular-nums">
                              {formatTimeDisplay(routine.preferredTime)}
                            </span>{' '}
                            · {routine.steps.length} steps ·{' '}
                            <span className="font-mono tabular-nums">
                              {formatDurationMinutes(totalMin)}
                            </span>
                            {doneToday && (
                              <>
                                {' '}
                                ·{' '}
                                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                  Completed today
                                </span>
                              </>
                            )}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onStartRoutine(routine.id)}
                          className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{doneToday ? 'Run Again' : 'Start Routine'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Scheduled Tasks (Reminders & Calendar Events) for Current Period */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {focusPeriod === 'morning' ? 'Morning Tasks & Events' : 'Evening Tasks & Events'}
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('reminders')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Reminders
                </button>
              </div>

              {focusReminders.length === 0 && focusEvents.length === 0 ? (
                <div className="py-8 text-center rounded-xl bg-slate-50 dark:bg-slate-800/40 px-4">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    No scheduled tasks for this {focusPeriod}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Reminders and calendar events scheduled for {focusPeriod === 'morning' ? 'morning' : 'evening'} appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {focusEvents.map((ev) => {
                    const pal = ACCENT_COLORS[ev.color] || ACCENT_COLORS.blue;
                    return (
                      <div
                        key={ev.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl ${pal.softBg} ${pal.text} flex items-center justify-center shrink-0 mt-0.5`}
                          >
                            <Calendar className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {ev.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              Event ·{' '}
                              <span className="font-mono tabular-nums">
                                {formatTimeDisplay(ev.startTime)} – {formatTimeDisplay(ev.endTime)}
                              </span>
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('calendar')}
                          className="min-h-[38px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0"
                        >
                          View
                        </button>
                      </div>
                    );
                  })}

                  {focusReminders.map((rem) => {
                    const doneToday = rem.completedDates.includes(todayStr);
                    return (
                      <div
                        key={rem.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                              doneToday
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                                : 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                            }`}
                          >
                            {doneToday ? (
                              <Check className="w-4 h-4 stroke-[2.5]" />
                            ) : (
                              <Bell className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-semibold truncate ${
                                doneToday
                                  ? 'text-slate-400 dark:text-slate-500 line-through'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {rem.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              <span className="capitalize">{rem.targetType}</span> ·{' '}
                              <span className="font-mono tabular-nums">
                                {formatTimeDisplay(rem.time)}
                              </span>
                              {rem.message ? ` · ${rem.message}` : ''}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onMarkReminderDone(rem.id)}
                          disabled={doneToday}
                          className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                            doneToday
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                              : 'bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-700 dark:hover:text-emerald-400 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {doneToday ? 'Done' : 'Mark Done'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* 4-Column Today Overview KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Habits Due */}
        <button
          type="button"
          onClick={() => onNavigate('habits')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Habits Due
            </span>
            <svg className="w-8 h-8 -rotate-90 shrink-0" viewBox="0 0 36 36">
              <circle
                cx="18"
                cy="18"
                r="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                className="text-slate-100 dark:text-slate-800"
              />
              <circle
                cx="18"
                cy="18"
                r="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={87.96}
                strokeDashoffset={87.96 * (1 - todayHabitPct / 100)}
                className="text-emerald-600 dark:text-emerald-500 transition-all duration-300"
              />
            </svg>
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            {completedTodayCount}/{dueTodayHabits.length}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            {todayHabitPct}% complete today
          </p>
        </button>

        {/* Card 2: Time Logged Today */}
        <button
          type="button"
          onClick={() => onNavigate('activities')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 transition-colors"
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Logged Today
          </span>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100 mt-3">
            {formatDurationMinutes(todayActivityMinutes)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {todayActivities.length} {todayActivities.length === 1 ? 'activity' : 'activities'}
          </p>
        </button>

        {/* Card 3: Upcoming Reminders */}
        <button
          type="button"
          onClick={() => onNavigate('reminders')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Reminders
            </span>
            <Bell className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2">
            {upcomingReminders.length}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {upcomingReminders[0]
              ? `Next ${formatTimeDisplay(upcomingReminders[0].time)}`
              : 'All clear today'}
          </p>
        </button>

        {/* Card 4: Next Alarm */}
        <button
          type="button"
          onClick={() => onNavigate('alarms')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Next Alarm
            </span>
            <AlarmClock className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2">
            {nextAlarmInfo ? formatTimeDisplay(nextAlarmInfo.alarm.time) : 'Off'}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {nextAlarmInfo
              ? `${nextAlarmInfo.dayLabel} · ${nextAlarmInfo.alarm.label}`
              : 'No active alarms'}
          </p>
        </button>
      </div>

      {/* Motivational Summary Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Daily Rhythm Summary
          </p>
          <p className="text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed max-w-3xl">
            {summaryMessage}
          </p>
        </div>
        {topStreak && (
          <div className="shrink-0 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/50">
            <Flame className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100">
                {topStreak.bestStreak} {topStreak.habit.frequency === 'weekly' ? 'wks' : 'days'} best
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-[140px]">
                {topStreak.habit.name}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Today's Action Split: Habits Due + Upcoming Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Quick Habit Check-Off */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Today&apos;s Habits
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('habits')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 py-1"
            >
              Manage
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {dueTodayHabits.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No habits scheduled for today.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {dueTodayHabits.map((habit) => {
                const done = habit.completedDates.includes(todayStr);
                const stats = getHabitStats(habit, todayStr);
                const pal = ACCENT_COLORS[habit.color] || ACCENT_COLORS.blue;

                return (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => onToggleHabit(habit.id, todayStr)}
                    className="w-full min-h-[56px] py-2.5 flex items-center gap-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-xl px-2 -mx-2 transition-colors"
                  >
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        done ? `${pal.bg} text-white` : `${pal.softBg} ${pal.text}`
                      }`}
                    >
                      {done ? (
                        <Check className="w-5 h-5 stroke-[2.5]" />
                      ) : (
                        <HabitIcon name={habit.icon} className="w-5 h-5" />
                      )}
                    </span>

                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          done
                            ? 'text-slate-400 dark:text-slate-500 line-through'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {habit.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {(habit.categories || []).length > 0 && (
                          <>
                            <span className={`font-medium ${pal.text}`}>
                              {habit.categories.join(' · ')}
                            </span>
                            {' · '}
                          </>
                        )}
                        <span className="font-mono tabular-nums">
                          {stats.currentStreak}
                          {habit.frequency === 'weekly' ? 'w' : 'd'} streak · {stats.completionRate}%
                        </span>
                      </p>
                    </div>

                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                        done
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {done ? 'Done' : 'Check'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Upcoming Reminders & Best Streaks */}
        <div className="lg:col-span-5 space-y-5">
          {/* Upcoming Reminders */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Upcoming Reminders
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 py-1"
              >
                All
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {upcomingReminders.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-2">
                No pending reminders for today.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingReminders.slice(0, 3).map((rem) => (
                  <div
                    key={rem.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {rem.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {formatTimeDisplay(rem.time)} · {rem.targetType}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onMarkReminderDone(rem.id)}
                      className="min-h-[36px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-700 dark:hover:text-emerald-400 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors shrink-0"
                    >
                      Done
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top Streaks */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">
              Best Streaks
            </h2>
            {streakLeaderboard.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No habits tracked yet.</p>
            ) : (
              <div className="space-y-2.5">
                {streakLeaderboard.slice(0, 4).map(({ habit, currentStreak, bestStreak }) => (
                  <div key={habit.id} className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                      {habit.name}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 shrink-0">
                      <strong className="text-slate-900 dark:text-slate-100">
                        {currentStreak}
                        {habit.frequency === 'weekly' ? 'w' : 'd'}
                      </strong>{' '}
                      now · {bestStreak}
                      {habit.frequency === 'weekly' ? 'w' : 'd'} best
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Daily Journal / Notes Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Daily Journal / Notes
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Reflections &amp; observations for {formatReadableDate(todayStr)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {isJournalDirty
                ? 'Saving...'
                : todayJournal && journalSavedTimeLabel
                ? `Saved · ${journalSavedTimeLabel}`
                : 'Ready'}
            </span>
            {pastJournalEntries.length > 0 && (
              <button
                type="button"
                onClick={() => setShowPastNotes((prev) => !prev)}
                className="min-h-[36px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>Recent ({pastJournalEntries.length})</span>
                {showPastNotes ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <label htmlFor="daily-journal-input" className="sr-only">
            Today&apos;s journal reflections and notes
          </label>
          <textarea
            id="daily-journal-input"
            rows={4}
            value={journalDraft}
            onChange={(e) => setJournalDraft(e.target.value)}
            onBlur={handleSaveJournalNow}
            placeholder="Jot down reflections, wins, energy observations, or notes for today..."
            className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 leading-relaxed resize-y"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {['Win today:', 'Observation:', 'Grateful for:'].map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => handleInsertPrompt(starter)}
                  className="min-h-[36px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors"
                >
                  + {starter.replace(':', '')}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 justify-end">
              <span className="font-mono tabular-nums text-xs text-slate-400 dark:text-slate-500 mr-1">
                {journalDraft.length} chars
              </span>
              {(journalDraft.trim().length > 0 || Boolean(todayJournal)) && (
                <button
                  type="button"
                  onClick={handleClearTodayJournal}
                  className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveJournalNow}
                disabled={!isJournalDirty}
                className="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-500 dark:disabled:text-slate-400 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isJournalDirty ? 'Save Note' : 'Saved'}</span>
              </button>
            </div>
          </div>
        </div>

        {showPastNotes && pastJournalEntries.length > 0 && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Previous Reflections
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl px-4">
              {pastJournalEntries.slice(0, 5).map((entry) => (
                <div key={entry.date} className="py-3 space-y-1">
                  <p className="font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {formatReadableDate(entry.date)}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-line leading-relaxed">
                    {entry.content}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Weekly Progress Recharts Visualization */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Weekly Progress
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Habit completion rate across the last 7 days
            </p>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-2xl font-bold text-blue-600 dark:text-blue-400">
              {weeklyProgressAvg}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">7-day avg</span>
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={weeklyProgressData}
              margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
            >
              <defs>
                <linearGradient id="weeklyProgressFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
              />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: '#64748B' }}
                dy={6}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 11, fill: '#64748B' }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const point = payload[0].payload as (typeof weeklyProgressData)[number];
                  return (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg px-3.5 py-2.5 text-xs">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {point.fullDate}
                      </p>
                      <p className="font-mono tabular-nums text-blue-600 dark:text-blue-400 font-bold mt-1">
                        {point.completionRate}% completed
                      </p>
                      <p className="font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                        {point.done}/{point.scheduled} scheduled habits
                      </p>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="completionRate"
                stroke="#2563EB"
                strokeWidth={2.5}
                fill="url(#weeklyProgressFill)"
                activeDot={{ r: 5, strokeWidth: 2, stroke: '#FFFFFF', fill: '#2563EB' }}
                dot={{ r: 3.5, strokeWidth: 1.5, stroke: '#FFFFFF', fill: '#2563EB' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Analytics Charts Section: Weekly & Monthly */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Insights &amp; Trends
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Habit consistency and time invested by category
            </p>
          </div>

          <div className="flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setChartRange('week')}
              className={`min-h-[36px] px-3.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                chartRange === 'week'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Weekly (7d)
            </button>
            <button
              type="button"
              onClick={() => setChartRange('month')}
              className={`min-h-[36px] px-3.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                chartRange === 'month'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Monthly (30d)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Habit Completion Chart */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-baseline justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Habit Completion Rate
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Daily percentage of scheduled habits completed
                </p>
              </div>
              <div className="text-right">
                <span className="font-mono tabular-nums text-xl font-bold text-blue-600 dark:text-blue-400">
                  {avgRangeCompletion}%
                </span>
                <span className="block text-[11px] text-slate-400">avg</span>
              </div>
            </div>

            {/* Responsive Bar Chart */}
            <div className="h-48 flex items-end gap-1 sm:gap-1.5 pt-4 border-b border-slate-100 dark:border-slate-800 pb-2">
              {habitSeries.map((item, idx) => {
                const showLabel =
                  chartRange === 'week' || idx === 0 || idx === 14 || idx === 29;
                return (
                  <div
                    key={item.date}
                    className="flex-1 h-full flex flex-col justify-end items-center group relative"
                    title={`${item.date}: ${item.done}/${item.scheduled} (${item.pct}%)`}
                  >
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[32px] rounded-t-md transition-all duration-300 ${
                          item.pct >= 80
                            ? 'bg-emerald-500'
                            : item.pct >= 40
                            ? 'bg-blue-600'
                            : item.pct > 0
                            ? 'bg-amber-500'
                            : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                        style={{ height: `${Math.max(4, item.pct)}%` }}
                      />
                    </div>
                    <span
                      className={`text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500 mt-1.5 whitespace-nowrap ${
                        showLabel ? 'opacity-100' : 'opacity-0 hidden sm:block sm:opacity-0'
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Time Spent per Category Chart */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-baseline justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Time by Category
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Last {rangeDaysCount} days activity breakdown
                </p>
              </div>
              <div className="text-right">
                <span className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-slate-100">
                  {formatDurationMinutes(categoryBreakdown.totalMinutes)}
                </span>
                <span className="block text-[11px] text-slate-400">total</span>
              </div>
            </div>

            {categoryBreakdown.totalMinutes === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                No activities logged in the past {rangeDaysCount} days.
              </div>
            ) : (
              <div className="space-y-3.5">
                {categoryBreakdown.list
                  .filter((c) => c.minutes > 0)
                  .map((cat) => {
                    const pct = Math.round(
                      (cat.minutes / Math.max(1, categoryBreakdown.totalMinutes)) * 100
                    );
                    return (
                      <div key={cat.name} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {cat.name}
                          </span>
                          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {formatDurationMinutes(cat.minutes)} · {pct}%
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: cat.hex,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>

        {/* Routine History Section */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <History className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Routine History
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Completion frequency, average duration, and your last 5 completed runs
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('routines')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 py-1 whitespace-nowrap shrink-0"
            >
              Start Routine
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Per-Routine Summary */}
            <div className="lg:col-span-5 space-y-2.5">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Summary by Routine
              </h4>
              {routineSummaries.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-2">
                  No routines created yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl px-3.5">
                  {routineSummaries.map((item) => {
                    const pal = ACCENT_COLORS[item.color] || ACCENT_COLORS.blue;
                    return (
                      <div
                        key={item.routineId}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${pal.dot}`} />
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {item.name}
                            </p>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 pl-4">
                            {item.lastDate
                              ? `Last: ${formatReadableDate(item.lastDate)}`
                              : 'Not completed yet'}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100">
                            {item.count} {item.count === 1 ? 'time' : 'times'}
                          </div>
                          <div className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                            {item.count > 0
                              ? `Avg ${formatDurationSeconds(item.avgDurationSeconds)}`
                              : '—'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Last 5 Completed Instances */}
            <div className="lg:col-span-7 space-y-2.5">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Last 5 Completed Instances
              </h4>
              {lastFiveRoutineRuns.length === 0 ? (
                <div className="py-6 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-center">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Complete a guided routine to see your recent runs here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl px-3.5">
                  {lastFiveRoutineRuns.map((run) => {
                    const matchedRoutine = routines.find((r) => r.id === run.routineId);
                    const pal =
                      ACCENT_COLORS[matchedRoutine?.color || 'slate'] || ACCENT_COLORS.slate;
                    const timePart = run.completedAt.includes('T')
                      ? run.completedAt.split('T')[1].slice(0, 5)
                      : '';

                    return (
                      <div
                        key={run.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${pal.dot}`} />
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {run.routineName}
                            </p>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 pl-4">
                            {formatReadableDate(run.date)}
                            {timePart && (
                              <>
                                {' '}
                                ·{' '}
                                <span className="font-mono tabular-nums">
                                  {formatTimeDisplay(timePart)}
                                </span>
                              </>
                            )}
                            {' '}
                            ·{' '}
                            <span className="font-mono tabular-nums">
                              {run.stepsCompleted}/{run.totalSteps} steps
                            </span>
                          </p>
                        </div>

                        <span className="font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                          {formatDurationSeconds(run.durationSeconds)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Goals Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Target className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Monthly Goals
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {currentMonthLabel} ·{' '}
                <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                  {achievedGoalsCount}/{monthlyGoalRows.length}
                </span>{' '}
                achieved
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateGoalModal}
            disabled={habits.length === 0 && routines.length === 0}
            className="min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Set Monthly Goal</span>
          </button>
        </div>

        {monthlyGoalRows.length === 0 ? (
          <div className="py-8 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-center">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No monthly targets set for {currentMonthLabel}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Set a monthly completion count target for any habit or routine to track progress here.
            </p>
            <button
              type="button"
              onClick={openCreateGoalModal}
              className="mt-3 min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Goal
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Goal Progress Cards */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {monthlyGoalRows.map((row) => (
                <div
                  key={row.goal.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {row.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 capitalize mt-0.5">
                        {row.goal.targetType} ·{' '}
                        <span className="font-mono tabular-nums">
                          {row.completedCount}/{row.targetCount}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditGoalModal(row.goal)}
                      aria-label={`Edit goal for ${row.name}`}
                      className="min-h-[36px] min-w-[36px] -mr-1.5 -mt-1.5 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          row.achieved ? 'bg-emerald-500' : row.palette.bg
                        }`}
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <span className="font-mono tabular-nums text-xs font-bold text-slate-900 dark:text-slate-100 shrink-0">
                      {row.pct}%
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {row.achieved
                      ? 'Monthly target achieved'
                      : `${row.remaining} more to reach goal`}
                  </p>
                </div>
              ))}
            </div>

            {/* Recharts Goal Attainment Bar Chart */}
            <div className="lg:col-span-5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
                Goal Attainment (%)
              </p>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={monthlyGoalRows}
                    margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                    />
                    <XAxis
                      dataKey="shortName"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      ticks={[0, 50, 100]}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const item = payload[0].payload as (typeof monthlyGoalRows)[number];
                        return (
                          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg px-3 py-2 text-xs">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {item.name}
                            </p>
                            <p className="font-mono tabular-nums text-blue-600 dark:text-blue-400 font-bold mt-0.5">
                              {item.completedCount}/{item.targetCount} ({item.pct}%)
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="pct" radius={[6, 6, 0, 0]} maxBarSize={38}>
                      {monthlyGoalRows.map((entry) => (
                        <Cell
                          key={entry.goal.id}
                          fill={entry.achieved ? '#059669' : entry.palette.hex}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Achievements Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-500 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Achievements
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                  {unlockedBadgesCount}/{achievements.length}
                </span>{' '}
                milestone badges unlocked
              </p>
            </div>
          </div>

          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit shrink-0">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'unlocked', label: `Unlocked (${unlockedBadgesCount})` },
                {
                  id: 'locked',
                  label: `In Progress (${achievements.length - unlockedBadgesCount})`,
                },
              ] as { id: 'all' | 'unlocked' | 'locked'; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBadgeFilter(tab.id)}
                className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  badgeFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredAchievements.length === 0 ? (
          <div className="py-8 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {badgeFilter === 'unlocked'
                ? 'Complete habits, routines, or timeline logs to earn your first badge.'
                : 'Every milestone badge has been unlocked.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {filteredAchievements.map((badge) => {
              const pal = ACCENT_COLORS[badge.color] || ACCENT_COLORS.blue;
              return (
                <div
                  key={badge.id}
                  className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
                    badge.unlocked
                      ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                      : 'bg-slate-50/60 dark:bg-slate-800/25 border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                          badge.unlocked
                            ? `${pal.bg} text-white`
                            : 'bg-slate-200/80 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        <BadgeEmblem icon={badge.icon} className="w-5 h-5" />
                      </div>

                      <span
                        className={`text-[11px] font-semibold inline-flex items-center gap-1 ${
                          badge.unlocked
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {badge.unlocked ? (
                          <>
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>Unlocked</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3" />
                            <span>Locked</span>
                          </>
                        )}
                      </span>
                    </div>

                    <div>
                      <h3
                        className={`font-display text-sm font-bold ${
                          badge.unlocked
                            ? 'text-slate-900 dark:text-slate-100'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {badge.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {badge.description}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400 truncate pr-2">
                        {badge.detailText}
                      </span>
                      <span
                        className={`font-bold shrink-0 ${
                          badge.unlocked
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {badge.progressPct}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          badge.unlocked ? 'bg-emerald-500' : pal.bg
                        }`}
                        style={{ width: `${badge.progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Set / Edit Monthly Goal Modal */}
      <BottomSheetModal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Edit Monthly Goal' : 'Set Monthly Goal'}
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Goal Type
            </span>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => handleGoalTypeSwitch('habit')}
                disabled={habits.length === 0}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 ${
                  goalTargetType === 'habit'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Habit
              </button>
              <button
                type="button"
                onClick={() => handleGoalTypeSwitch('routine')}
                disabled={routines.length === 0}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 ${
                  goalTargetType === 'routine'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Routine
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="goal-target-select"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Select {goalTargetType === 'habit' ? 'Habit' : 'Routine'}
            </label>
            <select
              id="goal-target-select"
              value={goalTargetId}
              onChange={(e) => setGoalTargetId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
            >
              {goalTargetType === 'habit'
                ? habits.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))
                : routines.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="goal-target-count"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Monthly Target Completions ({currentMonthLabel})
            </label>
            <div className="flex flex-wrap gap-2 mb-2.5">
              {[8, 12, 15, 20, 25, 30].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setGoalTargetCount(preset)}
                  className={`min-h-[38px] px-3 rounded-lg font-mono text-xs font-semibold border transition-colors ${
                    goalTargetCount === preset
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {preset}x
                </button>
              ))}
            </div>
            <input
              id="goal-target-count"
              type="number"
              min={1}
              max={31}
              required
              value={goalTargetCount}
              onChange={(e) => setGoalTargetCount(Math.max(1, Number(e.target.value) || 1))}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors"
            >
              {editingGoal ? 'Save Monthly Goal' : 'Set Monthly Goal'}
            </button>
            {editingGoal && (
              <button
                type="button"
                onClick={() => {
                  onDeleteMonthlyGoal(editingGoal.id);
                  setGoalModalOpen(false);
                }}
                className="w-full min-h-[44px] rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Remove Goal
              </button>
            )}
          </div>
        </form>
      </BottomSheetModal>
        </>
      )}
    </div>
  );
}
