import type { Screen } from '@/types';
import {
  CalendarDays,
  Users,
  Store,
  PartyPopper,
  ListChecks,
  PanelLeftClose,
  PanelLeft,
} from 'lucide-react';

interface SidebarProps {
  current: Screen;
  onNavigate: (screen: Screen) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const navItems: { id: Screen; label: string; icon: typeof CalendarDays }[] = [
  { id: 'calendario', label: 'Calendário', icon: CalendarDays },
  { id: 'funcionarios', label: 'Funcionários', icon: Users },
  { id: 'lojas', label: 'Lojas', icon: Store },
  { id: 'feriados', label: 'Feriados', icon: PartyPopper },
  { id: 'regras', label: 'Regras', icon: ListChecks },
];

export function Sidebar({ current, onNavigate, collapsed, onToggleCollapse }: SidebarProps) {
  return (
    <aside
      className={`${
        collapsed ? 'w-16' : 'w-60'
      } shrink-0 bg-gray-900 border-r border-gray-800 flex flex-col transition-all duration-200`}
    >
      <div className="h-14 flex items-center border-b border-gray-800 px-3 gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-gray-800 border border-gray-700 flex items-center justify-center shrink-0">
          <CalendarDays size={17} className="text-blue-400" />
        </div>
        {!collapsed && (
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-bold text-white">Escala</span>
            <span className="text-[10px] text-gray-500">Gestão de Escalas</span>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto py-3">
        <nav className="flex flex-col gap-1 px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = current === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                  active
                    ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                    : 'text-gray-400 hover:text-white hover:bg-gray-800 border border-transparent'
                }`}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={18} className="shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-gray-800 p-2">
        <button
          onClick={onToggleCollapse}
          className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
          title={collapsed ? 'Expandir' : 'Recolher'}
        >
          {collapsed ? <PanelLeft size={18} /> : <PanelLeftClose size={18} />}
          {!collapsed && <span>Recolher</span>}
        </button>
      </div>
    </aside>
  );
}
