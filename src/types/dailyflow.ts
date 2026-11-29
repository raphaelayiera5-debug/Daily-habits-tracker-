export type TabId =
  | 'dashboard'
  | 'habits'
  | 'activities'
  | 'routines'
  | 'calendar'
  | 'reminders'
  | 'alarms'
  | 'settings';

export type HabitFrequency = 'daily' | 'weekly' | 'custom';

export type HabitIconName =
  | 'sun'
  | 'droplet'
  | 'book'
  | 'dumbbell'
  | 'brain'
  | 'moon'
  | 'code'
  | 'heart'
  | 'coffee'
  | 'music'
  | 'leaf'
  | 'flame';

export type AccentColorKey =
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'indigo'
  | 'teal'
  | 'orange'
  | 'slate';

export interface Habit {
  id: string;
  name: string;
  icon: HabitIconName;
  color: AccentColorKey;
  categories: string[];
  frequency: HabitFrequency;
  /** Used when frequency === 'weekly' (times per week, 1..6) */
  weeklyTarget: number;
  /** Used when frequency === 'custom' (0 = Sun .. 6 = Sat) */
  customDays: number[];
  /** ISO date strings YYYY-MM-DD when completed */
  completedDates: string[];
  createdAt: string; // YYYY-MM-DD
}

export type ActivityCategory =
  | 'Work'
  | 'Health'
  | 'Learning'
  | 'Personal'
  | 'Rest'
  | 'Creative';

export interface ActivityLog {
  id: string;
  title: string;
  category: ActivityCategory;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  notes: string;
}

export interface RoutineStep {
  id: string;
  title: string;
  durationSeconds: number;
  notes?: string;
}

export interface Routine {
  id: string;
  name: string;
  description: string;
  color: AccentColorKey;
  preferredTime: string; // HH:mm
  steps: RoutineStep[];
  lastCompletedDate?: string;
}

export type EventRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD (start date)
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  recurrence: EventRecurrence;
  color: AccentColorKey;
  notes: string;
}

export type ReminderTargetType = 'habit' | 'routine' | 'event' | 'custom';

export interface Reminder {
  id: string;
  targetType: ReminderTargetType;
  targetId?: string;
  title: string;
  message: string;
  time: string; // HH:mm
  repeatDays: number[]; // 0..6 (empty = every day / matches event)
  enabled: boolean;
  /** YYYY-MM-DD dates when marked done */
  completedDates: string[];
}

export type AlarmSoundType = 'chime' | 'pulse' | 'bell' | 'gentle' | 'silent';

export interface Alarm {
  id: string;
  time: string; // HH:mm
  label: string;
  repeatDays: number[]; // 0..6 (empty = one-time)
  enabled: boolean;
  sound: AlarmSoundType;
  vibration: boolean;
  snoozeDuration: number; // minutes: 5, 10, 15
}

export interface ActiveReminderNotification {
  id: string;
  reminderId: string;
  title: string;
  message: string;
  time: string;
  targetType: ReminderTargetType;
  targetId?: string;
  triggeredAt: number;
  snoozedUntil?: number;
}

export interface RoutineCompletion {
  id: string;
  routineId: string;
  routineName: string;
  completedAt: string; // ISO string
  date: string; // YYYY-MM-DD
  durationSeconds: number;
  stepsCompleted: number;
  totalSteps: number;
}

export interface MonthlyGoal {
  id: string;
  targetType: 'habit' | 'routine';
  targetId: string;
  targetCount: number;
  month: string; // YYYY-MM
}

export interface JournalEntry {
  date: string; // YYYY-MM-DD
  content: string;
  updatedAt: string; // ISO string
}

export interface DailyFlowState {
  habits: Habit[];
  activities: ActivityLog[];
  routines: Routine[];
  routineCompletions: RoutineCompletion[];
  monthlyGoals: MonthlyGoal[];
  journalEntries: JournalEntry[];
  events: CalendarEvent[];
  reminders: Reminder[];
  alarms: Alarm[];
  theme: 'light' | 'dark';
  soundEnabled: boolean;
}
