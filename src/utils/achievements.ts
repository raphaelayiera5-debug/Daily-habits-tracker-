import {
  AccentColorKey,
  ActivityLog,
  Habit,
  JournalEntry,
  MonthlyGoal,
  Routine,
  RoutineCompletion,
} from '../types/dailyflow';
import { getHabitStats, getTodayString, timeToMinutes } from './dateUtils';

export type AchievementIconKey =
  | 'flame'
  | 'sun'
  | 'clock'
  | 'moon'
  | 'book'
  | 'trophy'
  | 'award'
  | 'target';

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  icon: AchievementIconKey;
  color: AccentColorKey;
  unlocked: boolean;
  current: number;
  target: number;
  unit: string;
  progressPct: number;
  detailText: string;
}

export interface AchievementInput {
  habits: Habit[];
  activities: ActivityLog[];
  routines: Routine[];
  routineCompletions: RoutineCompletion[];
  monthlyGoals: MonthlyGoal[];
  journalEntries: JournalEntry[];
}

export function computeAchievements({
  habits,
  activities,
  routines,
  routineCompletions,
  monthlyGoals,
  journalEntries,
}: AchievementInput): AchievementBadge[] {
  const todayStr = getTodayString();
  const currentMonthKey = todayStr.slice(0, 7);

  // Best streak across all habits
  let maxBestStreak = 0;
  let totalHabitCheckoffs = 0;
  for (const h of habits) {
    totalHabitCheckoffs += h.completedDates.length;
    const stats = getHabitStats(h, todayStr);
    if (stats.bestStreak > maxBestStreak) {
      maxBestStreak = stats.bestStreak;
    }
  }

  // Morning & evening routine completions
  const routineById = new Map(routines.map((r) => [r.id, r]));
  let morningRoutineCount = 0;
  let eveningRoutineCount = 0;

  for (const rc of routineCompletions) {
    const routine = routineById.get(rc.routineId);
    const timePart = rc.completedAt.includes('T')
      ? rc.completedAt.split('T')[1].slice(0, 5)
      : '';
    const refTime = routine?.preferredTime || timePart || '12:00';
    const mins = timeToMinutes(refTime);

    if (mins < 12 * 60) {
      morningRoutineCount++;
    }
    if (mins >= 17 * 60) {
      eveningRoutineCount++;
    }
  }

  // Distinct days with logged activities
  const distinctActivityDays = new Set(activities.map((a) => a.date)).size;

  // Journal entries with real content
  const filledJournalDays = new Set(
    journalEntries.filter((j) => j.content.trim().length > 0).map((j) => j.date)
  ).size;

  // Monthly goals achieved (in any recorded month)
  let achievedGoalsCount = 0;
  for (const goal of monthlyGoals) {
    const monthPrefix = goal.month || currentMonthKey;
    if (goal.targetType === 'habit') {
      const habit = habits.find((h) => h.id === goal.targetId);
      if (habit) {
        const count = habit.completedDates.filter((d) => d.startsWith(monthPrefix)).length;
        if (count >= goal.targetCount) achievedGoalsCount++;
      }
    } else {
      const count = routineCompletions.filter(
        (rc) => rc.routineId === goal.targetId && rc.date.startsWith(monthPrefix)
      ).length;
      if (count >= goal.targetCount) achievedGoalsCount++;
    }
  }

  const makeBadge = (
    id: string,
    title: string,
    description: string,
    icon: AchievementIconKey,
    color: AccentColorKey,
    current: number,
    target: number,
    unit: string,
    detailText: string
  ): AchievementBadge => {
    const clampedCurrent = Math.max(0, current);
    const unlocked = clampedCurrent >= target;
    const progressPct = Math.min(100, Math.round((clampedCurrent / Math.max(1, target)) * 100));
    return {
      id,
      title,
      description,
      icon,
      color,
      unlocked,
      current: clampedCurrent,
      target,
      unit,
      progressPct,
      detailText,
    };
  };

  return [
    makeBadge(
      'streak-7',
      '7-Day Streak',
      'Maintain at least a 7-day streak on any habit.',
      'flame',
      'amber',
      maxBestStreak,
      7,
      'days',
      maxBestStreak >= 7
        ? `Best streak: ${maxBestStreak} days`
        : `${maxBestStreak}/7 days best streak`
    ),
    makeBadge(
      'early-bird',
      'Early Bird',
      'Complete a morning routine before noon.',
      'sun',
      'emerald',
      morningRoutineCount,
      1,
      'runs',
      morningRoutineCount >= 1
        ? `${morningRoutineCount} morning ${morningRoutineCount === 1 ? 'routine' : 'routines'} completed`
        : '0/1 morning routine'
    ),
    makeBadge(
      'consistent-tracker',
      'Consistent Tracker',
      'Log activities on at least 5 separate days.',
      'clock',
      'blue',
      distinctActivityDays,
      5,
      'days',
      distinctActivityDays >= 5
        ? `Logged across ${distinctActivityDays} days`
        : `${distinctActivityDays}/5 active days`
    ),
    makeBadge(
      'night-owl',
      'Evening Unwind',
      'Finish an evening wind-down routine after 5 PM.',
      'moon',
      'indigo',
      eveningRoutineCount,
      1,
      'runs',
      eveningRoutineCount >= 1
        ? `${eveningRoutineCount} evening ${eveningRoutineCount === 1 ? 'routine' : 'routines'} completed`
        : '0/1 evening routine'
    ),
    makeBadge(
      'reflective-mind',
      'Reflective Mind',
      'Write daily journal reflections on 3 different days.',
      'book',
      'teal',
      filledJournalDays,
      3,
      'entries',
      filledJournalDays >= 3
        ? `${filledJournalDays} journal entries written`
        : `${filledJournalDays}/3 journal entries`
    ),
    makeBadge(
      'streak-14',
      '14-Day Momentum',
      'Reach a 14-day streak on any tracked habit.',
      'trophy',
      'orange',
      maxBestStreak,
      14,
      'days',
      maxBestStreak >= 14
        ? `Peak streak: ${maxBestStreak} days`
        : `${maxBestStreak}/14 days best streak`
    ),
    makeBadge(
      'century-club',
      'Century Club',
      'Reach 100 total habit check-offs across all habits.',
      'award',
      'blue',
      totalHabitCheckoffs,
      100,
      'check-offs',
      totalHabitCheckoffs >= 100
        ? `${totalHabitCheckoffs} total check-offs`
        : `${totalHabitCheckoffs}/100 check-offs`
    ),
    makeBadge(
      'goal-achiever',
      'Goal Achiever',
      'Hit 100% of a monthly habit or routine goal.',
      'target',
      'rose',
      achievedGoalsCount,
      1,
      'goals',
      achievedGoalsCount >= 1
        ? `${achievedGoalsCount} monthly ${achievedGoalsCount === 1 ? 'goal' : 'goals'} reached`
        : '0/1 monthly goal hit'
    ),
  ];
}
