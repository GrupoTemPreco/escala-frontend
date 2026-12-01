import type { Employee, Holiday, Rule, Store, VacationPeriod } from '@/types';

// Converte o formato que vem do backend (português) pro formato do front (inglês)
export function mapStoreFromApi(row: any): Store {
  return {
    id: String(row.id),
    name: row.nome,
    code: row.codigo ?? '',
    openTime: row.horario_abertura ?? '',
    closeTime: row.horario_fechamento ?? '',
    active: row.ativo,
  };
}

// Converte o formato do front (inglês) pro formato que o backend espera (português)
export function mapStoreToApi(store: Omit<Store, 'id'>) {
  return {
    nome: store.name,
    codigo: store.code,
    horario_abertura: store.openTime,
    horario_fechamento: store.closeTime,
    ativo: store.active,
  };
}

export function mapEmployeeFromApi(row: any): Employee {
  return {
    id: String(row.id),
    name: row.nome,
    registration: row.matricula ?? '',
    role: row.cargo ?? '',
    storeId: String(row.loja_id ?? ''),
    salesProfileId: row.perfil_venda_id ? String(row.perfil_venda_id) : '',
    shift: (row.turno_principal as Employee['shift']) ?? 'manha',
    weeklyHours: row.carga_horaria_semanal ?? 0,
    fixedDayOff: row.folga_fixa_semana ?? '',
    canCoverOtherStores: row.pode_cobrir_outras_lojas ?? false,
    status: (row.status as Employee['status']) ?? 'ativo',
    phone: row.telefone ?? '',
    horarioPadrao: row.horario_padrao ?? null,
    regime: row.regime_jornada === '5x2' ? '5x2' : '6x1',
  };
}

export function mapVacationFromApi(row: any): VacationPeriod {
  return {
    id: String(row.id),
    employeeId: String(row.funcionario_id),
    start: String(row.data_inicio).slice(0, 10),
    end: String(row.data_fim).slice(0, 10),
    note: row.observacao ?? '',
  };
}

export function mapEmployeeToApi(emp: Omit<Employee, 'id'>) {
  return {
    nome: emp.name,
    matricula: emp.registration,
    loja_id: emp.storeId,
    cargo: emp.role,
    perfil_venda_id: emp.salesProfileId || null,
    turno_principal: emp.shift,
    carga_horaria_semanal: emp.weeklyHours,
    folga_fixa_semana: emp.fixedDayOff,
    pode_cobrir_outras_lojas: emp.canCoverOtherStores,
    status: emp.status,
    telefone: emp.phone,
    horario_padrao: emp.horarioPadrao || null,
    regime_jornada: emp.regime,
  };
}

export function mapHolidayFromApi(row: any, storeIds: string[]): Holiday {
  const storeClosures: Record<string, boolean> = {};
  storeIds.forEach((id) => {
    const cfg = (row.configuracoes ?? []).find((c: any) => String(c.loja_id) === id);
    storeClosures[id] = cfg?.loja_fecha ?? false;
  });
  return {
    id: String(row.id),
    date: row.data,
    name: row.nome,
    scope: (row.tipo as Holiday['scope']) ?? 'nacional',
    personalizado: row.personalizado !== false,
    storeClosures,
  };
}

export function mapHolidayToApi(h: { name: string; date: string; scope: Holiday['scope'] }) {
  return {
    data: h.date,
    nome: h.name,
    tipo: h.scope,
    recorrente: false,
    personalizado: true,
  };
}

export function mapRuleFromApi(row: any): Rule {
  const acao = row.acao ?? {};
  return {
    id: String(row.id),
    name: row.nome,
    type: row.tipo,
    storeId: row.loja_id ? String(row.loja_id) : 'todas',
    priority: row.prioridade,
    active: row.ativo,
    conditions: row.condicao?.conditions ?? [],
    action: {
      type: acao.type ?? 'bloquear_combinacao',
      target: acao.target ?? '',
      detail: acao.detail ?? '',
      ...(acao.quantity != null ? { quantity: Number(acao.quantity) } : {}),
    },
  };
}

export function mapRuleToApi(r: Omit<Rule, 'id'>, opts?: { includePriority?: boolean }) {
  const payload: Record<string, unknown> = {
    loja_id: r.storeId === 'todas' ? null : r.storeId,
    tipo: r.type,
    nome: r.name,
    condicao: { conditions: r.conditions },
    acao: {
      type: r.action.type,
      target: r.action.target,
      detail: r.action.detail,
      ...(r.action.quantity != null ? { quantity: r.action.quantity } : {}),
    },
    ativo: r.active,
  };
  if (opts?.includePriority) {
    payload.prioridade = r.priority;
  }
  return payload;
}