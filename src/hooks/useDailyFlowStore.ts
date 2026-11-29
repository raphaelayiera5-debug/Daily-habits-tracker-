import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveReminderNotification,
  ActivityLog,
  Alarm,
  CalendarEvent,
  DailyFlowState,
  Habit,
  JournalEntry,
  MonthlyGoal,
  Reminder,
  Routine,
  RoutineCompletion,
} from '../types/dailyflow';
import { getTodayString } from '../utils/dateUtils';
import { createInitialSeedState } from '../utils/seedData';
import {
  initAudioUnlock,
  playHabitChime,
  playReminderChime,
  setSoundEnabled,
  startAlarmLoop,
  stopAlarmLoop,
} from '../utils/soundEngine';

const STORAGE_KEY = 'dailyflow_state_v1';

function loadState(): DailyFlowState {
  if (typeof window === 'undefined') return createInitialSeedState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSeedState();
    const parsed = JSON.parse(raw) as Partial<DailyFlowState>;
    const fallback = createInitialSeedState();
    const normalizedHabits = Array.isArray(parsed.habits)
      ? parsed.habits.map((h) => {
          const seedMatch = fallback.habits.find((sh) => sh.id === h.id);
          return {
            ...h,
            categories: Array.isArray(h.categories)
              ? h.categories
              : seedMatch?.categories ?? [],
          };
        })
      : fallback.habits;

    return {
      habits: normalizedHabits,
      activities: Array.isArray(parsed.activities) ? parsed.activities : fallback.activities,
      routines: Array.isArray(parsed.routines) ? parsed.routines : fallback.routines,
      routineCompletions: Array.isArray(parsed.routineCompletions)
        ? parsed.routineCompletions
        : fallback.routineCompletions,
      monthlyGoals: Array.isArray(parsed.monthlyGoals)
        ? parsed.monthlyGoals
        : fallback.monthlyGoals,
      journalEntries: Array.isArray(parsed.journalEntries)
        ? parsed.journalEntries
        : fallback.journalEntries,
      events: Array.isArray(parsed.events) ? parsed.events : fallback.events,
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : fallback.reminders,
      alarms: Array.isArray(parsed.alarms) ? parsed.alarms : fallback.alarms,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      soundEnabled: parsed.soundEnabled !== false,
    };
  } catch {
    return createInitialSeedState();
  }
}

