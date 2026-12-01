import { type Dispatch, type SetStateAction, useState, useEffect, useCallback } from 'react';
import type {
  ActionType,
  RuleCondition,
  ConditionAttribute,
  ConditionOperator,
  ConditionSubject,
  Employee,
  Rule,
  RuleAction,
  RuleType,
  Store,
} from '@/types';
import {
  subjectOptions,
  subjectAttributes,
  textOperators,
  numberOperators,
  booleanOperators,
  attributeValueOptions,
  actionTypeOptions,
  actionTargetOptions,
} from '@/data/mock';
import { regrasService } from '@/services/api';
import { mapRuleFromApi, mapRuleToApi } from '@/services/mappers';
import { Modal } from '@/components/ui/Modal';
import { Button, Badge, Input, Select, Toggle } from '@/components/ui/Form';
import { useToast } from '@/components/ui/Toast';
import { extrairMensagemErro } from '@/utils/apiError';
import { Plus, Pencil, ListChecks, Settings2, ShieldAlert, Trash2, ArrowRight, Zap } from 'lucide-react';

interface RulesScreenProps {
  rules: Rule[];
  setRules: Dispatch<SetStateAction<Rule[]>>;
  stores: Store[];
  employees: Employee[];
  selectedStore: string;
}

type PendingConflict = {
  id: string;
  regra_a_id: string;
  regra_b_id: string;
  descricao_conflito?: string;
  regra_a?: { id?: string; nome?: string; loja_id?: string | null };
  regra_b?: { id?: string; nome?: string; loja_id?: string | null };
};

type ValueOptsCtx = {
  employees: Employee[];
  stores: Store[];
  selectedStore: string;
};

type AttrType = 'text' | 'number' | 'boolean' | 'date_range';

let condCounter = 100;
const newCondId = () => `c${++condCounter}`;

const emptyCondition = (): RuleCondition => ({
  id: newCondId(),
  subject: 'funcionario',
  attribute: 'cargo',
  operator: 'e',
  value: '',
});

const emptyRule: Omit<Rule, 'id'> = {
  name: '',
  type: 'fixa',
  storeId: 'todas',
  priority: 1,
  active: true,
  conditions: [emptyCondition()],
  action: { type: 'bloquear_combinacao', target: 'outro_funcionario_mesmo_atributo', detail: '' },
};

function getAttributeType(subject: string, attribute: string): AttrType {
  const attrs = subjectAttributes[subject] ?? [];
  return (attrs.find((a) => a.value === attribute)?.type as AttrType) ?? 'text';
}

function getOperatorsForAttribute(subject: string, attribute: string) {
  const type = getAttributeType(subject, attribute);
  if (type === 'number') return numberOperators;
  if (type === 'boolean') return booleanOperators;
  return textOperators;
}

function getValueOptionsFor(
  subject: string,
  attribute: string,
  ctx: ValueOptsCtx
): { value: string; label: string }[] | null {
  if (subject === 'funcionario' && attribute === 'identidade') {
    const list = ctx.selectedStore
      ? ctx.employees.filter((e) => e.storeId === ctx.selectedStore)
      : ctx.employees;
    return list.map((e) => ({ value: e.id, label: e.name }));
  }
  if (
    (subject === 'funcionario' && attribute === 'loja') ||
    (subject === 'loja' && attribute === 'identidade')
  ) {
    return ctx.stores.map((s) => ({ value: s.id, label: s.name }));
  }
  return attributeValueOptions[attribute] ?? null;
}

function parseDateRange(value: string): { start: string; end: string } {
  if (!value) return { start: '', end: '' };
  const [start = '', end = ''] = value.split('..');
  return { start, end };
}

function formatDateRange(start: string, end: string): string {
  if (!start && !end) return '';
  return `${start}..${end}`;
}

function resolveValueLabel(c: RuleCondition, ctx: ValueOptsCtx): string {
  if (getAttributeType(c.subject, c.attribute) === 'date_range' && c.value.includes('..')) {
    const [a, b] = c.value.split('..');
    return `${a || '?'} → ${b || '?'}`;
  }
  const opts = getValueOptionsFor(c.subject, c.attribute, ctx);
  return opts?.find((o) => o.value === c.value)?.label ?? (c.value || '...');
}

