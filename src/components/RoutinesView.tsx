import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Moon,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccentColorKey,
  ActivityLog,
  Routine,
  RoutineCompletion,
  RoutineStep,
} from '../types/dailyflow';
import {
  ACCENT_COLORS,
  formatCountdown,
  formatDurationMinutes,
  formatTimeDisplay,
  getTodayString,
} from '../utils/dateUtils';
import {
  ROUTINE_TEMPLATES,
  RoutineTemplate,
  RoutineTemplatePeriod,
  instantiateRoutineTemplate,
} from '../utils/routineTemplates';
import { playStepCompleteChime } from '../utils/soundEngine';
import { BottomSheetModal } from './BottomSheetModal';

interface RoutinesViewProps {
  routines: Routine[];
  autoStartRoutineId?: string | null;
  onClearAutoStart?: () => void;
  onAddRoutine: (routine: Omit<Routine, 'id'>) => void;
  onUpdateRoutine: (id: string, patch: Partial<Routine>) => void;
  onDeleteRoutine: (id: string) => void;
  onLogRoutineActivity: (activity: Omit<ActivityLog, 'id'>) => void;
  onRecordCompletion: (completion: Omit<RoutineCompletion, 'id'>) => void;
}

export function RoutinesView({
  routines,
  autoStartRoutineId,
  onClearAutoStart,
  onAddRoutine,
  onUpdateRoutine,
  onDeleteRoutine,
  onLogRoutineActivity,
  onRecordCompletion,
}: RoutinesViewProps) {
  // Editor modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [preferredTime, setPreferredTime] = useState('07:30');
  const [color, setColor] = useState<AccentColorKey>('amber');
  const [steps, setSteps] = useState<RoutineStep[]>([]);

  // Active routine player state ("Start routine" mode)
  const [activeRoutine, setActiveRoutine] = useState<Routine | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [loggedRun, setLoggedRun] = useState(false);
  const hasRecordedRef = useRef(false);

  // Routine Templates library state
  const [templateFilter, setTemplateFilter] = useState<'all' | RoutineTemplatePeriod>('all');
  const [recentlyImportedId, setRecentlyImportedId] = useState<string | null>(null);
  const templatesSectionRef = useRef<HTMLElement | null>(null);

  const filteredTemplates = useMemo(() => {
    if (templateFilter === 'all') return ROUTINE_TEMPLATES;
    return ROUTINE_TEMPLATES.filter((t) => t.period === templateFilter);
  }, [templateFilter]);

  const scrollToTemplates = () => {
    templatesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleQuickImportTemplate = (template: RoutineTemplate) => {
    onAddRoutine(instantiateRoutineTemplate(template));
    setRecentlyImportedId(template.id);
    window.setTimeout(() => {
      setRecentlyImportedId((cur) => (cur === template.id ? null : cur));
    }, 2500);
  };

  const openCreateFromTemplate = (template: RoutineTemplate) => {
    const draft = instantiateRoutineTemplate(template);
    setEditingRoutine(null);
    setName(draft.name);
    setDescription(draft.description);
    setPreferredTime(draft.preferredTime);
    setColor(draft.color);
    setSteps(draft.steps);
    setModalOpen(true);
  };

  const openCreateModal = () => {
    setEditingRoutine(null);
    setName('');
    setDescription('');
    setPreferredTime('08:00');
    setColor('blue');
    setSteps([
      { id: `s-${Date.now()}-1`, title: 'Warm-up & Intent', durationSeconds: 180, notes: '' },
      { id: `s-${Date.now()}-2`, title: 'Core Focus Block', durationSeconds: 600, notes: '' },
    ]);
    setModalOpen(true);
  };

  const openEditModal = (routine: Routine) => {
    setEditingRoutine(routine);
    setName(routine.name);
    setDescription(routine.description);
    setPreferredTime(routine.preferredTime);
    setColor(routine.color);
    setSteps(routine.steps.map((s) => ({ ...s })));
    setModalOpen(true);
  };

  const addStepRow = () => {
    setSteps((prev) => [
      ...prev,
      { id: `s-${Date.now()}`, title: '', durationSeconds: 300, notes: '' },
    ]);
  };

  const updateStepRow = (index: number, patch: Partial<RoutineStep>) => {
    setSteps((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const removeStepRow = (index: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  };

  const moveStepRow = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= steps.length) return;
    const next = [...steps];
    [next[index], next[target]] = [next[target], next[index]];
    setSteps(next);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const validSteps = steps
      .filter((s) => s.title.trim().length > 0)
      .map((s) => ({
        ...s,
        title: s.title.trim(),
        durationSeconds: Math.max(10, s.durationSeconds),
      }));
    if (validSteps.length === 0) return;

    const payload = {
      name: name.trim(),
      description: description.trim(),
      preferredTime,
      color,
      steps: validSteps,
    };

    if (editingRoutine) {
      onUpdateRoutine(editingRoutine.id, payload);
    } else {
      onAddRoutine(payload);
    }
    setModalOpen(false);
  };

  // Start Routine Player
  const startRoutinePlayer = (routine: Routine) => {
    if (routine.steps.length === 0) return;
    hasRecordedRef.current = false;
    setActiveRoutine(routine);
    setStepIndex(0);
    setSecondsLeft(routine.steps[0].durationSeconds);
    setElapsedSeconds(0);
    setIsRunning(true);
    setIsFinished(false);
    setLoggedRun(false);
  };

  const closeRoutinePlayer = () => {
    setActiveRoutine(null);
    setIsRunning(false);
    setIsFinished(false);
  };

  useEffect(() => {
    if (!autoStartRoutineId) return;
    const match = routines.find((r) => r.id === autoStartRoutineId);
    if (match && match.steps.length > 0) {
      hasRecordedRef.current = false;
      setActiveRoutine(match);
      setStepIndex(0);
      setSecondsLeft(match.steps[0].durationSeconds);
      setElapsedSeconds(0);
      setIsRunning(true);
      setIsFinished(false);
      setLoggedRun(false);
    }
    onClearAutoStart?.();
  }, [autoStartRoutineId, routines, onClearAutoStart]);

  const goToStep = (nextIdx: number) => {
    if (!activeRoutine) return;
    if (nextIdx >= activeRoutine.steps.length) {
      playStepCompleteChime();
      setIsRunning(false);
      setIsFinished(true);
      return;
    }
    if (nextIdx < 0) return;
    setStepIndex(nextIdx);
    setSecondsLeft(activeRoutine.steps[nextIdx].durationSeconds);
  };

  useEffect(() => {
    if (!activeRoutine || !isRunning || isFinished) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((e) => e + 1);
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          playStepCompleteChime();
          const nextIdx = stepIndex + 1;
          if (nextIdx >= activeRoutine.steps.length) {
            setIsRunning(false);
            setIsFinished(true);
            return 0;
          } else {
            setStepIndex(nextIdx);
            return activeRoutine.steps[nextIdx].durationSeconds;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeRoutine, isRunning, isFinished, stepIndex]);

  // Record routine completion once when finished
  useEffect(() => {
    if (!activeRoutine || !isFinished || hasRecordedRef.current) return;
    hasRecordedRef.current = true;
    const now = new Date();
    const today = getTodayString();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    onRecordCompletion({
      routineId: activeRoutine.id,
      routineName: activeRoutine.name,
      completedAt: `${today}T${hh}:${mm}:${ss}`,
      date: today,
      durationSeconds: Math.max(1, elapsedSeconds),
      stepsCompleted: activeRoutine.steps.length,
      totalSteps: activeRoutine.steps.length,
    });
  }, [activeRoutine, isFinished, elapsedSeconds, onRecordCompletion]);

  const currentStep = activeRoutine && !isFinished ? activeRoutine.steps[stepIndex] : null;
  const stepProgressPct = useMemo(() => {
    if (!currentStep || currentStep.durationSeconds <= 0) return 0;
    return Math.min(
      100,
      Math.max(0, ((currentStep.durationSeconds - secondsLeft) / currentStep.durationSeconds) * 100)
    );
  }, [currentStep, secondsLeft]);

  const logCompletedRoutine = () => {
    if (!activeRoutine || loggedRun) return;
    const totalSec = activeRoutine.steps.reduce((s, st) => s + st.durationSeconds, 0);
    const durationMin = Math.max(5, Math.round(totalSec / 60));
    const now = new Date();
    const endH = String(now.getHours()).padStart(2, '0');
    const endM = String(now.getMinutes()).padStart(2, '0');
    const startDate = new Date(now.getTime() - durationMin * 60000);
    const startH = String(startDate.getHours()).padStart(2, '0');
    const startM = String(startDate.getMinutes()).padStart(2, '0');

    onLogRoutineActivity({
      title: `Routine: ${activeRoutine.name}`,
      category: 'Personal',
      date: getTodayString(),
      startTime: `${startH}:${startM}`,
      endTime: `${endH}:${endM}`,
      notes: `Completed ${activeRoutine.steps.length} guided steps.`,
    });
    setLoggedRun(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Routines
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Structured step-by-step sequences with a built-in guided timer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={scrollToTemplates}
            className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Templates</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Routine</span>
          </button>
        </div>
      </div>

      {/* Routine Cards */}
      {routines.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            No routines yet
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Build your own routine or import a Morning or Evening template below.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Create Routine
            </button>
            <button
              type="button"
              onClick={scrollToTemplates}
              className="min-h-[44px] px-5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold inline-flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              Browse Templates
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {routines.map((routine) => {
            const totalSeconds = routine.steps.reduce((s, st) => s + st.durationSeconds, 0);
            const totalMinutes = Math.max(1, Math.round(totalSeconds / 60));
            const palette = ACCENT_COLORS[routine.color] || ACCENT_COLORS.blue;
            const completedToday = routine.lastCompletedDate === getTodayString();

            return (
              <div
                key={routine.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${palette.dot}`} />
                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                          {routine.name}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {formatTimeDisplay(routine.preferredTime)} ·{' '}
                        <span className="font-mono tabular-nums">
                          {routine.steps.length} steps
                        </span>{' '}
                        ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatDurationMinutes(totalMinutes)}
                        </span>
                        {completedToday && (
                          <>
                            {' '}
                            · <span className="text-emerald-600 dark:text-emerald-400 font-medium">Completed today</span>
                          </>
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditModal(routine)}
                      aria-label={`Edit ${routine.name}`}
                      className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>

                  {routine.description && (
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-2.5">
                      {routine.description}
                    </p>
                  )}

                  {/* Ordered Step Preview */}
                  <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                    {routine.steps.map((step, idx) => (
                      <div key={step.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono tabular-nums text-xs text-slate-400 dark:text-slate-500 w-5">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="text-sm text-slate-800 dark:text-slate-200 truncate">
                            {step.title}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                          {formatCountdown(step.durationSeconds)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startRoutinePlayer(routine)}
                  className="w-full min-h-[48px] rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Routine</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Routine Templates Library */}
      <section
        ref={templatesSectionRef}
        id="routine-templates-library"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Routine Templates
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Browse pre-built morning and evening structures and import them into your routines.
              </p>
            </div>
          </div>

          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit shrink-0">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'morning', label: 'Morning' },
                { id: 'evening', label: 'Evening' },
              ] as { id: 'all' | RoutineTemplatePeriod; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTemplateFilter(tab.id)}
                className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                  templateFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.id === 'morning' && <Sun className="w-3.5 h-3.5 text-amber-500" />}
                {tab.id === 'evening' && <Moon className="w-3.5 h-3.5 text-indigo-500" />}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTemplates.map((tpl) => {
            const totalSeconds = tpl.steps.reduce((s, st) => s + st.durationSeconds, 0);
            const totalMinutes = Math.max(1, Math.round(totalSeconds / 60));
            const palette = ACCENT_COLORS[tpl.color] || ACCENT_COLORS.blue;
            const justImported = recentlyImportedId === tpl.id;
            const alreadyExists = routines.some(
              (r) => r.name.trim().toLowerCase() === tpl.name.trim().toLowerCase()
            );

            return (
              <div
                key={tpl.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-4 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${palette.dot}`} />
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                          {tpl.name}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 pl-4">
                        <span className="inline-flex items-center gap-1 capitalize font-medium text-slate-700 dark:text-slate-300">
                          {tpl.period === 'morning' ? (
                            <Sun className="w-3 h-3 text-amber-500" />
                          ) : (
                            <Moon className="w-3 h-3 text-indigo-500" />
                          )}
                          {tpl.period}
                        </span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">
                          {formatTimeDisplay(tpl.preferredTime)}
                        </span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{tpl.steps.length} steps</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">
                          {formatDurationMinutes(totalMinutes)}
                        </span>
                        {alreadyExists && !justImported && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              In your routines
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2.5">
                    {tpl.description}
                  </p>

                  <div className="mt-3 divide-y divide-slate-200/70 dark:divide-slate-700/60 border-t border-slate-200/70 dark:border-slate-700/60">
                    {tpl.steps.map((step, idx) => (
                      <div
                        key={`${tpl.id}-s-${idx}`}
                        className="py-1.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500 w-4">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="text-slate-800 dark:text-slate-200 truncate">
                            {step.title}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {formatCountdown(step.durationSeconds)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleQuickImportTemplate(tpl)}
                    className={`flex-1 min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      justImported
                        ? 'bg-emerald-600 text-white'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {justImported ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Imported</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>Import Template</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => openCreateFromTemplate(tpl)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    Customize
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Create / Edit Routine Modal */}
      <BottomSheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRoutine ? 'Edit Routine' : 'New Routine'}
        maxWidthClass="sm:max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="rtn-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Routine Name
              </label>
              <input
                id="rtn-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Morning Energizer"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="rtn-time"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Preferred Time
              </label>
              <input
                id="rtn-time"
                type="time"
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="rtn-desc"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Description
            </label>
            <input
              id="rtn-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short goal or context..."
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Accent Color
            </span>
            <div className="grid grid-cols-8 gap-2">
              {(Object.keys(ACCENT_COLORS) as AccentColorKey[]).map((key) => {
                const c = ACCENT_COLORS[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setColor(key)}
                    aria-label={c.name}
                    className={`min-h-[38px] rounded-xl flex items-center justify-center border ${
                      color === key
                        ? 'border-slate-900 dark:border-white ring-2 ring-slate-900/20'
                        : 'border-transparent'
                    }`}
                  >
                    <span className={`w-5 h-5 rounded-full ${c.bg}`} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Steps Builder */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ordered Steps ({steps.length})
              </span>
              <button
                type="button"
                onClick={addStepRow}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 py-1 px-2"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Step
              </button>
            </div>

            <div className="space-y-2.5">
              {steps.map((step, idx) => {
                const mins = Math.max(1, Math.round(step.durationSeconds / 60));
                return (
                  <div
                    key={step.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-400 w-5 shrink-0">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        required
                        value={step.title}
                        onChange={(e) => updateStepRow(idx, { title: e.target.value })}
                        placeholder="Step title"
                        className="flex-1 min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          min={1}
                          max={180}
                          value={mins}
                          onChange={(e) =>
                            updateStepRow(idx, {
                              durationSeconds: Math.max(1, Number(e.target.value) || 1) * 60,
                            })
                          }
                          aria-label="Duration in minutes"
                          className="w-16 min-h-[40px] px-2 text-center rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                        />
                        <span className="text-xs text-slate-500">m</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pl-7">
                      <input
                        type="text"
                        value={step.notes || ''}
                        onChange={(e) => updateStepRow(idx, { notes: e.target.value })}
                        placeholder="Optional guidance note..."
                        className="flex-1 min-h-[36px] px-2.5 rounded-lg bg-white/70 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveStepRow(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move step up"
                          className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStepRow(idx, 1)}
                          disabled={idx === steps.length - 1}
                          aria-label="Move step down"
                          className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        {steps.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeStepRow(idx)}
                            aria-label="Remove step"
                            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors"
            >
              {editingRoutine ? 'Save Routine' : 'Create Routine'}
            </button>
            {editingRoutine && (
              <button
                type="button"
                onClick={() => {
                  onDeleteRoutine(editingRoutine.id);
                  setModalOpen(false);
                }}
                className="w-full min-h-[44px] rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete Routine
              </button>
            )}
          </div>
        </form>
      </BottomSheetModal>

      {/* Start Routine Guided Focus Mode Overlay */}
      {activeRoutine && (
        <div
          className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col justify-between p-5 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`Running routine: ${activeRoutine.name}`}
        >
          {/* Top bar */}
          <div className="flex items-center justify-between max-w-2xl w-full mx-auto">
            <div>
              <p className="text-xs font-medium text-slate-400">Guided Routine</p>
              <h2 className="font-display text-lg font-bold text-white">{activeRoutine.name}</h2>
            </div>
            <button
              type="button"
              onClick={closeRoutinePlayer}
              aria-label="Exit routine player"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Center timer or finished state */}
          {isFinished ? (
            <div className="max-w-md w-full mx-auto text-center space-y-6">
              <div className="w-20 h-20 rounded-3xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div>
                <h3 className="font-display text-3xl font-bold text-white">Routine Complete</h3>
                <p className="text-slate-400 text-sm mt-2">
                  You completed all {activeRoutine.steps.length} steps of {activeRoutine.name}.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={logCompletedRoutine}
                  disabled={loggedRun}
                  className="w-full min-h-[52px] rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:bg-emerald-600 text-white font-semibold text-sm transition-colors"
                >
                  {loggedRun ? 'Logged to Activity Timeline' : 'Log Routine to Activity Timeline'}
                </button>
                <button
                  type="button"
                  onClick={closeRoutinePlayer}
                  className="w-full min-h-[48px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            currentStep && (
              <div className="max-w-lg w-full mx-auto flex flex-col items-center text-center">
                {/* Step indicator */}
                <p className="text-xs font-mono tabular-nums text-slate-400 mb-4">
                  Step {stepIndex + 1} of {activeRoutine.steps.length}
                </p>

                {/* Progress ring */}
                <div className="relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                    <circle
                      cx="60"
                      cy="60"
                      r="54"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="5"
                      className="text-slate-800"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="54"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={339.292}
                      strokeDashoffset={339.292 * (1 - stepProgressPct / 100)}
                      className="text-blue-500 transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono tabular-nums text-5xl sm:text-6xl font-bold tracking-tight">
                      {formatCountdown(secondsLeft)}
                    </span>
                    <span className="text-xs text-slate-400 mt-2">
                      {isRunning ? 'In progress' : 'Paused'}
                    </span>
                  </div>
                </div>

                <h3 className="font-display text-2xl sm:text-3xl font-bold text-white mt-6">
                  {currentStep.title}
                </h3>
                {currentStep.notes && (
                  <p className="text-sm text-slate-400 mt-2 max-w-sm leading-relaxed">
                    {currentStep.notes}
                  </p>
                )}

                {stepIndex + 1 < activeRoutine.steps.length && (
                  <p className="text-xs text-slate-500 mt-5">
                    Up next: {activeRoutine.steps[stepIndex + 1].title} (
                    {formatCountdown(activeRoutine.steps[stepIndex + 1].durationSeconds)})
                  </p>
                )}
              </div>
            )
          )}

          {/* Controls */}
          {!isFinished && currentStep ? (
            <div className="max-w-md w-full mx-auto space-y-3 pb-safe">
              {/* Step segmented progress bar */}
              <div className="flex items-center gap-1.5 mb-2">
                {activeRoutine.steps.map((s, idx) => (
                  <div
                    key={s.id}
                    className={`h-1.5 flex-1 rounded-full ${
                      idx < stepIndex
                        ? 'bg-emerald-500'
                        : idx === stepIndex
                        ? 'bg-blue-500'
                        : 'bg-slate-800'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => goToStep(stepIndex - 1)}
                  disabled={stepIndex === 0}
                  aria-label="Previous step"
                  className="min-h-[52px] min-w-[52px] rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 hover:text-white disabled:opacity-30"
                >
                  <SkipBack className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsRunning((r) => !r)}
                  className="flex-1 min-h-[52px] rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-semibold text-base flex items-center justify-center gap-2 transition-all"
                >
                  {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current" />}
                  <span>{isRunning ? 'Pause' : 'Resume'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => goToStep(stepIndex + 1)}
                  aria-label="Next step"
                  className="min-h-[52px] min-w-[52px] rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 hover:text-white"
                >
                  <SkipForward className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setSecondsLeft((s) => s + 60)}
                  className="min-h-[40px] px-4 rounded-xl bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5" />
                  +1 min
                </button>
                <button
                  type="button"
                  onClick={() => setSecondsLeft(currentStep.durationSeconds)}
                  className="min-h-[40px] px-4 rounded-xl bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restart step
                </button>
              </div>
            </div>
          ) : (
            <div />
          )}
        </div>
      )}
    </div>
  );
}
