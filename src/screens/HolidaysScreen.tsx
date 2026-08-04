import { type Dispatch, type SetStateAction, useState, useMemo } from 'react';
import type { Holiday, Store } from '@/types';
import { feriadosService } from '@/services/api';
import { mapHolidayToApi } from '@/services/mappers';
import { Modal } from '@/components/ui/Modal';
import { Button, Badge, Input, Select, Toggle } from '@/components/ui/Form';
import { Plus, PartyPopper, Building2, Calendar } from 'lucide-react';

interface HolidaysScreenProps {
  holidays: Holiday[];
  setHolidays: Dispatch<SetStateAction<Holiday[]>>;
  stores: Store[];
  selectedYear: number;
}

const scopeConfig = {
  nacional: { label: 'Nacional', color: 'red' as const },
  estadual: { label: 'Estadual', color: 'amber' as const },
  municipal: { label: 'Municipal', color: 'blue' as const },
};

const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00');
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function HolidaysScreen({ holidays, setHolidays, stores, selectedYear }: HolidaysScreenProps) {
  const [showModal, setShowModal] = useState(false);
  const [configHoliday, setConfigHoliday] = useState<Holiday | null>(null);
  const [newHoliday, setNewHoliday] = useState({ name: '', date: '', scope: 'nacional' as Holiday['scope'] });

  const yearHolidays = useMemo(
    () => holidays
      .filter((h) => new Date(h.date + 'T00:00:00').getFullYear() === selectedYear)
      .sort((a, b) => a.date.localeCompare(b.date)),
    [holidays, selectedYear]
  );

  const grouped = useMemo(() => {
    const map = new Map<number, Holiday[]>();
    yearHolidays.forEach((h) => {
      const m = new Date(h.date + 'T00:00:00').getMonth();
      if (!map.has(m)) map.set(m, []);
      map.get(m)!.push(h);
    });
    return map;
  }, [yearHolidays]);

  const openConfig = (h: Holiday) => {
    setConfigHoliday({ ...h, storeClosures: { ...h.storeClosures }, optional: { ...h.optional } });
  };

  const saveConfig = async () => {
    if (!configHoliday) return;
    try {
      await Promise.all(
        stores.map((s) =>
          feriadosService.configurarPorLoja(configHoliday.id, s.id, {
            loja_fecha: configHoliday.storeClosures[s.id] ?? false,
            ponto_facultativo: configHoliday.optional[s.id] ?? false,
          })
        )
      );
      setHolidays((prev) => prev.map((h) => (h.id === configHoliday.id ? configHoliday : h)));
      setConfigHoliday(null);
    } catch (err) {
      console.error('Erro ao salvar configuração do feriado:', err);
      alert('Não foi possível salvar a configuração.');
    }
  };

  const addHoliday = async () => {
    if (!newHoliday.name || !newHoliday.date) return;
    try {
      await feriadosService.criar(mapHolidayToApi(newHoliday));
      // Recarregar a lista após criar (o componente pai pode expor uma função de reload,
      // ou simplesmente refazer o fetch aqui mesmo se preferir manter local)
      setNewHoliday({ name: '', date: '', scope: 'nacional' });
      setShowModal(false);
      window.location.reload(); // solução simples por ora — depois trocamos por um reload de estado só
    } catch (err) {
      console.error('Erro ao adicionar feriado:', err);
      alert('Não foi possível adicionar o feriado.');
    }
  };

  const deleteHoliday = async () => {
    if (!configHoliday) return;
    if (!window.confirm(`Remover o feriado "${configHoliday.name}"?`)) return;
    try {
      await feriadosService.remover(configHoliday.id);
      setHolidays((prev) => prev.filter((h) => h.id !== configHoliday.id));
      setConfigHoliday(null);
    } catch (err) {
      console.error('Erro ao remover feriado:', err);
      alert('Não foi possível remover o feriado.');
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-800 bg-gray-900/50">
        <div className="flex items-center gap-3">
          <Calendar size={16} className="text-gray-500" />
          <span className="text-sm text-gray-400">Feriados de {selectedYear}</span>
          <Badge color="gray">{yearHolidays.length}</Badge>
        </div>
        <Button size="sm" onClick={() => setShowModal(true)}>
          <Plus size={14} /> Adicionar Feriado
        </Button>
      </div>

      <div className="flex-1 overflow-auto px-6 py-4">
        <div className="space-y-6">
          {Array.from(grouped.entries()).map(([month, hs]) => (
            <div key={month}>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                {monthNames[month]}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {hs.map((h) => {
                  const cfg = scopeConfig[h.scope];
                  return (
                    <button
                      key={h.id}
                      onClick={() => openConfig(h)}
                      className="text-left bg-gray-900 border border-gray-800 rounded-xl p-4 hover:border-gray-700 transition-colors group"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <PartyPopper size={16} className="text-gray-500" />
                          <span className="text-sm font-medium text-gray-200">{h.name}</span>
                        </div>
                        <Badge color={cfg.color}>{cfg.label}</Badge>
                      </div>
                      <p className="text-xs text-gray-500">{formatDate(h.date)}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {yearHolidays.length === 0 && (
            <div className="text-center text-sm text-gray-500 py-12">
              Nenhum feriado cadastrado para {selectedYear}.
            </div>
          )}
        </div>
      </div>

      {/* Config modal */}
      <Modal
        open={!!configHoliday}
        onClose={() => setConfigHoliday(null)}
        title={configHoliday ? configHoliday.name : ''}
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="danger" onClick={deleteHoliday}>Excluir feriado</Button>
            <Button variant="secondary" onClick={() => setConfigHoliday(null)}>Cancelar</Button>
            <Button onClick={saveConfig}>Salvar</Button>
          </>
        }
      >
        {configHoliday && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <Calendar size={14} />
              <span>{formatDate(configHoliday.date)}</span>
              <Badge color={scopeConfig[configHoliday.scope].color}>
                {scopeConfig[configHoliday.scope].label}
              </Badge>
            </div>
            <div className="bg-gray-800/50 border border-gray-700 rounded-lg divide-y divide-gray-800">
              {stores.map((s) => (
                <div key={s.id} className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Building2 size={15} className="text-gray-500" />
                    <span className="text-sm text-gray-300">{s.name}</span>
                  </div>
                  <div className="flex items-center gap-5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">Fecha</span>
                      <Toggle
                        checked={!!configHoliday.storeClosures[s.id]}
                        onChange={(c) =>
                          setConfigHoliday({
                            ...configHoliday,
                            storeClosures: { ...configHoliday.storeClosures, [s.id]: c },
                          })
                        }
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">Facultativo</span>
                      <Toggle
                        checked={!!configHoliday.optional[s.id]}
                        onChange={(c) =>
                          setConfigHoliday({
                            ...configHoliday,
                            optional: { ...configHoliday.optional, [s.id]: c },
                          })
                        }
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Add modal */}
      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title="Adicionar Feriado"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancelar</Button>
            <Button onClick={addHoliday}>Adicionar</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Nome do feriado" value={newHoliday.name} onChange={(v) => setNewHoliday({ ...newHoliday, name: v })} placeholder="Ex: Dia do Farmacêutico" />
          <Input label="Data" type="date" value={newHoliday.date} onChange={(v) => setNewHoliday({ ...newHoliday, date: v })} />
          <Select
            label="Abrangência"
            value={newHoliday.scope}
            onChange={(v) => setNewHoliday({ ...newHoliday, scope: v as Holiday['scope'] })}
            options={[
              { value: 'nacional', label: 'Nacional' },
              { value: 'estadual', label: 'Estadual' },
              { value: 'municipal', label: 'Municipal' },
            ]}
          />
        </div>
      </Modal>
    </div>
  );
}

export type { Dispatch, SetStateAction };
