import {
  AlarmClock,
  Pencil,
  Play,
  Plus,
  Trash2,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import { Alarm, AlarmSoundType } from '../types/dailyflow';
import {
  DAY_NAMES_SHORT,
  formatRepeatDays,
  formatTimeDisplay,
} from '../utils/dateUtils';
import { playAlarmSoundOnce } from '../utils/soundEngine';
import { BottomSheetModal } from './BottomSheetModal';

interface AlarmsViewProps {
  alarms: Alarm[];
  onAddAlarm: (alarm: Omit<Alarm, 'id'>) => void;
  onUpdateAlarm: (id: string, patch: Partial<Alarm>) => void;
  onDeleteAlarm: (id: string) => void;
  onToggleAlarm: (id: string) => void;
  onTestAlarm: (alarm: Alarm) => void;
}

const SOUND_OPTIONS: { value: AlarmSoundType; label: string }[] = [
  { value: 'chime', label: 'Chime' },
  { value: 'bell', label: 'Classic Bell' },
  { value: 'gentle', label: 'Gentle Rise' },
  { value: 'pulse', label: 'Pulse' },
  { value: 'silent', label: 'Silent' },
];

export function AlarmsView({
  alarms,
  onAddAlarm,
  onUpdateAlarm,
  onDeleteAlarm,
  onToggleAlarm,
  onTestAlarm,
}: AlarmsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAlarm, setEditingAlarm] = useState<Alarm | null>(null);

  const [time, setTime] = useState('07:00');
  const [label, setLabel] = useState('');
  const [repeatDays, setRepeatDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [sound, setSound] = useState<AlarmSoundType>('chime');
  const [vibration, setVibration] = useState(true);
  const [snoozeDuration, setSnoozeDuration] = useState(10);

  const openCreateModal = () => {
    setEditingAlarm(null);
    setTime('07:00');
    setLabel('');
    setRepeatDays([1, 2, 3, 4, 5]);
    setSound('chime');
    setVibration(true);
    setSnoozeDuration(10);
    setModalOpen(true);
  };

  const openEditModal = (alarm: Alarm) => {
    setEditingAlarm(alarm);
    setTime(alarm.time);
    setLabel(alarm.label);
    setRepeatDays(alarm.repeatDays);
    setSound(alarm.sound);
    setVibration(alarm.vibration);
    setSnoozeDuration(alarm.snoozeDuration);
    setModalOpen(true);
  };

  const toggleRepeatDay = (idx: number) => {
    setRepeatDays((prev) =>
      prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx].sort()
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      time,
      label: label.trim() || 'Alarm',
      repeatDays,
      enabled: editingAlarm ? editingAlarm.enabled : true,
      sound,
      vibration,
      snoozeDuration,
    };
    if (editingAlarm) {
      onUpdateAlarm(editingAlarm.id, payload);
    } else {
      onAddAlarm(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Alarms
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Full-screen alerts with custom sound tones, vibration, and snooze intervals.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Alarm</span>
        </button>
      </div>

      {/* Alarms Grid */}
      {alarms.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <AlarmClock className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            No alarms set
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create an alarm for wake-up, routine transitions, or focus cutoffs.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {alarms.map((alarm) => (
            <div
              key={alarm.id}
              className={`bg-white dark:bg-slate-900 border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-opacity ${
                alarm.enabled
                  ? 'border-slate-200 dark:border-slate-800'
                  : 'border-slate-200/60 dark:border-slate-800/60 opacity-65'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono tabular-nums text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    {formatTimeDisplay(alarm.time)}
                  </div>
                  <p className="font-display font-semibold text-base text-slate-800 dark:text-slate-200 mt-1">
                    {alarm.label}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                    <span>{formatRepeatDays(alarm.repeatDays)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 capitalize">
                      {alarm.sound === 'silent' ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      {alarm.sound}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Vibrate className="w-3.5 h-3.5" />
                      {alarm.vibration ? 'Vibrate' : 'No vibrate'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Snooze {alarm.snoozeDuration}m</span>
                  </div>
                </div>

                {/* On/Off Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={alarm.enabled}
                  aria-label={`Toggle alarm ${alarm.label}`}
                  onClick={() => onToggleAlarm(alarm.id)}
                  className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                    alarm.enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                      alarm.enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onTestAlarm(alarm)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Test Ring
                </button>

                <button
                  type="button"
                  onClick={() => openEditModal(alarm)}
                  className="min-h-[40px] px-3.5 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Alarm Modal */}
      <BottomSheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingAlarm ? 'Edit Alarm' : 'New Alarm'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="alm-time"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Alarm Time
              </label>
              <input
                id="alm-time"
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-lg font-mono font-bold text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="alm-label"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Label
              </label>
              <input
                id="alm-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g., Morning Wake Up"
                className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Repeat days */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Repeat Days (leave empty for one-time)
            </span>
            <div className="grid grid-cols-7 gap-1.5">
              {DAY_NAMES_SHORT.map((dLabel, idx) => {
                const active = repeatDays.includes(idx);
                return (
                  <button
                    key={dLabel}
                    type="button"
                    onClick={() => toggleRepeatDay(idx)}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {dLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sound tone */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Alarm Sound
              </span>
              <button
                type="button"
                onClick={() => playAlarmSoundOnce(sound, true)}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Preview Tone
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {SOUND_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setSound(opt.value);
                    playAlarmSoundOnce(opt.value, true);
                  }}
                  className={`min-h-[40px] px-2 rounded-xl text-xs font-semibold border transition-colors ${
                    sound === opt.value
                      ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Vibration & Snooze */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Vibration
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={vibration}
                onClick={() => setVibration((v) => !v)}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                  vibration ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                    vibration ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Snooze
              </span>
              <div className="flex items-center gap-1">
                {[5, 10, 15].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setSnoozeDuration(mins)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold ${
                      snoozeDuration === mins
                        ? 'bg-blue-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors"
            >
              {editingAlarm ? 'Save Alarm' : 'Create Alarm'}
            </button>
            {editingAlarm && (
              <button
                type="button"
                onClick={() => {
                  onDeleteAlarm(editingAlarm.id);
                  setModalOpen(false);
                }}
                className="w-full min-h-[44px] rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete Alarm
              </button>
            )}
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
