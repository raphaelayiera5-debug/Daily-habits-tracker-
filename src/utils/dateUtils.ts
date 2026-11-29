import { AccentColorKey, ActivityCategory, CalendarEvent, Habit } from '../types/dailyflow';

export const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const DAY_NAMES_TINY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;
export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateString(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(dateStr: string, delta: number): string {
  const d = parseDateString(dateStr);
  d.setDate(d.getDate() + delta);
  return toDateString(d);
}

export function getTodayString(): string {
  return toDateString(new Date());
}

export function formatTimeDisplay(hhmm: string): string {
  if (!hhmm || !hhmm.includes(':')) return hhmm;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function getActivityDurationMinutes(startTime: string, endTime: string): number {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (end <= start) return Math.max(15, 24 * 60 - start + end);
  return end - start;
}

export function formatDurationMinutes(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatDurationSeconds(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (mins < 60) {
    return remSec === 0 ? `${mins}m` : `${mins}m ${remSec}s`;
  }
  const h = Math.floor(mins / 60);
  const remMin = mins % 60;
  return remMin === 0 ? `${h}h` : `${h}h ${remMin}m`;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatReadableDate(dateStr: string): string {
  const d = parseDateString(dateStr);
  const today = getTodayString();
  if (dateStr === today) return 'Today';
  if (dateStr === addDays(today, -1)) return 'Yesterday';
  if (dateStr === addDays(today, 1)) return 'Tomorrow';
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatRepeatDays(days: number[]): string {
  if (days.length === 0) return 'Once';
  if (days.length === 7) return 'Every day';
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.join(',') === '1,2,3,4,5') return 'Weekdays';
  if (sorted.join(',') === '0,6') return 'Weekends';
  return sorted.map((d) => DAY_NAMES_SHORT[d]).join(', ');
}

export function isHabitScheduledOnDate(habit: Habit, dateStr: string): boolean {
  const day = parseDateString(dateStr).getDay();
  if (habit.frequency === 'daily') return true;
  if (habit.frequency === 'custom') return habit.customDays.includes(day);
  // Weekly target habits can be checked off any day of the week
  return true;
}

export function getWeekStart(dateStr: string): string {
  const d = parseDateString(dateStr);
  const day = d.getDay();
  d.setDate(d.getDate() - day);
  return toDateString(d);
}

export function getHabitStats(
  habit: Habit,
  referenceDate: string = getTodayString()
): {
  currentStreak: number;
  bestStreak: number;
  completionRate: number;
  weekCompletedCount: number;
} {
  const completedSet = new Set(habit.completedDates);

  // Current week completions (Sun..Sat)
  const weekStart = getWeekStart(referenceDate);
  let weekCompletedCount = 0;
  for (let i = 0; i < 7; i++) {
    if (completedSet.has(addDays(weekStart, i))) {
      weekCompletedCount++;
    }
  }

  if (habit.frequency === 'weekly') {
    // Calculate weekly streak (consecutive weeks meeting weeklyTarget)
    let currentStreak = 0;
    let cursorWeekStart = weekStart;
    // Count current week if met; otherwise start checking from last week
    const countInWeek = (ws: string) => {
      let c = 0;
      for (let i = 0; i < 7; i++) {
        if (completedSet.has(addDays(ws, i))) c++;
      }
      return c;
    };

    if (countInWeek(cursorWeekStart) >= habit.weeklyTarget) {
      currentStreak = 1;
      cursorWeekStart = addDays(cursorWeekStart, -7);
      while (currentStreak < 52 && countInWeek(cursorWeekStart) >= habit.weeklyTarget) {
        currentStreak++;
        cursorWeekStart = addDays(cursorWeekStart, -7);
      }
    } else {
      cursorWeekStart = addDays(cursorWeekStart, -7);
      while (currentStreak < 52 && countInWeek(cursorWeekStart) >= habit.weeklyTarget) {
        currentStreak++;
        cursorWeekStart = addDays(cursorWeekStart, -7);
      }
    }

    // Best weekly streak over last 26 weeks
    let bestStreak = currentStreak;
    let run = 0;
    for (let w = 25; w >= 0; w--) {
      const ws = addDays(weekStart, -w * 7);
      if (countInWeek(ws) >= habit.weeklyTarget) {
        run++;
        if (run > bestStreak) bestStreak = run;
      } else {
        run = 0;
      }
    }

    // Completion % over last 4 weeks
    let last28Count = 0;
    for (let i = 0; i < 28; i++) {
      if (completedSet.has(addDays(referenceDate, -i))) last28Count++;
    }
    const target28 = Math.max(1, habit.weeklyTarget * 4);
    const completionRate = Math.min(100, Math.round((last28Count / target28) * 100));

    return { currentStreak, bestStreak, completionRate, weekCompletedCount };
  }

  // Daily or Custom days
  const scheduledDaysCheck = (dStr: string) => {
    if (habit.frequency === 'daily') return true;
    const dow = parseDateString(dStr).getDay();
    return habit.customDays.includes(dow);
  };

  let currentStreak = 0;
  let cursor = referenceDate;
  // If today is scheduled and not completed yet, begin streak check from yesterday
  if (!completedSet.has(cursor)) {
    cursor = addDays(cursor, -1);
  }
  for (let i = 0; i < 365; i++) {
    if (scheduledDaysCheck(cursor)) {
      if (completedSet.has(cursor)) {
        currentStreak++;
      } else {
        break;
      }
    }
    cursor = addDays(cursor, -1);
  }

  // Best streak over past 90 days (or from createdAt)
  let bestStreak = currentStreak;
  let running = 0;
  for (let i = 89; i >= 0; i--) {
    const dStr = addDays(referenceDate, -i);
    if (scheduledDaysCheck(dStr)) {
      if (completedSet.has(dStr)) {
        running++;
        if (running > bestStreak) bestStreak = running;
      } else {
        running = 0;
      }
    }
  }

  // Completion percentage over last 30 days (or since createdAt)
  const createdMs = parseDateString(habit.createdAt).getTime();
  const refMs = parseDateString(referenceDate).getTime();
  const daysSinceCreated = Math.max(1, Math.min(30, Math.floor((refMs - createdMs) / 86400000) + 1));
  let scheduled = 0;
  let completed = 0;
  for (let i = 0; i < daysSinceCreated; i++) {
    const dStr = addDays(referenceDate, -i);
    if (scheduledDaysCheck(dStr)) {
      scheduled++;
      if (completedSet.has(dStr)) completed++;
    }
  }
  const completionRate = scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0;

  return { currentStreak, bestStreak, completionRate, weekCompletedCount };
}

export function doesEventOccurOnDate(event: CalendarEvent, dateStr: string): boolean {
  if (dateStr < event.date) return false;
  if (event.recurrence === 'none') return event.date === dateStr;
  if (event.recurrence === 'daily') return true;
  const start = parseDateString(event.date);
  const target = parseDateString(dateStr);
  if (event.recurrence === 'weekly') {
    return start.getDay() === target.getDay();
  }
  if (event.recurrence === 'monthly') {
    return start.getDate() === target.getDate();
  }
  return false;
}

export const ACCENT_COLORS: Record<
  AccentColorKey,
  {
    name: string;
    bg: string;
    softBg: string;
    text: string;
    dot: string;
    ring: string;
    hex: string;
  }
> = {
  blue: {
    name: 'Cobalt',
    bg: 'bg-blue-600',
    softBg: 'bg-blue-50 dark:bg-blue-950/50',
    text: 'text-blue-600 dark:text-blue-400',
    dot: 'bg-blue-600',
    ring: 'ring-blue-600/30',
    hex: '#2563EB',
  },
  emerald: {
    name: 'Emerald',
    bg: 'bg-emerald-600',
    softBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    text: 'text-emerald-600 dark:text-emerald-400',
    dot: 'bg-emerald-600',
    ring: 'ring-emerald-600/30',
    hex: '#059669',
  },
  amber: {
    name: 'Amber',
    bg: 'bg-amber-600',
    softBg: 'bg-amber-50 dark:bg-amber-950/50',
    text: 'text-amber-600 dark:text-amber-400',
    dot: 'bg-amber-500',
    ring: 'ring-amber-600/30',
    hex: '#D97706',
  },
  rose: {
    name: 'Rose',
    bg: 'bg-rose-600',
    softBg: 'bg-rose-50 dark:bg-rose-950/50',
    text: 'text-rose-600 dark:text-rose-400',
    dot: 'bg-rose-600',
    ring: 'ring-rose-600/30',
    hex: '#E11D48',
  },
  indigo: {
    name: 'Indigo',
    bg: 'bg-indigo-600',
    softBg: 'bg-indigo-50 dark:bg-indigo-950/50',
    text: 'text-indigo-600 dark:text-indigo-400',
    dot: 'bg-indigo-600',
    ring: 'ring-indigo-600/30',
    hex: '#4F46E5',
  },
  teal: {
    name: 'Teal',
    bg: 'bg-teal-600',
    softBg: 'bg-teal-50 dark:bg-teal-950/50',
    text: 'text-teal-600 dark:text-teal-400',
    dot: 'bg-teal-600',
    ring: 'ring-teal-600/30',
    hex: '#0D9488',
  },
  orange: {
    name: 'Orange',
    bg: 'bg-orange-600',
    softBg: 'bg-orange-50 dark:bg-orange-950/50',
    text: 'text-orange-600 dark:text-orange-400',
    dot: 'bg-orange-500',
    ring: 'ring-orange-600/30',
    hex: '#EA580C',
  },
  slate: {
    name: 'Slate',
    bg: 'bg-slate-700',
    softBg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    dot: 'bg-slate-600',
    ring: 'ring-slate-600/30',
    hex: '#475569',
  },
};

export const ACTIVITY_CATEGORIES: {
  name: ActivityCategory;
  color: AccentColorKey;
  hex: string;
}[] = [
  { name: 'Work', color: 'blue', hex: '#2563EB' },
  { name: 'Health', color: 'emerald', hex: '#059669' },
  { name: 'Learning', color: 'amber', hex: '#D97706' },
  { name: 'Personal', color: 'indigo', hex: '#4F46E5' },
  { name: 'Creative', color: 'rose', hex: '#E11D48' },
  { name: 'Rest', color: 'teal', hex: '#0D9488' },
];
