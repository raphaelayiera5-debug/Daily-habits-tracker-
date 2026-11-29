import { ActivityLog, Habit } from '../types/dailyflow';
import {
  DAY_NAMES_SHORT,
  getActivityDurationMinutes,
  getHabitStats,
  getTodayString,
} from './dateUtils';

function escapeCsvField(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvContent(headers: string[], rows: (string | number)[][]): string {
  const headerLine = headers.map(escapeCsvField).join(',');
  const rowLines = rows.map((row) => row.map(escapeCsvField).join(','));
  return [headerLine, ...rowLines].join('\r\n');
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatHabitFrequencyText(habit: Habit): string {
  if (habit.frequency === 'daily') return 'Daily';
  if (habit.frequency === 'weekly') return `${habit.weeklyTarget}x / week`;
  return habit.customDays.map((d) => DAY_NAMES_SHORT[d]).join(' ');
}

export function filterByDateRange(dateStr: string, startDate?: string, endDate?: string): boolean {
  if (startDate && dateStr < startDate) return false;
  if (endDate && dateStr > endDate) return false;
  return true;
}

export function generateHabitLogsCsv(
  habits: Habit[],
  startDate?: string,
  endDate?: string
): { csv: string; rowCount: number } {
  const headers = [
    'Date',
    'Habit Name',
    'Categories',
    'Frequency',
    'Status',
    'Current Streak',
    'Best Streak',
    '30-Day Completion Rate (%)',
  ];

  const today = getTodayString();
  const entries: { date: string; row: (string | number)[] }[] = [];

  habits.forEach((habit) => {
    const stats = getHabitStats(habit, today);
    const freqText = formatHabitFrequencyText(habit);
    const catText = (habit.categories || []).join('; ');
    habit.completedDates.forEach((dStr) => {
      if (!filterByDateRange(dStr, startDate, endDate)) return;
      entries.push({
        date: dStr,
        row: [
          dStr,
          habit.name,
          catText,
          freqText,
          'Completed',
          stats.currentStreak,
          stats.bestStreak,
          stats.completionRate,
        ],
      });
    });
  });

  entries.sort((a, b) => b.date.localeCompare(a.date));
  return {
    csv: buildCsvContent(
      headers,
      entries.map((e) => e.row)
    ),
    rowCount: entries.length,
  };
}

export function generateActivityLogsCsv(
  activities: ActivityLog[],
  startDate?: string,
  endDate?: string
): { csv: string; rowCount: number } {
  const headers = [
    'Date',
    'Title',
    'Category',
    'Start Time',
    'End Time',
    'Duration (Minutes)',
    'Notes',
  ];

  const filtered = activities
    .filter((a) => filterByDateRange(a.date, startDate, endDate))
    .sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime));

  const rows = filtered.map((a) => [
    a.date,
    a.title,
    a.category,
    a.startTime,
    a.endTime,
    getActivityDurationMinutes(a.startTime, a.endTime),
    a.notes || '',
  ]);

  return {
    csv: buildCsvContent(headers, rows),
    rowCount: rows.length,
  };
}

export function generateCombinedDailyLogsCsv(
  habits: Habit[],
  activities: ActivityLog[],
  startDate?: string,
  endDate?: string
): { csv: string; rowCount: number } {
  const headers = [
    'Date',
    'Record Type',
    'Title',
    'Category or Frequency',
    'Start Time',
    'End Time',
    'Duration (Minutes)',
    'Status or Notes',
  ];

  const combined: { sortKey: string; row: (string | number)[] }[] = [];

  habits.forEach((habit) => {
    const freqText = formatHabitFrequencyText(habit);
    const catText = (habit.categories || []).join('; ');
    const catOrFreq = catText ? `${catText} (${freqText})` : freqText;
    habit.completedDates.forEach((dStr) => {
      if (!filterByDateRange(dStr, startDate, endDate)) return;
      combined.push({
        sortKey: `${dStr}_0_${habit.name}`,
        row: [dStr, 'Habit', habit.name, catOrFreq, '', '', '', 'Completed'],
      });
    });
  });

  activities.forEach((act) => {
    if (!filterByDateRange(act.date, startDate, endDate)) return;
    combined.push({
      sortKey: `${act.date}_1_${act.startTime}`,
      row: [
        act.date,
        'Activity',
        act.title,
        act.category,
        act.startTime,
        act.endTime,
        getActivityDurationMinutes(act.startTime, act.endTime),
        act.notes || '',
      ],
    });
  });

  combined.sort((a, b) => b.sortKey.localeCompare(a.sortKey));

  return {
    csv: buildCsvContent(
      headers,
      combined.map((c) => c.row)
    ),
    rowCount: combined.length,
  };
}
