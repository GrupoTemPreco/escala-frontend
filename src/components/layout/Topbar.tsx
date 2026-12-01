import { CalendarDays, ChevronDown } from 'lucide-react';
import { type Dispatch, type SetStateAction } from 'react';
import { monthNames } from '@/data/mock';
import type { Store } from '@/types';
import { StoreSelect } from './StoreSelect';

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
  /** Dentro do Hub: as telas da Escala viram abas aqui (a sidebar da Escala some) */
  abas?: { id: string; label: string }[];
  abaAtual?: string;
  onAba?: (id: string) => void;
  /** Esconde o círculo "RH" (dentro do Hub, quem mostra o usuário é o Hub) */
  ocultarAvatar?: boolean;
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
  abas,
  abaAtual,
  onAba,
  ocultarAvatar,
}: TopbarProps) {
  const years = [2025, 2026, 2027];

  return (
    <header className="h-14 border-b border-gray-800 bg-gray-900 flex items-center justify-between px-6 shrink-0">
      <div className="flex items-center gap-4 min-w-0">
        {abas ? (
          <nav className="flex items-center gap-1">
            {abas.map((a) => (
              <button
                key={a.id}
                onClick={() => onAba?.(a.id)}
                className={`text-xs px-3 py-2 rounded-lg transition-colors ${
                  abaAtual === a.id
                    ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                    : 'text-gray-400 hover:text-white hover:bg-gray-800 border border-transparent'
                }`}
              >
                {a.label}
              </button>
            ))}
          </nav>
        ) : (
          <div>
            <h1 className="text-sm font-semibold text-white leading-tight">{title}</h1>
            <p className="text-[11px] text-gray-500 leading-tight">{subtitle}</p>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        {rightContent}

        <div className="flex items-center gap-2 pl-3 border-l border-gray-800">
          <StoreSelect stores={stores} selectedStore={selectedStore} onSelectStore={onSelectStore} />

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

          {!ocultarAvatar && (
            <div className="w-8 h-8 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center text-xs font-medium text-gray-300">
              RH
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export type { Dispatch, SetStateAction };
