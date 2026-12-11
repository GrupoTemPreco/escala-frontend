/* ===== ADAPTADOR: as telas da Larissa falando com a API da Escala (/api/v2) =====
   As telas foram feitas para o banco do artefato do Claude (claude.use('db'), estilo Firestore).
   Aqui fica um "claude.use" que oferece a mesma interface (db, user, downloads), mas lê e grava
   pela nossa API, com o login do Hub. Assim o código das telas muda o mínimo possível.

   Regras que o back aplica (e a tela só mostra):
   - rascunho por pessoa; só admin ou responsável pelo RH publica;
   - histórico gravado pelo back em toda alteração;
   - não publica com colaborador ativo fora da escala. */
(function () {
  const CFG = window.ESCALA_CONFIG || {};
  const API = String(CFG.api || '/api').replace(/\/$/, '') + '/v2';
  const ORIGENS_HUB = CFG.hubOrigens || ['https://hub-tempreco.vercel.app'];

  /* ---------- sessão do Hub ---------- */
  const dentroDoHub = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  let token = CFG.tokenDev || null; // tokenDev: só no teste local
  const esperando = [];
  const aplicarTema = (t) => { if (t === 'claro' || t === 'escuro') document.documentElement.dataset.tema = t; };
  aplicarTema(new URLSearchParams(location.search).get('tema') || 'escuro');
  window.addEventListener('message', (ev) => {
    if (!ORIGENS_HUB.includes(ev.origin) || ev.source !== window.parent) return;
    const d = ev.data || {};
    if (d.tipo === 'hub-sessao') {
      if (typeof d.access_token === 'string' && d.access_token) { token = d.access_token; esperando.splice(0).forEach((f) => f(token)); }
      aplicarTema(d.tema);
    } else if (d.tipo === 'hub-tema') aplicarTema(d.tema);
  });
  function pedirSessao() { if (!dentroDoHub) return; for (const o of ORIGENS_HUB) { try { window.parent.postMessage({ tipo: 'escala-pronto' }, o); } catch (e) { /* origem errada */ } } }
  function obterToken(espera = 8000) {
    if (token) return Promise.resolve(token);
    if (!dentroDoHub && CFG.loginTeste) return loginTeste();
    return new Promise((ok) => { esperando.push(ok); pedirSessao(); setTimeout(() => ok(token), espera); });
  }

  /* Login de teste: só na versão de prévia (fora do Hub), com o mesmo e-mail e senha do Hub.
     Em produção a Escala só funciona dentro do Hub. */
  let loginAberto = null, renovar = null;
  async function autenticar(corpo, tipo) {
    const r = await fetch(`${CFG.loginTeste.url}/auth/v1/token?grant_type=${tipo}`, { method: 'POST', headers: { apikey: CFG.loginTeste.chave, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error(j.error_description || j.msg || 'E-mail ou senha incorretos.');
    token = j.access_token; renovar = j.refresh_token;
    setTimeout(() => autenticar({ refresh_token: renovar }, 'refresh_token').catch(() => { token = null; }), Math.max(60, (j.expires_in || 3600) - 120) * 1000);
    return token;
  }
  function loginTeste() {
    if (loginAberto) return loginAberto;
    loginAberto = new Promise((ok) => {
      const d = document.createElement('div');
      d.className = 'login-teste';
      d.innerHTML = `<form><h2>Escala — prévia</h2><p>Versão de teste. Entre com o mesmo e-mail e senha do Hub.</p>
        <label>E-mail<input name="e" type="email" autocomplete="username" required></label>
        <label>Senha<input name="s" type="password" autocomplete="current-password" required></label>
        <button class="pri" type="submit">Entrar</button><p class="erro" role="alert"></p></form>`;
      const montar = () => document.body.appendChild(d);
      if (document.body) montar(); else document.addEventListener('DOMContentLoaded', montar);
      d.querySelector('form').onsubmit = async (ev) => {
        ev.preventDefault();
        const f = ev.target, msg = d.querySelector('.erro'); msg.textContent = 'Entrando…';
        try { await autenticar({ email: f.e.value.trim(), password: f.s.value }, 'password'); d.remove(); ok(token); }
        catch (e) { msg.textContent = e.message; }
      };
    });
    return loginAberto;
  }

  /* ---------- chamadas à API ---------- */
  async function chamar(metodo, caminho, corpo, repetido) {
    const t = await obterToken();
    if (!t) { const e = new Error('Acesse a Escala pelo Hub.'); e.status = 401; throw e; }
    const r = await fetch(API + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    if (r.status === 401 && !repetido && (dentroDoHub || CFG.loginTeste)) { token = null; loginAberto = null; await obterToken(); return chamar(metodo, caminho, corpo, true); }
    let j = null; try { j = await r.json(); } catch (e) { /* sem corpo */ }
    if (!r.ok) { const e = new Error((j && j.error) || `Erro ${r.status}`); e.status = r.status; e.dados = j; e.code = 'api'; throw e; }
    return j;
  }
  window.ESCALA_API = chamar;
  window.ESCALA_RECARREGAR = (c) => recarregar(c);

  /* ---------- conversão entre o formato da API e o das telas ---------- */
  const deEscala = (e) => {
    const r = e.meuRascunho;
    const cfg = r && r.cfg ? { ...r.cfg } : null;
    const assin = cfg ? cfg._assin : undefined; if (cfg) delete cfg._assin;
    return {
      unidade: e.unidade, semana: e.semana, publicada: e.publicada || null, versoes: e.versoes || 0,
      rascunho: r ? { itens: r.itens, travas: r.travas || [], cores: r.cores || {}, folgas: r.folgas ?? null, cfg, assin, origem: r.origem, em: r.em, por: r.donoNome, resumo: r.resumo, baseVersao: r.baseVersao } : null,
      outrosRascunhos: e.outrosRascunhos || [], atualizadoEm: e.atualizadoEm, atualizadoPor: e.atualizadoPor,
    };
  };
  const nomes = {};
  const deHistorico = (h) => { const uid = h.usuario_id || h.uid_antigo || ''; if (uid && h.usuario_nome) nomes[uid] = h.usuario_nome;
    return { id: h.id, quando: h.quando, uid, quem: h.usuario_nome, entidade: h.entidade, registro: h.registro, acao: h.acao, antes: h.antes, depois: h.depois, justificativa: h.justificativa || '', resumo: h.resumo }; };

  const LEITURA = {
    unidades: () => chamar('GET', '/unidades').then((l) => l.map((u) => ({ ...u, id: u.cod }))),
    funcoes: () => chamar('GET', '/funcoes'), cargos: () => chamar('GET', '/cargos'), jornadas: () => chamar('GET', '/jornadas'),
    colaboradores: () => chamar('GET', '/colaboradores'), feriados: () => chamar('GET', '/feriados'), ocorrencias: () => chamar('GET', '/ocorrencias'),
    escalas: () => chamar('GET', '/escalas').then((l) => l.map((e) => ({ ...deEscala(e), id: e.id }))),
    vendas: () => chamar('GET', '/vendas/lotes?origem=importado'),
    historico: () => chamar('GET', '/historico?limite=400').then((l) => l.map(deHistorico)),
  };
  const cache = {}, ouvintes = {};
  async function recarregar(c) {
    const docs = await LEITURA[c]();
    cache[c] = Object.fromEntries(docs.map((d) => [d.id, d]));
    (ouvintes[c] || []).forEach((f) => f.nx(snap(docs)));
    return docs;
  }
  const snap = (docs) => ({ docs: docs.map((d) => ({ id: d.id, exists: true, data: () => { const { id, ...resto } = d; return resto; } })), size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false } });
  let regras = null, ouvintesRegras = [];
  async function recarregarRegras() { regras = await chamar('GET', '/regras'); ouvintesRegras.forEach((f) => f.nx({ exists: true, data: () => regras, metadata: { fromCache: false } })); }
  // as outras pessoas também mexem: recarrega tudo a cada minuto, se a aba estiver visível
  setInterval(() => { if (document.visibilityState !== 'visible' || !token) return; Object.keys(ouvintes).forEach((c) => recarregar(c).catch(() => {})); }, 60000);

  /* ---------- gravação ---------- */
  const COM_ID = { unidades: 'unidades', colaboradores: 'colaboradores', jornadas: 'jornadas', funcoes: 'funcoes', cargos: 'cargos', feriados: 'feriados', ocorrencias: 'ocorrencias' };
  async function gravarCadastro(col, id, dados) {
    const corpo = { ...dados }; delete corpo.atualizadoEm; delete corpo.atualizadoPor;
    try { await chamar('PUT', `/${col}/${encodeURIComponent(id)}`, corpo); }
    catch (e) { if (e.status !== 404) throw e; await chamar('POST', `/${col}`, col === 'unidades' ? { ...corpo, cod: id } : { ...corpo, id }); }
    await recarregar(col); recarregar('historico').catch(() => {});
  }
  async function confirmarSobrescrever(dados) {
    if (typeof dialogo !== 'function') return false;
    return dialogo({ titulo: 'A escala oficial mudou', corpo: `<p>${dados && dados.error ? dados.error.replace(/[<>&]/g, '') : 'A escala oficial desta semana foi publicada por outra pessoa depois que você começou o seu rascunho.'}</p><p>Publicar o seu rascunho mesmo assim?</p>`,
      botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Publicar mesmo assim', cls: 'danger', valor: true }] });
  }
  async function gravarEscala(key, novo) {
    const atual = (cache.escalas || {})[key] || { versoes: 0, rascunho: null };
    const r = novo.rascunho;
    // publicação: a tela manda a escala com a versão nova. O back publica o MEU rascunho,
    // então primeiro o rascunho recebe exatamente o que está na tela.
    if (novo.publicada && (novo.versoes || 0) > (atual.versoes || 0)) {
      const p = novo.publicada;
      await chamar('PUT', `/escalas/${key}/rascunho`, { itens: p.itens, travas: p.travas || [], cores: p.cores || {}, folgas: p.folgas ?? null, origem: p.origem || 'edição' });
      const corpo = { justificativa: p.justificativa && p.justificativa !== '—' ? p.justificativa : '' };
      try { await chamar('POST', `/escalas/${key}/publicar`, corpo); }
      catch (e) {
        if (e.status === 409 && e.dados && e.dados.precisaConfirmar && await confirmarSobrescrever(e.dados)) await chamar('POST', `/escalas/${key}/publicar`, { ...corpo, confirmarSobrescrever: true });
        else throw e;
      }
    } else if (r && r.itens) {
      await chamar('PUT', `/escalas/${key}/rascunho`, { itens: r.itens, travas: r.travas || [], cores: r.cores || {}, folgas: r.folgas ?? null, cfg: { ...(r.cfg || {}), _assin: r.assin }, origem: r.origem || 'edição' });
    } else if (r === null && atual.rascunho) {
      await chamar('DELETE', `/escalas/${key}/rascunho`);
    }
    await recarregar('escalas'); recarregar('historico').catch(() => {});
  }
  async function gravarDoc(caminho, dados) {
    const partes = caminho.split('/');
    if (caminho === 'config/regras') { const { atualizadoEm, atualizadoPor, ...v } = dados; await chamar('PUT', '/regras', v); await recarregarRegras(); return; }
    if (partes[0] === 'escalas' && partes[2] === 'versoes') return; // a versão é criada pelo back ao publicar
    if (partes[0] === 'escalas') return gravarEscala(partes[1], dados);
    if (partes[0] === 'vendas') {
      const linhas = typeof dados.linhas === 'string' ? JSON.parse(dados.linhas) : dados.linhas;
      await chamar('POST', '/vendas/importar', { unidade: dados.unidade, periodo: dados.periodo, arquivo: dados.arquivo, linhas });
      await recarregar('vendas'); return;
    }
    if (COM_ID[partes[0]]) return gravarCadastro(COM_ID[partes[0]], partes[1], dados);
    throw Object.assign(new Error('Gravação não suportada: ' + caminho), { code: 'api' });
  }

  /* ---------- a interface que as telas esperam ---------- */
  function colecao(c, ordem) {
    return {
      orderBy: (campo, dir) => colecao(c, [campo, dir]), limit: () => colecao(c, ordem),
      onSnapshot(nx, erro) {
        const k = c.split('/')[0];
        (ouvintes[k] = ouvintes[k] || []).push({ nx });
        if (cache[k]) nx(snap(Object.values(cache[k]))); else recarregar(k).catch((e) => erro && erro(e));
        return () => { ouvintes[k] = (ouvintes[k] || []).filter((o) => o.nx !== nx); };
      },
      async get() {
        const p = c.split('/');
        if (p[0] === 'escalas' && p[2] === 'versoes') return snap((await chamar('GET', `/escalas/${p[1]}/versoes`)).map((v) => ({ ...v, id: 'v' + v.versao })));
        return snap(await recarregar(c));
      },
      async add(d) {
        // o back grava o histórico sozinho; aqui só vão os registros de exportação
        if (c === 'historico' && /^exporta/i.test(d.acao || '')) await chamar('POST', '/historico', { entidade: d.entidade, registro: d.registro, acao: d.acao, resumo: d.resumo }).catch(() => {});
      },
      doc: (id) => documento(c + '/' + id),
    };
  }
  function documento(caminho) {
    return {
      set: (d) => gravarDoc(caminho, d),
      update: (d) => gravarDoc(caminho, d),
      onSnapshot(nx, erro) {
        if (caminho === 'config/regras') { ouvintesRegras.push({ nx }); recarregarRegras().catch((e) => erro && erro(e)); }
        return () => {};
      },
    };
  }
  const db = { collection: colecao, doc: documento };

  let eu = null;
  const usuario = {
    id: async () => (eu || (eu = await chamar('GET', '/../eu').catch(() => null)) || {}).id,
    can: async () => true,
    profiles: async (ids) => Object.fromEntries(ids.map((i) => [i, { name: nomes[i] || (i === 'carga-inicial' || i === 'importacao' ? 'carga inicial' : '') }])),
  };
  window.ESCALA_EU = async () => eu || (eu = await chamar('GET', '/../eu').catch(() => null));

  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      return { status: 'saved' };
    },
  };

  window.claude = {
    use: async (nome) => {
      if (nome === 'db') return (await obterToken()) ? db : null;
      if (nome === 'user') return usuario;
      if (nome === 'downloads') return downloads;
      return null;
    },
  };

  // vendas da demanda: base de outubro/2026 + relatórios importados (venda por hora), como no sistema da Larissa.
  // Vem da API (não fica pública nos arquivos do site) e é a mesma fonte que o back usa para validar.
  window.ESCALA_BASE_VENDAS = async () => {
    try { return { lotes: (await chamar('GET', '/vendas/demanda')).lotes }; }
    catch (e) { if (e.status !== 404) throw e; return { lotes: await chamar('GET', '/vendas/lotes?origem=base') }; } // back ainda sem a rota nova
  };
})();
