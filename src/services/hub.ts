/**
 * Integração com o Hub (shell da Tempreço).
 *
 * O Hub abre a Escala num iframe. A Escala avisa que está pronta ({ tipo: 'escala-pronto' }) e o Hub
 * responde com { tipo: 'hub-sessao', access_token, tema }. O token renova sozinho: o Hub reenvia
 * 'hub-sessao' quando o token muda. Troca de tema chega como { tipo: 'hub-tema', tema }.
 *
 * Segurança:
 * - só aceita mensagens das origens em VITE_HUB_ORIGENS e vindas da janela-pai;
 * - o token fica SÓ em memória (nada de localStorage);
 * - fora do Hub, a Escala não funciona (exceto o login de teste em desenvolvimento).
 */

export type Tema = 'escuro' | 'claro';

const ORIGENS_HUB = (import.meta.env.VITE_HUB_ORIGENS ?? 'https://hub-tempreco.vercel.app')
  .split(',')
  .map((o: string) => o.trim())
  .filter(Boolean);

export const URL_HUB = ORIGENS_HUB[0] ?? 'https://hub-tempreco.vercel.app';

export const dentroDoHub = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true; // acesso a window.top bloqueado = está num iframe de outra origem
  }
})();

type Estado = { token: string | null; tema: Tema };
const estado: Estado = { token: null, tema: 'escuro' };
const ouvintes = new Set<(e: Estado) => void>();

function avisar() {
  const copia = { ...estado };
  ouvintes.forEach((fn) => fn(copia));
}

export function obterToken() {
  return estado.token;
}

export function obterEstado(): Estado {
  return { ...estado };
}

export function ouvir(fn: (e: Estado) => void) {
  ouvintes.add(fn);
  return () => {
    ouvintes.delete(fn);
  };
}

/** Usado só pelo login de teste em desenvolvimento. */
export function definirTokenDev(token: string | null) {
  estado.token = token;
  avisar();
}

export function aplicarTema(tema: Tema) {
  estado.tema = tema;
  document.documentElement.dataset.tema = tema;
  avisar();
}

function temaValido(t: unknown): t is Tema {
  return t === 'escuro' || t === 'claro';
}

let iniciado = false;

/** Liga o ouvinte de mensagens do Hub (chamar uma vez, no início do app). */
export function iniciarHub() {
  if (iniciado) return;
  iniciado = true;

  // Fora do Hub, em desenvolvimento, dá para testar o tema com ?tema=claro
  const temaUrl = new URLSearchParams(window.location.search).get('tema');
  aplicarTema(!dentroDoHub && temaValido(temaUrl) ? temaUrl : 'escuro');

  if (!dentroDoHub) return;

  window.addEventListener('message', (event: MessageEvent) => {
    if (!ORIGENS_HUB.includes(event.origin)) return;
    if (event.source !== window.parent) return;
    const dados = event.data as { tipo?: string; access_token?: unknown; tema?: unknown } | null;
    if (!dados || typeof dados !== 'object') return;

    if (dados.tipo === 'hub-sessao') {
      if (typeof dados.access_token === 'string' && dados.access_token) estado.token = dados.access_token;
      if (temaValido(dados.tema)) aplicarTema(dados.tema);
      avisar();
    } else if (dados.tipo === 'hub-tema' && temaValido(dados.tema)) {
      aplicarTema(dados.tema);
    }
  });

  pedirSessao();
}

/** Pede (de novo) o token ao Hub. */
export function pedirSessao() {
  if (!dentroDoHub) return;
  for (const origem of ORIGENS_HUB) {
    try {
      window.parent.postMessage({ tipo: 'escala-pronto' }, origem);
    } catch {
      /* origem errada: o navegador descarta */
    }
  }
}

/** Espera chegar um token diferente do atual (ex.: depois de expirar). */
export function aguardarNovoToken(anterior: string | null, timeoutMs = 6000): Promise<string | null> {
  return new Promise((resolve) => {
    const fim = setTimeout(() => {
      parar();
      resolve(null);
    }, timeoutMs);
    const parar = ouvir((e) => {
      if (e.token && e.token !== anterior) {
        clearTimeout(fim);
        parar();
        resolve(e.token);
      }
    });
  });
}
