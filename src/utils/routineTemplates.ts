import { AccentColorKey, Routine, RoutineStep } from '../types/dailyflow';

export type RoutineTemplatePeriod = 'morning' | 'evening';

export interface RoutineTemplate {
  id: string;
  period: RoutineTemplatePeriod;
  name: string;
  description: string;
  color: AccentColorKey;
  preferredTime: string; // HH:mm
  steps: Omit<RoutineStep, 'id'>[];
}

export const ROUTINE_TEMPLATES: RoutineTemplate[] = [
  {
    id: 'tpl-morning-express',
    period: 'morning',
    name: 'Express 10-Min Launch',
    description: 'A brisk, realistic reset for busy weekday mornings.',
    color: 'amber',
    preferredTime: '07:00',
    steps: [
      {
        title: 'Hydrate & Natural Light',
        durationSeconds: 120,
        notes: 'Drink a full glass of water near a bright window.',
      },
      {
        title: 'Dynamic Mobility Flow',
        durationSeconds: 240,
        notes: 'Neck rolls, hip circles, and gentle spinal twists.',
      },
      {
        title: 'Top 3 Daily Priorities',
        durationSeconds: 240,
        notes: 'Pick the three outcomes that define a successful day.',
      },
    ],
  },
  {
    id: 'tpl-morning-mindful',
    period: 'morning',
    name: 'Mindful Morning Flow',
    description: 'Calm clarity with breathwork, movement, and reflection.',
    color: 'teal',
    preferredTime: '07:15',
    steps: [
      {
        title: 'Water & Slow Breathing',
        durationSeconds: 180,
        notes: 'Ten slow nasal breaths before checking notifications.',
      },
      {
        title: 'Gentle Yoga & Stretch',
        durationSeconds: 480,
        notes: 'Sun salutations and hamstring release at an easy pace.',
      },
      {
        title: 'Quiet Meditation',
        durationSeconds: 300,
        notes: 'Focus on posture and steady breath cadence.',
      },
      {
        title: 'Journal & Day Plan',
        durationSeconds: 240,
        notes: 'Note one gratitude and review your first calendar block.',
      },
    ],
  },
  {
    id: 'tpl-morning-energizer',
    period: 'morning',
    name: 'Peak Energy & Focus Prep',
    description: 'Elevate alertness and transition smoothly into deep work.',
    color: 'emerald',
    preferredTime: '06:30',
    steps: [
      {
        title: 'Cold Water Splash & Hydrate',
        durationSeconds: 180,
        notes: 'Wake up the nervous system with cool water.',
      },
      {
        title: 'Brisk Walk or Activation',
        durationSeconds: 900,
        notes: 'Step outside for movement and morning daylight.',
      },
      {
        title: 'Box Breathing Reset',
        durationSeconds: 240,
        notes: '4s inhale, 4s hold, 4s exhale, 4s hold.',
      },
      {
        title: 'Workspace & Deep Focus Setup',
        durationSeconds: 480,
        notes: 'Clear desk clutter, silence alerts, open first task.',
      },
    ],
  },
  {
    id: 'tpl-evening-sunset',
    period: 'evening',
    name: 'Digital Sunset & Sleep Prep',
    description: 'Power down screens and prepare tomorrow cleanly.',
    color: 'indigo',
    preferredTime: '21:30',
    steps: [
      {
        title: 'Dock Devices & Dim Lights',
        durationSeconds: 180,
        notes: 'Put phone on charger outside arm’s reach.',
      },
      {
        title: 'Desk & Clothes Reset',
        durationSeconds: 300,
        notes: 'Tidy surfaces and set out essentials for morning.',
      },
      {
        title: 'Brain Dump & Tomorrow’s 3',
        durationSeconds: 300,
        notes: 'Offload open loops onto paper so your mind can rest.',
      },
      {
        title: 'Paper Book Reading',
        durationSeconds: 720,
        notes: 'Read under a warm lamp until eyelids feel heavy.',
      },
    ],
  },
  {
    id: 'tpl-evening-decompress',
    period: 'evening',
    name: '15-Min Evening Decompress',
    description: 'Short transition from workday intensity to personal time.',
    color: 'blue',
    preferredTime: '21:00',
    steps: [
      {
        title: 'Herbal Tea & Quiet Pause',
        durationSeconds: 300,
        notes: 'Step away from screens with a warm caffeine-free drink.',
      },
      {
        title: 'Neck & Back Unwind',
        durationSeconds: 300,
        notes: 'Release shoulder tension from sitting.',
      },
      {
        title: 'Daily Reflection Check-In',
        durationSeconds: 300,
        notes: 'Capture one win and one observation in your Daily Journal.',
      },
    ],
  },
  {
    id: 'tpl-evening-bedtime',
    period: 'evening',
    name: 'Gentle Bedtime Wind-Down',
    description: 'Slow nervous-system downshift right before sleep.',
    color: 'slate',
    preferredTime: '22:00',
    steps: [
      {
        title: 'Evening Hygiene & Skincare',
        durationSeconds: 360,
        notes: 'Unrushed wash-up with warm water.',
      },
      {
        title: '4-7-8 Breathing & Body Scan',
        durationSeconds: 360,
        notes: 'Relax jaw, shoulders, and lower back sequentially.',
      },
      {
        title: 'Warm Lights & Calm Audio',
        durationSeconds: 360,
        notes: 'Settle into bed with ambient sound or quiet reflection.',
      },
    ],
  },
];

export function instantiateRoutineTemplate(template: RoutineTemplate): Omit<Routine, 'id'> {
  const stamp = Date.now();
  return {
    name: template.name,
    description: template.description,
    color: template.color,
    preferredTime: template.preferredTime,
    steps: template.steps.map((step, idx) => ({
      id: `step-${stamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      title: step.title,
      durationSeconds: step.durationSeconds,
      notes: step.notes,
    })),
  };
}
