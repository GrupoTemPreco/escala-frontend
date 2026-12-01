import type { Employee, Holiday, Rule, Store } from '@/types';

let condId = 0;
const cid = () => `c${++condId}`;

export const stores: Store[] = [
  { id: 's1', name: 'FarmáCentral - Centro', code: 'FC-001', openTime: '07:00', closeTime: '22:00', active: true },
  { id: 's2', name: 'FarmáCentral - Norte', code: 'FC-002', openTime: '08:00', closeTime: '22:00', active: true },
  { id: 's3', name: 'FarmáCentral - Sul', code: 'FC-003', openTime: '08:00', closeTime: '21:00', active: true },
  { id: 's4', name: 'FarmáCentral - Praia', code: 'FC-004', openTime: '07:00', closeTime: '23:00', active: false },
];

export const employees: Employee[] = [
  { id: 'e1', name: 'Ana Souza', registration: '10231', role: 'Balconista', storeId: 's1', salesProfileId: '', regime: '6x1', shift: 'manha', weeklyHours: 44, fixedDayOff: 'Terça', canCoverOtherStores: true, status: 'ativo', phone: '(11) 98888-1111' },
  { id: 'e2', name: 'Bruno Lima', registration: '10232', role: 'Balconista', storeId: 's1', salesProfileId: '', regime: '6x1', shift: 'tarde', weeklyHours: 44, fixedDayOff: 'Quarta', canCoverOtherStores: false, status: 'ativo', phone: '(11) 98888-2222' },
  { id: 'e3', name: 'Carla Dias', registration: '10233', role: 'Farmacêutico', storeId: 's1', salesProfileId: '', regime: '6x1', shift: 'manha', weeklyHours: 40, fixedDayOff: 'Domingo', canCoverOtherStores: false, status: 'ativo', phone: '(11) 98888-3333' },
  { id: 'e4', name: 'Diego Martins', registration: '10234', role: 'Gerente', storeId: 's1', salesProfileId: '', regime: '6x1', shift: 'tarde', weeklyHours: 44, fixedDayOff: 'Sábado', canCoverOtherStores: false, status: 'ativo', phone: '(11) 98888-4444' },
  { id: 'e5', name: 'Eva Ribeiro', registration: '10235', role: 'Balconista', storeId: 's1', salesProfileId: '', regime: '6x1', shift: 'noite', weeklyHours: 36, fixedDayOff: 'Segunda', canCoverOtherStores: true, status: 'ativo', phone: '(11) 98888-5555' },
  { id: 'e6', name: 'Felipe Castro', registration: '10236', role: 'Balconista', storeId: 's2', salesProfileId: '', regime: '6x1', shift: 'manha', weeklyHours: 44, fixedDayOff: 'Quinta', canCoverOtherStores: true, status: 'ativo', phone: '(11) 98888-6666' },
  { id: 'e7', name: 'Gina Pereira', registration: '10237', role: 'Farmacêutico', storeId: 's2', salesProfileId: '', regime: '6x1', shift: 'tarde', weeklyHours: 40, fixedDayOff: 'Domingo', canCoverOtherStores: false, status: 'ativo', phone: '(11) 98888-7777' },
  { id: 'e8', name: 'Hugo Nunes', registration: '10238', role: 'Gerente', storeId: 's2', salesProfileId: '', regime: '6x1', shift: 'manha', weeklyHours: 44, fixedDayOff: 'Sábado', canCoverOtherStores: false, status: 'inativo', phone: '(11) 98888-8888' },
];

