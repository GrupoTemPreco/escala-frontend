import { useEffect, useState } from 'react';
import type { VacationPeriod } from '@/types';
import { feriasService } from '@/services/api';
import { mapVacationFromApi } from '@/services/mappers';
import { Button, Input } from '@/components/ui/Form';
import { useToast } from '@/components/ui/Toast';
import { extrairMensagemErro } from '@/utils/apiError';
import { Sun, Trash2, AlertTriangle } from 'lucide-react';

function formatBR(d: string) {
  const [a, m, dia] = d.split('-');
  return `${dia}/${m}/${a}`;
}

function duracao(ini: string, fim: string) {
  return Math.round((new Date(fim + 'T00:00:00').getTime() - new Date(ini + 'T00:00:00').getTime()) / 86400000) + 1;
}

/** Férias do funcionário: lista, adiciona e remove períodos. Avisos da CLT não bloqueiam. */
export function VacationSection({ employeeId }: { employeeId: string }) {
  const { showToast } = useToast();
  const [periods, setPeriods] = useState<VacationPeriod[]>([]);
  const [loading, setLoading] = useState(true);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [note, setNote] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let ativo = true;
    setLoading(true);
    feriasService
      .listar(employeeId)
      .then((res) => {
        if (ativo) setPeriods((res.data ?? []).map(mapVacationFromApi));
      })
      .catch((err) => showToast(extrairMensagemErro(err, 'Não foi possível carregar as férias.'), 'error'))
      .finally(() => ativo && setLoading(false));
    return () => {
      ativo = false;
    };
  }, [employeeId, showToast]);

  const add = async () => {
    if (!start || !end) {
      showToast('Preencha início e fim das férias', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await feriasService.criar({
        funcionario_id: employeeId,
        data_inicio: start,
        data_fim: end,
        observacao: note || null,
      });
      setPeriods((prev) => [mapVacationFromApi(res.data), ...prev].sort((a, b) => b.start.localeCompare(a.start)));
      setWarnings(res.data.warnings ?? []);
      setStart('');
      setEnd('');
      setNote('');
      showToast('Férias cadastradas', 'success');
    } catch (err) {
      showToast(extrairMensagemErro(err, 'Não foi possível cadastrar as férias.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await feriasService.remover(id);
      setPeriods((prev) => prev.filter((p) => p.id !== id));
      setWarnings([]);
    } catch (err) {
      showToast(extrairMensagemErro(err, 'Não foi possível remover as férias.'), 'error');
    }
  };

  return (
    <div className="col-span-2 border-t border-gray-800 pt-4 mt-2">
      <div className="flex items-center gap-2 mb-3">
        <Sun size={15} className="text-emerald-400" />
        <span className="text-sm font-medium text-white">Férias</span>
        <span className="text-xs text-gray-500">o motor marca esses dias como férias e não escala a pessoa</span>
      </div>

      {loading ? (
        <p className="text-xs text-gray-500">Carregando...</p>
      ) : periods.length === 0 ? (
        <p className="text-xs text-gray-500 mb-3">Nenhum período cadastrado.</p>
      ) : (
        <ul className="space-y-1.5 mb-3">
          {periods.map((p) => (
            <li key={p.id} className="flex items-center justify-between bg-gray-800/60 border border-gray-700 rounded-lg px-3 py-2">
              <span className="text-sm text-gray-200">
                {formatBR(p.start)} a {formatBR(p.end)}
                <span className="text-xs text-gray-500 ml-2">{duracao(p.start, p.end)} dias</span>
                {p.note && <span className="text-xs text-gray-500 ml-2">· {p.note}</span>}
              </span>
              <button
                type="button"
                onClick={() => remove(p.id)}
                className="p-1 text-gray-500 hover:text-red-400 transition-colors"
                title="Remover"
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {warnings.length > 0 && (
        <div className="mb-3 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 space-y-1">
          {warnings.map((w) => (
            <p key={w} className="text-xs text-amber-300 flex items-start gap-1.5">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {w}
            </p>
          ))}
        </div>
      )}

      <div className="grid grid-cols-[1fr_1fr_1.4fr_auto] gap-2 items-end">
        <Input label="Início" type="date" value={start} onChange={setStart} />
        <Input label="Fim" type="date" value={end} onChange={setEnd} />
        <Input label="Observação" value={note} onChange={setNote} placeholder="Opcional" />
        <Button size="sm" onClick={add} disabled={saving}>
          Adicionar
        </Button>
      </div>
    </div>
  );
}
