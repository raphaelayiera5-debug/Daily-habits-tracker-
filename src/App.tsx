/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AlarmClock,
  Bell,
  Calendar,
  CheckSquare,
  Clock,
  LayoutDashboard,
  ListChecks,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { useState } from 'react';
import { ActivityLogView } from './components/ActivityLogView';
import { AlarmRingingOverlay } from './components/AlarmRingingOverlay';
import { AlarmsView } from './components/AlarmsView';
import { CalendarView } from './components/CalendarView';
import { DashboardView } from './components/DashboardView';
import { HabitsView } from './components/HabitsView';
import { ReminderToastStack } from './components/ReminderToastStack';
import { RemindersView } from './components/RemindersView';
import { RoutinesView } from './components/RoutinesView';
import { SettingsView } from './components/SettingsView';
import { useDailyFlowStore } from './hooks/useDailyFlowStore';
import { TabId } from './types/dailyflow';

const DESKTOP_NAV_ITEMS: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Today', icon: LayoutDashboard },
  { id: 'habits', label: 'Habits', icon: CheckSquare },
  { id: 'activities', label: 'Timeline', icon: Clock },
  { id: 'routines', label: 'Routines', icon: ListChecks },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'alarms', label: 'Alarms', icon: AlarmClock },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const MOBILE_BOTTOM_TABS: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Today', icon: LayoutDashboard },
  { id: 'habits', label: 'Habits', icon: CheckSquare },
  { id: 'activities', label: 'Timeline', icon: Clock },
  { id: 'routines', label: 'Routines', icon: ListChecks },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [pendingRoutineId, setPendingRoutineId] = useState<string | null>(null);
  const store = useDailyFlowStore();
  const { state } = store;

  const handleStartRoutineFromDashboard = (routineId: string) => {
    setPendingRoutineId(routineId);
    setActiveTab('routines');
  };

  const activeAlarmsCount = state.alarms.filter((a) => a.enabled).length;
  const activeRemindersCount = state.reminders.filter((r) => r.enabled).length;

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B0E14] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 px-4 py-6 justify-between">
        <div className="space-y-6">
          <div className="px-3">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
            >
              DailyFlow
            </button>
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'reminders' && activeRemindersCount > 0 && (
                    <span className="font-mono tabular-nums text-xs text-slate-400 dark:text-slate-500">
                      {activeRemindersCount}
                    </span>
                  )}
                  {item.id === 'alarms' && activeAlarmsCount > 0 && (
                    <span className="font-mono tabular-nums text-xs text-slate-400 dark:text-slate-500">
                      {activeAlarmsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={store.toggleTheme}
            className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            {state.theme === 'dark' ? (
              <Sun className="w-4 h-4 shrink-0" />
            ) : (
              <Moon className="w-4 h-4 shrink-0" />
            )}
            <span>{state.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Non-Sticky Compact Top Bar (keeps mobile sticky <= 15%) */}
      <header className="lg:hidden flex items-center justify-between h-14 px-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          DailyFlow
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('reminders')}
            aria-label="Reminders"
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors ${
              activeTab === 'reminders'
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Bell className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('alarms')}
            aria-label="Alarms"
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors ${
              activeTab === 'alarms'
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <AlarmClock className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            aria-label="Settings"
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors ${
              activeTab === 'settings'
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Settings className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={store.toggleTheme}
            aria-label="Toggle color theme"
            className="min-h-[44px] min-w-[44px] -mr-1.5 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {state.theme === 'dark' ? (
              <Sun className="w-5 h-5" />
            ) : (
              <Moon className="w-5 h-5" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-24 lg:pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
          {activeTab === 'dashboard' && (
            <DashboardView
              habits={state.habits}
              activities={state.activities}
              routines={state.routines}
              routineCompletions={state.routineCompletions}
              monthlyGoals={state.monthlyGoals}
              journalEntries={state.journalEntries}
              events={state.events}
              reminders={state.reminders}
              alarms={state.alarms}
              onNavigate={setActiveTab}
              onStartRoutine={handleStartRoutineFromDashboard}
              onToggleHabit={store.toggleHabitCompletion}
              onMarkReminderDone={store.markReminderDone}
              onAddMonthlyGoal={store.addMonthlyGoal}
              onUpdateMonthlyGoal={store.updateMonthlyGoal}
              onDeleteMonthlyGoal={store.deleteMonthlyGoal}
              onUpsertJournalEntry={store.upsertJournalEntry}
              onDeleteJournalEntry={store.deleteJournalEntry}
            />
          )}

          {activeTab === 'habits' && (
            <HabitsView
              habits={state.habits}
              onToggleCompletion={store.toggleHabitCompletion}
              onAddHabit={store.addHabit}
              onUpdateHabit={store.updateHabit}
              onDeleteHabit={store.deleteHabit}
            />
          )}

          {activeTab === 'activities' && (
            <ActivityLogView
              activities={state.activities}
              onAddActivity={store.addActivity}
              onUpdateActivity={store.updateActivity}
              onDeleteActivity={store.deleteActivity}
            />
          )}

          {activeTab === 'routines' && (
            <RoutinesView
              routines={state.routines}
              autoStartRoutineId={pendingRoutineId}
              onClearAutoStart={() => setPendingRoutineId(null)}
              onAddRoutine={store.addRoutine}
              onUpdateRoutine={store.updateRoutine}
              onDeleteRoutine={store.deleteRoutine}
              onLogRoutineActivity={store.addActivity}
              onRecordCompletion={store.recordRoutineCompletion}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              habits={state.habits}
              activities={state.activities}
              events={state.events}
              onToggleHabitCompletion={store.toggleHabitCompletion}
              onAddEvent={store.addEvent}
              onUpdateEvent={store.updateEvent}
              onDeleteEvent={store.deleteEvent}
              onAddActivity={store.addActivity}
            />
          )}

          {activeTab === 'reminders' && (
            <RemindersView
              reminders={state.reminders}
              habits={state.habits}
              routines={state.routines}
              events={state.events}
              notificationPermission={store.notificationPermission}
              onRequestPermission={store.requestBrowserNotifications}
              onAddReminder={store.addReminder}
              onUpdateReminder={store.updateReminder}
              onDeleteReminder={store.deleteReminder}
              onMarkDone={store.markReminderDone}
              onSnooze={store.snoozeReminder}
              onTestReminder={store.triggerReminderNow}
            />
          )}

          {activeTab === 'alarms' && (
            <AlarmsView
              alarms={state.alarms}
              onAddAlarm={store.addAlarm}
              onUpdateAlarm={store.updateAlarm}
              onDeleteAlarm={store.deleteAlarm}
              onToggleAlarm={store.toggleAlarm}
              onTestAlarm={store.triggerAlarmNow}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              state={state}
              notificationPermission={store.notificationPermission}
              onToggleTheme={store.toggleTheme}
              onToggleSound={store.toggleSound}
              onRequestBrowserNotifications={store.requestBrowserNotifications}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Thumb Navigation Bar (5 tabs) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        aria-label="Mobile bottom navigation"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {MOBILE_BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-full min-w-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium tracking-tight leading-none whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* In-App Reminder Notification Toast Stack */}
      <ReminderToastStack
        notifications={store.activeNotifications}
        onMarkDone={store.markReminderDone}
        onSnooze={store.snoozeReminder}
        onDismiss={store.dismissNotification}
      />

      {/* Full-Screen Alarm Ringing Overlay */}
      <AlarmRingingOverlay
        alarm={store.ringingAlarm}
        onDismiss={store.dismissRingingAlarm}
        onSnooze={store.snoozeRingingAlarm}
      />
    </div>
  );
}