export const holidays: Holiday[] = [
  { id: 'h1', date: '2026-01-01', name: 'Confraternização Universal', scope: 'nacional', storeClosures: { s1: true, s2: true, s3: true, s4: true } },
  { id: 'h2', date: '2026-02-16', name: 'Carnaval', scope: 'nacional', storeClosures: { s1: false, s2: false, s3: true, s4: true } },
  { id: 'h3', date: '2026-04-03', name: 'Paixão de Cristo', scope: 'nacional', storeClosures: { s1: true, s2: true, s3: true, s4: true } },
  { id: 'h4', date: '2026-04-21', name: 'Tiradentes', scope: 'nacional', storeClosures: { s1: true, s2: true, s3: true, s4: true } },
  { id: 'h5', date: '2026-05-01', name: 'Dia do Trabalho', scope: 'nacional', storeClosures: { s1: true, s2: true, s3: true, s4: true } },
  { id: 'h6', date: '2026-09-07', name: 'Independência do Brasil', scope: 'nacional', storeClosures: { s1: true, s2: true, s3: true, s4: true } },
  { id: 'h7', date: '2026-10-12', name: 'Nossa Senhora Aparecida', scope: 'nacional', storeClosures: { s1: true, s2: true, s3: true, s4: true } },
  { id: 'h8', date: '2026-11-02', name: 'Finados', scope: 'nacional', storeClosures: { s1: true, s2: true, s3: true, s4: true } },
  { id: 'h9', date: '2026-11-15', name: 'Proclamação da República', scope: 'nacional', storeClosures: { s1: true, s2: true, s3: true, s4: true } },
  { id: 'h10', date: '2026-12-25', name: 'Natal', scope: 'nacional', storeClosures: { s1: true, s2: true, s3: true, s4: true } },
  { id: 'h11', date: '2026-07-09', name: 'Revolução Constitucionalista', scope: 'estadual', storeClosures: { s1: false, s2: false, s3: false, s4: false } },
  { id: 'h12', date: '2026-01-25', name: 'Aniversário de São Paulo', scope: 'municipal', storeClosures: { s1: false, s2: false, s3: false, s4: false } },
];

export const rules: Rule[] = [
  {
    id: 'r1',
    name: 'Balconistas fortes não juntos',
    type: 'fixa',
    storeId: 's1',
    priority: 1,
    active: true,
    conditions: [
      { id: cid(), subject: 'funcionario', attribute: 'cargo', operator: 'e', value: 'Balconista' },
      { id: cid(), subject: 'funcionario', attribute: 'perfil_venda', operator: 'e', value: 'forte', connector: 'E' },
    ],
    action: { type: 'bloquear_combinacao', target: 'outro_funcionario_mesmo_atributo', detail: 'Evitar dois balconistas fortes no mesmo turno' },
  },
  {
    id: 'r2',
    name: 'Carga máxima 44h semanais',
    type: 'fixa',
    storeId: 'todas',
    priority: 1,
    active: true,
    conditions: [
      { id: cid(), subject: 'funcionario', attribute: 'carga_horaria', operator: 'maior_que', value: '44' },
    ],
    action: { type: 'gerar_alerta', target: 'funcionario', detail: 'Carga horária excede o limite legal de 44h' },
  },
  {
    id: 'r3',
    name: '11h entre turnos',
    type: 'fixa',
    storeId: 'todas',
    priority: 2,
    active: true,
    conditions: [
      { id: cid(), subject: 'turno', attribute: 'turno_manha', operator: 'e', value: 'manha' },
    ],
    action: { type: 'bloquear_combinacao', target: 'turno_anterior', detail: 'Mínimo de 11h de descanso entre turnos' },
  },
  {
    id: 'r4',
    name: 'Folga aos domingos (mín. 1/mês)',
    type: 'variavel',
    storeId: 's1',
    priority: 3,
    active: true,
    conditions: [
      { id: cid(), subject: 'dia', attribute: 'eh_domingo', operator: 'e', value: 'true' },
    ],
    action: { type: 'limitar_quantidade', target: 'domingos_trabalhados', detail: 'Máximo de 3 domingos trabalhados por mês' },
  },
  {
    id: 'r5',
    name: 'Mín. 3 funcionários por turno',
    type: 'variavel',
    storeId: 's2',
    priority: 2,
    active: false,
    conditions: [
      { id: cid(), subject: 'turno', attribute: 'turno_tarde', operator: 'e', value: 'tarde' },
    ],
    action: { type: 'exigir', target: 'min_funcionarios', detail: 'Mínimo de 3 funcionários escalados no turno da tarde' },
  },
  {
    id: 'r6',
    name: 'Descanso semanal remunerado',
    type: 'fixa',
    storeId: 'todas',
    priority: 1,
    active: true,
    conditions: [
      { id: cid(), subject: 'funcionario', attribute: 'folga_fixa', operator: 'e', value: 'Domingo' },
    ],
    action: { type: 'exigir', target: 'folga_semanal', detail: 'Garantir 1 dia de folga por semana' },
  },
];

