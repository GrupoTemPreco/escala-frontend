import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type {
  AssistantConversation,
  AssistantMessage,
  AssistantMode,
  AssistantProposal,
  Employee,
  Store,
} from '@/types';
import { assistenteService } from '@/services/api';
import { useToast } from '@/components/ui/Toast';
import { extrairMensagemErro } from '@/utils/apiError';
import { monthNames } from '@/data/mock';
import { ProposalCard } from './ProposalCard';
import { useUsuario } from '@/components/auth/AuthGate';
import { Bot, X, Send, Loader2, HelpCircle, ListChecks, CalendarDays, Plus, History, ChevronLeft, EyeOff } from 'lucide-react';

export interface AssistantContext {
  lojaId: string;
  lojaNome: string;
  mes: number; // 1-12
  ano: number;
  tela: string;
}

interface AssistantPanelProps {
  open: boolean;
  onClose: () => void;
  contexto: AssistantContext;
  stores: Store[];
  employees: Employee[];
  /** Avisado depois que uma proposta é confirmada, para a tela recarregar o que mudou. */
  onDadosAlterados: (proposta: AssistantProposal) => void;
}

const MODOS: { modo: AssistantMode; titulo: string; descricao: string; icon: typeof HelpCircle }[] = [
  { modo: 'duvidas', titulo: 'Tirar dúvidas', descricao: 'Sobre o sistema, a escala ou como resolver um problema', icon: HelpCircle },
  { modo: 'regras', titulo: 'Criar regras', descricao: 'Descreva a regra com suas palavras', icon: ListChecks },
  { modo: 'escala', titulo: 'Gerar nova escala', descricao: 'Gerar o mês ou trocar dias', icon: CalendarDays },
];

function sugestoes(modo: AssistantMode, ctx: AssistantContext): string[] {
  const mes = `${monthNames[ctx.mes - 1]?.toLowerCase()} de ${ctx.ano}`;
  if (modo === 'regras') {
    return [
      'Sempre ter pelo menos 1 farmacêutico por turno',
      'Estagiário não trabalha aos domingos',
      'No máximo 2 balconistas no turno da manhã',
    ];
  }
  if (modo === 'escala') {
    return [
      `Gera a escala de ${mes} da ${ctx.lojaNome}`,
      'Preciso trocar a folga de uma pessoa',
      `Tem alguém trabalhando mais de 6 dias seguidos em ${mes}?`,
    ];
  }
  return ['Como funciona o rodízio de folga no domingo?', 'Como cadastro férias de um funcionário?', `Quem trabalha na ${ctx.lojaNome}?`];
}

/** Formatação mínima: **negrito** e quebras de linha. */
function TextoFormatado({ texto }: { texto: string }) {
  const linhas = texto.split('\n');
  return (
    <>
      {linhas.map((linha, i) => {
        const partes: ReactNode[] = linha.split(/(\*\*[^*]+\*\*)/g).map((parte, j) =>
          parte.startsWith('**') && parte.endsWith('**') ? (
            <strong key={j} className="font-semibold text-white">
              {parte.slice(2, -2)}
            </strong>
          ) : (
            <Fragment key={j}>{parte}</Fragment>
          )
        );
        return (
          <Fragment key={i}>
            {partes}
            {i < linhas.length - 1 && <br />}
          </Fragment>
        );
      })}
    </>
  );
}

type Item = { tipo: 'mensagem'; m: AssistantMessage } | { tipo: 'proposta'; p: AssistantProposal };

/** Coloca cada proposta logo depois da resposta do assistente em que ela foi criada. */
function intercalar(mensagens: AssistantMessage[], propostas: AssistantProposal[]): Item[] {
  const itens: Item[] = [];
  const pendentes = [...propostas].sort((a, b) => a.id - b.id);
  for (const m of mensagens) {
    itens.push({ tipo: 'mensagem', m });
    if (m.papel !== 'assistant') continue;
    while (pendentes.length && pendentes[0].criado_em <= m.criado_em) {
      itens.push({ tipo: 'proposta', p: pendentes.shift()! });
    }
  }
  for (const p of pendentes) itens.push({ tipo: 'proposta', p });
  return itens;
}

