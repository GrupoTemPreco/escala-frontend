import { type Dispatch, type SetStateAction, useState, useMemo } from 'react';
import type { Holiday, Store } from '@/types';
import { feriadosService } from '@/services/api';
import { mapHolidayFromApi, mapHolidayToApi } from '@/services/mappers';
import { Modal } from '@/components/ui/Modal';
import { Button, Badge, Input, Select, Toggle } from '@/components/ui/Form';
import { useToast } from '@/components/ui/Toast';
import { extrairMensagemErro } from '@/utils/apiError';
import { Plus, PartyPopper, Building2, Calendar, Pencil } from 'lucide-react';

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

const emptyForm = { name: '', date: '', scope: 'nacional' as Holiday['scope'] };

export function HolidaysScreen({ holidays, setHolidays, stores, selectedYear }: HolidaysScreenProps) {
  const { showToast } = useToast();
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [configHoliday, setConfigHoliday] = useState<Holiday | null>(null);

  const yearHolidays = useMemo(
    () =>
      holidays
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
    setConfigHoliday({ ...h, storeClosures: { ...h.storeClosures } });
  };

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowFormModal(true);
  };

  const openEdit = (h: Holiday, e: React.MouseEvent) => {
    e.stopPropagation();
    if (h.personalizado === false) return;
    setEditingId(h.id);
    setForm({ name: h.name, date: h.date, scope: h.scope });
    setShowFormModal(true);
  };

  const saveConfig = async () => {
    if (!configHoliday) return;
    try {
      await Promise.all(
        stores.map((s) =>
          feriadosService.configurarPorLoja(configHoliday.id, s.id, {
            loja_fecha: configHoliday.storeClosures[s.id] ?? false,
          })
        )
      );
      setHolidays((prev) => prev.map((h) => (h.id === configHoliday.id ? configHoliday : h)));
      setConfigHoliday(null);
      showToast('Configuração salva', 'success');
    } catch (err) {
      console.error('Erro ao salvar configuração do feriado:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível salvar a configuração.'), 'error');
    }
  };

  const saveHoliday = async () => {
    if (!form.name || !form.date) return;
    try {
      if (editingId) {
        const res = await feriadosService.atualizar(editingId, mapHolidayToApi(form));
        const prev = holidays.find((h) => h.id === editingId);
        setHolidays((list) =>
          list.map((h) =>
            h.id === editingId
              ? {
                  ...h,
                  name: res.data.nome ?? form.name,
                  date: res.data.data ?? form.date,
                  scope: (res.data.tipo as Holiday['scope']) ?? form.scope,
                  personalizado: true,
                  storeClosures: prev?.storeClosures ?? h.storeClosures,
                }
              : h
          )
        );
        showToast('Feriado atualizado', 'success');
      } else {
        const res = await feriadosService.criar(mapHolidayToApi(form));
        const mapped = mapHolidayFromApi(res.data, stores.map((s) => s.id));
        setHolidays((prev) => [...prev, mapped]);
        showToast('Feriado criado', 'success');
      }
      setForm(emptyForm);
      setEditingId(null);
      setShowFormModal(false);
    } catch (err) {
      console.error('Erro ao salvar feriado:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível salvar o feriado.'), 'error');
    }
  };

  const deleteHoliday = async () => {
    if (!configHoliday) return;
    if (!window.confirm(`Remover o feriado "${configHoliday.name}"?`)) return;
    try {
      await feriadosService.remover(configHoliday.id);
      setHolidays((prev) => prev.filter((h) => h.id !== configHoliday.id));
      setConfigHoliday(null);
      showToast('Feriado excluído', 'neutral');
    } catch (err) {
      console.error('Erro ao remover feriado:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível remover o feriado.'), 'error');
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
        <Button size="sm" onClick={openNew}>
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
                  const canEdit = h.personalizado !== false;
                  return (
                    <div
                      key={h.id}
                      className="text-left bg-gray-900 border border-gray-800 rounded-xl p-4 hover:border-gray-700 transition-colors group"
                    >
                      <button type="button" onClick={() => openConfig(h)} className="w-full text-left">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <PartyPopper size={16} className="text-gray-500" />
                            <span className="text-sm font-medium text-gray-200">{h.name}</span>
                          </div>
                          <Badge color={cfg.color}>{cfg.label}</Badge>
                        </div>
                        <p className="text-xs text-gray-500">{formatDate(h.date)}</p>
                      </button>
                      {canEdit && (
                        <div className="mt-3 pt-3 border-t border-gray-800 flex gap-2">
                          <button
                            type="button"
                            onClick={(e) => openEdit(h, e)}
                            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white px-2 py-1.5 rounded-lg hover:bg-gray-800 transition-colors"
                          >
                            <Pencil size={13} /> Editar
                          </button>
                        </div>
                      )}
                    </div>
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

      <Modal
        open={!!configHoliday}
        onClose={() => setConfigHoliday(null)}
        title={configHoliday ? configHoliday.name : ''}
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="danger" onClick={() => void deleteHoliday()}>
              Excluir feriado
            </Button>
            <Button variant="secondary" onClick={() => setConfigHoliday(null)}>
              Cancelar
            </Button>
            <Button onClick={() => void saveConfig()}>Salvar</Button>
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
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={showFormModal}
        onClose={() => {
          setShowFormModal(false);
          setEditingId(null);
        }}
        title={editingId ? 'Editar Feriado' : 'Adicionar Feriado'}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setShowFormModal(false);
                setEditingId(null);
              }}
            >
              Cancelar
            </Button>
            <Button onClick={() => void saveHoliday()}>{editingId ? 'Salvar' : 'Adicionar'}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Nome do feriado"
            value={form.name}
            onChange={(v) => setForm({ ...form, name: v })}
            placeholder="Ex: Dia do Farmacêutico"
          />
          <Input
            label="Data"
            type="date"
            value={form.date}
            onChange={(v) => setForm({ ...form, date: v })}
          />
          <Select
            label="Abrangência"
            value={form.scope}
            onChange={(v) => setForm({ ...form, scope: v as Holiday['scope'] })}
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
