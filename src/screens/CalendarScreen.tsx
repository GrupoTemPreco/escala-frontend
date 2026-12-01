import { type Dispatch, type SetStateAction, useState, useMemo, useRef, useEffect } from 'react';
import type { DayType, Employee, Holiday, Store } from '@/types';
import { monthNames } from '@/data/mock';
import { escalasService } from '@/services/api';
import { dayTypeConfig, dayTypeOrder } from '@/components/calendar/dayTypeConfig';
import { Button, Badge } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { extrairMensagemErro } from '@/utils/apiError';
import {
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  CalendarDays,
  Trash2,
  Download,
  Loader2,
  X,
} from 'lucide-react';
import axios from 'axios';

type ScheduleCell = { tipo: DayType; escalaId: string | null; horario: string | null; rascunho?: boolean };
export type ScheduleMap = Record<string, Record<number, ScheduleCell>>;

const HORARIO_CHIPS = ['07:00', '09:00', '12:00', '13:40'];
const HORARIO_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

type GenerateModalState = 'idle' | 'loading' | 'conflito' | 'semCandidato' | 'erro';

type GenerationAlert = {
  mensagem?: string;
  tipo_alerta?: string;
  data?: string | null;
  funcionario_id?: string | null;
  regra_id?: string | null;
};

type RuleConflict = {
  descricao_conflito?: string;
  regra_a?: { nome?: string };
  regra_b?: { nome?: string };
  regra_a_id?: string;
  regra_b_id?: string;
};

