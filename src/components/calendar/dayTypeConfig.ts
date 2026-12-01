import type { DayType } from '@/types';
import { Briefcase, Moon, FileText, X, Sun, RotateCcw } from 'lucide-react';

export const dayTypeConfig: Record<
  DayType,
  { label: string; icon: typeof Briefcase; bg: string; text: string; border: string; dot: string }
> = {
  trabalho: {
    label: 'Trabalho',
    icon: Briefcase,
    bg: 'bg-blue-500/15',
    text: 'text-blue-400',
    border: 'border-blue-500/40',
    dot: 'bg-blue-500',
  },
  folga: {
    label: 'Folga',
    icon: Moon,
    bg: 'bg-gray-700/30',
    text: 'text-gray-400',
    border: 'border-gray-600',
    dot: 'bg-gray-500',
  },
  atestado: {
    label: 'Atestado',
    icon: FileText,
    bg: 'bg-amber-500/15',
    text: 'text-amber-400',
    border: 'border-amber-500/40',
    dot: 'bg-amber-500',
  },
  falta: {
    label: 'Falta',
    icon: X,
    bg: 'bg-red-500/15',
    text: 'text-red-400',
    border: 'border-red-500/40',
    dot: 'bg-red-500',
  },
  ferias: {
    label: 'Férias',
    icon: Sun,
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-400',
    border: 'border-emerald-500/40',
    dot: 'bg-emerald-500',
  },
  compensatoria: {
    label: 'Compensatória',
    icon: RotateCcw,
    bg: 'bg-purple-500/15',
    text: 'text-purple-400',
    border: 'border-purple-500/40',
    dot: 'bg-purple-500',
  },
  vazio: {
    label: '',
    icon: Briefcase,
    bg: '',
    text: '',
    border: '',
    dot: '',
  },
};

export const dayTypeOrder: DayType[] = ['trabalho', 'folga', 'atestado', 'falta', 'ferias', 'compensatoria'];
