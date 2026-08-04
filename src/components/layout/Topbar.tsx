import { CalendarDays, ChevronDown } from 'lucide-react';
import { type Dispatch, type SetStateAction } from 'react';
import { monthNames } from '@/data/mock';
import type { Store } from '@/types';

interface TopbarProps {
  stores: Store[];
  selectedStore: string;
  onSelectStore: (id: string) => void;
  selectedMonth: number;
  onSelectMonth: (m: number) => void;
  selectedYear: number;
  onSelectYear: (y: number) => void;
  title: string;
  subtitle: string;
  rightContent?: React.ReactNode;
}

export function Topbar({
  stores,
  selectedStore,
  onSelectStore,
  selectedMonth,
  onSelectMonth,
  selectedYear,
  onSelectYear,
  title,
  subtitle,
  rightContent,
}: TopbarProps) {
  const years = [2025, 2026, 2027];

  return (
    <header className="h-14 border-b border-gray-800 bg-gray-900 flex items-center justify-between px-6 shrink-0">
      <div className="flex items-center gap-4">
        <div>
          <h1 className="text-sm font-semibold text-white leading-tight">{title}</h1>
          <p className="text-[11px] text-gray-500 leading-tight">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {rightContent}

        <div className="flex items-center gap-2 pl-3 border-l border-gray-800">
          <div className="relative">
            <select
              value={selectedStore}
              onChange={(e) => onSelectStore(e.target.value)}
              className="appearance-none bg-gray-800 border border-gray-700 text-white text-xs rounded-lg pl-3 pr-8 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-colors max-w-[180px]"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
          </div>

          <div className="relative">
            <select
              value={selectedMonth}
              onChange={(e) => onSelectMonth(Number(e.target.value))}
              className="appearance-none bg-gray-800 border border-gray-700 text-white text-xs rounded-lg pl-3 pr-8 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-colors"
            >
              {monthNames.map((m, i) => (
                <option key={i} value={i}>
                  {m}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
          </div>

          <div className="relative">
            <select
              value={selectedYear}
              onChange={(e) => onSelectYear(Number(e.target.value))}
              className="appearance-none bg-gray-800 border border-gray-700 text-white text-xs rounded-lg pl-3 pr-8 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-colors"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
          </div>

          <div className="w-8 h-8 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center text-xs font-medium text-gray-300">
            RH
          </div>
        </div>
      </div>
    </header>
  );
}

export type { Dispatch, SetStateAction };