interface CalendarScreenProps {
  employees: Employee[];
  holidays: Holiday[];
  stores: Store[];
  selectedStore: string;
  selectedMonth: number;
  selectedYear: number;
  schedule: ScheduleMap;
  setSchedule: Dispatch<SetStateAction<ScheduleMap>>;
  invalidateScheduleFetches: () => void;
  onNavigateToRegras: () => void;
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

function formatDateBr(iso: string) {
  const d = iso.slice(0, 10);
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

function mapEscalasToSchedule(rows: any[]): ScheduleMap {
  const novo: ScheduleMap = {};
  for (const row of rows) {
    const dia = Number(String(row.data).slice(8, 10));
    const funcId = String(row.funcionario_id);
    if (!novo[funcId]) novo[funcId] = {};
    novo[funcId][dia] = {
      tipo: row.tipo,
      escalaId: String(row.id),
      horario: row.horario ?? null,
      rascunho: row.origem === 'gerada' && row.confirmada === false,
    };
  }
  return novo;
}

export function CalendarScreen({
  employees,
  holidays,
  stores,
  selectedStore,
  selectedMonth,
  selectedYear,
  schedule,
  setSchedule,
  invalidateScheduleFetches,
  onNavigateToRegras,
}: CalendarScreenProps) {
  const { showToast } = useToast();
  const [cellMenu, setCellMenu] = useState<{ empId: string; day: number; x: number; y: number } | null>(null);
  const [horarioStep, setHorarioStep] = useState(false);
  const [horarioDraft, setHorarioDraft] = useState('');
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generateState, setGenerateState] = useState<GenerateModalState>('idle');
  const [generateModo, setGenerateModo] = useState<'preencher_tudo' | 'completar_vazios'>('preencher_tudo');
  const [conflitos, setConflitos] = useState<RuleConflict[]>([]);
  const [semCandidato, setSemCandidato] = useState<{ dia: string; motivo: string } | null>(null);
  const [draftMode, setDraftMode] = useState(false);
  const [generationAlerts, setGenerationAlerts] = useState<GenerationAlert[]>([]);
  const [showAlertsModal, setShowAlertsModal] = useState(false);
  const [showAlertsBanner, setShowAlertsBanner] = useState(true);
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    setDraftMode(false);
    setGenerationAlerts([]);
    setShowAlertsBanner(true);
  }, [selectedStore, selectedMonth, selectedYear]);

  const storeName = stores.find((s) => s.id === selectedStore)?.name ?? 'Loja';

  // Rascunho vem dos dados (gerado e ainda não confirmado), não só da geração feita nesta tela.
  // Assim o botão de confirmar aparece também depois de recarregar a página ou gerar pelo assistente.
  const temRascunhoNosDados = useMemo(
    () => Object.values(schedule).some((dias) => Object.values(dias).some((c) => c.rascunho)),
    [schedule]
  );
  const emRascunho = draftMode || temRascunhoNosDados;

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

  const holidayDates = useMemo(
    () => new Set(monthHolidays.map((h) => new Date(h.date + 'T00:00:00').getDate())),
    [monthHolidays]
  );

  const getCell = (empId: string, day: number): DayType => {
    return schedule[empId]?.[day]?.tipo ?? 'vazio';
  };

  const getCellHorario = (empId: string, day: number): string | null => {
    return schedule[empId]?.[day]?.horario ?? null;
  };

  const setCell = async (empId: string, day: number, type: DayType, horario?: string | null) => {
    const dataFormatada = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const atual = schedule[empId]?.[day];

    try {
      if (type === 'vazio') {
        if (atual?.escalaId) {
          await escalasService.remover(atual.escalaId);
        }
        setSchedule((prev) => {
          const next = { ...prev };
          if (next[empId]) {
            const row = { ...next[empId] };
            delete row[day];
            next[empId] = row;
          }
          return next;
        });
      } else {
        const horarioFinal = type === 'trabalho' ? (horario || null) : null;
        const res = await escalasService.marcar({
          funcionario_id: empId,
          loja_id: selectedStore,
          data: dataFormatada,
          turno: null,
          tipo: type,
          horario: horarioFinal,
        });
        setSchedule((prev) => {
          const next = { ...prev };
          if (!next[empId]) next[empId] = {};
          next[empId] = {
            ...next[empId],
            [day]: {
              tipo: type,
              escalaId: String(res.data.id),
              horario: res.data.horario ?? horarioFinal,
            },
          };
          return next;
        });
      }
    } catch (err) {
      console.error('Erro ao salvar célula da escala:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível salvar essa marcação.'), 'error');
    }
  };

  const closeCellMenu = () => {
    setCellMenu(null);
    setHorarioStep(false);
    setHorarioDraft('');
  };

  const handleCellClick = (empId: string, day: number, e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setHorarioStep(false);
    setHorarioDraft('');
    setCellMenu({ empId, day, x: rect.left, y: rect.bottom });
  };

  const handleMenuSelect = (type: DayType) => {
    if (!cellMenu) return;
    if (type === 'trabalho') {
      const emp = employees.find((e) => e.id === cellMenu.empId);
      const atual = schedule[cellMenu.empId]?.[cellMenu.day];
      setHorarioDraft(atual?.horario ?? emp?.horarioPadrao ?? '');
      setHorarioStep(true);
      return;
    }
    void setCell(cellMenu.empId, cellMenu.day, type, null);
    closeCellMenu();
  };

  const saveTrabalhoComHorario = () => {
    if (!cellMenu) return;
    const trimmed = horarioDraft.trim();
    if (trimmed && !HORARIO_RE.test(trimmed)) {
      showToast('Horário inválido, use formato HH:MM', 'error');
      return;
    }
    void setCell(cellMenu.empId, cellMenu.day, 'trabalho', trimmed || null);
    closeCellMenu();
  };

  const exportPdf = async () => {
    if (!selectedStore || exportingPdf) return;
    setExportingPdf(true);
    try {
      const res = await escalasService.pdf(selectedStore, selectedMonth + 1, selectedYear);
      const blob = res.data as Blob;
      const disposition = String(res.headers?.['content-disposition'] ?? '');
      const match = disposition.match(/filename="?([^"]+)"?/i);
      const filename =
        match?.[1] ??
        `escala_${selectedMonth + 1}_${selectedYear}.pdf`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      showToast('PDF baixado', 'success');
    } catch (err) {
      console.error('Erro ao exportar PDF:', err);
      let msg = 'Não foi possível exportar o PDF.';
      if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const json = JSON.parse(text) as { error?: string };
          if (json.error) msg = json.error;
        } catch {
          msg = extrairMensagemErro(err, msg);
        }
        if (err.response.status === 404) {
          msg = msg.includes('Nenhuma escala') ? msg : 'Não há escala cadastrada para este período';
        }
      } else {
        msg = extrairMensagemErro(err, msg);
      }
      showToast(msg, 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const openGenerateModal = () => {
    setGenerateState('idle');
    setGenerateModo('preencher_tudo');
    setConflitos([]);
    setSemCandidato(null);
    setShowGenerateModal(true);
  };

  const closeGenerateModal = () => {
    if (generateState === 'loading') return;
    setShowGenerateModal(false);
    setGenerateState('idle');
  };

  const runGenerate = async () => {
    if (!selectedStore) {
      showToast('Selecione uma loja antes de gerar a escala.', 'error');
      return;
    }
    setGenerateState('loading');
    try {
      const res = await escalasService.gerar({
        loja_id: selectedStore,
        mes: selectedMonth + 1,
        ano: selectedYear,
        modo: generateModo,
      });
      const listRes = await escalasService.listar(selectedStore, selectedMonth + 1, selectedYear);
      invalidateScheduleFetches();
      setSchedule(mapEscalasToSchedule(listRes.data ?? []));
      setGenerationAlerts(res.data.alertas ?? []);
      setShowAlertsBanner(true);
      setDraftMode(true);
      setShowGenerateModal(false);
      setGenerateState('idle');
    } catch (err) {
      if (axios.isAxiosError(err) && err.response) {
        const status = err.response.status;
        const data = err.response.data as Record<string, unknown>;
        if (status === 409 && data?.tipo === 'CONFLITO_REGRAS') {
          setConflitos((data.conflitos as RuleConflict[]) ?? []);
          setGenerateState('conflito');
          return;
        }
        if (status === 422 && data?.tipo === 'SEM_CANDIDATO') {
          setSemCandidato({
            dia: String(data.dia ?? ''),
            motivo: String(data.motivo ?? ''),
          });
          setGenerateState('semCandidato');
          return;
        }
      }
      console.error('Erro ao gerar escala:', err);
      setGenerateState('erro');
    }
  };

  const confirmSchedule = async () => {
    try {
      await escalasService.confirmarPeriodo({
        loja_id: selectedStore,
        mes: selectedMonth + 1,
        ano: selectedYear,
      });
      const res = await escalasService.listar(selectedStore, selectedMonth + 1, selectedYear);
      invalidateScheduleFetches();
      setSchedule(mapEscalasToSchedule(res.data ?? []));
      setDraftMode(false);
      setGenerationAlerts([]);
      showToast('Escala confirmada', 'success');
    } catch (err) {
      console.error('Erro ao confirmar escala:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível confirmar a escala.'), 'error');
    }
  };

  const cancelDraft = async () => {
    try {
      await escalasService.descartarRascunho({
        loja_id: selectedStore,
        mes: selectedMonth + 1,
        ano: selectedYear,
      });
      const res = await escalasService.listar(selectedStore, selectedMonth + 1, selectedYear);
      invalidateScheduleFetches();
      setSchedule(mapEscalasToSchedule(res.data ?? []));
      setDraftMode(false);
      setGenerationAlerts([]);
      showToast('Rascunho descartado', 'neutral');
    } catch (err) {
      console.error('Erro ao descartar rascunho:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível descartar o rascunho.'), 'error');
    }
  };

  const clearMonth = async () => {
    if (!selectedStore) return;
    setClearing(true);
    try {
      await escalasService.limparMes(selectedStore, selectedMonth + 1, selectedYear);
      const res = await escalasService.listar(selectedStore, selectedMonth + 1, selectedYear);
      invalidateScheduleFetches();
      setSchedule(mapEscalasToSchedule(res.data ?? []));
      setShowClearModal(false);
      showToast('Escalas do mês apagadas', 'neutral');
    } catch (err) {
      console.error('Erro ao limpar calendário:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível limpar o calendário.'), 'error');
    } finally {
      setClearing(false);
    }
  };

  const goToRegras = () => {
    setShowGenerateModal(false);
    setGenerateState('idle');
    onNavigateToRegras();
  };

  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!cellMenu) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeCellMenu();
      }
    };
    setTimeout(() => window.addEventListener('mousedown', handler), 0);
    return () => window.removeEventListener('mousedown', handler);
  }, [cellMenu]);

  const generateTitle =
    generateState === 'conflito'
      ? 'Conflitos de regras'
      : generateState === 'semCandidato'
        ? 'Não foi possível gerar'
        : generateState === 'erro'
          ? 'Erro'
          : 'Gerar Escala Automática';

  const generateFooter =
    generateState === 'idle' ? (
      <>
        <Button variant="secondary" onClick={closeGenerateModal}>
          Cancelar
        </Button>
        <Button onClick={() => void runGenerate()}>
          <Sparkles size={14} /> Gerar
        </Button>
      </>
    ) : generateState === 'loading' ? (
      <Button disabled>Gerando...</Button>
    ) : generateState === 'conflito' ? (
      <>
        <Button variant="secondary" onClick={closeGenerateModal}>
          Cancelar
        </Button>
        <Button onClick={goToRegras}>Ir para Regras</Button>
      </>
    ) : generateState === 'semCandidato' ? (
      <>
        <Button variant="secondary" onClick={closeGenerateModal}>
          Fechar
        </Button>
        <Button onClick={goToRegras}>Ir para Regras</Button>
      </>
    ) : (
      <Button
        onClick={() => {
          setShowGenerateModal(false);
          setGenerateState('idle');
        }}
      >
        OK
      </Button>
    );

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-3 px-6 py-3 border-b border-gray-800 bg-gray-900/50">
        <div className="flex items-center gap-3 min-w-0">
          {emRascunho ? (
            <>
              <Badge color="amber">
                <Sparkles size={12} /> Rascunho
              </Badge>
              <span className="text-xs text-gray-500 truncate" title="Prévia da escala gerada — clique nas células para editar antes de confirmar">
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
        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant="secondary"
            disabled={exportingPdf || !selectedStore}
            onClick={() => void exportPdf()}
          >
            {exportingPdf ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            {exportingPdf ? 'Gerando PDF...' : 'Exportar PDF'}
          </Button>
          {emRascunho ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => void cancelDraft()}>
                <X size={14} /> Descartar
              </Button>
              <Button size="sm" onClick={() => void confirmSchedule()}>
                <CheckCircle2 size={14} /> Confirmar Escala
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="secondary" onClick={() => setShowClearModal(true)}>
                <Trash2 size={14} /> Limpar calendário
              </Button>
              <Button size="sm" onClick={openGenerateModal}>
                <Sparkles size={14} /> Gerar Escala
              </Button>
            </>
          )}
        </div>
      </div>

      {emRascunho && generationAlerts.length > 0 && showAlertsBanner && (
        <div className="mx-6 mt-4 flex items-center gap-3 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-3">
          <AlertTriangle size={18} className="text-amber-400 shrink-0" />
          <div className="flex-1">
            <p className="text-sm text-amber-200 font-medium">
              {generationAlerts.length} alerta{generationAlerts.length !== 1 ? 's' : ''} gerado
              {generationAlerts.length !== 1 ? 's' : ''} durante a criação da escala
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setShowAlertsModal(true)}>
            Ver detalhes
          </Button>
          <button
            onClick={() => setShowAlertsBanner(false)}
            className="text-amber-400/60 hover:text-amber-300 transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      )}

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
                    className={`bg-gray-900 border-b border-r border-gray-800 px-1 py-2 min-w-[44px] ${
                      isHoliday ? 'bg-purple-500/10' : ''
                    }`}
                  >
                    <div className="flex flex-col items-center">
                      <span
                        className={`text-[10px] ${
                          isHoliday ? 'text-purple-400' : isWeekend ? 'text-gray-500' : 'text-gray-600'
                        }`}
                      >
                        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'][dow]}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          isHoliday ? 'text-purple-300' : isWeekend ? 'text-gray-400' : 'text-gray-300'
                        }`}
                      >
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
                        {emp.name
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-gray-200 truncate">{emp.name}</p>
                        <p className="text-[10px] text-gray-500 truncate">{emp.role}</p>
                      </div>
                    </div>
                  </td>
                  {days.map((d) => {
                    const type = getCell(emp.id, d);
                    const horario = getCellHorario(emp.id, d);
                    const cfg = dayTypeConfig[type];
                    const Icon = cfg.icon;
                    const isHoliday = holidayDates.has(d);
                    const showHorario = type === 'trabalho' && !!horario;
                    return (
                      <td
                        key={d}
                        className={`border-b border-r border-gray-800/50 p-0.5 ${isHoliday ? 'bg-purple-500/5' : ''}`}
                      >
                        <button
                          onClick={(e) => handleCellClick(emp.id, d, e)}
                          title={showHorario ? horario! : cfg.label || undefined}
                          className={`w-full h-7 rounded flex items-center justify-center transition-all hover:ring-1 hover:ring-blue-500/40 ${
                            type === 'vazio'
                              ? 'bg-gray-900/40 hover:bg-gray-800'
                              : `${cfg.bg} border ${cfg.border}`
                          }`}
                        >
                          {showHorario ? (
                            <span className={`text-[9px] tabular-nums leading-none font-medium ${cfg.text}`}>
                              {horario}
                            </span>
                          ) : (
                            type !== 'vazio' && <Icon size={12} className={cfg.text} />
                          )}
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

      {cellMenu && (
        <div
          ref={menuRef}
          className="fixed z-50 bg-gray-900 border border-gray-700 rounded-lg shadow-xl py-1 min-w-[180px]"
          style={{
            left: Math.min(cellMenu.x, window.innerWidth - 200),
            top: Math.min(cellMenu.y, window.innerHeight - (horarioStep ? 280 : 240)),
          }}
        >
          {!horarioStep ? (
            <>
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
            </>
          ) : (
            <div className="px-3 py-2 space-y-2">
              <p className="text-[10px] text-gray-500 uppercase tracking-wide">Horário de trabalho</p>
              <input
                type="text"
                value={horarioDraft}
                onChange={(e) => setHorarioDraft(e.target.value)}
                placeholder="07:00"
                className="w-full bg-gray-800 border border-gray-700 text-white text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveTrabalhoComHorario();
                }}
              />
              <div className="flex flex-wrap gap-1.5">
                {HORARIO_CHIPS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHorarioDraft(h)}
                    className={`text-[11px] px-2 py-1 rounded-md border transition-colors ${
                      horarioDraft === h
                        ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                        : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600'
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setHorarioStep(false);
                    setHorarioDraft('');
                  }}
                  className="flex-1 text-xs text-gray-400 hover:text-white py-1.5 rounded-lg hover:bg-gray-800"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={saveTrabalhoComHorario}
                  className="flex-1 text-xs bg-blue-600 hover:bg-blue-500 text-white py-1.5 rounded-lg"
                >
                  Salvar
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal
        open={showGenerateModal}
        onClose={closeGenerateModal}
        title={generateTitle}
        maxWidth="max-w-md"
        footer={generateFooter}
      >
        {generateState === 'idle' && (
          <div className="space-y-4">
            <p className="text-sm text-gray-400">
              Deseja gerar a escala para{' '}
              <span className="text-white font-medium">{storeName}</span>,{' '}
              <span className="text-white font-medium">
                {monthNames[selectedMonth]} {selectedYear}
              </span>
              ?
            </p>
            <div className="space-y-2">
              <label className="flex items-start gap-3 p-3 rounded-lg border border-gray-700 bg-gray-800/40 cursor-pointer hover:border-gray-600">
                <input
                  type="radio"
                  name="modo"
                  className="mt-1"
                  checked={generateModo === 'preencher_tudo'}
                  onChange={() => setGenerateModo('preencher_tudo')}
                />
                <div>
                  <p className="text-sm text-gray-200 font-medium">Preencher tudo</p>
                  <p className="text-xs text-gray-500">
                    Sobrescreve rascunhos existentes, mantém marcações já confirmadas
                  </p>
                </div>
              </label>
              <label className="flex items-start gap-3 p-3 rounded-lg border border-gray-700 bg-gray-800/40 cursor-pointer hover:border-gray-600">
                <input
                  type="radio"
                  name="modo"
                  className="mt-1"
                  checked={generateModo === 'completar_vazios'}
                  onChange={() => setGenerateModo('completar_vazios')}
                />
                <div>
                  <p className="text-sm text-gray-200 font-medium">Só completar vazios</p>
                  <p className="text-xs text-gray-500">
                    Preenche apenas os dias em branco, respeita todo o resto
                  </p>
                </div>
              </label>
            </div>
          </div>
        )}

        {generateState === 'loading' && (
          <p className="text-sm text-gray-400 py-4 text-center">Gerando escala...</p>
        )}

        {generateState === 'conflito' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-amber-300">
              <AlertTriangle size={18} />
              <p className="text-sm font-medium">Conflitos de regras precisam ser resolvidos</p>
            </div>
            <ul className="space-y-2 max-h-56 overflow-auto">
              {conflitos.map((c, i) => (
                <li key={i} className="text-xs text-gray-400 bg-gray-800/50 border border-gray-700 rounded-lg p-3">
                  <p className="text-gray-300 font-medium mb-1">
                    {c.regra_a?.nome ?? c.regra_a_id ?? 'Regra A'} × {c.regra_b?.nome ?? c.regra_b_id ?? 'Regra B'}
                  </p>
                  <p>{c.descricao_conflito ?? 'Conflito estrutural entre regras.'}</p>
                </li>
              ))}
              {conflitos.length === 0 && (
                <li className="text-xs text-gray-500">Nenhum detalhe de conflito retornado.</li>
              )}
            </ul>
          </div>
        )}

        {generateState === 'semCandidato' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-amber-300">
              <AlertTriangle size={18} />
              <p className="text-sm font-medium">Não foi possível gerar a escala</p>
            </div>
            <p className="text-sm text-gray-400">
              No dia{' '}
              <span className="text-white font-medium">
                {semCandidato?.dia ? formatDateBr(semCandidato.dia) : '—'}
              </span>
              , nenhum funcionário atende às regras cadastradas.
              {semCandidato?.motivo ? (
                <>
                  {' '}
                  Motivo: <span className="text-gray-300">{semCandidato.motivo}</span>.
                </>
              ) : null}
            </p>
            <p className="text-xs text-gray-500">
              Revise as regras que se aplicam a esse dia ou verifique se há funcionários suficientes
              cadastrados.
            </p>
          </div>
        )}

        {generateState === 'erro' && (
          <p className="text-sm text-gray-400">Erro ao gerar escala. Tente novamente.</p>
        )}
      </Modal>

      <Modal
        open={showAlertsModal}
        onClose={() => setShowAlertsModal(false)}
        title="Alertas da geração"
        maxWidth="max-w-lg"
        footer={
          <Button variant="secondary" onClick={() => setShowAlertsModal(false)}>
            Fechar
          </Button>
        }
      >
        <ul className="space-y-2 max-h-72 overflow-auto">
          {generationAlerts.map((a, i) => {
            const empName = a.funcionario_id
              ? employees.find((e) => e.id === String(a.funcionario_id))?.name
              : null;
            return (
              <li key={i} className="text-xs text-gray-400 bg-gray-800/50 border border-gray-700 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1">
                  {a.tipo_alerta && <Badge color="amber">{a.tipo_alerta}</Badge>}
                  {a.data && <span className="text-gray-500">{formatDateBr(String(a.data))}</span>}
                  {empName && <span className="text-gray-300">{empName}</span>}
                </div>
                <p>{a.mensagem ?? '—'}</p>
              </li>
            );
          })}
        </ul>
      </Modal>

      <Modal
        open={showClearModal}
        onClose={() => !clearing && setShowClearModal(false)}
        title="Limpar calendário"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" disabled={clearing} onClick={() => setShowClearModal(false)}>
              Cancelar
            </Button>
            <Button variant="danger" disabled={clearing} onClick={() => void clearMonth()}>
              {clearing ? 'Limpando...' : 'Limpar mês inteiro'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-lg p-3">
            <AlertTriangle size={18} className="text-red-400 shrink-0 mt-0.5" />
            <p className="text-sm text-red-200">
              Isso apagará <strong>todas</strong> as escalas de{' '}
              <strong>
                {monthNames[selectedMonth]} {selectedYear}
              </strong>{' '}
              pra <strong>{storeName}</strong>, incluindo marcações manuais e escalas confirmadas. Essa
              ação não pode ser desfeita.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
