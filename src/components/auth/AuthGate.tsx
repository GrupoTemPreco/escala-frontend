import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { CalendarDays, Loader2, Lock, ExternalLink } from 'lucide-react';
import { authService } from '@/services/api';
import { definirTokenDev, dentroDoHub, iniciarHub, obterEstado, ouvir, URL_HUB } from '@/services/hub';
import { extrairMensagemErro } from '@/utils/apiError';

export interface Usuario {
  id: string;
  nome: string;
  email: string | null;
  isAdmin: boolean;
}

const UsuarioContext = createContext<Usuario | null>(null);

/** Usuário logado (pelo Hub). Só existe dentro do AuthGate. */
export function useUsuario() {
  const u = useContext(UsuarioContext);
  if (!u) throw new Error('useUsuario fora do AuthGate');
  return u;
}

type Fase = 'aguardando' | 'sem-resposta' | 'fora-do-hub' | 'login-dev' | 'sem-permissao' | 'pronto';

const LOGIN_DEV_DISPONIVEL =
  import.meta.env.DEV && !!import.meta.env.VITE_SUPABASE_URL && !!import.meta.env.VITE_SUPABASE_ANON_KEY;

function Tela({ children }: { children: ReactNode }) {
  return (
    <div className="h-screen flex items-center justify-center bg-gray-950 text-white p-6">
      <div className="max-w-sm w-full bg-gray-900 border border-gray-800 rounded-xl p-6 text-center space-y-4">
        <div className="mx-auto w-10 h-10 rounded-lg bg-gray-800 border border-gray-700 flex items-center justify-center">
          <CalendarDays size={18} className="text-blue-400" />
        </div>
        {children}
      </div>
    </div>
  );
}

function LoginDev({ onEntrar }: { onEntrar: () => void }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);

  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    setEntrando(true);
    setErro('');
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
        auth: { persistSession: false },
      });
      const { data, error } = await sb.auth.signInWithPassword({ email, password: senha });
      if (error || !data.session) throw new Error(error?.message ?? 'Falha no login');
      definirTokenDev(data.session.access_token);
      onEntrar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha no login');
    } finally {
      setEntrando(false);
    }
  };

  return (
    <Tela>
      <p className="text-sm font-semibold">Login de teste (só em desenvolvimento)</p>
      <form onSubmit={entrar} className="space-y-2 text-left">
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="E-mail do Hub"
          type="email"
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm"
        />
        <input
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          placeholder="Senha"
          type="password"
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm"
        />
        {erro && <p className="text-xs text-red-400">{erro}</p>}
        <button
          type="submit"
          disabled={entrando}
          className="w-full bg-blue-500 hover:bg-blue-600 rounded-lg py-2 text-sm font-medium disabled:opacity-50"
        >
          {entrando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </Tela>
  );
}

/**
 * Só mostra a Escala para quem chegou pelo Hub com permissão.
 * Fora do Hub: tela "Acesse pelo Hub" (ou login de teste, em desenvolvimento).
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const [fase, setFase] = useState<Fase>(() =>
    dentroDoHub ? 'aguardando' : LOGIN_DEV_DISPONIVEL ? 'login-dev' : 'fora-do-hub'
  );
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [mensagem, setMensagem] = useState('');
  const [token, setToken] = useState<string | null>(obterEstado().token);

  useEffect(() => {
    iniciarHub();
    return ouvir((e) => setToken(e.token));
  }, []);

  // Dentro do Hub: se o token não chegar em 8s, explica
  useEffect(() => {
    if (fase !== 'aguardando' || token) return;
    const t = setTimeout(() => setFase('sem-resposta'), 8000);
    return () => clearTimeout(t);
  }, [fase, token]);

  // Chegou token: confere no backend quem é e se tem permissão
  useEffect(() => {
    if (!token || usuario) return;
    let cancelado = false;
    authService
      .eu()
      .then((res) => {
        if (cancelado) return;
        setUsuario(res.data);
        setFase('pronto');
      })
      .catch((err) => {
        if (cancelado) return;
        setMensagem(extrairMensagemErro(err, 'Não foi possível confirmar seu acesso.'));
        setFase('sem-permissao');
      });
    return () => {
      cancelado = true;
    };
  }, [token, usuario]);

  if (fase === 'pronto' && usuario) {
    return <UsuarioContext.Provider value={usuario}>{children}</UsuarioContext.Provider>;
  }

  if (fase === 'login-dev' && !token) return <LoginDev onEntrar={() => setFase('aguardando')} />;

  if (fase === 'fora-do-hub') {
    return (
      <Tela>
        <p className="text-sm font-semibold">Acesse a Escala pelo Hub</p>
        <p className="text-xs text-gray-400">A Escala só funciona dentro do Hub da Tempreço, com o seu login.</p>
        <a
          href={URL_HUB}
          className="inline-flex items-center gap-1.5 text-sm text-blue-400 hover:text-blue-300"
        >
          Ir para o Hub <ExternalLink size={13} />
        </a>
      </Tela>
    );
  }

  if (fase === 'sem-permissao') {
    return (
      <Tela>
        <Lock size={16} className="mx-auto text-amber-400" />
        <p className="text-sm font-semibold">Sem acesso à Escala</p>
        <p className="text-xs text-gray-400">{mensagem}</p>
      </Tela>
    );
  }

  if (fase === 'sem-resposta' && !token) {
    return (
      <Tela>
        <p className="text-sm font-semibold">Não recebemos seu acesso do Hub</p>
        <p className="text-xs text-gray-400">
          Confira se você tem permissão para a Escala no Hub e recarregue a página.
        </p>
      </Tela>
    );
  }

  return (
    <Tela>
      <Loader2 size={18} className="mx-auto animate-spin text-gray-400" />
      <p className="text-xs text-gray-400">Conectando ao Hub…</p>
    </Tela>
  );
}