export const roleOptions = ['Balconista', 'Farmacêutico', 'Gerente', 'Auxiliar', 'Caixa', 'Estagiário'];
export const salesProfileOptions: { value: string; label: string }[] = [
  { value: 'forte', label: 'Forte' },
  { value: 'medio', label: 'Médio' },
  { value: 'tecnico', label: 'Técnico' },
  { value: 'aprendiz', label: 'Aprendiz' },
];
export const shiftOptions: { value: string; label: string }[] = [
  { value: 'manha', label: 'Manhã' },
  { value: 'tarde', label: 'Tarde' },
  { value: 'noite', label: 'Noite' },
];
export const weekDays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

// SE/ENTÃO builder configuration

export const subjectOptions: { value: string; label: string }[] = [
  { value: 'funcionario', label: 'Funcionário' },
  { value: 'loja', label: 'Loja' },
  { value: 'dia', label: 'Dia' },
  { value: 'periodo', label: 'Período' },
  { value: 'turno', label: 'Turno' },
  { value: 'feriado', label: 'Feriado' },
  { value: 'mes', label: 'Mês' },
];

export const subjectAttributes: Record<string, { value: string; label: string; type: 'text' | 'number' | 'boolean' | 'date_range' }[]> = {
  funcionario: [
    { value: 'identidade', label: 'É este funcionário', type: 'text' },
    { value: 'cargo', label: 'Cargo', type: 'text' },
    { value: 'perfil_venda', label: 'Perfil de venda', type: 'text' },
    { value: 'turno_principal', label: 'Turno principal', type: 'text' },
    { value: 'folga_fixa', label: 'Folga fixa da semana', type: 'text' },
    { value: 'carga_horaria', label: 'Carga horária semanal', type: 'number' },
    { value: 'regime_jornada', label: 'Regime de jornada', type: 'text' },
    { value: 'loja', label: 'Loja onde trabalha', type: 'text' },
    { value: 'pode_cobrir_outras_lojas', label: 'Pode cobrir outras lojas', type: 'boolean' },
  ],
  loja: [
    { value: 'identidade', label: 'É esta loja', type: 'text' },
    { value: 'fecha_feriado', label: 'Fecha no feriado', type: 'boolean' },
    { value: 'horario_funcionamento', label: 'Horário de funcionamento', type: 'text' },
  ],
  dia: [
    { value: 'eh_feriado', label: 'É feriado', type: 'boolean' },
    { value: 'eh_domingo', label: 'É domingo', type: 'boolean' },
    { value: 'dia_da_semana', label: 'Dia da semana', type: 'text' },
    { value: 'semana_par_ou_impar', label: 'Semana do mês é par/ímpar', type: 'text' },
    { value: 'dia_do_mes', label: 'Dia do mês', type: 'number' },
  ],
  periodo: [
    { value: 'mes_especifico', label: 'É este mês', type: 'text' },
    { value: 'intervalo_datas', label: 'Está entre duas datas', type: 'date_range' },
  ],
  turno: [
    { value: 'turno_manha', label: 'Manhã', type: 'text' },
    { value: 'turno_tarde', label: 'Tarde', type: 'text' },
    { value: 'turno_noite', label: 'Noite', type: 'text' },
  ],
  feriado: [
    { value: 'eh_feriado', label: 'É feriado', type: 'boolean' },
  ],
  mes: [
    { value: 'mes_contem_feriado', label: 'Contém feriado', type: 'boolean' },
  ],
};

export const textOperators = [
  { value: 'e', label: 'é' },
  { value: 'nao_e', label: 'não é' },
  { value: 'contem', label: 'contém' },
];

export const numberOperators = [
  { value: 'maior_que', label: 'maior que' },
  { value: 'menor_que', label: 'menor que' },
  { value: 'igual_a', label: 'igual a' },
];

export const booleanOperators = [
  { value: 'e', label: 'é' },
  { value: 'nao_e', label: 'não é' },
];

