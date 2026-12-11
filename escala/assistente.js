/* Assistente de IA da Escala (painel lateral). Fala com /api/v2/assistente.
   A IA só propõe: cada mudança vira um cartão com Confirmar/Descartar. Nunca publica. */
(function () {
  const API = (m, c, b) => window.ESCALA_API(m, '/assistente' + c, b);
  const MODOS = [
    ['duvidas', 'Tirar dúvidas', 'Sobre a escala, as regras e como usar o sistema.'],
    ['regras', 'Gerar regras de folga', 'Descreva em palavras; eu monto as regras da loja para você confirmar.'],
    ['escala', 'Gerar nova escala', 'Simulo semanas de uma loja no seu rascunho. Publicar continua com o RH.'],
  ];
  const A = { aberto: false, conversa: null, msgs: [], props: [], lista: null, enviando: false, erro: '' };
  const e = (s) => (window.esc ? window.esc(s) : String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const fmt = (t) => e(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  const MODO_NOME = Object.fromEntries(MODOS.map((m) => [m[0], m[1]]));

  let el, veu;
  function montar() {
    if (el) return;
    veu = document.createElement('div'); veu.className = 'veu'; veu.onclick = fechar;
    el = document.createElement('aside'); el.className = 'drawer ia'; el.setAttribute('aria-label', 'Assistente');
    document.body.append(veu, el);
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && A.aberto) fechar(); });
  }
  function contexto() {
    const un = (typeof UI !== 'undefined' && UI.un && UI.un !== 'rede') ? UI.un : null;
    return { unidade: un, unidade_nome: un && S.unidades && S.unidades[un] ? S.unidades[un].nome : null, semana: typeof UI !== 'undefined' ? UI.semana : null, tela: (location.hash || '').slice(1) };
  }
  async function abrir() { montar(); A.aberto = true; desenhar(); if (!A.conversa) carregarLista(); }
  function fechar() { A.aberto = false; desenhar(); }
  window.ESCALA_ASSISTENTE = { abrir, fechar };

  async function carregarLista() {
    try { A.lista = await API('GET', '/conversas'); } catch (err) { A.lista = []; A.erro = err.message; }
    desenhar();
  }
  async function novaConversa(modo) {
    try {
      const c = await API('POST', '/conversas', { modo, unidade: contexto().unidade });
      A.conversa = c; A.msgs = []; A.props = []; A.erro = '';
      desenhar(); const t = el.querySelector('#ia-txt'); if (t) t.focus();
    } catch (err) { A.erro = err.message; desenhar(); }
  }
  async function abrirConversa(id) {
    try {
      const r = await API('GET', '/conversas/' + id); A.conversa = r.conversa; A.msgs = r.mensagens; A.erro = '';
      // cada cartão aparece logo depois da resposta que o propôs
      A.props = r.propostas.map((p) => { const i = A.msgs.findIndex((m) => m.papel === 'assistant' && m.criado_em >= p.criado_em); return { ...p, _apos: i < 0 ? A.msgs.length - 1 : i }; });
    }
    catch (err) { A.erro = err.message; }
    desenhar(); rolar();
  }
  async function enviar(texto) {
    texto = String(texto || '').trim(); if (!texto || A.enviando) return;
    A.msgs.push({ papel: 'user', texto }); A.enviando = true; A.erro = ''; desenhar(); rolar();
    try {
      const r = await API('POST', `/conversas/${A.conversa.id}/mensagens`, { texto, contexto: contexto() });
      if (r.resposta) A.msgs.push({ papel: 'assistant', texto: r.resposta });
      for (const p of r.propostas || []) if (!A.props.some((x) => x.id === p.id)) A.props.push({ ...p, _apos: A.msgs.length - 1 });
      A.ultimaProposta = (r.propostas || []).map((p) => p.id);
    } catch (err) { A.erro = err.message; }
    A.enviando = false; desenhar(); rolar();
  }
  async function decidir(id, acao) {
    const p = A.props.find((x) => x.id === id); if (!p || p._ocupado) return;
    p._ocupado = true; desenhar();
    try {
      const r = await API('POST', `/propostas/${id}/${acao}`);
      Object.assign(p, { status: r.status, resultado: r.resultado });
      if (acao === 'confirmar' && r.status === 'confirmada') {
        if (p.tipo === 'regras_folga') await window.ESCALA_RECARREGAR('unidades').catch(() => {});
        if (p.tipo === 'simular') await window.ESCALA_RECARREGAR('escalas').catch(() => {});
        if (typeof render === 'function') render();
        // a IA comenta o resultado (bloqueios, horas) na própria conversa
        if (p.tipo === 'simular') await enviar('Confirmei. Como ficou?');
      }
    } catch (err) { A.erro = err.message; }
    p._ocupado = false; desenhar();
  }
  function rolar() { const b = el && el.querySelector('.ia-msgs'); if (b) b.scrollTop = b.scrollHeight; }

  function cartao(p) {
    const pl = p.payload || {}, st = p.status;
    let corpo = '';
    if (p.tipo === 'regras_folga') {
      corpo = `<div class="muted">Loja ${e(pl.unidade)} · ${pl.modo === 'substituir' ? 'substitui todas as regras atuais' : 'adiciona às regras atuais'}</div><ul>${(pl.descricao || []).map((d) => `<li>${e(d)}</li>`).join('')}</ul>`;
    } else if (p.tipo === 'simular') {
      corpo = `<div class="muted">Loja ${e(pl.unidade)} · ${(pl.semanas || []).map((s) => s.slice(8, 10) + '/' + s.slice(5, 7)).join(', ')} · vai para o seu rascunho${pl.manter ? ', mantendo os dias travados' : ''}. Não publica.</div>`;
    }
    const res = p.resultado && (p.resultado.mensagem || p.resultado.erro);
    const acoes = st === 'pendente'
      ? `<div class="ia-ac"><button class="sm" data-ia-desc="${p.id}" ${p._ocupado ? 'disabled' : ''}>Descartar</button><button class="sm pri" data-ia-conf="${p.id}" ${p._ocupado ? 'disabled' : ''}>${p._ocupado ? 'Gravando…' : 'Confirmar'}</button></div>`
      : `<div class="ia-st ${st}">${st === 'confirmada' ? 'Confirmado' : st === 'descartada' ? 'Descartado' : 'Não deu certo'}${res ? ' · ' + e(res) : ''}${st === 'confirmada' && p.tipo === 'simular' ? ' <a href="#escalas" data-ia-ir>Abrir no Simulador</a>' : ''}</div>`;
    return `<div class="ia-card ${st}"><b>${e(p.resumo)}</b>${corpo}${acoes}</div>`;
  }

  function desenhar() {
    if (!el) return;
    el.classList.toggle('on', A.aberto); veu.classList.toggle('on', A.aberto);
    if (!A.aberto) return;
    const c = A.conversa;
    const cab = `<div class="dr-h"><div>${c ? '<button class="sm" id="ia-voltar" aria-label="Voltar">‹</button> ' : ''}<b>Assistente</b>${c ? ` <span class="muted">· ${e(MODO_NOME[c.modo] || '')}</span>` : ''}</div><button class="sm" id="ia-x" aria-label="Fechar">✕</button></div>`;
    let corpo;
    if (!c) {
      const ctx = contexto();
      corpo = `<div class="dr-b"><p class="nota">${ctx.unidade ? `Loja do topo: <b>${e(ctx.unidade)}</b>. ` : ''}Eu consulto os dados reais e, para mudar algo, mostro um cartão para você confirmar. Nunca publico escala.</p>
        <div class="ia-modos">${MODOS.map(([k, t, d]) => `<button data-ia-modo="${k}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
        ${A.lista && A.lista.length ? `<h3 class="ia-h">Conversas recentes</h3><div class="ia-lista">${A.lista.map((x) => `<button data-ia-abrir="${x.id}"><span>${e(x.titulo || 'Sem título')}</span><small>${e(MODO_NOME[x.modo] || '')}${x.unidade_cod ? ' · loja ' + e(x.unidade_cod) : ''}${x.user_nome ? ' · ' + e(x.user_nome) : ''}</small></button>`).join('')}</div>` : A.lista ? '' : '<p class="muted">Carregando…</p>'}
        ${A.erro ? `<div class="banner red">${e(A.erro)}</div>` : ''}</div>`;
    } else {
      const sug = { duvidas: ['Quem folga no domingo nesta semana?', 'Por que a escala desta semana tem bloqueios?'], regras: ['Fulano e Beltrano não podem folgar no mesmo dia', 'Pelo menos 2 farmacêuticos trabalhando'], escala: ['Gere a escala da próxima semana', 'Gere as 4 semanas de janeiro'] }[c.modo] || [];
      const itens = [];
      A.msgs.forEach((m, i) => { itens.push(`<div class="ia-m ${m.papel}">${fmt(m.texto)}</div>`); A.props.filter((p) => p._apos === i).forEach((p) => itens.push(cartao(p))); });
      A.props.filter((p) => p._apos == null || p._apos >= A.msgs.length).forEach((p) => itens.push(cartao(p)));
      corpo = `<div class="dr-b ia-msgs">${itens.join('') || `<p class="muted">Como posso ajudar? Exemplos:</p><div class="ia-sug">${sug.map((s) => `<button data-ia-sug="${e(s)}">${e(s)}</button>`).join('')}</div>`}
        ${A.enviando ? '<div class="ia-m assistant pensando">Pensando…</div>' : ''}
        ${A.erro ? `<div class="banner red">${e(A.erro)}</div>` : ''}</div>
        <form class="ia-in" id="ia-form"><textarea id="ia-txt" rows="2" placeholder="Escreva sua mensagem" aria-label="Mensagem" ${c.dono === false ? 'disabled' : ''}></textarea><button class="pri" type="submit" ${A.enviando || c.dono === false ? 'disabled' : ''}>Enviar</button></form>`;
    }
    el.innerHTML = cab + corpo;
    el.querySelector('#ia-x').onclick = fechar;
    const v = el.querySelector('#ia-voltar'); if (v) v.onclick = () => { A.conversa = null; A.erro = ''; desenhar(); carregarLista(); };
    el.querySelectorAll('[data-ia-modo]').forEach((b) => (b.onclick = () => novaConversa(b.dataset.iaModo)));
    el.querySelectorAll('[data-ia-abrir]').forEach((b) => (b.onclick = () => abrirConversa(b.dataset.iaAbrir)));
    el.querySelectorAll('[data-ia-sug]').forEach((b) => (b.onclick = () => enviar(b.dataset.iaSug)));
    el.querySelectorAll('[data-ia-conf]').forEach((b) => (b.onclick = () => decidir(+b.dataset.iaConf, 'confirmar')));
    el.querySelectorAll('[data-ia-desc]').forEach((b) => (b.onclick = () => decidir(+b.dataset.iaDesc, 'descartar')));
    el.querySelectorAll('[data-ia-ir]').forEach((b) => (b.onclick = () => fechar()));
    const f = el.querySelector('#ia-form');
    if (f) {
      const t = f.querySelector('textarea');
      f.onsubmit = (ev) => { ev.preventDefault(); const x = t.value; t.value = ''; enviar(x); };
      t.onkeydown = (ev) => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); f.requestSubmit(); } };
    }
  }

  // botão do topo (a barra é redesenhada a cada render; o clique é delegado)
  document.addEventListener('click', (ev) => { if (ev.target.closest('#g-ia')) { ev.preventDefault(); abrir(); } });
})();
