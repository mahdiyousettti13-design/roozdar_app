import React from 'react';
import {
  BookOpen,
  Brain,
  Briefcase,
  Calendar,
  Code2,
  Coffee,
  Dumbbell,
  Film,
  Flag,
  Flame,
  Gamepad2,
  Gift,
  Globe,
  GraduationCap,
  Heart,
  Music,
  Palette,
  Plane,
  Sparkles,
  Star,
  Target,
  Trophy,
  Wallet,
  Zap,
} from 'lucide-react';
import {AppIconName} from '../types';

export const APP_ICON_LIST: Array<{
  id: AppIconName;
  label: string;
  component: React.FC<{className?: string; style?: React.CSSProperties; strokeWidth?: number}>;
}> = [
  {id: 'book', label: 'مطالعه', component: BookOpen},
  {id: 'briefcase', label: 'کار', component: Briefcase},
  {id: 'dumbbell', label: 'ورزش', component: Dumbbell},
  {id: 'heart', label: 'سلامت', component: Heart},
  {id: 'palette', label: 'هنر', component: Palette},
  {id: 'wallet', label: 'مالی', component: Wallet},
  {id: 'code', label: 'برنامه‌نویسی', component: Code2},
  {id: 'brain', label: 'ذهن', component: Brain},
  {id: 'music', label: 'موسیقی', component: Music},
  {id: 'globe', label: 'زبان', component: Globe},
  {id: 'sparkles', label: 'درخشش', component: Sparkles},
  {id: 'flame', label: 'انرژی', component: Flame},
  {id: 'trophy', label: 'قهرمانی', component: Trophy},
  {id: 'gift', label: 'هدیه', component: Gift},
  {id: 'coffee', label: 'قهوه', component: Coffee},
  {id: 'gamepad', label: 'بازی', component: Gamepad2},
  {id: 'film', label: 'فیلم', component: Film},
  {id: 'star', label: 'ستاره', component: Star},
  {id: 'target', label: 'هدف', component: Target},
  {id: 'graduation', label: 'امتحان', component: GraduationCap},
  {id: 'plane', label: 'سفر', component: Plane},
  {id: 'calendar', label: 'رویداد', component: Calendar},
  {id: 'flag', label: 'نقطه عطف', component: Flag},
  {id: 'zap', label: 'سرعت', component: Zap},
];

const ICON_MAP: Record<
  AppIconName,
  React.FC<{className?: string; style?: React.CSSProperties; strokeWidth?: number}>
> = APP_ICON_LIST.reduce((acc, item) => {
  acc[item.id] = item.component;
  return acc;
}, {} as Record<AppIconName, React.FC<{className?: string; style?: React.CSSProperties; strokeWidth?: number}>>);

export const AppIcon: React.FC<{
  name: AppIconName | string;
  className?: string;
  style?: React.CSSProperties;
  strokeWidth?: number;
}> = ({name, className, style, strokeWidth}) => {
  const Comp = ICON_MAP[name as AppIconName] ?? Sparkles;
  return React.createElement(Comp, {className, style, strokeWidth});
};

export const COLOR_SWATCHES = [
  '#8b5cf6',
  '#0ea5e9',
  '#10b981',
  '#f43f5e',
  '#f59e0b',
  '#ec4899',
  '#ef4444',
  '#14b8a6',
  '#6366f1',
  '#eab308',
];