export function AssistantPanel({ open, onClose, contexto, stores, employees, onDadosAlterados }: AssistantPanelProps) {
  const { showToast } = useToast();
  const usuario = useUsuario();
  const [conversa, setConversa] = useState<AssistantConversation | null>(null);
  const [mensagens, setMensagens] = useState<AssistantMessage[]>([]);
  const [propostas, setPropostas] = useState<AssistantProposal[]>([]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [propostaOcupada, setPropostaOcupada] = useState<number | null>(null);
  const [verHistorico, setVerHistorico] = useState(false);
  const [historico, setHistorico] = useState<AssistantConversation[]>([]);
  const fimRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensagens, propostas, enviando]);

  const contextoApi = useCallback(
    () => ({ loja_id: contexto.lojaId || null, loja_nome: contexto.lojaNome, mes: contexto.mes, ano: contexto.ano, tela: contexto.tela }),
    [contexto]
  );

  const novaConversa = () => {
    setConversa(null);
    setMensagens([]);
    setPropostas([]);
    setTexto('');
    setVerHistorico(false);
  };

  const abrirHistorico = async () => {
    try {
      const res = await assistenteService.listarConversas();
      setHistorico(res.data ?? []);
      setVerHistorico(true);
    } catch (err) {
      showToast(extrairMensagemErro(err, 'Não foi possível carregar o histórico.'), 'error');
    }
  };

  const abrirConversa = async (id: number) => {
    try {
      const res = await assistenteService.buscarConversa(id);
      setConversa(res.data.conversa);
      setMensagens(res.data.mensagens ?? []);
      setPropostas(res.data.propostas ?? []);
      setVerHistorico(false);
    } catch (err) {
      showToast(extrairMensagemErro(err, 'Não foi possível abrir a conversa.'), 'error');
    }
  };

  const ocultar = async (c: AssistantConversation) => {
    if (!window.confirm(`Ocultar a conversa "${c.titulo || 'sem título'}"? Ela some da lista, mas continua salva.`)) return;
    try {
      await assistenteService.ocultar(c.id);
      setHistorico((prev) => prev.filter((h) => h.id !== c.id));
      if (conversa?.id === c.id) novaConversa();
      showToast('Conversa ocultada', 'neutral');
    } catch (err) {
      showToast(extrairMensagemErro(err, 'Não foi possível ocultar.'), 'error');
    }
  };

  const iniciar = async (modo: AssistantMode) => {
    try {
      const res = await assistenteService.criarConversa({ loja_id: contexto.lojaId || null, modo });
      setConversa(res.data);
      setMensagens([]);
      setPropostas([]);
    } catch (err) {
      showToast(extrairMensagemErro(err, 'Não foi possível iniciar a conversa.'), 'error');
    }
  };

  const enviar = async (conteudo?: string) => {
    const msg = (conteudo ?? texto).trim();
    if (!msg || !conversa || enviando) return;
    const agora = new Date().toISOString();
    setMensagens((prev) => [...prev, { id: `local-${agora}`, papel: 'user', texto: msg, criado_em: agora }]);
    setTexto('');
    setEnviando(true);
    try {
      const res = await assistenteService.enviar(conversa.id, { texto: msg, contexto: contextoApi() });
      const fim = new Date().toISOString();
      if (res.data.resposta) {
        setMensagens((prev) => [...prev, { id: `local-${fim}`, papel: 'assistant', texto: res.data.resposta, criado_em: fim }]);
      }
      // Propostas aparecem logo depois da resposta desta mensagem
      const novas: AssistantProposal[] = (res.data.propostas ?? []).map((p: AssistantProposal) => ({ ...p, criado_em: fim }));
      if (novas.length) setPropostas((prev) => [...prev, ...novas]);
    } catch (err) {
      showToast(extrairMensagemErro(err, 'O assistente não conseguiu responder. Tente de novo.'), 'error');
    } finally {
      setEnviando(false);
    }
  };

  const atualizarProposta = (id: number, dados: Partial<AssistantProposal>) =>
    setPropostas((prev) => prev.map((p) => (p.id === id ? { ...p, ...dados } : p)));

  const confirmar = async (p: AssistantProposal) => {
    setPropostaOcupada(p.id);
    try {
      const res = await assistenteService.confirmar(p.id);
      atualizarProposta(p.id, { status: res.data.status, resultado: res.data.resultado });
      if (res.data.status === 'confirmada') {
        showToast(res.data.resultado?.mensagem ?? 'Feito', 'success');
        onDadosAlterados({ ...p, status: 'confirmada', resultado: res.data.resultado });
      } else {
        showToast('Não deu certo. Veja o motivo no cartão.', 'error');
      }
    } catch (err) {
      showToast(extrairMensagemErro(err, 'Não foi possível confirmar.'), 'error');
    } finally {
      setPropostaOcupada(null);
    }
  };

  const descartar = async (p: AssistantProposal) => {
    setPropostaOcupada(p.id);
    try {
      await assistenteService.descartar(p.id);
      atualizarProposta(p.id, { status: 'descartada' });
    } catch (err) {
      showToast(extrairMensagemErro(err, 'Não foi possível descartar.'), 'error');
    } finally {
      setPropostaOcupada(null);
    }
  };

  if (!open) return null;

  const itens = intercalar(mensagens, propostas);

  return (
    <aside className="w-[420px] shrink-0 border-l border-gray-800 bg-gray-900 flex flex-col min-h-0">
      {/* Cabeçalho */}
      <div className="h-14 shrink-0 flex items-center justify-between px-4 border-b border-gray-800">
        <div className="flex items-center gap-2">
          {(conversa || verHistorico) && (
            <button onClick={novaConversa} className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-gray-800" title="Voltar">
              <ChevronLeft size={16} />
            </button>
          )}
          <Bot size={18} className="text-blue-400" />
          <div className="leading-tight">
            <p className="text-sm font-semibold text-white">Assistente</p>
            <p className="text-[10px] text-gray-500 truncate max-w-[220px]">
              {contexto.lojaNome} · {monthNames[contexto.mes - 1]} {contexto.ano}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => void abrirHistorico()} className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-gray-800" title="Conversas anteriores">
            <History size={16} />
          </button>
          <button onClick={novaConversa} className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-gray-800" title="Nova conversa">
            <Plus size={16} />
          </button>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-gray-800" title="Fechar">
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Corpo */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {verHistorico ? (
          <div className="space-y-2">
            <p className="text-xs text-gray-500 mb-2">Conversas recentes</p>
            {historico.length === 0 && <p className="text-sm text-gray-500">Nenhuma conversa ainda.</p>}
            {historico.map((c) => (
              <div key={c.id} className="flex items-stretch gap-1">
                <button
                  onClick={() => void abrirConversa(c.id)}
                  className="flex-1 min-w-0 text-left bg-gray-800/60 hover:bg-gray-800 border border-gray-700 rounded-lg px-3 py-2"
                >
                  <p className="text-sm text-gray-200 truncate">{c.titulo || 'Conversa sem título'}</p>
                  <p className="text-[11px] text-gray-500 truncate">
                    {usuario.isAdmin && c.user_nome ? `${c.user_nome} · ` : ''}
                    {MODOS.find((m) => m.modo === c.modo)?.titulo} · {new Date(c.atualizado_em).toLocaleString('pt-BR')}
                  </p>
                </button>
                {usuario.isAdmin && (
                  <button
                    onClick={() => void ocultar(c)}
                    className="px-2 text-gray-500 hover:text-amber-400 hover:bg-gray-800 rounded-lg"
                    title="Ocultar conversa (continua salva)"
                  >
                    <EyeOff size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : !conversa ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-300">Olá! Como posso ajudar?</p>
            {MODOS.map(({ modo, titulo, descricao, icon: Icon }) => (
              <button
                key={modo}
                onClick={() => void iniciar(modo)}
                className="w-full flex items-start gap-3 text-left bg-gray-800/60 hover:bg-gray-800 border border-gray-700 hover:border-blue-500/40 rounded-xl px-3.5 py-3 transition-colors"
              >
                <Icon size={18} className="text-blue-400 mt-0.5 shrink-0" />
                <span>
                  <span className="block text-sm font-medium text-white">{titulo}</span>
                  <span className="block text-xs text-gray-500">{descricao}</span>
                </span>
              </button>
            ))}
            <p className="text-[11px] text-gray-600 pt-1">
              O assistente consulta os dados do sistema. Ele nunca muda nada sozinho: toda mudança aparece num cartão para você confirmar.
            </p>
          </div>
        ) : (
          <>
            {itens.length === 0 && (
              <div className="space-y-2">
                <p className="text-sm text-gray-300">{MODOS.find((m) => m.modo === conversa.modo)?.descricao}. Por exemplo:</p>
                {sugestoes(conversa.modo, contexto).map((s) => (
                  <button
                    key={s}
                    onClick={() => void enviar(s)}
                    className="block w-full text-left text-xs text-gray-300 bg-gray-800/60 hover:bg-gray-800 border border-gray-700 rounded-lg px-3 py-2"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {itens.map((item) =>
              item.tipo === 'mensagem' ? (
                <div key={`m-${item.m.id}`} className={`flex ${item.m.papel === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[88%] rounded-xl px-3 py-2 text-sm leading-relaxed ${
                      item.m.papel === 'user' ? 'bg-blue-500/20 text-blue-50 border border-blue-500/30' : 'bg-gray-800 text-gray-200 border border-gray-700'
                    }`}
                  >
                    <TextoFormatado texto={item.m.texto} />
                  </div>
                </div>
              ) : (
                <ProposalCard
                  key={`p-${item.p.id}`}
                  proposta={item.p}
                  stores={stores}
                  employees={employees}
                  ocupado={propostaOcupada === item.p.id}
                  onConfirmar={(p) => void confirmar(p)}
                  onDescartar={(p) => void descartar(p)}
                />
              )
            )}
            {enviando && (
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <Loader2 size={14} className="animate-spin" /> Consultando o sistema… (pode levar alguns segundos)
              </div>
            )}
          </>
        )}
        <div ref={fimRef} />
      </div>

      {/* Campo de mensagem (só o dono da conversa escreve; o admin pode ler a dos outros) */}
      {conversa && !verHistorico && conversa.user_id && conversa.user_id !== usuario.id && (
        <div className="shrink-0 border-t border-gray-800 p-3 text-xs text-gray-500">
          Conversa de {conversa.user_nome ?? 'outra pessoa'} (só leitura).
        </div>
      )}
      {conversa && !verHistorico && (!conversa.user_id || conversa.user_id === usuario.id) && (
        <div className="shrink-0 border-t border-gray-800 p-3">
          <div className="flex items-end gap-2">
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void enviar();
                }
              }}
              rows={2}
              placeholder="Escreva sua mensagem… (Enter envia, Shift+Enter pula linha)"
              className="flex-1 resize-none bg-gray-800 border border-gray-700 text-white text-sm rounded-lg px-3 py-2 placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              disabled={enviando}
            />
            <button
              onClick={() => void enviar()}
              disabled={enviando || !texto.trim()}
              className="p-2.5 rounded-lg bg-blue-500 hover:bg-blue-600 text-white disabled:opacity-40 disabled:cursor-not-allowed"
              title="Enviar"
            >
              {enviando ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