export function useDailyFlowStore() {
  const [state, setState] = useState<DailyFlowState>(loadState);
  const [ringingAlarm, setRingingAlarm] = useState<Alarm | null>(null);
  const [activeNotifications, setActiveNotifications] = useState<ActiveReminderNotification[]>([]);
  const [snoozedAlarms, setSnoozedAlarms] = useState<{ alarm: Alarm; triggerAt: number }[]>([]);
  const [snoozedReminders, setSnoozedReminders] = useState<{ reminder: Reminder; triggerAt: number }[]>([]);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const lastCheckedMinuteRef = useRef<string>('');

  // Persist state to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  // Unlock Web Audio context on first gesture & sync sound setting
  useEffect(() => {
    initAudioUnlock();
  }, []);

  useEffect(() => {
    setSoundEnabled(state.soundEnabled);
  }, [state.soundEnabled]);

  const sendBrowserNotification = useCallback((title: string, body: string) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body,
          tag: `dailyflow-${Date.now()}`,
        });
      } catch {
        // Ignore browser notification errors in restricted contexts
      }
    }
  }, []);

  const requestBrowserNotifications = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return 'unsupported' as const;
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
      return result;
    } catch {
      return Notification.permission;
    }
  }, []);

  const triggerAlarmNow = useCallback(
    (alarm: Alarm) => {
      setRingingAlarm(alarm);
      startAlarmLoop(alarm.sound, alarm.vibration);
      sendBrowserNotification(`Alarm: ${alarm.label || 'DailyFlow Alarm'}`, `Scheduled for ${alarm.time}`);
    },
    [sendBrowserNotification]
  );

  const dismissRingingAlarm = useCallback(() => {
    stopAlarmLoop();
    setRingingAlarm((current) => {
      if (current && current.repeatDays.length === 0) {
        // Turn off one-time alarm once dismissed
        setState((prev) => ({
          ...prev,
          alarms: prev.alarms.map((a) => (a.id === current.id ? { ...a, enabled: false } : a)),
        }));
      }
      return null;
    });
  }, []);

  const snoozeRingingAlarm = useCallback(() => {
    stopAlarmLoop();
    setRingingAlarm((current) => {
      if (!current) return null;
      const delayMs = current.snoozeDuration * 60 * 1000;
      setSnoozedAlarms((prev) => [
        ...prev,
        { alarm: current, triggerAt: Date.now() + delayMs },
      ]);
      return null;
    });
  }, []);

  const triggerReminderNow = useCallback(
    (reminder: Reminder) => {
      const notif: ActiveReminderNotification = {
        id: `notif-${reminder.id}-${Date.now()}`,
        reminderId: reminder.id,
        title: reminder.title,
        message: reminder.message,
        time: reminder.time,
        targetType: reminder.targetType,
        targetId: reminder.targetId,
        triggeredAt: Date.now(),
      };
      setActiveNotifications((prev) => {
        if (prev.some((n) => n.reminderId === reminder.id)) return prev;
        return [notif, ...prev];
      });
      playReminderChime();
      sendBrowserNotification(`Reminder: ${reminder.title}`, reminder.message || `Scheduled for ${reminder.time}`);
    },
    [sendBrowserNotification]
  );

  // Live clock scheduler (checks every 2 seconds for alarms, reminders, and snoozed items)
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const nowMs = now.getTime();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;
      const todayStr = getTodayString();
      const dow = now.getDay();
      const minuteKey = `${todayStr}_${currentHHMM}`;

      // Check snoozed alarms
      setSnoozedAlarms((prev) => {
        const due = prev.filter((item) => item.triggerAt <= nowMs);
        if (due.length === 0) return prev;
        due.forEach((item) => triggerAlarmNow(item.alarm));
        return prev.filter((item) => item.triggerAt > nowMs);
      });

      // Check snoozed reminders
      setSnoozedReminders((prev) => {
        const due = prev.filter((item) => item.triggerAt <= nowMs);
        if (due.length === 0) return prev;
        due.forEach((item) => triggerReminderNow(item.reminder));
        return prev.filter((item) => item.triggerAt > nowMs);
      });

      // Check scheduled alarms & reminders once per minute
      if (lastCheckedMinuteRef.current !== minuteKey) {
        lastCheckedMinuteRef.current = minuteKey;

        // Check alarms
        state.alarms.forEach((alarm) => {
          if (!alarm.enabled) return;
          if (alarm.time !== currentHHMM) return;
          const matchesDay = alarm.repeatDays.length === 0 || alarm.repeatDays.includes(dow);
          if (matchesDay) {
            triggerAlarmNow(alarm);
          }
        });

        // Check reminders
        state.reminders.forEach((reminder) => {
          if (!reminder.enabled) return;
          if (reminder.time !== currentHHMM) return;
          if (reminder.completedDates.includes(todayStr)) return;
          const matchesDay = reminder.repeatDays.length === 0 || reminder.repeatDays.includes(dow);
          if (matchesDay) {
            triggerReminderNow(reminder);
          }
        });
      }
    };

    const interval = window.setInterval(tick, 2000);
    return () => window.clearInterval(interval);
  }, [state.alarms, state.reminders, triggerAlarmNow, triggerReminderNow]);

  // Theme toggle
  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  }, []);

  // Sound toggle
  const toggleSound = useCallback(() => {
    setState((prev) => {
      const next = !prev.soundEnabled;
      setSoundEnabled(next);
      if (next) {
        playHabitChime(true);
      }
      return {
        ...prev,
        soundEnabled: next,
      };
    });
  }, []);

  // HABITS CRUD
  const addHabit = useCallback((habit: Omit<Habit, 'id' | 'completedDates' | 'createdAt'>) => {
    const newHabit: Habit = {
      ...habit,
      id: `hab-${Date.now()}`,
      completedDates: [],
      createdAt: getTodayString(),
    };
    setState((prev) => ({ ...prev, habits: [...prev.habits, newHabit] }));
  }, []);

  const updateHabit = useCallback((id: string, patch: Partial<Habit>) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));
  }, []);

  const deleteHabit = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id),
      reminders: prev.reminders.filter((r) => !(r.targetType === 'habit' && r.targetId === id)),
      monthlyGoals: prev.monthlyGoals.filter((g) => !(g.targetType === 'habit' && g.targetId === id)),
    }));
  }, []);

  const toggleHabitCompletion = useCallback((id: string, dateStr: string) => {
    const targetHabit = state.habits.find((h) => h.id === id);
    const willComplete = targetHabit ? !targetHabit.completedDates.includes(dateStr) : false;
    if (willComplete) {
      playHabitChime();
    }
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== id) return h;
        const exists = h.completedDates.includes(dateStr);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== dateStr)
            : [...h.completedDates, dateStr],
        };
      }),
    }));
  }, [state.habits]);

  // ACTIVITIES CRUD
  const addActivity = useCallback((activity: Omit<ActivityLog, 'id'>) => {
    const newActivity: ActivityLog = {
      ...activity,
      id: `act-${Date.now()}`,
    };
    setState((prev) => ({ ...prev, activities: [newActivity, ...prev.activities] }));
  }, []);

  const updateActivity = useCallback((id: string, patch: Partial<ActivityLog>) => {
    setState((prev) => ({
      ...prev,
      activities: prev.activities.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  }, []);

  const deleteActivity = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      activities: prev.activities.filter((a) => a.id !== id),
    }));
  }, []);

  // ROUTINES CRUD
  const addRoutine = useCallback((routine: Omit<Routine, 'id'>) => {
    const newRoutine: Routine = {
      ...routine,
      id: `rtn-${Date.now()}`,
    };
    setState((prev) => ({ ...prev, routines: [...prev.routines, newRoutine] }));
  }, []);

  const updateRoutine = useCallback((id: string, patch: Partial<Routine>) => {
    setState((prev) => ({
      ...prev,
      routines: prev.routines.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  }, []);

  const deleteRoutine = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      routines: prev.routines.filter((r) => r.id !== id),
      reminders: prev.reminders.filter((rem) => !(rem.targetType === 'routine' && rem.targetId === id)),
      monthlyGoals: prev.monthlyGoals.filter((g) => !(g.targetType === 'routine' && g.targetId === id)),
    }));
  }, []);

  const recordRoutineCompletion = useCallback((completion: Omit<RoutineCompletion, 'id'>) => {
    const newCompletion: RoutineCompletion = {
      ...completion,
      id: `rc-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      routineCompletions: [newCompletion, ...prev.routineCompletions],
      routines: prev.routines.map((r) =>
        r.id === completion.routineId ? { ...r, lastCompletedDate: completion.date } : r
      ),
    }));
  }, []);

  // EVENTS CRUD
  const addEvent = useCallback((event: Omit<CalendarEvent, 'id'>) => {
    const newEvent: CalendarEvent = {
      ...event,
      id: `evt-${Date.now()}`,
    };
    setState((prev) => ({ ...prev, events: [...prev.events, newEvent] }));
  }, []);

  const updateEvent = useCallback((id: string, patch: Partial<CalendarEvent>) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  }, []);

  const deleteEvent = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== id),
      reminders: prev.reminders.filter((rem) => !(rem.targetType === 'event' && rem.targetId === id)),
    }));
  }, []);

  // REMINDERS CRUD & ACTIONS
  const addReminder = useCallback((reminder: Omit<Reminder, 'id' | 'completedDates'>) => {
    const newReminder: Reminder = {
      ...reminder,
      id: `rem-${Date.now()}`,
      completedDates: [],
    };
    setState((prev) => ({ ...prev, reminders: [...prev.reminders, newReminder] }));
  }, []);

  const updateReminder = useCallback((id: string, patch: Partial<Reminder>) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  }, []);

  const deleteReminder = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }));
    setActiveNotifications((prev) => prev.filter((n) => n.reminderId !== id));
  }, []);

  const markReminderDone = useCallback((reminderId: string) => {
    const todayStr = getTodayString();
    setState((prev) => {
      const targetReminder = prev.reminders.find((r) => r.id === reminderId);
      let updatedHabits = prev.habits;
      if (targetReminder?.targetType === 'habit' && targetReminder.targetId) {
        updatedHabits = prev.habits.map((h) => {
          if (h.id !== targetReminder.targetId) return h;
          if (h.completedDates.includes(todayStr)) return h;
          return { ...h, completedDates: [...h.completedDates, todayStr] };
        });
      }
      return {
        ...prev,
        habits: updatedHabits,
        reminders: prev.reminders.map((r) =>
          r.id === reminderId && !r.completedDates.includes(todayStr)
            ? { ...r, completedDates: [...r.completedDates, todayStr] }
            : r
        ),
      };
    });
    setActiveNotifications((prev) => prev.filter((n) => n.reminderId !== reminderId));
  }, []);

  const snoozeReminder = useCallback((reminderId: string, minutes: number) => {
    setActiveNotifications((prev) => prev.filter((n) => n.reminderId !== reminderId));
    const reminder = state.reminders.find((r) => r.id === reminderId);
    if (!reminder) return;
    setSnoozedReminders((prev) => [
      ...prev,
      { reminder, triggerAt: Date.now() + minutes * 60 * 1000 },
    ]);
  }, [state.reminders]);

  const dismissNotification = useCallback((notifId: string) => {
    setActiveNotifications((prev) => prev.filter((n) => n.id !== notifId));
  }, []);

  // ALARMS CRUD
  const addAlarm = useCallback((alarm: Omit<Alarm, 'id'>) => {
    const newAlarm: Alarm = {
      ...alarm,
      id: `alm-${Date.now()}`,
    };
    setState((prev) => ({ ...prev, alarms: [...prev.alarms, newAlarm] }));
  }, []);

  const updateAlarm = useCallback((id: string, patch: Partial<Alarm>) => {
    setState((prev) => ({
      ...prev,
      alarms: prev.alarms.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  }, []);

  const deleteAlarm = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      alarms: prev.alarms.filter((a) => a.id !== id),
    }));
  }, []);

  const toggleAlarm = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      alarms: prev.alarms.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)),
    }));
  }, []);

  // MONTHLY GOALS CRUD
  const addMonthlyGoal = useCallback((goal: Omit<MonthlyGoal, 'id'>) => {
    setState((prev) => {
      // If a goal already exists for the same target & month, update it instead of duplicating
      const existing = prev.monthlyGoals.find(
        (g) =>
          g.targetType === goal.targetType &&
          g.targetId === goal.targetId &&
          g.month === goal.month
      );
      if (existing) {
        return {
          ...prev,
          monthlyGoals: prev.monthlyGoals.map((g) =>
            g.id === existing.id ? { ...g, targetCount: goal.targetCount } : g
          ),
        };
      }
      const newGoal: MonthlyGoal = {
        ...goal,
        id: `mg-${Date.now()}`,
      };
      return { ...prev, monthlyGoals: [...prev.monthlyGoals, newGoal] };
    });
  }, []);

  const updateMonthlyGoal = useCallback((id: string, patch: Partial<MonthlyGoal>) => {
    setState((prev) => ({
      ...prev,
      monthlyGoals: prev.monthlyGoals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }));
  }, []);

  const deleteMonthlyGoal = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      monthlyGoals: prev.monthlyGoals.filter((g) => g.id !== id),
    }));
  }, []);

  // DAILY JOURNAL / NOTES CRUD
  const upsertJournalEntry = useCallback((date: string, content: string) => {
    const trimmed = content.trim();
    setState((prev) => {
      const existingIndex = prev.journalEntries.findIndex((j) => j.date === date);
      if (!trimmed) {
        if (existingIndex === -1) return prev;
        return {
          ...prev,
          journalEntries: prev.journalEntries.filter((j) => j.date !== date),
        };
      }
      const nextEntry: JournalEntry = {
        date,
        content,
        updatedAt: new Date().toISOString(),
      };
      if (existingIndex >= 0) {
        const updated = [...prev.journalEntries];
        updated[existingIndex] = nextEntry;
        return { ...prev, journalEntries: updated };
      }
      return {
        ...prev,
        journalEntries: [nextEntry, ...prev.journalEntries],
      };
    });
  }, []);

  const deleteJournalEntry = useCallback((date: string) => {
    setState((prev) => ({
      ...prev,
      journalEntries: prev.journalEntries.filter((j) => j.date !== date),
    }));
  }, []);

  return {
    state,
    toggleTheme,
    toggleSound,
    // Habits
    addHabit,
    updateHabit,
    deleteHabit,
    toggleHabitCompletion,
    // Activities
    addActivity,
    updateActivity,
    deleteActivity,
    // Routines
    addRoutine,
    updateRoutine,
    deleteRoutine,
    recordRoutineCompletion,
    // Monthly Goals
    addMonthlyGoal,
    updateMonthlyGoal,
    deleteMonthlyGoal,
    // Journal Entries
    upsertJournalEntry,
    deleteJournalEntry,
    // Events
    addEvent,
    updateEvent,
    deleteEvent,
    // Reminders
    addReminder,
    updateReminder,
    deleteReminder,
    markReminderDone,
    snoozeReminder,
    triggerReminderNow,
    activeNotifications,
    dismissNotification,
    notificationPermission,
    requestBrowserNotifications,
    // Alarms
    addAlarm,
    updateAlarm,
    deleteAlarm,
    toggleAlarm,
    ringingAlarm,
    triggerAlarmNow,
    dismissRingingAlarm,
    snoozeRingingAlarm,
    snoozedAlarms,
  };
}
