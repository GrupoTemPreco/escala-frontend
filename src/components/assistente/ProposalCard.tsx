/* eslint-disable @typescript-eslint/no-explicit-any -- payloads das propostas variam por tipo */
import type { AssistantProposal, Employee, Store } from '@/types';
import { Button, Badge } from '@/components/ui/Form';
import {
  actionTargetOptions,
  actionTypeOptions,
  attributeValueOptions,
  monthNames,
  subjectAttributes,
  subjectOptions,
} from '@/data/mock';
import { dayTypeConfig } from '@/components/calendar/dayTypeConfig';
import { CheckCircle2, X, Loader2, ListChecks, Settings2, CalendarDays, ArrowLeftRight, AlertTriangle } from 'lucide-react';
import type { DayType } from '@/types';
import { rotuloLoja } from '@/utils/loja';

interface ProposalCardProps {
  proposta: AssistantProposal;
  stores: Store[];
  employees: Employee[];
  ocupado: boolean;
  onConfirmar: (p: AssistantProposal) => void;
  onDescartar: (p: AssistantProposal) => void;
}

const OPERADOR: Record<string, string> = {
  e: 'é',
  nao_e: 'não é',
  contem: 'contém',
  maior_que: 'maior que',
  menor_que: 'menor que',
  igual_a: 'igual a',
};

const PARAMETRO_LABEL: Record<string, string> = {
  domingo_substitui_folga: 'Domingo de folga substitui a folga da semana',
  domingo_folga_intervalo_semanas: 'Folga no domingo a cada (semanas, no máximo)',
  modo_folgas_5x2: 'Folgas do 5x2',
  max_dias_consecutivos: 'Máximo de dias seguidos trabalhando',
};

const MODO_5X2: Record<string, string> = {
  fixa_mais_variavel: 'folga fixa + 1 escolhida pelo sistema',
  duas_variaveis: 'as 2 escolhidas pelo sistema',
};

const TITULO: Record<AssistantProposal['tipo'], { label: string; icon: typeof ListChecks }> = {
  regra: { label: 'Nova regra', icon: ListChecks },
  parametros: { label: 'Parâmetros de folga', icon: Settings2 },
  gerar_escala: { label: 'Gerar escala', icon: CalendarDays },
  alterar_celulas: { label: 'Trocar dias', icon: ArrowLeftRight },
};

