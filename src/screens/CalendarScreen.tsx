import { type Dispatch, type SetStateAction, useState, useMemo, useRef, useEffect } from 'react';
import type { DayType, Employee, Holiday } from '@/types';
import { monthNames } from '@/data/mock';
import { escalasService } from '@/services/api';
import { dayTypeConfig, dayTypeOrder } from '@/components/calendar/dayTypeConfig';
import { Button, Badge } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Modal';
import {
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  CalendarDays,
  X,
} from 'lucide-react';

type ScheduleCell = { tipo: DayType; escalaId: string | null };
type ScheduleMap = Record<string, Record<number, ScheduleCell>>;

interface CalendarScreenProps {
  employees: Employee[];
  holidays: Holiday[];
  selectedStore: string;
  selectedMonth: number;
  selectedYear: number;
  schedule: ScheduleMap;
  setSchedule: Dispatch<SetStateAction<ScheduleMap>>;
  draft: ScheduleMap | null;
  setDraft: Dispatch<SetStateAction<ScheduleMap | null>>;
}

function daysInMonth(month: number, year: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getHolidaysForMonth(allHolidays: Holiday[], month: number, year: number) {
  return allHolidays.filter((h) => {
    const d = new Date(h.date + 'T00:00:00');
    return d.getMonth() === month && d.getFullYear() === year;
  });
}

export function CalendarScreen({
  employees,
  holidays,
  selectedStore,
  selectedMonth,
  selectedYear,
  schedule,
  setSchedule,
  draft,
  setDraft,
}: CalendarScreenProps) {
  const [cellMenu, setCellMenu] = useState<{ empId: string; day: number; x: number; y: number } | null>(null);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [draftMode, setDraftMode] = useState(false);
  const [showConflictBanner, setShowConflictBanner] = useState(true);

  const storeEmployees = useMemo(
    () => employees.filter((e) => e.storeId === selectedStore),
    [employees, selectedStore]
  );

  const totalDays = daysInMonth(selectedMonth, selectedYear);
  const days = Array.from({ length: totalDays }, (_, i) => i + 1);
  const monthHolidays = useMemo(
    () => getHolidaysForMonth(holidays, selectedMonth, selectedYear),
    [holidays, selectedMonth, selectedYear]
  );

  const holidayDates = useMemo(() => new Set(monthHolidays.map((h) => new Date(h.date + 'T00:00:00').getDate())), [monthHolidays]);

  const activeSchedule = draftMode && draft ? draft : schedule;

  const getCell = (empId: string, day: number): DayType => {
    const s = activeSchedule[empId];
    return s?.[day]?.tipo ?? 'vazio';
  };

  const setCell = async (empId: string, day: number, type: DayType) => {
    if (draftMode) {
      // rascunho continua só local, sem chamar API — só a escala confirmada é real
      setDraft((prev) => {
        const next = { ...prev };
        if (!next[empId]) next[empId] = {};
        next[empId] = { ...next[empId], [day]: { tipo: type, escalaId: null } };
        return next;
      });
      return;
    }

    const dataFormatada = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const atual = schedule[empId]?.[day];

    try {
      if (type === 'vazio') {
        if (atual?.escalaId) {
          await escalasService.remover(atual.escalaId);
        }
        setSchedule((prev) => {
          const next = { ...prev };
          if (next[empId]) delete next[empId][day];
          return next;
        });
      } else {
        const res = await escalasService.marcar({
          funcionario_id: empId,
          loja_id: selectedStore,
          data: dataFormatada,
          turno: null,
          tipo: type,
        });
        setSchedule((prev) => {
          const next = { ...prev };
          if (!next[empId]) next[empId] = {};
          next[empId] = { ...next[empId], [day]: { tipo: type, escalaId: String(res.data.id) } };
          return next;
        });
      }
    } catch (err) {
      console.error('Erro ao salvar célula da escala:', err);
      alert('Não foi possível salvar essa marcação.');
    }
  };

  const handleCellClick = (empId: string, day: number, e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setCellMenu({ empId, day, x: rect.left, y: rect.bottom });
  };

  const handleMenuSelect = (type: DayType) => {
    if (cellMenu) {
      setCell(cellMenu.empId, cellMenu.day, type);
      setCellMenu(null);
    }
  };

  const generateDraft = () => {
    const newDraft: ScheduleMap = {};
    storeEmployees.forEach((emp) => {
      newDraft[emp.id] = {};
      for (let d = 1; d <= totalDays; d++) {
        const dow = new Date(selectedYear, selectedMonth, d).getDay();
        // mock: folga no dia fixo, trabalho nos demais (exceto domingos que alternam)
        const dayOffMap: Record<string, number> = { Domingo: 0, Segunda: 1, Terça: 2, Quarta: 3, Quinta: 4, Sexta: 5, Sábado: 6 };
        const offIdx = dayOffMap[emp.fixedDayOff] ?? -1;
        if (dow === offIdx) {
          newDraft[emp.id][d] = { tipo: 'folga', escalaId: null };
        } else if (dow === 0 && d % 2 === 0) {
          newDraft[emp.id][d] = { tipo: 'folga', escalaId: null };
        } else {
          newDraft[emp.id][d] = { tipo: 'trabalho', escalaId: null };
        }
      }
    });
    setDraft(newDraft);
    setDraftMode(true);
    setShowGenerateModal(false);
    setShowConflictBanner(true);
  };

  const confirmSchedule = () => {
    if (draft) {
      setSchedule(draft);
      setDraft(null);
      setDraftMode(false);
    }
  };

  const cancelDraft = () => {
    setDraft(null);
    setDraftMode(false);
  };

  // close cell menu on outside click
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!cellMenu) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setCellMenu(null);
      }
    };
    setTimeout(() => window.addEventListener('mousedown', handler), 0);
    return () => window.removeEventListener('mousedown', handler);
  }, [cellMenu]);

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-800 bg-gray-900/50">
        <div className="flex items-center gap-3">
          {draftMode ? (
            <>
              <Badge color="amber">
                <Sparkles size={12} /> Rascunho
              </Badge>
              <span className="text-xs text-gray-500">
                Prévia da escala gerada — clique nas células para editar antes de confirmar
              </span>
            </>
          ) : (
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <CalendarDays size={16} />
              <span>
                {monthNames[selectedMonth]} {selectedYear}
              </span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {draftMode ? (
            <>
              <Button variant="secondary" size="sm" onClick={cancelDraft}>
                <X size={14} /> Descartar
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setDraftMode(true)}>
                <Pencil size={14} /> Editar
              </Button>
              <Button size="sm" onClick={confirmSchedule}>
                <CheckCircle2 size={14} /> Confirmar Escala
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => setShowGenerateModal(true)}>
              <Sparkles size={14} /> Gerar Escala
            </Button>
          )}
        </div>
      </div>

      {/* Conflict banner */}
      {draftMode && showConflictBanner && (
        <div className="mx-6 mt-4 flex items-center gap-3 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-3">
          <AlertTriangle size={18} className="text-amber-400 shrink-0" />
          <div className="flex-1">
            <p className="text-sm text-amber-200 font-medium">Conflito detectado ao gerar</p>
            <p className="text-xs text-amber-400/80">
              2 funcionários com perfil "Forte" escalados no mesmo turno (dia 12, turno tarde). Revise antes de confirmar.
            </p>
          </div>
          <button
            onClick={() => setShowConflictBanner(false)}
            className="text-amber-400/60 hover:text-amber-300 transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center gap-4 px-6 py-2 border-b border-gray-800 bg-gray-900/30">
        {dayTypeOrder.map((t) => {
          const cfg = dayTypeConfig[t];
          const Icon = cfg.icon;
          return (
            <div key={t} className="flex items-center gap-1.5">
              <div className={`w-4 h-4 rounded ${cfg.bg} border ${cfg.border} flex items-center justify-center`}>
                <Icon size={10} className={cfg.text} />
              </div>
              <span className="text-xs text-gray-400">{cfg.label}</span>
            </div>
          );
        })}
        <div className="flex items-center gap-1.5 ml-auto">
          <div className="w-4 h-4 rounded bg-purple-500/20 border border-purple-500/40" />
          <span className="text-xs text-gray-400">Feriado</span>
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-auto">
        <table className="border-collapse min-w-max">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="sticky left-0 z-20 bg-gray-900 border-b border-r border-gray-800 px-3 py-2 text-left min-w-[160px]">
                <span className="text-xs font-medium text-gray-500">Funcionário</span>
              </th>
              {days.map((d) => {
                const date = new Date(selectedYear, selectedMonth, d);
                const dow = date.getDay();
                const isWeekend = dow === 0 || dow === 6;
                const isHoliday = holidayDates.has(d);
                return (
                  <th
                    key={d}
                    className={`bg-gray-900 border-b border-r border-gray-800 px-1 py-2 min-w-[36px] ${
                      isHoliday ? 'bg-purple-500/10' : ''
                    }`}
                  >
                    <div className="flex flex-col items-center">
                      <span className={`text-[10px] ${isHoliday ? 'text-purple-400' : isWeekend ? 'text-gray-500' : 'text-gray-600'}`}>
                        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'][dow]}
                      </span>
                      <span className={`text-xs font-medium ${isHoliday ? 'text-purple-300' : isWeekend ? 'text-gray-400' : 'text-gray-300'}`}>
                        {d}
                      </span>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {storeEmployees.length === 0 ? (
              <tr>
                <td colSpan={days.length + 1} className="text-center text-sm text-gray-500 py-12">
                  Nenhum funcionário nesta loja.
                </td>
              </tr>
            ) : (
              storeEmployees.map((emp) => (
                <tr key={emp.id} className="hover:bg-gray-900/50">
                  <td className="sticky left-0 z-10 bg-gray-950 border-b border-r border-gray-800 px-3 py-1.5 group hover:bg-gray-900">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center text-[10px] font-medium text-gray-400 shrink-0">
                        {emp.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-gray-200 truncate">{emp.name}</p>
                        <p className="text-[10px] text-gray-500 truncate">{emp.role}</p>
                      </div>
                    </div>
                  </td>
                  {days.map((d) => {
                    const type = getCell(emp.id, d);
                    const cfg = dayTypeConfig[type];
                    const Icon = cfg.icon;
                    const isHoliday = holidayDates.has(d);
                    return (
                      <td
                        key={d}
                        className={`border-b border-r border-gray-800/50 p-0.5 ${isHoliday ? 'bg-purple-500/5' : ''}`}
                      >
                        <button
                          onClick={(e) => handleCellClick(emp.id, d, e)}
                          className={`w-full h-7 rounded flex items-center justify-center transition-all hover:ring-1 hover:ring-blue-500/40 ${
                            type === 'vazio'
                              ? 'bg-gray-900/40 hover:bg-gray-800'
                              : `${cfg.bg} border ${cfg.border}`
                          }`}
                        >
                          {type !== 'vazio' && <Icon size={12} className={cfg.text} />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Cell menu popover */}
      {cellMenu && (
        <div
          ref={menuRef}
          className="fixed z-50 bg-gray-900 border border-gray-700 rounded-lg shadow-xl py-1 min-w-[140px]"
          style={{ left: Math.min(cellMenu.x, window.innerWidth - 160), top: Math.min(cellMenu.y, window.innerHeight - 200) }}
        >
          <p className="px-3 py-1 text-[10px] text-gray-500 uppercase tracking-wide border-b border-gray-800">
            Tipo do dia
          </p>
          {dayTypeOrder.map((t) => {
            const cfg = dayTypeConfig[t];
            const Icon = cfg.icon;
            return (
              <button
                key={t}
                onClick={() => handleMenuSelect(t)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-gray-300 hover:bg-gray-800 transition-colors"
              >
                <div className={`w-5 h-5 rounded flex items-center justify-center ${cfg.bg} border ${cfg.border}`}>
                  <Icon size={11} className={cfg.text} />
                </div>
                {cfg.label}
              </button>
            );
          })}
          <div className="border-t border-gray-800 mt-1 pt-1">
            <button
              onClick={() => handleMenuSelect('vazio')}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-gray-500 hover:bg-gray-800 transition-colors"
            >
              <div className="w-5 h-5 rounded border border-gray-700" />
              Limpar
            </button>
          </div>
        </div>
      )}

      {/* Generate modal */}
      <Modal
        open={showGenerateModal}
        onClose={() => setShowGenerateModal(false)}
        title="Gerar Escala"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowGenerateModal(false)}>
              Cancelar
            </Button>
            <Button onClick={generateDraft}>
              <Sparkles size={14} /> Gerar Rascunho
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-400">
            O sistema vai montar uma escala automática para{' '}
            <span className="text-white font-medium">
              {monthNames[selectedMonth]} {selectedYear}
            </span>{' '}
            com base nos funcionários, regras e feriados cadastrados.
          </p>
          <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500">Funcionários na loja</span>
              <span className="text-gray-300">{storeEmployees.length}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500">Dias no mês</span>
              <span className="text-gray-300">{totalDays}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500">Feriados no mês</span>
              <span className="text-gray-300">{monthHolidays.length}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500">Regras ativas</span>
              <span className="text-gray-300">5</span>
            </div>
          </div>
          <div className="flex items-start gap-2 bg-blue-500/5 border border-blue-500/20 rounded-lg p-3">
            <AlertTriangle size={14} className="text-blue-400 shrink-0 mt-0.5" />
            <p className="text-xs text-blue-300/80">
              A escala gerada será um <span className="font-medium">rascunho</span>. Você pode editar qualquer célula antes de confirmar.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export type { Dispatch, SetStateAction };
