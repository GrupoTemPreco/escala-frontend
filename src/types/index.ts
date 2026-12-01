export type Screen = 'calendario' | 'funcionarios' | 'lojas' | 'feriados' | 'regras';

export type DayType = 'trabalho' | 'folga' | 'atestado' | 'falta' | 'ferias' | 'compensatoria' | 'vazio';

export type WorkRegime = '6x1' | '5x2';

export type Shift = 'manha' | 'tarde' | 'noite';

export type SalesProfile = 'forte' | 'medio' | 'tecnico' | 'aprendiz';

export interface Store {
  id: string;
  name: string;
  code: string;
  openTime: string;
  closeTime: string;
  active: boolean;
}

export interface Employee {
  id: string;
  name: string;
  registration: string;
  role: string;
  storeId: string;
  salesProfileId: string; // agora referencia um perfil real (perfis_venda.id)
  shift: Shift;
  weeklyHours: number;
  fixedDayOff: string;
  canCoverOtherStores: boolean;
  status: 'ativo' | 'inativo';
  phone: string;
  /** Horário padrão de entrada (HH:MM), usado ao marcar trabalho */
  horarioPadrao?: string | null;
  /** Regime de jornada: 6x1 (padrão hoje) ou 5x2 */
  regime: WorkRegime;
}

export interface VacationPeriod {
  id: string;
  employeeId: string;
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
  note: string;
}

export interface Holiday {
  id: string;
  date: string;
  name: string;
  scope: 'nacional' | 'estadual' | 'municipal';
  /** false = feriado oficial (não editável); true/omitido = personalizado */
  personalizado?: boolean;
  storeClosures: Record<string, boolean>;
}

export type RuleType = 'fixa' | 'variavel';

// SE/ENTÃO condition builder types

export type ConditionSubject = 'funcionario' | 'loja' | 'dia' | 'periodo' | 'turno' | 'feriado' | 'mes';

export type ConditionAttribute =
  | 'cargo'
  | 'perfil_venda'
  | 'turno_principal'
  | 'folga_fixa'
  | 'carga_horaria'
  | 'regime_jornada'
  | 'identidade'
  | 'loja'
  | 'pode_cobrir_outras_lojas'
  | 'fecha_feriado'
  | 'horario_funcionamento'
  | 'eh_feriado'
  | 'eh_domingo'
  | 'dia_da_semana'
  | 'semana_par_ou_impar'
  | 'dia_do_mes'
  | 'mes_especifico'
  | 'intervalo_datas'
  | 'turno_manha'
  | 'turno_tarde'
  | 'turno_noite'
  | 'mes_contem_feriado';

export type ConditionOperator = 'e' | 'nao_e' | 'contem' | 'maior_que' | 'menor_que' | 'igual_a';

export type ConditionConnector = 'E' | 'OU';

export interface RuleCondition {
  id: string;
  subject: ConditionSubject;
  attribute: ConditionAttribute;
  operator: ConditionOperator;
  value: string;
  connector?: ConditionConnector;
}

export type ActionType = 'bloquear_combinacao' | 'exigir' | 'limitar_quantidade' | 'gerar_alerta';

export interface RuleAction {
  type: ActionType;
  target: string;
  detail: string;
  quantity?: number;
}

export interface Rule {
  id: string;
  name: string;
  type: RuleType;
  storeId: string | 'todas';
  priority: number;
  active: boolean;
  conditions: RuleCondition[];
  action: RuleAction;
}