export const attributeValueOptions: Record<string, { value: string; label: string }[]> = {
  cargo: [
    { value: 'Balconista', label: 'Balconista' },
    { value: 'Farmacêutico', label: 'Farmacêutico' },
    { value: 'Gerente', label: 'Gerente' },
    { value: 'Auxiliar', label: 'Auxiliar' },
    { value: 'Caixa', label: 'Caixa' },
    { value: 'Estagiário', label: 'Estagiário' },
  ],
  perfil_venda: [
    { value: 'forte', label: 'Forte' },
    { value: 'medio', label: 'Médio' },
    { value: 'tecnico', label: 'Técnico' },
    { value: 'aprendiz', label: 'Aprendiz' },
  ],
  regime_jornada: [
    { value: '6x1', label: '6x1' },
    { value: '5x2', label: '5x2' },
  ],
  turno_principal: [
    { value: 'manha', label: 'Manhã' },
    { value: 'tarde', label: 'Tarde' },
    { value: 'noite', label: 'Noite' },
  ],
  folga_fixa: [
    { value: 'Domingo', label: 'Domingo' },
    { value: 'Segunda', label: 'Segunda' },
    { value: 'Terça', label: 'Terça' },
    { value: 'Quarta', label: 'Quarta' },
    { value: 'Quinta', label: 'Quinta' },
    { value: 'Sexta', label: 'Sexta' },
    { value: 'Sábado', label: 'Sábado' },
  ],
  dia_da_semana: [
    { value: 'Domingo', label: 'Domingo' },
    { value: 'Segunda', label: 'Segunda' },
    { value: 'Terça', label: 'Terça' },
    { value: 'Quarta', label: 'Quarta' },
    { value: 'Quinta', label: 'Quinta' },
    { value: 'Sexta', label: 'Sexta' },
    { value: 'Sábado', label: 'Sábado' },
  ],
  semana_par_ou_impar: [
    { value: 'par', label: 'Par' },
    { value: 'impar', label: 'Ímpar' },
  ],
  mes_especifico: [
    { value: '1', label: 'Janeiro' },
    { value: '2', label: 'Fevereiro' },
    { value: '3', label: 'Março' },
    { value: '4', label: 'Abril' },
    { value: '5', label: 'Maio' },
    { value: '6', label: 'Junho' },
    { value: '7', label: 'Julho' },
    { value: '8', label: 'Agosto' },
    { value: '9', label: 'Setembro' },
    { value: '10', label: 'Outubro' },
    { value: '11', label: 'Novembro' },
    { value: '12', label: 'Dezembro' },
  ],
  turno_manha: [{ value: 'manha', label: 'Manhã' }],
  turno_tarde: [{ value: 'tarde', label: 'Tarde' }],
  turno_noite: [{ value: 'noite', label: 'Noite' }],
};

export const actionTypeOptions: { value: string; label: string }[] = [
  { value: 'bloquear_combinacao', label: 'Bloquear combinação' },
  { value: 'exigir', label: 'Exigir' },
  { value: 'limitar_quantidade', label: 'Limitar quantidade' },
  { value: 'gerar_alerta', label: 'Gerar alerta' },
];

export const actionTargetOptions: Record<string, { value: string; label: string }[]> = {
  bloquear_combinacao: [
    { value: 'nao_trabalhar', label: 'Não trabalha nesse dia' },
    { value: 'outro_funcionario_mesmo_atributo', label: 'Outro funcionário com mesmo atributo' },
    { value: 'mesmo_turno', label: 'Mesmo turno' },
    { value: 'mesmo_dia', label: 'Mesmo dia' },
  ],
  exigir: [
    { value: 'min_funcionarios', label: 'Mínimo de funcionários' },
    { value: 'folga_semanal', label: 'Folga semanal' },
    { value: 'cargo_especifico', label: 'Cargo específico no turno' },
    { value: 'min_perfil_forte_por_turno', label: 'Mínimo de perfil forte por turno' },
    { value: 'presenca_farmaceutico', label: 'Presença obrigatória de farmacêutico' },
  ],
  limitar_quantidade: [
    { value: 'domingos_trabalhados', label: 'Domingos trabalhados no mês' },
    { value: 'dias_consecutivos', label: 'Dias consecutivos trabalhados' },
    { value: 'horas_extras', label: 'Horas extras no mês' },
    { value: 'funcionarios_por_cargo_por_turno', label: 'Funcionários de um cargo por turno' },
    { value: 'funcionarios_por_perfil_por_turno', label: 'Funcionários de um perfil por turno' },
    { value: 'funcionarios_por_dia', label: 'Funcionários por dia' },
  ],
  gerar_alerta: [
    { value: 'funcionario', label: 'Funcionário' },
    { value: 'turno', label: 'Turno' },
    { value: 'loja', label: 'Loja' },
  ],
};

export const monthNames = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
