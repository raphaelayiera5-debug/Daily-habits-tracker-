import { AlarmClock, BellOff, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Alarm } from '../types/dailyflow';
import { formatTimeDisplay } from '../utils/dateUtils';

interface AlarmRingingOverlayProps {
  alarm: Alarm | null;
  onDismiss: () => void;
  onSnooze: () => void;
}

export function AlarmRingingOverlay({
  alarm,
  onDismiss,
  onSnooze,
}: AlarmRingingOverlayProps) {
  const [nowTime, setNowTime] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  useEffect(() => {
    if (!alarm) return;
    const id = window.setInterval(() => {
      const d = new Date();
      setNowTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    }, 1000);
    return () => window.clearInterval(id);
  }, [alarm]);

  if (!alarm) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950 text-white flex flex-col items-center justify-between px-6 py-12 sm:py-16"
      role="alertdialog"
      aria-modal="true"
      aria-label={`Alarm ringing: ${alarm.label}`}
    >
      <div className="flex flex-col items-center gap-2 text-center mt-4">
        <div className="w-16 h-16 rounded-2xl bg-rose-600/20 border border-rose-500/40 flex items-center justify-center text-rose-400 mb-3 animate-bounce">
          <AlarmClock className="w-8 h-8" />
        </div>
        <p className="text-sm font-medium text-slate-400 tracking-wide">Alarm Ringing</p>
        <div className="font-mono text-6xl sm:text-7xl font-bold tracking-tight tabular-nums mt-1">
          {formatTimeDisplay(nowTime)}
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-4 max-w-md">
          {alarm.label || 'DailyFlow Alarm'}
        </h2>
        <div className="flex items-center gap-3 text-xs text-slate-400 mt-2">
          <span className="inline-flex items-center gap-1.5">
            {alarm.sound === 'silent' ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            Sound: {alarm.sound}
          </span>
          <span aria-hidden="true">·</span>
          <span>Vibration: {alarm.vibration ? 'On' : 'Off'}</span>
        </div>
      </div>

      <div className="w-full max-w-sm flex flex-col gap-3 mb-4">
        <button
          type="button"
          onClick={onSnooze}
          className="w-full min-h-[56px] rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-[0.98] border border-slate-700 text-white font-semibold text-base transition-all"
        >
          Snooze for {alarm.snoozeDuration} min
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="w-full min-h-[56px] rounded-2xl bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white font-semibold text-base flex items-center justify-center gap-2 transition-all"
        >
          <BellOff className="w-5 h-5" />
          Dismiss Alarm
        </button>
      </div>
    </div>
  );
}