function describeCondition(c: RuleCondition, ctx: ValueOptsCtx): string {
  const subj = subjectOptions.find((s) => s.value === c.subject)?.label ?? c.subject;
  const attr = subjectAttributes[c.subject]?.find((a) => a.value === c.attribute)?.label ?? c.attribute;
  const op = [...textOperators, ...numberOperators, ...booleanOperators].find((o) => o.value === c.operator)?.label ?? c.operator;
  const val = resolveValueLabel(c, ctx);
  return `${subj} → ${attr} ${op} ${val}`;
}

function describeAction(action: RuleAction): string {
  const t = actionTypeOptions.find((a) => a.value === action.type)?.label ?? action.type;
  const tgt = actionTargetOptions[action.type]?.find((a) => a.value === action.target)?.label ?? action.target;
  let base = `${t}: ${tgt}`;
  if (action.quantity != null && !Number.isNaN(action.quantity)) {
    if (action.type === 'exigir') base += ` (mín. ${action.quantity})`;
    else if (action.type === 'limitar_quantidade') base += ` (máx. ${action.quantity})`;
    else base += ` (${action.quantity})`;
  }
  return base;
}

function regraPertenceALoja(regra: { loja_id?: string | null } | undefined, storeId: string): boolean {
  if (!regra) return false;
  return regra.loja_id == null || String(regra.loja_id) === storeId;
}