function formatarData(iso: string) {
  const [, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}`;
}

function nomeLoja(stores: Store[], id: unknown) {
  if (id == null) return 'todas as lojas';
  const loja = stores.find((s) => s.id === String(id));
  return loja ? rotuloLoja(loja) : `loja ${id}`;
}

function valorLegivel(attribute: string, value: string, stores: Store[], employees: Employee[], subject: string) {
  if (attribute === 'identidade' && subject === 'funcionario') return employees.find((e) => e.id === value)?.name ?? value;
  if (attribute === 'identidade' && subject === 'loja') return nomeLoja(stores, value);
  if (attribute === 'loja') return nomeLoja(stores, value);
  if (value === 'true') return 'sim';
  if (value === 'false') return 'não';
  if (attribute === 'intervalo_datas') {
    const [a, b] = value.split('..');
    return a && b ? `${formatarData(a)} a ${formatarData(b)}` : value;
  }
  return attributeValueOptions[attribute]?.find((o) => o.value === value)?.label ?? value;
}

function DetalheRegra({ p, stores, employees }: { p: any; stores: Store[]; employees: Employee[] }) {
  const conds: any[] = p?.condicao?.conditions ?? [];
  const acao = p?.acao ?? {};
  const tipoAcao = actionTypeOptions.find((a) => a.value === acao.type)?.label ?? acao.type;
  const alvo = actionTargetOptions[acao.type]?.find((t) => t.value === acao.target)?.label ?? acao.target;
  return (
    <div className="space-y-1.5 text-xs">
      <p className="text-gray-400">
        <span className="font-semibold text-gray-300">SE </span>
        {conds.length === 0
          ? 'sempre (vale para todos)'
          : conds.map((c, i) => {
              const sujeito = subjectOptions.find((s) => s.value === c.subject)?.label ?? c.subject;
              const atributo = subjectAttributes[c.subject]?.find((a) => a.value === c.attribute)?.label ?? c.attribute;
              return (
                <span key={c.id ?? i}>
                  {i > 0 && <span className="font-semibold text-gray-300"> {c.connector === 'OU' ? 'OU' : 'E'} </span>}
                  {sujeito} · {atributo} {OPERADOR[c.operator] ?? c.operator}{' '}
                  <span className="text-white">{valorLegivel(c.attribute, String(c.value), stores, employees, c.subject)}</span>
                </span>
              );
            })}
      </p>
      <p className="text-gray-400">
        <span className="font-semibold text-gray-300">ENTÃO </span>
        {tipoAcao}: <span className="text-white">{alvo}</span>
        {acao.quantity != null && <> — quantidade <span className="text-white">{acao.quantity}</span></>}
      </p>
      <p className="text-gray-500">Vale para: {nomeLoja(stores, p?.loja_id)}</p>
    </div>
  );
}

function DetalheParametros({ p, stores }: { p: any; stores: Store[] }) {
  const { loja_id, ...mudancas } = p ?? {};
  return (
    <div className="space-y-1 text-xs">
      {Object.entries(mudancas).map(([k, v]) => (
        <p key={k} className="text-gray-400">
          {PARAMETRO_LABEL[k] ?? k}:{' '}
          <span className="text-white">
            {typeof v === 'boolean' ? (v ? 'sim' : 'não') : k === 'modo_folgas_5x2' ? MODO_5X2[String(v)] ?? String(v) : String(v)}
          </span>
        </p>
      ))}
      <p className="text-gray-500">Vale para: {loja_id == null ? 'a rede toda' : nomeLoja(stores, loja_id)}</p>
    </div>
  );
}

function DetalheGerar({ p, stores }: { p: any; stores: Store[] }) {
  return (
    <div className="space-y-1 text-xs text-gray-400">
      <p>
        Loja: <span className="text-white">{nomeLoja(stores, p?.loja_id)}</span>
      </p>
      <p>
        Mês: <span className="text-white">{monthNames[(Number(p?.mes) || 1) - 1]} de {p?.ano}</span>
      </p>
      <p>
        Modo:{' '}
        <span className="text-white">
          {p?.modo === 'completar_vazios'
            ? 'só preencher os dias vazios'
            : 'refazer o rascunho do mês (mantém o que foi marcado à mão ou já confirmado)'}
        </span>
      </p>
      <p className="text-gray-500">A escala fica como rascunho até você confirmar no calendário.</p>
    </div>
  );
}

function DetalheCelulas({ p, employees }: { p: any; employees: Employee[] }) {
  const lista: any[] = p?.alteracoes ?? [];
  return (
    <ul className="space-y-1 text-xs text-gray-400">
      {lista.map((a, i) => {
        const nome = employees.find((e) => e.id === String(a.funcionario_id))?.name ?? `funcionário ${a.funcionario_id}`;
        const cfg = dayTypeConfig[a.tipo as DayType];
        return (
          <li key={i}>
            {nome} — {formatarData(a.data)} →{' '}
            <span className={cfg?.text ?? 'text-white'}>{cfg?.label ?? a.tipo}</span>
            {a.horario ? <span className="text-gray-500"> ({a.horario})</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

function Resultado({ proposta }: { proposta: AssistantProposal }) {
  const r = proposta.resultado ?? {};
  if (proposta.status === 'erro') {
    let texto = r.erro ?? 'Não foi possível executar.';
    if (r.tipo === 'SEM_CANDIDATO') texto = `A geração parou: no dia ${formatarData(r.detalhe?.dia ?? '')} ninguém pôde trabalhar. Pergunte ao assistente o motivo.`;
    if (r.tipo === 'CONFLITO_REGRAS') texto = 'A geração parou: há regras em conflito. Resolva na tela de Regras ou pergunte ao assistente.';
    return (
      <p className="text-xs text-red-300 flex items-start gap-1.5">
        <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {texto}
      </p>
    );
  }
  if (proposta.status === 'confirmada' && r.mensagem) {
    return <p className="text-xs text-emerald-300">{r.mensagem}</p>;
  }
  return null;
}

export function ProposalCard({ proposta, stores, employees, ocupado, onConfirmar, onDescartar }: ProposalCardProps) {
  const t = TITULO[proposta.tipo];
  const Icon = t.icon;
  const badge =
    proposta.status === 'pendente' ? (
      <Badge color="amber">Aguardando você</Badge>
    ) : proposta.status === 'confirmada' ? (
      <Badge color="green">Confirmada</Badge>
    ) : proposta.status === 'descartada' ? (
      <Badge color="gray">Descartada</Badge>
    ) : (
      <Badge color="red">Não deu certo</Badge>
    );

  return (
    <div
      className={`rounded-xl border p-3 space-y-2.5 ${
        proposta.status === 'pendente' ? 'border-amber-500/40 bg-amber-500/5' : 'border-gray-800 bg-gray-900/60'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium text-white">
          <Icon size={15} className="text-blue-400" /> {t.label}
        </div>
        {badge}
      </div>
      <p className="text-sm text-gray-200">{proposta.resumo}</p>

      {proposta.tipo === 'regra' && <DetalheRegra p={proposta.payload} stores={stores} employees={employees} />}
      {proposta.tipo === 'parametros' && <DetalheParametros p={proposta.payload} stores={stores} />}
      {proposta.tipo === 'gerar_escala' && <DetalheGerar p={proposta.payload} stores={stores} />}
      {proposta.tipo === 'alterar_celulas' && <DetalheCelulas p={proposta.payload} employees={employees} />}

      <Resultado proposta={proposta} />

      {proposta.status === 'pendente' && (
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button size="sm" variant="secondary" disabled={ocupado} onClick={() => onDescartar(proposta)}>
            <X size={13} /> Descartar
          </Button>
          <Button size="sm" disabled={ocupado} onClick={() => onConfirmar(proposta)}>
            {ocupado ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} Confirmar
          </Button>
        </div>
      )}
    </div>
  );
}
