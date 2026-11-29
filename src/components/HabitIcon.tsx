import {
  BookOpen,
  Brain,
  Code2,
  Coffee,
  Droplets,
  Dumbbell,
  Flame,
  Heart,
  Leaf,
  Moon,
  Music,
  Sun,
} from 'lucide-react';
import { HabitIconName } from '../types/dailyflow';

export const HABIT_ICON_OPTIONS: { key: HabitIconName; label: string }[] = [
  { key: 'sun', label: 'Sun' },
  { key: 'droplet', label: 'Water' },
  { key: 'book', label: 'Read' },
  { key: 'dumbbell', label: 'Train' },
  { key: 'brain', label: 'Focus' },
  { key: 'moon', label: 'Sleep' },
  { key: 'code', label: 'Code' },
  { key: 'heart', label: 'Health' },
  { key: 'coffee', label: 'Morning' },
  { key: 'music', label: 'Music' },
  { key: 'leaf', label: 'Nature' },
  { key: 'flame', label: 'Energy' },
];

export function HabitIcon({
  name,
  className = 'w-5 h-5',
}: {
  name: HabitIconName;
  className?: string;
}) {
  switch (name) {
    case 'sun':
      return <Sun className={className} />;
    case 'droplet':
      return <Droplets className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'dumbbell':
      return <Dumbbell className={className} />;
    case 'brain':
      return <Brain className={className} />;
    case 'moon':
      return <Moon className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    case 'music':
      return <Music className={className} />;
    case 'leaf':
      return <Leaf className={className} />;
    case 'flame':
      return <Flame className={className} />;
  }
}