export function RulesScreen({
  rules,
  setRules,
  stores,
  employees,
  selectedStore,
}: RulesScreenProps) {
  const { showToast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Rule, 'id'>>(emptyRule);
  const [pendingConflicts, setPendingConflicts] = useState<PendingConflict[]>([]);

  const valueCtx: ValueOptsCtx = { employees, stores, selectedStore };

  const storeOptions = [
    { value: 'todas', label: 'Todas as lojas' },
    ...stores.map((s) => ({ value: s.id, label: s.name })),
  ];

  const fixedRules = rules.filter((r) => r.type === 'fixa');
  const variableRules = rules.filter((r) => r.type === 'variavel');

  const loadConflicts = useCallback(async () => {
    if (!selectedStore) {
      setPendingConflicts([]);
      return;
    }
    try {
      await regrasService.verificarConflitos(selectedStore);
      const res = await regrasService.listarConflitos('pendente');
      setPendingConflicts((res.data ?? []) as PendingConflict[]);
    } catch (err) {
      console.error('Erro ao carregar conflitos:', err);
    }
  }, [selectedStore]);

  useEffect(() => {
    void loadConflicts();
  }, [loadConflicts]);

  const conflictsDaLoja = pendingConflicts.filter((c) => {
    const ruleIds = new Set(
      rules.filter((r) => r.storeId === 'todas' || r.storeId === selectedStore).map((r) => r.id)
    );
    const aOk = regraPertenceALoja(c.regra_a, selectedStore) || ruleIds.has(String(c.regra_a_id));
    const bOk = regraPertenceALoja(c.regra_b, selectedStore) || ruleIds.has(String(c.regra_b_id));
    return aOk && bOk;
  });

  const openNew = () => {
    setForm({ ...emptyRule, conditions: [emptyCondition()] });
    setEditingId(null);
    setShowModal(true);
  };

  const openEdit = (r: Rule) => {
    const { id, ...rest } = r;
    void id;
    setForm({ ...rest, conditions: r.conditions.map((c) => ({ ...c })), action: { ...r.action } });
    setEditingId(r.id);
    setShowModal(true);
  };

  const save = async () => {
    try {
      if (editingId) {
        const res = await regrasService.atualizar(editingId, mapRuleToApi(form));
        const updated = mapRuleFromApi(res.data);
        setRules((prev) => prev.map((r) => (r.id === editingId ? updated : r)));
      } else {
        const res = await regrasService.criar(mapRuleToApi(form));
        const created = mapRuleFromApi(res.data);
        setRules((prev) => [...prev, created]);
      }
      setShowModal(false);
      showToast(editingId ? 'Regra atualizada' : 'Regra criada', 'success');
    } catch (err) {
      console.error('Erro ao salvar regra:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível salvar a regra.'), 'error');
    }
  };

  const toggleActive = async (id: string) => {
    const rule = rules.find((r) => r.id === id);
    if (!rule) return;
    try {
      const { id: _omit, ...rest } = rule;
      const res = await regrasService.atualizar(id, mapRuleToApi({ ...rest, active: !rule.active }));
      const updated = mapRuleFromApi(res.data);
      setRules((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err) {
      console.error('Erro ao atualizar regra:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível atualizar a regra.'), 'error');
    }
  };

  const keepConflictAnyway = async (conflictId: string) => {
    try {
      await regrasService.resolverConflito(conflictId, { resolucao: 'manter_desconsiderando_uma' });
      setPendingConflicts((prev) => prev.filter((c) => c.id !== conflictId));
      showToast('Conflito marcado como resolvido', 'neutral');
    } catch (err) {
      console.error('Erro ao resolver conflito:', err);
      showToast(extrairMensagemErro(err, 'Não foi possível resolver o conflito.'), 'error');
    }
  };

  const nomeRegra = (c: PendingConflict, side: 'a' | 'b') => {
    const embed = side === 'a' ? c.regra_a : c.regra_b;
    if (embed?.nome) return embed.nome;
    const id = side === 'a' ? c.regra_a_id : c.regra_b_id;
    return rules.find((r) => r.id === String(id))?.name ?? 'Regra';
  };

  const storeName = (id: string) => (id === 'todas' ? 'Todas as lojas' : stores.find((s) => s.id === id)?.name ?? '—');

  const updateCondition = (condId: string, patch: Partial<RuleCondition>) => {
    setForm((prev) => ({
      ...prev,
      conditions: prev.conditions.map((c) => {
        if (c.id !== condId) return c;
        const updated = { ...c, ...patch };
        if (patch.subject && patch.subject !== c.subject) {
          const firstAttr = subjectAttributes[patch.subject]?.[0];
          if (firstAttr) {
            updated.attribute = firstAttr.value as ConditionAttribute;
            updated.operator = getOperatorsForAttribute(patch.subject, firstAttr.value)[0]?.value as ConditionOperator;
            updated.value = '';
          }
        }
        if (patch.attribute && patch.attribute !== c.attribute) {
          updated.operator = getOperatorsForAttribute(updated.subject, patch.attribute)[0]?.value as ConditionOperator;
          updated.value = '';
        }
        return updated;
      }),
    }));
  };

  const addCondition = () => {
    setForm((prev) => ({
      ...prev,
      conditions: [...prev.conditions, { ...emptyCondition(), connector: 'E' as const }],
    }));
  };

  const removeCondition = (condId: string) => {
    setForm((prev) => {
      const next = prev.conditions.filter((c) => c.id !== condId);
      return { ...prev, conditions: next.length > 0 ? next : [emptyCondition()] };
    });
  };

  const updateAction = (patch: Partial<Rule['action']>) => {
    setForm((prev) => {
      const nextAction = { ...prev.action, ...patch };
      if (patch.type && patch.type !== 'exigir' && patch.type !== 'limitar_quantidade') {
        delete nextAction.quantity;
      }
      return { ...prev, action: nextAction };
    });
  };

  const renderRuleCard = (r: Rule) => (
    <div
      key={r.id}
      className="bg-gray-900 border border-gray-800 rounded-xl p-4 hover:border-gray-700 transition-colors"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${r.active ? 'bg-blue-500/10 border border-blue-500/30' : 'bg-gray-800 border border-gray-700'}`}>
            <Settings2 size={15} className={r.active ? 'text-blue-400' : 'text-gray-500'} />
          </div>
          <div>
            <h3 className="text-sm font-medium text-white">{r.name}</h3>
            <p className="text-xs text-gray-500">{describeAction(r.action)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {r.active ? <Badge color="green">Ativa</Badge> : <Badge color="gray">Inativa</Badge>}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {r.conditions.map((c, i) => (
          <span key={c.id} className="text-[10px] text-gray-400 bg-gray-800/60 px-2 py-1 rounded font-mono">
            {i > 0 && <span className="text-gray-600 mr-1">{c.connector}</span>}
            {describeCondition(c, valueCtx)}
          </span>
        ))}
      </div>
      <div className="flex items-center gap-2 text-xs text-gray-500 mb-3">
        <span className="bg-gray-800/60 px-2 py-0.5 rounded">{storeName(r.storeId)}</span>
      </div>
      <div className="flex items-center gap-1 pt-3 border-t border-gray-800">
        <button
          onClick={() => openEdit(r)}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white px-2 py-1.5 rounded-lg hover:bg-gray-800 transition-colors"
        >
          <Pencil size={13} /> Editar
        </button>
        <button
          onClick={() => toggleActive(r.id)}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white px-2 py-1.5 rounded-lg hover:bg-gray-800 transition-colors ml-auto"
        >
          {r.active ? 'Desativar' : 'Ativar'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-800 bg-gray-900/50">
        <div className="flex items-center gap-3">
          <ListChecks size={16} className="text-gray-500" />
          <span className="text-sm text-gray-400">{rules.length} regras cadastradas</span>
        </div>
        <Button size="sm" onClick={openNew}>
          <Plus size={14} /> Nova Regra
        </Button>
      </div>

      <div className="flex-1 overflow-auto px-6 py-4 space-y-6">
        {conflictsDaLoja.map((c) => {
          const regraA = rules.find((r) => r.id === String(c.regra_a_id));
          return (
            <div key={c.id} className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <ShieldAlert size={20} className="text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-red-200 mb-1">Conflito entre regras detectado</h3>
                  <p className="text-xs text-red-300/80 mb-3">
                    A regra <span className="font-medium">"{nomeRegra(c, 'a')}"</span> conflita com{' '}
                    <span className="font-medium">"{nomeRegra(c, 'b')}"</span>
                    {c.descricao_conflito ? ` — ${c.descricao_conflito}` : '.'}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        if (regraA) openEdit(regraA);
                      }}
                      disabled={!regraA}
                    >
                      <Pencil size={13} /> Editar regra
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => void keepConflictAnyway(c.id)}>
                      Manter mesmo assim
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Regras Fixas</h2>
            <span className="text-xs text-gray-600">({fixedRules.length})</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {fixedRules.map(renderRuleCard)}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Regras Variáveis</h2>
            <span className="text-xs text-gray-600">({variableRules.length})</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {variableRules.map(renderRuleCard)}
          </div>
        </div>
      </div>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editingId ? 'Editar Regra' : 'Nova Regra'}
        maxWidth="max-w-3xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancelar</Button>
            <Button onClick={() => void save()}>{editingId ? 'Salvar' : 'Cadastrar'}</Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Tipo"
              value={form.type}
              onChange={(v) => setForm({ ...form, type: v as RuleType })}
              options={[
                { value: 'fixa', label: 'Fixa' },
                { value: 'variavel', label: 'Variável' },
              ]}
            />
            <Select
              label="Loja"
              value={form.storeId}
              onChange={(v) => setForm({ ...form, storeId: v })}
              options={storeOptions}
            />
          </div>
          <Input label="Nome da regra" value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Ex: Balconistas fortes não juntos" />
          <div className="flex items-end pb-2">
            <Toggle label="Regra ativa" checked={form.active} onChange={(c) => setForm({ ...form, active: c })} />
          </div>

          <div className="bg-gray-800/30 border border-gray-700 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-6 h-6 rounded-md bg-blue-500/15 border border-blue-500/30 flex items-center justify-center">
                <span className="text-xs font-bold text-blue-400">SE</span>
              </div>
              <span className="text-sm font-medium text-gray-300">Condição</span>
            </div>

            <div className="space-y-2">
              {form.conditions.map((cond, idx) => {
                const attrType = getAttributeType(cond.subject, cond.attribute);
                const operators = getOperatorsForAttribute(cond.subject, cond.attribute);
                const valueOptions = getValueOptionsFor(cond.subject, cond.attribute, valueCtx);
                const availableAttrs = subjectAttributes[cond.subject] ?? [];
                const range = parseDateRange(cond.value);

                return (
                  <div key={cond.id}>
                    {idx > 0 && (
                      <div className="flex items-center gap-2 py-1.5 pl-1">
                        <select
                          value={cond.connector ?? 'E'}
                          onChange={(e) => updateCondition(cond.id, { connector: e.target.value as 'E' | 'OU' })}
                          className="bg-gray-800 border border-gray-700 text-gray-300 text-xs rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                        >
                          <option value="E">E</option>
                          <option value="OU">OU</option>
                        </select>
                        <div className="h-px bg-gray-700 flex-1" />
                      </div>
                    )}

                    <div className="flex items-start gap-2">
                      <div className={`grid gap-2 flex-1 ${attrType === 'date_range' ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5' : 'grid-cols-4'}`}>
                        <Select
                          value={cond.subject}
                          onChange={(v) => updateCondition(cond.id, { subject: v as ConditionSubject })}
                          options={subjectOptions}
                        />
                        <Select
                          value={cond.attribute}
                          onChange={(v) => updateCondition(cond.id, { attribute: v as ConditionAttribute })}
                          options={availableAttrs.map((a) => ({ value: a.value, label: a.label }))}
                        />
                        <Select
                          value={cond.operator}
                          onChange={(v) => updateCondition(cond.id, { operator: v as ConditionOperator })}
                          options={operators}
                        />
                        {attrType === 'date_range' ? (
                          <div className="flex items-center gap-2 sm:col-span-2">
                            <input
                              type="date"
                              value={range.start}
                              onChange={(e) =>
                                updateCondition(cond.id, {
                                  value: formatDateRange(e.target.value, range.end),
                                })
                              }
                              className="flex-1 bg-gray-800 border border-gray-700 text-white text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                            />
                            <span className="text-xs text-gray-500 shrink-0">até</span>
                            <input
                              type="date"
                              value={range.end}
                              onChange={(e) =>
                                updateCondition(cond.id, {
                                  value: formatDateRange(range.start, e.target.value),
                                })
                              }
                              className="flex-1 bg-gray-800 border border-gray-700 text-white text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                            />
                          </div>
                        ) : (
                          <div>
                            {attrType === 'boolean' ? (
                              <Select
                                value={cond.value || 'true'}
                                onChange={(v) => updateCondition(cond.id, { value: v })}
                                options={[
                                  { value: 'true', label: 'Sim' },
                                  { value: 'false', label: 'Não' },
                                ]}
                              />
                            ) : valueOptions ? (
                              <Select
                                value={cond.value}
                                onChange={(v) => updateCondition(cond.id, { value: v })}
                                options={valueOptions}
                                placeholder="Selecione..."
                              />
                            ) : (
                              <Input
                                type={attrType === 'number' ? 'number' : 'text'}
                                value={cond.value}
                                onChange={(v) => updateCondition(cond.id, { value: v })}
                                placeholder="Valor..."
                              />
                            )}
                          </div>
                        )}
                      </div>
                      {form.conditions.length > 1 && (
                        <button
                          onClick={() => removeCondition(cond.id)}
                          className="mt-1 p-2 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors shrink-0"
                          title="Remover condição"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              onClick={addCondition}
              className="mt-3 flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              <Plus size={14} /> Adicionar condição
            </button>
          </div>

          <div className="flex justify-center">
            <ArrowRight size={20} className="text-gray-600 rotate-90" />
          </div>

          <div className="bg-gray-800/30 border border-gray-700 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-6 h-6 rounded-md bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                <Zap size={12} className="text-amber-400" />
              </div>
              <span className="text-sm font-medium text-gray-300">Então (ação)</span>
            </div>

            <div className="space-y-3">
              <Select
                label="Tipo de ação"
                value={form.action.type}
                onChange={(v) => {
                  const firstTarget = actionTargetOptions[v]?.[0]?.value ?? '';
                  updateAction({ type: v as ActionType, target: firstTarget });
                }}
                options={actionTypeOptions}
              />
              <Select
                label="Alvo"
                value={form.action.target}
                onChange={(v) => updateAction({ target: v })}
                options={actionTargetOptions[form.action.type] ?? []}
              />
              {(form.action.type === 'exigir' || form.action.type === 'limitar_quantidade') && (
                <div>
                  <Input
                    label="Quantidade"
                    type="number"
                    value={form.action.quantity != null ? String(form.action.quantity) : ''}
                    onChange={(v) =>
                      updateAction({
                        quantity: v === '' ? undefined : Number(v),
                      })
                    }
                    placeholder={form.action.type === 'exigir' ? 'Ex: 2' : 'Ex: 3'}
                  />
                  <p className="mt-1 text-[11px] text-gray-500">
                    {form.action.type === 'exigir' ? 'mínimo' : 'máximo'}
                  </p>
                </div>
              )}
              <Input
                label="Detalhe / mensagem (opcional)"
                value={form.action.detail}
                onChange={(v) => updateAction({ detail: v })}
                placeholder="Ex: Evitar dois balconistas fortes no mesmo turno"
              />
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export type { Dispatch, SetStateAction };
