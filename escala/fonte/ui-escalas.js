/* ===== SIMULADOR DE ESCALAS (aba única): período flexível, rascunho salvo, edição, travas, pincel, desfazer/refazer, publicação ===== */
const PINCEL = [null, { nome: 'Rosa', css: '#f8c8dc', rgb: [248, 200, 220], argb: 'FFF8C8DC' }, { nome: 'Lilás', css: '#d9ccf5', rgb: [217, 204, 245], argb: 'FFD9CCF5' }, { nome: 'Laranja', css: '#ffd2a6', rgb: [255, 210, 166], argb: 'FFFFD2A6' }, { nome: 'Cinza', css: '#cfcfcf', rgb: [207, 207, 207], argb: 'FFCFCFCF' }];
const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
const fimMes = mes => mes + '-' + String(new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0)).getUTCDate()).padStart(2, '0');

/* ---------- período ---------- */
function perAtual() { return UI.per || (UI.per = lsGet('per', { tipo: 'mes', mes: C.addDays(UI.semana, 3).slice(0, 7), ini: UI.semana, n: 4 })); }
function periodoSemanas(P) {
  if (P.tipo === 'semana') return { semanas: [C.monday(P.ini || UI.semana)], mes: '' };
  if (P.tipo === 'data') { const ini = C.monday(P.ini || UI.semana), n = Math.max(1, Math.min(10, +P.n || 4)); return { semanas: Array.from({ length: n }, (_, i) => C.addDays(ini, 7 * i)), mes: '', desde: P.ini }; }
  const mes = /^\d{4}-\d{2}$/.test(P.mes || '') ? P.mes : hoje().slice(0, 7), ult = fimMes(mes), s = [];
  for (let d = C.monday(mes + '-01'); d <= ult; d = C.addDays(d, 7)) s.push(d);
  return { semanas: s, mes };
}
function moverPeriodo(n) {
  const P = { ...perAtual() };
  if (P.tipo === 'mes') { const [a, m] = P.mes.split('-').map(Number), d = new Date(Date.UTC(a, m - 1 + n, 1)); P.mes = d.toISOString().slice(0, 7); }
  else P.ini = C.addDays(C.monday(P.ini || UI.semana), 7 * n * (P.tipo === 'data' ? Math.max(1, +P.n || 4) : 1));
  definirPeriodo(P);
}
function definirPeriodo(P) { UI.per = P; lsSet('per', P); const ss = periodoSemanas(P).semanas; UI.semana = ss[0]; lsSet('semana', UI.semana); if (UI.ws) UI.ws.vista = 'tudo'; render(); }

/* ---------- configuração do cenário (quem entra, contratações simuladas) — guardada por unidade ---------- */
function cfgTransicao(cod) {
  UI.transCfg = UI.transCfg || {};
  if (!UI.transCfg[cod]) { let c = lsGet('cfg:' + cod, null); if (!c) { const r = lista('escalas').filter(e => e.unidade === cod && e.rascunho && e.rascunho.cfg).sort((a, b) => String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)))[0]; c = r ? clone(r.rascunho.cfg) : null; } UI.transCfg[cod] = c && c.modo ? c : { modo: {}, extras: [] }; }
  return UI.transCfg[cod];
}
const salvarCfg = cod => lsSet('cfg:' + cod, cfgTransicao(cod));

/* ---------- área de trabalho: as semanas do período, cada uma com rascunho próprio ---------- */
function carregarSemana(cod, s) {
  const key = cod + '_' + s, r = escRasc(key), pub = escPub(key), src = r || pub;
  return { s, key, itens: src ? clone(src.itens) : null, travas: new Set((src && src.travas) || []), cores: clone((src && src.cores) || {}), folgas: r && r.folgas != null ? r.folgas : null,
    fonte: r ? 'rascunho' : pub ? 'publicada' : 'vazia', stamp: carimbo(key), assin: (src && src.assin) || null, origem: (src && src.origem) || '', impacto: null };
}
const carimbo = key => { const e = S.escalas[key]; return e ? String(e.atualizadoEm || '') + '|' + ((e.rascunho && e.rascunho.em) || '') + '|' + ((e.publicada && e.publicada.versao) || '') : ''; };
function wsAtual() {
  const cod = unAtual(), { semanas, mes } = periodoSemanas(perAtual()), key = cod + '|' + semanas.join(',');
  if (!UI.ws || UI.ws.key !== key) {
    const mesmo = UI.ws && UI.ws.cod === cod, W = {};
    for (const s of semanas) W[s] = (mesmo && UI.ws.W[s]) || carregarSemana(cod, s);
    if (mesmo) for (const s in UI.ws.W) if (!W[s]) W[s] = UI.ws.W[s]; // semanas fora do período continuam na memória (desfazer)
    UI.ws = { key, cod, semanas, mes, W, hist: mesmo ? UI.ws.hist : [], fut: mesmo ? UI.ws.fut : [], vista: mesmo && UI.ws.vista !== 'tudo' && semanas.includes(UI.ws.vista) ? UI.ws.vista : 'tudo', ferr: mesmo ? UI.ws.ferr : 'editar', cor: mesmo ? UI.ws.cor : 1, alvoCor: mesmo ? UI.ws.alvoCor : 'dia', comp: mesmo ? UI.ws.comp : {}, sujas: mesmo ? UI.ws.sujas : new Set() };
  }
  // semanas sem alteração pendente acompanham o banco (dados que chegaram depois, outro aparelho, publicação)
  const ws = UI.ws;
  if (!ws.tSalvar && !ws.salvando) for (const s of ws.semanas) if (!ws.sujas.has(s) && ws.W[s].stamp !== carimbo(ws.W[s].key)) recarregarSemana(ws, s);
  return ws;
}
function recarregarSemana(ws, s) { ws.W[s] = carregarSemana(ws.cod, s); }

// contexto de uma semana do período: usa as semanas anteriores da própria área de trabalho como histórico
function ctxSemana(ws, s) {
  ws._ctx = ws._ctx || {}; if (ws._ctx[s]) return ws._ctx[s];
  const cfg = cfgTransicao(ws.cod), w = ws.W[s], ant = {};
  Object.keys(ws.W).filter(x => x < s && ws.W[x].itens).forEach(x => ant[x] = ws.W[x].itens);
  const cs = colabsUnidade(ws.cod), fora = cs.filter(c => modoT(cfg, c.id) === 'fora').map(c => c.id);
  const noPlano = [...cs.filter(c => modoT(cfg, c.id) === 'plano').map(c => c.id), ...cfg.extras.filter(x => x.plano).map(x => x.id)];
  const folgasPor = w.folgas != null ? Object.fromEntries(noPlano.map(id => [id, w.folgas])) : null;
  return ws._ctx[s] = contexto(ws.cod, s, { anteriores: ant, remover: fora, adicionar: clone(cfg.extras), folgasPor });
}
const limparCtx = ws => { ws._ctx = {}; ws._rel = {}; };
function relSemana(ws, s) { ws._rel = ws._rel || {}; if (ws._rel[s]) return ws._rel[s]; const ctx = ctxSemana(ws, s), w = ws.W[s], est = C.estadoDeEscala(ctx, w.itens || {}); return ws._rel[s] = { ctx, est, rel: C.relatorio(ctx, est) }; }

/* ---------- assinatura das regras e cadastros: avisa quando algo mudou depois da última simulação ---------- */
function assinatura(cod) {
  const un = { ...(S.unidades[cod] || {}) }; ['ordemEscala', 'coresLinha', 'coresRotulos', 'atualizadoEm', 'atualizadoPor', 'padrao', 'id'].forEach(k => delete un[k]);
  const cs = lista('colaboradores').filter(c => c.unidade === cod).map(c => [c.id, c.situacao, c.jornadaId, c.entradaFixa, c.folgaFixa, c.domingos, c.disponibilidade, c.funcoes, c.sexo, c.contrato]).sort();
  const ids = new Set(cs.map(c => c[0])), oc = lista('ocorrencias').filter(o => ids.has(o.colaborador)).map(o => [o.id, o.tipo, o.inicio, o.fim]).sort();
  const txt = JSON.stringify([regrasUnidade(cod), un, cs, oc, S.jornadas, feriadosL().map(f => [f.data, f.tipo, f.unidade, f.municipio]).sort()]);
  let h = 5381; for (let i = 0; i < txt.length; i++) h = (h * 33 ^ txt.charCodeAt(i)) >>> 0; return h.toString(36);
}

/* ---------- desfazer / refazer ---------- */
function foto(ws) { return { W: Object.fromEntries(Object.values(ws.W).map(w => [w.s, { itens: clone(w.itens), travas: [...w.travas], cores: clone(w.cores), folgas: w.folgas, origem: w.origem, assin: w.assin }])), linhas: clone(coresLinha(ws.cod)) }; }
function guardarHist(ws, f) { ws.hist.push(f || foto(ws)); if (ws.hist.length > 60) ws.hist.shift(); ws.fut = []; }
function aplicarFoto(ws, f) {
  for (const [s, x] of Object.entries(f.W)) { const w = ws.W[s]; if (!w) continue;
    const mud = JSON.stringify([w.itens, [...w.travas], w.cores, w.folgas]) !== JSON.stringify([x.itens, x.travas, x.cores, x.folgas]);
    Object.assign(w, { itens: clone(x.itens), travas: new Set(x.travas), cores: clone(x.cores), folgas: x.folgas, origem: x.origem, assin: x.assin, impacto: null }); if (mud) marcarSujo(ws, s); }
  if (JSON.stringify(f.linhas) !== JSON.stringify(coresLinha(ws.cod))) definirCoresLinha(ws.cod, f.linhas);
}
function desfazer() { const ws = UI.ws; if (!ws || !ws.hist.length) return; const atual = foto(ws); aplicarFoto(ws, ws.hist.pop()); ws.fut.push(atual); limparCtx(ws); render(); toast('Desfeito.'); }
function refazer() { const ws = UI.ws; if (!ws || !ws.fut.length) return; const atual = foto(ws); aplicarFoto(ws, ws.fut.pop()); ws.hist.push(atual); limparCtx(ws); render(); toast('Refeito.'); }
document.addEventListener('keydown', e => {
  if (rota() !== 'escalas' || document.querySelector('.dlg-bg,dialog[open]') || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
  if ((e.ctrlKey || e.metaKey) && !e.altKey) { const k = e.key.toLowerCase(); if (k === 'z' && !e.shiftKey) { e.preventDefault(); desfazer(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); refazer(); } }
});

/* ---------- gravação automática do rascunho (sem histórico a cada clique; o histórico registra a publicação) ---------- */
function marcarSujo(ws, s) { ws.sujas.add(s); const w = ws.W[s]; if (w) w.fonte = 'rascunho'; clearTimeout(ws.tSalvar); ws.tSalvar = setTimeout(() => salvarRascunhos(ws), 1200); ws.estadoSalvar = 'pendente'; }
async function salvarRascunhos(ws) {
  clearTimeout(ws.tSalvar); ws.tSalvar = null;
  if (ws.salvando) { await ws.salvando; if (!ws.sujas.size) return; }
  if (!S.db || !S.podeEscrever) { ws.estadoSalvar = 'erro'; return; }
  const fila = [...ws.sujas]; ws.sujas.clear(); ws.estadoSalvar = 'salvando'; const bS = $('#ws-salvo'); if (bS) bS.innerHTML = '<span class="chip">salvando…</span>';
  ws.salvando = (async () => {
    let erro = false;
    for (const s of fila) {
      const w = ws.W[s], key = w.key, doc = docEscala(key), pub = doc.publicada, agora = new Date().toISOString();
      const igualPub = pub && JSON.stringify(w.itens) === JSON.stringify(pub.itens) && JSON.stringify(w.cores || {}) === JSON.stringify(pub.cores || {}) && JSON.stringify([...w.travas].sort()) === JSON.stringify((pub.travas || []).slice().sort()) && w.folgas == null;
      let rasc = null;
      if (w.itens && !igualPub) { let resumo = null; try { resumo = relSemana(ws, s).rel.resumo; } catch (e) { } rasc = { itens: w.itens, travas: [...w.travas], cores: w.cores, folgas: w.folgas, cfg: cfgTransicao(ws.cod), assin: w.assin, origem: w.origem || 'edição', resumo, em: agora, por: S.uid || '' }; }
      w.fonte = rasc ? 'rascunho' : pub ? 'publicada' : 'vazia';
      if (!rasc && !doc.rascunho) continue;
      const novo = clone({ ...doc, unidade: ws.cod, semana: s, rascunho: rasc, atualizadoEm: agora, atualizadoPor: S.uid || '' });
      try { await S.db.doc('escalas/' + key).set(novo); w.stamp = String(novo.atualizadoEm) + '|' + ((rasc && rasc.em) || '') + '|' + ((novo.publicada && novo.publicada.versao) || ''); } catch (e) { erro = true; ws.sujas.add(s); }
    }
    ws.estadoSalvar = erro ? 'erro' : 'ok'; ws.salvoEm = new Date();
    if (erro) toast('Não foi possível salvar o rascunho. Vou tentar de novo na próxima alteração.');
    const b = $('#ws-salvo'); if (b) b.innerHTML = chipSalvo(ws);
  })();
  await ws.salvando; ws.salvando = null;
}
const chipSalvo = ws => ws.estadoSalvar === 'erro' ? '<span class="chip bad">rascunho NÃO salvo</span>' : ws.estadoSalvar === 'pendente' || ws.estadoSalvar === 'salvando' ? '<span class="chip">salvando…</span>' : ws.salvoEm ? `<span class="chip ok">rascunho salvo às ${String(ws.salvoEm.getHours()).padStart(2, '0')}:${String(ws.salvoEm.getMinutes()).padStart(2, '0')}</span>` : '';

/* ---------- cores das linhas (por unidade) e nomes das cores ---------- */
const coresLinha = cod => (UI.coresLinhaL && UI.coresLinhaL[cod]) || (S.unidades[cod] || {}).coresLinha || {};
const rotulosCor = cod => (UI.rotulosL && UI.rotulosL[cod]) || (S.unidades[cod] || {}).coresRotulos || ['', '', '', ''];
function definirCoresLinha(cod, m) { UI.coresLinhaL = UI.coresLinhaL || {}; UI.coresLinhaL[cod] = clone(m); salvarUnidadeVisual(cod); }
function definirRotulos(cod, r) { UI.rotulosL = UI.rotulosL || {}; UI.rotulosL[cod] = r.slice(); salvarUnidadeVisual(cod); }
function salvarUnidadeVisual(cod) {
  clearTimeout(UI.tVis); UI.tVis = setTimeout(async () => { const un = S.unidades[cod]; if (!un) return;
    await gravar('unidades', cod, { ...un, coresLinha: coresLinha(cod), coresRotulos: rotulosCor(cod) }, { acao: 'cores da escala alteradas', resumo: { antes: '', depois: rotulosCor(cod).map((r, i) => `${PINCEL[i + 1].nome}: ${r || '—'}`).join(' · ') } }); }, 1200);
}

/* ---------- tela ---------- */
function vEscalasW(el) {
  if (UI.un === 'rede') { el.innerHTML = '<div class="pg-h"><div><h1>Simulador de escalas</h1></div></div><div class="empty">Escolha uma loja no seletor do topo.</div>'; return; } /* ADAPTADO */
  const cod = unAtual(), un = S.unidades[cod]; if (!un) { el.innerHTML = '<div class="empty">Cadastre uma unidade.</div>'; return; }
  if (!S.recebidas.has('escalas') || !S.escalas || !S.recebidas.has('colaboradores') || !S.recebidas.has('ocorrencias')) { el.innerHTML = '<h1>Simulador de escalas</h1><div class="empty">Carregando as escalas salvas…</div>'; return; }
  const ws = wsAtual(), P = perAtual(); limparCtx(ws);
  const vis = ws.vista === 'tudo' ? ws.semanas : [ws.vista], umaSem = vis.length === 1;
  const cfg = cfgTransicao(cod), fora = colabsUnidade(cod).filter(c => modoT(cfg, c.id) === 'fora');
  const assinAgora = assinatura(cod), desatual = ws.semanas.filter(s => ws.W[s].itens && ws.W[s].assin && ws.W[s].assin !== assinAgora);
  const semEsc = ws.semanas.filter(s => ws.W[s].itens).map(s => { const { ctx } = relSemana(ws, s); return [s, ctx.pessoas.filter(p => !ws.W[s].itens[p.id])]; }).filter(([, l]) => l.length);
  const nRasc = ws.semanas.filter(s => ws.W[s].fonte === 'rascunho').length, nVaz = ws.semanas.filter(s => !ws.W[s].itens).length;
  const pubs = ws.semanas.map(s => escPub(ws.W[s].key));
  const sitSem = s => { const w = ws.W[s], pub = escPub(w.key); return w.fonte === 'rascunho' ? `<span class="chip demo">rascunho${pub ? ' · v' + pub.versao + ' vale' : ''}</span>` : pub ? `<span class="chip ok">publicada v${pub.versao}</span>` : '<span class="chip">sem escala</span>'; };
  const rotPer = P.tipo === 'mes' ? nomeMes(ws.mes) : `${C.fmtData(ws.semanas[0])} a ${C.fmtData(C.addDays(ws.semanas[ws.semanas.length - 1], 6))}`;
  const ferr = ws.ferr || 'editar', rot = rotulosCor(cod);

  let corpo;
  if (UI.gerando && UI.gerando.key === 'ws') corpo = `<div class="card"><b>Simulando…</b><div class="prog"><i style="width:${Math.round(UI.gerando.p * 100)}%"></i></div><small id="ws-txt">${esc(UI.gerando.txt || '')}</small></div>`;
  else if (!colabsUnidade(cod).length) corpo = `<div class="empty">Nenhum colaborador ativo na unidade ${esc(cod)}. <a href="#colaboradores">Cadastrar colaboradores</a></div>`;
  else corpo = gradeWS(ws, vis, umaSem); /* ADAPTADO: resumo e alertas foram para o painel lateral */

  /* ADAPTADO: layout enxuto — ações principais no topo, o resto no menu "⋯"; Simular, alertas e legenda em painéis laterais */
  const nBloq = vis.reduce((a, s) => a + (ws.W[s].itens ? relSemana(ws, s).rel.resumo.bloqueios : 0), 0); // só das semanas mostradas
  const nFil = Object.values(UI.filtro || {}).filter(Boolean).length;
  const cargosUn = [...new Set(colabsUnidade(cod).map(c => c.cargo).filter(Boolean))].sort();
  const pnl = UI.painel || null;
  const dotSem = s => { const w = ws.W[s], pub = escPub(w.key); return w.fonte === 'rascunho' ? '<i class="pt rasc" title="rascunho"></i>' : pub ? `<i class="pt pub" title="publicada v${pub.versao}"></i>` : '<i class="pt vaz" title="sem escala"></i>'; };
  const avisos = [
    estimativaBanner(un).includes('banner red') ? estimativaBanner(un) : '', bannerUnidade(un),
    desatual.length ? `<div class="banner"><b>Regras ou cadastros mudaram</b> depois da última simulação de ${desatual.map(s => C.fmtData(s).slice(0, 5)).join(', ')}. Clique em <b>Simular</b> para reajustar — os dias editados continuam travados 🔒.</div>` : '',
    fora.length ? `<div class="banner">Fora da escala nesta simulação: <b>${esc(fora.map(c => c.nome).join(', '))}</b>.</div>` : '',
    semEsc.length ? `<div class="banner"><b>Sem escala</b> em semana já montada: ${semEsc.map(([s, l]) => `${C.fmtData(s).slice(0, 5)}: ${esc(l.map(p => p.nome).join(', '))}`).join(' · ')}. Use <b>Simular</b> → “Só os colaboradores que eu escolher”.</div>` : ''].join('');
  el.innerHTML = `<div class="pg-h"><div><h1>Simulador de escalas</h1><div class="sub">${esc(cod + ' · ' + un.nome)} · ${esc(rotPer)} · <span id="ws-salvo">${chipSalvo(ws)}</span></div></div>
  <div class="acoes"><button class="pri" id="w-simular">Simular</button>
    ${S.podePublicar ? `<button class="danger" id="w-pub" ${ws.semanas.some(s => ws.W[s].itens) ? '' : 'disabled'}>Publicar…</button>` : ''}
    <button id="w-alertas" class="${nBloq ? 'tem-al' : ''}" title="Resumo, cobertura por hora e alertas">${nBloq ? `⚠ ${nBloq} bloqueio${nBloq > 1 ? 's' : ''}` : 'Resumo e alertas'}</button>
    <div class="dd"><button class="mi icone" aria-label="Mais ações" aria-haspopup="true">⋯</button><div class="ddm dir">
      <button id="w-exp">Baixar PDF / Excel</button>
      ${pubs.some(Boolean) ? `<button id="w-comp">${UI.compPub ? 'Ocultar comparação' : 'Comparar com a publicada'}</button>` : ''}
      ${umaSem ? `<button id="w-vers" ${escPub(ws.W[vis[0]].key) ? '' : 'disabled'}>Versões publicadas</button>` : ''}
      <button id="w-desc" ${nRasc ? '' : 'disabled'}>Descartar meu rascunho</button><hr>
      <button id="w-ord-ent">Ordenar por horário de entrada</button><button id="w-ord-cad">Ordem do cadastro</button><hr>
      <button id="w-leg">Legenda e cores do pincel</button></div></div></div></div>
  ${S.podePublicar ? '' : '<p class="nota">Seu rascunho fica salvo só para você. Quem publica é o responsável pelo RH.</p>'}
  ${avisos}
  <div class="per2"><div class="perctl">
    ${sel('p-tipo', 'Ver', [['semana', 'Semana'], ['mes', 'Mês'], ['data', 'A partir de']], P.tipo)}
    ${P.tipo === 'mes' ? campo('p-mes', 'Mês', ws.mes, { tipo: 'month' }) : campo('p-ini', P.tipo === 'data' ? 'Início' : 'Semana de', P.ini || UI.semana, { tipo: 'date' })}
    ${P.tipo === 'data' ? sel('p-n', 'Semanas', [1, 2, 3, 4, 5, 6, 8, 10].map(n => [n, String(n)]), +P.n || 4) : ''}
    <button id="p-ant" class="icone" aria-label="Período anterior">‹</button><button id="p-prx" class="icone" aria-label="Próximo período">›</button></div>
    <div class="abas">${ws.semanas.length > 1 ? `<button data-vis="tudo" class="${ws.vista === 'tudo' ? 'on' : ''}">Todas</button>` : ''}${ws.semanas.map(s => `<button data-vis="${s}" class="${ws.vista === s || ws.semanas.length === 1 ? 'on' : ''}">${dotSem(s)}${C.fmtData(s).slice(0, 5)}–${C.fmtData(C.addDays(s, 6)).slice(0, 5)}</button>`).join('')}</div></div>
  <div class="tool2"><div class="seg">
      <button id="w-und" class="icone" ${ws.hist.length ? '' : 'disabled'} title="Desfazer (Ctrl+Z)">↶</button><button id="w-red" class="icone" ${ws.fut.length ? '' : 'disabled'} title="Refazer (Ctrl+Y)">↷</button>
      <span class="sep"></span>
      <button data-fe="editar" class="${ferr === 'editar' ? 'on' : ''}" title="Clicar num dia abre a edição">✎ Editar</button><button data-fe="travar" class="${ferr === 'travar' ? 'on' : ''}" title="Clicar num dia trava/destrava (o Simular não altera)">🔒 Travar</button><button data-fe="pincel" class="${ferr === 'pincel' ? 'on' : ''}" title="Clicar num dia pinta com a cor escolhida">🖌 Pincel</button>
      ${ferr === 'pincel' ? `<span class="pal">${[1, 2, 3, 4].map(i => `<button data-cor="${i}" class="cor ${ws.cor === i ? 'on' : ''}" style="background:${PINCEL[i].css}" title="${esc(rot[i - 1] || PINCEL[i].nome)}">${esc(rot[i - 1] || PINCEL[i].nome)}</button>`).join('')}<button data-cor="0" class="cor ${ws.cor === 0 ? 'on' : ''}" title="Apagar cor">⌫</button></span>
        <label class="chk"><input type="radio" name="w-alvo" value="dia" ${ws.alvoCor !== 'linha' ? 'checked' : ''}>dia</label><label class="chk"><input type="radio" name="w-alvo" value="linha" ${ws.alvoCor === 'linha' ? 'checked' : ''}>linha</label>` : ''}
    </div><div class="seg"><button id="w-filtro" class="${UI.filtroAberto || nFil ? 'on' : ''}">Filtros${nFil ? ` (${nFil})` : ''}</button><button id="w-ind" class="${UI.ind ? 'on' : ''}" title="Presentes no pico e folgas por dia">Indicadores</button></div></div>
  ${UI.filtroAberto ? `<div class="filtros">${sel('w-fcargo', 'Cargo', cargosUn.map(c => [c, nomeCargo(c)]), (UI.filtro || {}).cargo, { vazio: 'Todos' })}${sel('w-ffaixa', 'Entrada mais comum', [['tm', 'Manhã (até 08:00)'], ['ti', 'Intermediário (08:01–12:00)'], ['tt', 'Tarde (a partir de 12:01)']], (UI.filtro || {}).faixa, { vazio: 'Qualquer' })}<button id="w-flimpa" class="sm">Limpar filtros</button></div>` : ''}
  ${corpo}
  <div class="veu ${pnl ? 'on' : ''}" data-fechar></div>
  <aside class="drawer ${pnl === 'simular' ? 'on' : ''}" aria-label="Simular"><div class="dr-h"><b>Simular</b><button class="icone" data-fechar aria-label="Fechar">✕</button></div><div class="dr-b">${painelSimular(ws)}</div></aside>
  <aside class="drawer largo ${pnl === 'alertas' ? 'on' : ''}" aria-label="Resumo e alertas"><div class="dr-h"><b>${umaSem ? `Semana de ${C.fmtData(vis[0])}` : 'Resumo do período'}</b><button class="icone" data-fechar aria-label="Fechar">✕</button></div><div class="dr-b">${UI.gerando ? '' : umaSem ? detalheSemana(ws, vis[0]) : resumoPeriodo(ws)}</div></aside>
  <aside class="drawer ${pnl === 'legenda' ? 'on' : ''}" aria-label="Legenda"><div class="dr-h"><b>Legenda e cores</b><button class="icone" data-fechar aria-label="Fechar">✕</button></div><div class="dr-b">${legendaWS(cod)}</div></aside>`;
  ligarWS(el, ws, vis);
}

/* grade do período (ou de uma semana) */
function gradeWS(ws, vis, umaSem) {
  const cod = ws.cod, R = Object.fromEntries(vis.map(s => [s, relSemana(ws, s)])), cl = coresLinha(cod), rot = rotulosCor(cod);
  // pessoas: união das semanas mostradas, na ordem da unidade
  const ids = [], nomes = {}, cargo = {};
  vis.forEach(s => ordemIdx(R[s].ctx).forEach(pi => { const p = R[s].ctx.pessoas[pi]; if (!nomes[p.id]) { ids.push(p.id); nomes[p.id] = p.nome; cargo[p.id] = p; } }));
  const ord = ordenarIds(cod, ids); ws._ids = ord;
  /* ADAPTADO: filtros (cargo, faixa de entrada mais comum) — só escondem linhas, a ordem salva continua a completa */
  const F = UI.filtro || {}, faixaDe = id => { const n = {}; vis.forEach(s => { const r = R[s], pi = r.ctx.pessoas.findIndex(p => p.id === id); if (pi >= 0) r.est[pi].forEach(x => { if (x.t === 'T') { const f = C.faixaEntrada(x.e); n[f] = (n[f] || 0) + 1; } }); }); return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || ''; };
  const mostrar = ord.filter(id => (!F.cargo || (S.colaboradores[id] || {}).cargo === F.cargo) && (!F.faixa || faixaDe(id) === F.faixa));
  const dias = vis.flatMap((s, w) => [0, 1, 2, 3, 4, 5, 6].map(k => ({ s, w, k, data: C.addDays(s, k), dia: R[s].ctx.dias[k] })));
  const sep = d => d.k === 0 && d.w > 0 ? ' sepw' : '', foraMes = d => ws.mes && ws.vista === 'tudo' && !d.data.startsWith(ws.mes) ? ' fmes' : '';
  const cel = (id, d) => {
    const r = R[d.s], pi = r.ctx.pessoas.findIndex(p => p.id === id); if (pi < 0) return `<td class="n${sep(d)}">—</td>`;
    const p = r.ctx.pessoas[pi], x = r.est[pi][d.k], w = ws.W[d.s], semIt = !w.itens || !w.itens[id], ck = id + '|' + d.k, tr = w.travas.has(ck), cor = w.cores[ck];
    const pub = UI.compPub && escPub(w.key), dif = pub && w.itens && difCelula((pub.itens[id] || [])[d.k], (w.itens[id] || [])[d.k]);
    const st = cor ? ` style="background:${PINCEL[cor].css}"` : '', ic = tr ? '<span class="lk" title="Travado: o Simular não altera">🔒</span>' : '';
    const cls = `c ${x.t} ${x.t === 'T' ? C.faixaEntrada(x.e) : ''} ${x.t !== 'A' ? 'ed' : ''} ${dif ? 'dif' : ''}${sep(d)}${foraMes(d)}`;
    const at = x.t !== 'A' || ws.ferr === 'pincel' ? ` data-s="${d.s}" data-id="${esc(id)}" data-k="${d.k}" tabindex="0"` : '';
    if (semIt && x.t !== 'A') return `<td class="c sem ed${sep(d)}${foraMes(d)}"${st}${at.replace('tabindex', 'title="Sem escala — clique para preencher ou use Simular" tabindex')}>—</td>`;
    if (umaSem) return `<td class="${cls}"${st}${at}>${ic}${cel0(x, p)}</td>`;
    return x.t === 'T' ? `<td class="${cls}"${st}${at} title="${C.hhmm(x.e)}–${C.hhmm(C.fimTurno(x, p.jor))}">${ic}<b>${C.hhmm(x.e)}</b></td>` : x.t === 'F' ? `<td class="${cls}"${st}${at}>${ic}<b>F</b></td>` : `<td class="${cls}"${st}${at} title="${esc(x.motivo || '')}"><small>Aus.</small></td>`;
  };
  const tot = id => { let f = 0, m = 0; vis.forEach(s => { const r = R[s], pi = r.ctx.pessoas.findIndex(p => p.id === id); if (pi < 0) return; const semIt = !ws.W[s].itens || !ws.W[s].itens[id]; r.est[pi].forEach(x => { if (x.t === 'F' && !semIt) f++; if (x.t === 'T') m += C.minTrab(x, r.ctx.pessoas[pi].jor); }); }); return `<td class="n"><b>${f}</b></td><td class="n">${C.hhmm(m)}</td>`; };
  const trTodas = id => vis.every(s => [0, 1, 2, 3, 4, 5, 6].every(k => ws.W[s].travas.has(id + '|' + k)));
  const linhaFol = (rotulo, sub, f) => `<tr class="fol"><td class="nm"><b>${rotulo}</b>${sub ? `<br><small>${sub}</small>` : ''}</td>${dias.map(d => f(d)).join('')}<td></td><td></td></tr>`;
  const folD = (d, g) => { const fol = R[d.s].rel.folgas, l = fol.dist.find(x => x.k === d.k); if (!l) return `<td class="n${sep(d)}">—</td>`; const v = g ? l[g] : l.total, mx = g === 'M' ? fol.maxM : g === 'T' ? fol.maxT : fol.maxD; return `<td class="n${sep(d)} ${v > mx ? 'ruim' : ''}">${v}</td>`; };
  return `<div class="scroll"><table class="esc ws ${umaSem ? '' : 'mes'} ${UI.ind ? 'com-ind' : ''}"><thead><tr><th>Colaborador</th>${dias.map(d => `<th class="${d.k === 6 || d.dia.feriado ? 'dom' : ''}${sep(d)}${foraMes(d)}">${C.SEMANA[d.k].slice(0, 3)} ${C.fmtData(d.data).slice(0, 5)}${umaSem || d.dia.feriado ? `<br><small class="${d.dia.feriado ? 'fer' : ''}">${d.dia.feriado ? esc(d.dia.feriado.nome) : d.dia.aberto ? C.hhmm(d.dia.abre) + '–' + C.hhmm(d.dia.fecha) : 'fechada'}</small>` : ''}</th>`).join('')}<th class="n">Folgas</th><th class="n">Horas</th></tr>
  ${umaSem ? '' : `<tr><th></th>${vis.map((s, w) => `<th colspan="7" class="wk${w > 0 ? ' sepw' : ''}">Semana ${ws.semanas.indexOf(s) + 1}${ws.W[s].folgas != null ? ` · <b>${ws.W[s].folgas} folga${ws.W[s].folgas > 1 ? 's' : ''} (transição)</b>` : ''} · ${ws.W[s].fonte === 'rascunho' ? 'rascunho' : ws.W[s].fonte === 'publicada' ? 'publicada' : 'sem escala'}</th>`).join('')}<th></th><th></th></tr>`}</thead><tbody>
  ${mostrar.map(id => { const pos = ord.indexOf(id), c = cl[id]; return `<tr data-row="${esc(id)}"><td class="nm"${c ? ` style="background:${PINCEL[c].css}"` : ''}><div class="nmw"><div class="mv"><button class="sm" data-up="${pos}" ${pos === 0 ? 'disabled' : ''} aria-label="Subir ${esc(nomes[id])}" title="Subir">▲</button><button class="sm" data-dn="${pos}" ${pos === ord.length - 1 ? 'disabled' : ''} aria-label="Descer ${esc(nomes[id])}" title="Descer">▼</button></div><div class="who" draggable="true" data-drag="${esc(id)}" data-nm="${esc(id)}" title="Arraste para mudar a posição${ws.ferr === 'pincel' && ws.alvoCor === 'linha' ? ' · clique para pintar a linha' : ''}"><b>${esc(nomes[id])}</b><small>${esc(id.startsWith('sim-') ? 'simulado' : nomeCargo((S.colaboradores[id] || {}).cargo))}${c && rot[c - 1] ? ' · ' + esc(rot[c - 1]) : ''}</small></div><button class="sm lkr ${trTodas(id) ? 'on' : ''}" data-lkr="${esc(id)}" title="${trTodas(id) ? 'Destravar todos os dias mostrados' : 'Travar todos os dias mostrados (o Simular não altera esta pessoa)'}">🔒</button></div></td>${dias.map(d => cel(id, d)).join('')}${tot(id)}</tr>`; }).join('')}
  ${linhaFol('Presentes no pico', '', d => { const sl = R[d.s].rel.dias[d.k].slots; return `<td class="n${sep(d)}">${sl.length ? Math.max(...sl.map(x => x.presentes)) : '—'}</td>`; })}
  ${linhaFol('Folgas — manhã', '', d => folD(d, 'M'))}${linhaFol('Folgas — tarde', '', d => folD(d, 'T'))}${linhaFol('Folgas — total', 'vermelho = acima do equilíbrio', d => folD(d, null))}
  </tbody></table></div>${mostrar.length < ord.length ? `<p class="nota">Mostrando ${mostrar.length} de ${ord.length} colaboradores (filtros ativos).</p>` : ''}`;
}
/* ADAPTADO: legenda e nomes das cores do pincel (painel lateral) */
function legendaWS(cod) {
  const rot = rotulosCor(cod);
  return `<div class="legend" style="margin-top:6px"><span><i class="lg tm"></i>manhã (até 08:00)</span><span><i class="lg ti"></i>intermediário (08:01–12:00)</span><span><i class="lg tt"></i>tarde (a partir de 12:01)</span><span><i class="lg fg"></i>folga</span><span><i class="lg au"></i>ausência</span><span>🔒 travado (o Simular não altera)</span>${UI.compPub ? '<span>contorno tracejado: diferente da publicada</span>' : ''}</div>
  <div class="legend rot"><b>Cores do pincel:</b>${[1, 2, 3, 4].map(i => `<label><i class="lg" style="background:${PINCEL[i].css}"></i><input class="rot-c" data-i="${i - 1}" value="${esc(rot[i - 1] || '')}" placeholder="${PINCEL[i].nome} — dê um nome (ex.: Gerente)" maxlength="30"></label>`).join('')}</div>`;
}
function cel0(x, p) { if (x.t === 'T') { const iv = C.ivDur(x, p.jor); return `<b>${C.hhmm(x.e)}–${C.hhmm(C.fimTurno(x, p.jor))}</b><br><small>${x.i == null || !iv ? 'sem intervalo' : 'int ' + C.hhmm(x.i) + (x.iv != null ? ' (' + iv + ' min)' : '')}${x.red ? ' · reduzido' : ''}</small>`; } if (x.t === 'A') return `<b>Ausente</b><br><small>${esc(x.motivo || '')}</small>`; return 'Folga'; }
function ordenarIds(cod, ids) {
  const ref = (UI.ordemLocal && UI.ordemLocal[cod]) || (S.unidades[cod] || {}).ordemEscala || [], pos = new Map(ref.map((id, i) => [id, i]));
  return ids.map((id, i) => [id, i]).sort((a, b) => (pos.has(a[0]) ? pos.get(a[0]) : 1e6 + a[1]) - (pos.has(b[0]) ? pos.get(b[0]) : 1e6 + b[1])).map(x => x[0]);
}

/* indicadores, cobertura e alertas de uma semana */
function detalheSemana(ws, s) {
  const { ctx, rel } = relSemana(ws, s), r = rel.resumo, w = ws.W[s];
  const hs = [...new Set(ctx.dias.flatMap(d => d.slots.map(x => x.hora)))].sort((a, b) => a - b);
  const celH = (k, h) => { const ss = rel.dias[k].slots.filter(x => Math.floor(x.t / 60) === h); if (!ss.length) return null; return Math.min(...ss.map(x => x.presentes - Object.entries(x.f).reduce((a, [f, y]) => a + (ctx.qualif[f] ? y.des : 0), 0))); };
  const grupos = { bloqueio: rel.alertas.filter(a => a.nivel === 'bloqueio'), alerta: rel.alertas.filter(a => a.nivel === 'alerta'), info: rel.alertas.filter(a => a.nivel === 'info') }, af = UI.alf || 'bloqueio';
  return `${w.impacto ? `<div class="banner ${w.impacto.piora ? 'red' : 'green'}" style="margin-top:10px"><b>Impacto da última alteração:</b> ${esc(w.impacto.txt)}</div>` : ''}
  <div class="kpis" style="margin-top:12px"><div class="kpi" style="--lc:var(--red)"><b>${num(r.faltaIndH, 1)} h</b><span>de mínimos descobertos</span></div><div class="kpi" style="--lc:var(--amber)"><b>${num(r.faltaDesH, 1)} h</b><span>abaixo da necessidade estimada</span></div><div class="kpi" style="--lc:var(--green)"><b>${num(r.excessoH, 1)} h</b><span>além da necessidade</span></div><div class="kpi"><b>${num(r.horasPlanejadas)} h</b><span>de trabalho planejadas</span></div><div class="kpi" style="--lc:var(--red)"><b>${r.bloqueios}</b><span>bloqueios</span></div></div>
  <h2>Cobertura por hora</h2><div class="legend"><span><i style="background:rgba(230,38,31,.6)"></i>faltam pessoas</span><span><i style="background:rgba(0,160,90,.6)"></i>pessoas além da necessidade</span><span>número = escalados menos necessários (pior meia hora)</span></div>
  ${heat(ctx.dias.map(d => `${C.SEMANA[d.k]} ${C.fmtData(d.data).slice(0, 5)}`), hs.map(h => h + 'h'), (i, j) => celH(i, hs[j]), { diverge: true, fmt: v => (v > 0 ? '+' : '') + v })}
  <h2>Alertas e conflitos</h2><div class="tabs">${['bloqueio', 'alerta', 'info'].map(n => `<button data-al="${n}" class="${af === n ? 'on' : ''}">${n === 'bloqueio' ? 'Bloqueios' : n === 'alerta' ? 'Alertas' : 'Informações'} (${grupos[n].length})</button>`).join('')}</div>
  ${grupos[af].length ? `<ul class="al">${grupos[af].map(a => `<li class="${a.nivel}">${esc(a.msg)}</li>`).join('')}</ul>` : '<div class="empty">Nada nesta categoria.</div>'}`;
}
/* resumo por semana do período */
function resumoPeriodo(ws) {
  const linhas = ws.semanas.map((s, i) => { const w = ws.W[s], { rel } = relSemana(ws, s), r = rel.resumo, b = ws.comp[s];
    const cmp = (v, bv) => b ? ` <small class="muted">/ ${num(bv, 1)}</small>` : '';
    return `<tr><td><button class="sm" data-vis="${s}">Sem. ${i + 1} · ${C.fmtData(s).slice(0, 5)}</button></td><td>${w.fonte === 'rascunho' ? 'rascunho' : w.fonte === 'publicada' ? 'publicada' : '<b>sem escala</b>'}</td><td class="n">${w.folgas != null ? `<b>${w.folgas}</b> (transição)` : '2'}</td><td class="n">${w.itens ? num(r.faltaIndH, 1) + cmp(r.faltaIndH, b && b.faltaIndH) : '—'}</td><td class="n">${w.itens ? num(r.faltaDesH, 1) + cmp(r.faltaDesH, b && b.faltaDesH) : '—'}</td><td class="n">${w.itens ? num(r.horasPlanejadas) : '—'}</td><td class="n">${w.itens ? `<b style="color:${r.bloqueios ? 'var(--red)' : 'inherit'}">${r.bloqueios}</b>` + cmp(r.bloqueios, b && b.bloqueios) : '—'}</td></tr>`; }).join('');
  const temComp = ws.semanas.some(s => ws.comp[s]);
  return `<h2>Resumo por semana</h2><div class="scroll"><table><thead><tr><th>Semana</th><th>Situação</th><th class="n">Folgas por pessoa</th><th class="n">Mínimos descobertos (h)</th><th class="n">Abaixo da necessidade (h)</th><th class="n">Horas</th><th class="n">Bloqueios</th></tr></thead><tbody>${linhas}</tbody></table></div>
  ${temComp ? '<p class="muted">Número menor ao lado = mesma semana no 5x2 normal (comparação feita no último Simular).</p>' : ''}
  <p class="muted">Clique numa semana para ver cobertura por hora, indicadores e todos os alertas dela.</p>
  <details><summary>Alertas do período (${ws.semanas.reduce((a, s) => a + (ws.W[s].itens ? relSemana(ws, s).rel.alertas.filter(x => x.nivel !== 'info').length : 0), 0)})</summary>${ws.semanas.map((s, i) => { if (!ws.W[s].itens) return ''; const al = relSemana(ws, s).rel.alertas.filter(a => a.nivel !== 'info'); return al.length ? `<h4 style="margin:8px 0 4px">Semana ${i + 1} — ${C.fmtData(s).slice(0, 5)}</h4><ul class="al">${al.slice(0, 50).map(a => `<li class="${a.nivel}">${esc(a.msg)}</li>`).join('')}</ul>` : ''; }).join('')}</details>
  ${ws.semanas.some(s => ws.W[s].folgas != null) ? '<div class="banner" style="margin-top:10px"><b>Atenção jurídica:</b> nas semanas de transição com 1 folga, cada pessoa trabalha 6 dias da jornada cadastrada, acima do teto semanal configurado e do limite de 44 h semanais (CF art. 7º, XIII), além da regra configurada de 2 repousos por semana. Compensar depois depende de mecanismo previsto em lei ou em norma coletiva. Valide com o jurídico ou o sindicato antes de publicar.</div>' : ''}`;
}

/* ---------- painel "Simular" ---------- */
function painelSimular(ws) {
  const cod = ws.cod, O = UI.simOpt = UI.simOpt && UI.simOpt.key === ws.key ? UI.simOpt : { key: ws.key, folgas: 'normal', n1: 1, mod: 'seguinte', manter: true, quem: 'todos', pessoas: [], comparar: false, sem: ws.semanas.filter(s => ws.W[s].fonte !== 'publicada' && C.addDays(s, 6) >= hoje()) };
  const aberto = UI.simAberto ?? false; /* ADAPTADO: o bloco Simular começa fechado (tela menos carregada) */
  const cs = colabsUnidade(cod), cfg = cfgTransicao(cod), pessoasOpc = [...cs.filter(c => modoT(cfg, c.id) !== 'fora'), ...cfg.extras];
  return `<div class="sim" id="sim-box"><p class="muted" style="margin-top:0">Gera automaticamente seguindo as regras da unidade: folga fixa, domingos, “não folgar juntos”, horários e ocorrências.</p>
  <div class="grid" style="margin-top:8px">
    <div class="full"><label>Semanas a simular</label><div class="bar" style="gap:4px 12px;flex-wrap:wrap">${ws.semanas.map((s, i) => `<label class="chk"><input type="checkbox" class="o-sem" value="${s}" ${O.sem.includes(s) ? 'checked' : ''}>Sem. ${i + 1} · ${C.fmtData(s).slice(0, 5)} <small class="muted">(${ws.W[s].fonte === 'rascunho' ? 'rascunho' : ws.W[s].fonte === 'publicada' ? 'publicada' : 'sem escala'})</small></label>`).join('')}</div></div>
    ${sel('o-fol', 'Folgas', [['normal', '5x2 normal — 2 folgas por semana'], ['trans', 'Transição — folgas acumuladas']], O.folgas)}
    ${O.folgas === 'trans' ? sel('o-n1', 'Semanas com 1 folga', [[1, '1 semana'], [2, '2 semanas']], O.n1) + sel('o-mod', 'Compensar as folgas acumuladas', [['seguinte', 'Todas na semana seguinte'], ['distribuir', 'Uma a mais por semana nas seguintes']], O.mod) : ''}
    ${sel('o-quem', 'O Simular pode alterar', [['todos', 'Todos os colaboradores'], ['alguns', 'Só os colaboradores que eu escolher']], O.quem)}
    <div class="full"><label class="chk"><input type="checkbox" id="o-man" ${O.manter ? 'checked' : ''}>Manter os dias que editei ou travei 🔒 <small class="muted">(desmarque para refazer do zero)</small></label>
    ${O.folgas === 'trans' ? '<label class="chk"><input type="checkbox" id="o-cmp" ' + (O.comparar ? 'checked' : '') + '>Comparar com o 5x2 normal (demora o dobro)</label>' : ''}</div>
    ${O.quem === 'alguns' ? `<div class="full"><label>Quem o Simular pode alterar (os demais ficam como estão)</label><div class="bar" style="gap:4px 12px;flex-wrap:wrap">${pessoasOpc.map(c => `<label class="chk"><input type="checkbox" class="o-pes" value="${esc(c.id)}" ${O.pessoas.includes(c.id) ? 'checked' : ''}>${esc(c.nome)}</label>`).join('')}</div></div>` : ''}
  </div>
  <p class="muted" id="o-plano"></p>
  ${blocoColabTransicao(cod)}
  <div class="bar" style="margin-top:10px"><button class="pri" id="o-run" ${UI.gerando ? 'disabled' : ''}>Simular</button><span class="muted">O resultado vira o seu rascunho das semanas marcadas (salvo automaticamente). Dá para desfazer.</span></div></div>`;
}
function planoSim(O, n) { if (O.folgas !== 'trans') return Array(n).fill(null); const b = planoTransicao(+O.n1, O.mod); const p = b.slice(0, n); while (p.length < n) p.push(null); return p.map(x => x === 2 ? null : x); }

async function simularWS(ws) {
  const O = UI.simOpt, sel = ws.semanas.filter(s => O.sem.includes(s));
  if (!sel.length) return toast('Marque ao menos uma semana para simular.');
  if (O.quem === 'alguns' && !O.pessoas.length) return toast('Escolha quem o Simular pode alterar.');
  const plano = planoSim(O, sel.length), sobrescreve = sel.filter(s => ws.W[s].itens);
  if (sobrescreve.length && !O.manter) { const ok = await dialogo({ titulo: 'Simular do zero?', corpo: `<p>${sobrescreve.length} semana(s) já têm escala. Com “Manter os dias que editei” desmarcado, suas edições nessas semanas serão substituídas. Você pode desfazer depois.</p>`, botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Simular do zero', cls: 'danger', valor: true }] }); if (!ok) return; }
  guardarHist(ws); UI.simAberto = false;
  UI.gerando = { key: 'ws', p: 0, txt: 'Preparando…' }; render();
  const assin = assinatura(ws.cod), total = sel.length * (O.comparar && O.folgas === 'trans' ? 2 : 1); let feito = 0;
  const rodar = (ctx, travas, semente, txt) => new Promise(ok => { const g = C.criarGerador(ctx, { semente, travas }); UI.gerando.txt = txt; const t = $('#ws-txt'); if (t) t.textContent = txt;
    const loop = () => { const r = g.passo(2500); UI.gerando.p = (feito + r.progresso) / total; const b = $('.prog i'); if (b) b.style.width = Math.round(UI.gerando.p * 100) + '%'; if (!r.feito) return setTimeout(loop, 0); feito++; ok(g.melhorEstado()); }; setTimeout(loop, 0); });
  try {
    for (let i = 0; i < sel.length; i++) {
      const s = sel[i], w = ws.W[s]; w.folgas = plano[i]; limparCtx(ws);
      const ctx = ctxSemana(ws, s), est0 = C.estadoDeEscala(ctx, w.itens || {}), travas = {};
      ctx.pessoas.forEach((p, pi) => {
        const todos = O.quem === 'alguns' && !O.pessoas.includes(p.id) && w.itens && w.itens[p.id];
        for (let k = 0; k < 7; k++) if (todos || (O.manter && w.itens && w.travas.has(p.id + '|' + k) && w.itens[p.id])) (travas[p.id] = travas[p.id] || {})[k] = est0[pi][k];
      });
      if (!O.manter) w.travas = new Set();
      const est = await rodar(ctx, travas, 11 + i + (Date.now() % 997), `Semana de ${C.fmtData(s).slice(0, 5)}${w.folgas != null ? ' — ' + w.folgas + ' folga(s) (transição)' : ''}`);
      w.itens = C.itensDeEstado(ctx, est); w.assin = assin; w.origem = 'simulação' + (w.folgas != null ? ` (transição: ${w.folgas} folga(s))` : ''); w.impacto = null; marcarSujo(ws, s);
      if (O.comparar && O.folgas === 'trans') {
        const antB = {}; Object.keys(ws.W).filter(x => x < s).forEach(x => { antB[x] = (ws.compItens || {})[x] || ws.W[x].itens; });
        const cfg = cfgTransicao(ws.cod), ctxB = contexto(ws.cod, s, { anteriores: antB, remover: colabsUnidade(ws.cod).filter(c => modoT(cfg, c.id) === 'fora').map(c => c.id), adicionar: clone(cfg.extras) });
        const eB = await rodar(ctxB, {}, 31 + i, `Semana de ${C.fmtData(s).slice(0, 5)} — comparação 5x2 normal`);
        ws.compItens = ws.compItens || {}; ws.compItens[s] = C.itensDeEstado(ctxB, eB); ws.comp[s] = C.relatorio(ctxB, eB).resumo;
      } else delete ws.comp[s];
    }
    toast('Simulação concluída. Revise, edite e publique quando estiver pronta.');
  } catch (e) { console.error(e); toast('Não foi possível concluir a simulação.'); }
  UI.gerando = null; limparCtx(ws); render();
}

/* ---------- ligações ---------- */
function ligarWS(el, ws, vis) {
  const cod = ws.cod;
  const su = $('#f-un', el); if (su) su.onchange = async () => { if (ws.tSalvar || ws.salvando) await salvarRascunhos(ws); UI.un = su.value; lsSet('un', UI.un); render(); };
  const P = perAtual();
  $('#p-tipo', el).onchange = e => definirPeriodo({ ...P, tipo: e.target.value, mes: P.mes || ws.mes || UI.semana.slice(0, 7), ini: P.ini || UI.semana });
  const pm = $('#p-mes', el); if (pm) pm.onchange = e => { if (e.target.value) definirPeriodo({ ...P, mes: e.target.value }); };
  const pi = $('#p-ini', el); if (pi) pi.onchange = e => { if (e.target.value) definirPeriodo({ ...P, ini: e.target.value }); };
  const pn = $('#p-n', el); if (pn) pn.onchange = e => definirPeriodo({ ...P, n: +e.target.value });
  $('#p-ant', el).onclick = () => moverPeriodo(-1); $('#p-prx', el).onclick = () => moverPeriodo(1);
  $$('[data-vis]', el).forEach(b => b.onclick = () => { ws.vista = b.dataset.vis; render(); });
  $('#w-und', el).onclick = desfazer; $('#w-red', el).onclick = refazer;
  $$('[data-fe]', el).forEach(b => b.onclick = () => { ws.ferr = b.dataset.fe; render(); });
  $$('[data-cor]', el).forEach(b => b.onclick = () => { ws.cor = +b.dataset.cor; render(); });
  $$('input[name=w-alvo]', el).forEach(r => r.onchange = () => { ws.alvoCor = r.value; render(); });
  $$('.rot-c', el).forEach(i => i.onchange = () => { const r = rotulosCor(cod).slice(); r[+i.dataset.i] = i.value.trim(); definirRotulos(cod, r); render(); });
  const cp = $('#w-comp', el); if (cp) cp.onclick = () => { UI.compPub = !UI.compPub; render(); };
  const vv = $('#w-vers', el); if (vv) vv.onclick = () => verVersoesWS(ws, vis[0]);
  { const b = $('#w-pub', el); if (b) b.onclick = () => publicarWS(ws); } /* ADAPTADO: botão só existe para quem publica */
  $('#w-exp', el).onclick = () => exportarWS(ws);
  $('#w-desc', el).onclick = () => descartarWS(ws);
  $$('[data-al]', el).forEach(b => b.onclick = () => { UI.alf = b.dataset.al; render(); });
  // células
  $$('td[data-s]', el).forEach(td => { const f = () => clicarCelula(ws, td.dataset.s, td.dataset.id, +td.dataset.k); td.onclick = f; td.onkeydown = e => { if (e.key === 'Enter') f(); }; });
  $$('[data-lkr]', el).forEach(b => b.onclick = e => { e.stopPropagation(); travarLinha(ws, vis, b.dataset.lkr); });
  $$('[data-nm]', el).forEach(n => n.onclick = () => { if (ws.ferr !== 'pincel' || ws.alvoCor !== 'linha') return; const m = clone(coresLinha(cod)), id = n.dataset.nm; guardarHist(ws); if (!ws.cor || m[id] === ws.cor) delete m[id]; else m[id] = ws.cor; definirCoresLinha(cod, m); render(); });
  // posição
  const ids = () => ws._ids.slice(), aplicar = (l, foco) => { if (!l) return; definirOrdem(cod, l); render(); if (foco) { const b = $(foco); if (b && !b.disabled) b.focus(); } };
  const mover = (de, para) => { const l = ids(); if (para < 0 || para >= l.length) return null; const [x] = l.splice(de, 1); l.splice(para, 0, x); return l; };
  $$('[data-up]', el).forEach(b => b.onclick = e => { e.stopPropagation(); const i = +b.dataset.up; aplicar(mover(i, i - 1), `[data-up="${i - 1}"]`); });
  $$('[data-dn]', el).forEach(b => b.onclick = e => { e.stopPropagation(); const i = +b.dataset.dn; aplicar(mover(i, i + 1), `[data-dn="${i + 1}"]`); });
  $('#w-ord-cad', el).onclick = () => aplicar(colabsUnidade(cod).map(c => c.id).concat(ids().filter(id => id.startsWith('sim-'))));
  $('#w-ord-ent', el).onclick = () => { const f = {}; vis.forEach(s => { const { ctx, est } = relSemana(ws, s); ctx.pessoas.forEach((p, pi) => est[pi].forEach(x => { if (x.t === 'T') { f[p.id] = f[p.id] || {}; f[p.id][x.e] = (f[p.id][x.e] || 0) + 1; } })); });
    const chave = id => { const m = f[id]; if (!m) return 1e9; return Object.keys(m).map(Number).sort((a, b) => m[b] - m[a] || a - b)[0]; }; const l = ids(), pos = new Map(l.map((id, i) => [id, i])); aplicar(l.sort((a, b) => chave(a) - chave(b) || pos.get(a) - pos.get(b))); };
  let arr = null;
  $$('[data-drag]', el).forEach(g => { g.ondragstart = e => { arr = g.dataset.drag; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', arr); } catch (x) { } g.closest('tr').classList.add('arr'); }; g.ondragend = () => { arr = null; $$('tr.arr,tr.alvo', el).forEach(t => t.classList.remove('arr', 'alvo')); }; });
  $$('tr[data-row]', el).forEach(tr => { tr.ondragover = e => { if (arr == null) return; e.preventDefault(); $$('tr.alvo', el).forEach(t => t.classList.remove('alvo')); tr.classList.add('alvo'); };
    tr.ondrop = e => { if (arr == null) return; e.preventDefault(); const l = ids(), de = l.indexOf(arr), para = l.indexOf(tr.dataset.row); arr = null; if (de < 0 || para < 0 || de === para) { render(); return; } aplicar(mover(de, para)); }; });
  // painel simular
  const box = $('#sim-box', el); if (box) box.ontoggle = () => { UI.simAberto = box.open; };
  const O = UI.simOpt;
  $$('.o-sem', el).forEach(x => x.onchange = () => { O.sem = $$('.o-sem', el).filter(c => c.checked).map(c => c.value); planoTxt(); });
  $$('.o-pes', el).forEach(x => x.onchange = () => { O.pessoas = $$('.o-pes', el).filter(c => c.checked).map(c => c.value); });
  const on = (id, f) => { const x = $('#' + id, el); if (x) x.onchange = () => { f(x); }; };
  on('o-fol', x => { O.folgas = x.value; render(); }); on('o-n1', x => { O.n1 = +x.value; planoTxt(); }); on('o-mod', x => { O.mod = x.value; planoTxt(); });
  on('o-quem', x => { O.quem = x.value; render(); }); on('o-man', x => { O.manter = x.checked; }); on('o-cmp', x => { O.comparar = x.checked; });
  const planoTxt = () => { const t = $('#o-plano', el); if (!t) return; const sel = ws.semanas.filter(s => O.sem.includes(s)), p = planoSim(O, sel.length);
    t.innerHTML = sel.length ? 'Plano: ' + sel.map((s, i) => `<b>${C.fmtData(s).slice(0, 5)}</b>: ${p[i] == null ? 2 : p[i]} folga${p[i] === 1 ? '' : 's'}`).join(' → ') + (O.folgas === 'trans' ? ' (as demais semanas seguem o 5x2 normal).' : '.') : 'Nenhuma semana marcada.'; };
  planoTxt();
  // colaboradores do cenário
  const cfg = cfgTransicao(cod), mudouCfg = () => { salvarCfg(cod); limparCtx(ws); render(); };
  $$('.t-sel', el).forEach(x => x.onchange = () => { cfg.modo[x.dataset.id] = x.value; mudouCfg(); });
  const tt = $('#t-todos', el); if (tt) tt.onclick = () => { cfg.modo = {}; mudouCfg(); };
  const tn = $('#t-nenhum', el); if (tn) tn.onclick = () => { colabsUnidade(cod).forEach(c => cfg.modo[c.id] = 'normal'); mudouCfg(); };
  $$('[data-xrm]', el).forEach(b => b.onclick = () => { cfg.extras.splice(+b.dataset.xrm, 1); mudouCfg(); });
  $$('.t-xpl', el).forEach(x => x.onchange = () => { cfg.extras[+x.dataset.i].plano = x.checked; mudouCfg(); });
  const cg = $('#t-xcar', el); if (cg) { cg.onchange = () => { const c = S.cargos[cg.value]; $$('.t-xf', el).forEach(x => x.checked = !!(c && (c.funcoesPadrao || []).includes(x.value))); }; cg.onchange(); }
  const ad = $('#t-xadd', el); if (ad) ad.onclick = () => {
    const nome = $('#t-xnome', el).value.trim() || `Contratação ${cfg.extras.length + 1}`, funcoes = $$('.t-xf', el).filter(x => x.checked).map(x => x.value);
    if (!funcoes.length) return toast('Marque ao menos uma função.');
    cfg.extras.push({ id: 'sim-' + Date.now().toString(36), nome: nome + ' (simulado)', cargo: cg.value, funcoes, jornadaId: $('#t-xjor', el).value, entradaFixa: $('#t-xent', el).value, folgaFixa: [], domingos: null, situacao: 'ativo', contrato: 'CLT', sexo: '', disponibilidade: { dias: [], ini: '', fim: '' }, simulado: true, plano: $('#t-xpl', el).checked });
    mudouCfg(); toast('Colaborador simulado incluído. Clique em Simular para encaixá-lo na escala.'); };
  $('#o-run', el).onclick = () => { UI.painel = null; simularWS(ws); };
  /* ADAPTADO: painéis laterais, filtros e indicadores */
  const abrir = p => () => { UI.painel = UI.painel === p ? null : p; render(); };
  $('#w-simular', el).onclick = abrir('simular'); $('#w-alertas', el).onclick = abrir('alertas'); $('#w-leg', el).onclick = abrir('legenda');
  $$('[data-fechar]', el).forEach(b => b.onclick = () => { UI.painel = null; render(); });
  $('#w-filtro', el).onclick = () => { UI.filtroAberto = !UI.filtroAberto; render(); };
  $('#w-ind', el).onclick = () => { UI.ind = !UI.ind; render(); };
  const fc = $('#w-fcargo', el); if (fc) fc.onchange = () => { UI.filtro = { ...(UI.filtro || {}), cargo: fc.value }; render(); };
  const ff = $('#w-ffaixa', el); if (ff) ff.onchange = () => { UI.filtro = { ...(UI.filtro || {}), faixa: ff.value }; render(); };
  const fl = $('#w-flimpa', el); if (fl) fl.onclick = () => { UI.filtro = {}; render(); };
}

async function clicarCelula(ws, s, id, k) {
  const w = ws.W[s], ck = id + '|' + k;
  if (ws.ferr === 'travar') { guardarHist(ws); if (w.travas.has(ck)) w.travas.delete(ck); else w.travas.add(ck); marcarSujo(ws, s); render(); return; }
  if (ws.ferr === 'pincel') { if (ws.alvoCor === 'linha') { const m = clone(coresLinha(ws.cod)); guardarHist(ws); if (!ws.cor || m[id] === ws.cor) delete m[id]; else m[id] = ws.cor; definirCoresLinha(ws.cod, m); render(); return; }
    guardarHist(ws); if (!ws.cor || w.cores[ck] === ws.cor) delete w.cores[ck]; else w.cores[ck] = ws.cor; marcarSujo(ws, s); render(); return; }
  const ctx = ctxSemana(ws, s), pi = ctx.pessoas.findIndex(p => p.id === id); if (pi < 0) return;
  const antes = foto(ws), itens = clone(w.itens || {});
  if (!itens[id]) itens[id] = C.estadoDeEscala(ctx, itens)[pi].map(x => x.t === 'T' ? C.copiaTurno(x) : { t: x.t === 'A' ? 'F' : x.t });
  const E = { itens, mod: new Set(), impacto: null };
  UI.editandoWS = true; try { await editarCelula(E, ctx, pi, k); } finally { UI.editandoWS = false; }
  if (!E.mod.size) return;
  guardarHist(ws, antes); w.itens = E.itens; w.travas.add(ck); w.impacto = E.impacto; w.origem = w.origem && w.origem.startsWith('simulação') ? w.origem + ' + edição manual' : (w.origem || 'edição manual');
  marcarSujo(ws, s); limparCtx(ws); render();
}
function travarLinha(ws, vis, id) {
  guardarHist(ws); const todas = vis.every(s => [0, 1, 2, 3, 4, 5, 6].every(k => ws.W[s].travas.has(id + '|' + k)));
  vis.forEach(s => { const w = ws.W[s]; if (!w.itens && !todas) return; for (let k = 0; k < 7; k++) { if (todas) w.travas.delete(id + '|' + k); else w.travas.add(id + '|' + k); } marcarSujo(ws, s); });
  toast(todas ? 'Dias destravados.' : 'Dias travados: o Simular não altera esta pessoa nas semanas mostradas.'); render();
}

/* ---------- descartar rascunho ---------- */
async function descartarWS(ws) {
  const rs = ws.semanas.filter(s => ws.W[s].fonte === 'rascunho');
  const ok = await dialogo({ titulo: 'Descartar rascunho', largura: 'min(620px,96vw)', corpo: `<p>Marque as semanas cujo rascunho deve ser apagado. Cada uma volta para a versão publicada (ou fica sem escala, se nunca foi publicada).</p>${rs.map(s => { const pub = escPub(ws.W[s].key); return `<label class="chk" style="display:flex;margin:4px 0"><input type="checkbox" class="dw" value="${s}" checked>Semana de ${C.fmtData(s).slice(0, 5)} · ${pub ? 'volta para a versão ' + pub.versao : 'fica sem escala'}</label>`; }).join('')}`,
    botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Descartar', cls: 'danger', acao: d => { UI.dSel = $$('.dw', d).filter(x => x.checked).map(x => x.value); if (!UI.dSel.length) { toast('Marque ao menos uma semana.'); return false; } return true; } }] });
  if (!ok) return;
  if (ws.tSalvar || ws.salvando) await salvarRascunhos(ws);
  guardarHist(ws);
  for (const s of UI.dSel) { const w = ws.W[s], doc = docEscala(w.key); ws.sujas.delete(s);
    if (doc.rascunho) await gravar('escalas', w.key, { ...doc, unidade: ws.cod, semana: s, rascunho: null }, { acao: 'rascunho descartado', resumo: { antes: 'rascunho', depois: doc.publicada ? `vale a versão ${doc.publicada.versao}` : 'sem escala' } });
    const pub = doc.publicada; Object.assign(w, { itens: pub ? clone(pub.itens) : null, travas: new Set((pub && pub.travas) || []), cores: clone((pub && pub.cores) || {}), folgas: null, fonte: pub ? 'publicada' : 'vazia', origem: '', impacto: null }); }
  limparCtx(ws); toast('Rascunho descartado. Se foi engano, use Desfazer.'); render();
}

/* ---------- versões publicadas de uma semana ---------- */
async function verVersoesWS(ws, s) {
  const w = ws.W[s], ctx = ctxSemana(ws, s); let vs = [];
  try { const q = await S.db.collection(`escalas/${w.key}/versoes`).get(); vs = q.docs.map(d => d.data()).sort((a, b) => b.versao - a.versao); } catch (e) { }
  const doc = docEscala(w.key); if (!vs.length && doc.publicada) vs = [doc.publicada]; resolverNomes(vs.map(v => v.por));
  const nd = v => w.itens ? ctx.pessoas.reduce((t, p) => t + [0, 1, 2, 3, 4, 5, 6].filter(k => difCelula((v.itens[p.id] || [])[k], (w.itens[p.id] || [])[k])).length, 0) : 0;
  const tabela = v => `<div class="scroll"><table class="esc"><thead><tr><th>Colaborador</th>${C.SEMANA.map((d, k) => `<th>${d} ${C.fmtData(C.addDays(s, k)).slice(0, 5)}</th>`).join('')}</tr></thead><tbody>${ordemIdx(ctx).map(i => ctx.pessoas[i]).map(p => `<tr><td>${esc(p.nome)}</td>${[0, 1, 2, 3, 4, 5, 6].map(k => { const x = (v.itens[p.id] || [])[k] || { t: 'F' }; const dif = w.itens && difCelula(x, (w.itens[p.id] || [])[k]); return `<td class="c ${x.t} ${x.t === 'T' ? C.faixaEntrada(x.e) : ''} ${dif ? 'dif' : ''}" style="cursor:default">${cel0(x, p)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  await dialogo({ titulo: `Versões publicadas — semana de ${C.fmtData(s)}`, largura: 'min(1100px,96vw)', corpo: vs.length ? `<p>Restaurar coloca a versão escolhida no rascunho (pode desfazer). A versão publicada atual só muda quando você publicar de novo.</p>
    <table><thead><tr><th>Versão</th><th>Publicada em</th><th>Situação</th><th>Justificativa</th><th class="n">Diferenças p/ a tela</th><th></th></tr></thead><tbody>${vs.map(v => `<tr><td><b>${v.versao}</b>${doc.publicada && v.versao === doc.publicada.versao ? ' <span class="chip ok">vigente</span>' : ''}</td><td>${esc(quem(v.por, v.em))}</td><td>${esc(v.status || 'publicada')}</td><td><small>${esc(v.justificativa || '—')}</small></td><td class="n">${nd(v)}</td><td style="white-space:nowrap"><button class="sm" data-ver="${v.versao}">Ver</button> <button class="sm" data-res="${v.versao}">Restaurar</button></td></tr>`).join('')}</tbody></table><div id="v-tab" style="margin-top:12px"></div>` : '<div class="empty">Nenhuma versão publicada nesta semana.</div>',
    aoAbrir: d => {
      $$('[data-ver]', d).forEach(b => b.onclick = () => { const v = vs.find(x => x.versao === +b.dataset.ver); $('#v-tab', d).innerHTML = `<h3>Versão ${v.versao}</h3><p class="muted">Contorno tracejado: diferente do que está na tela.</p>` + tabela(v); });
      $$('[data-res]', d).forEach(b => b.onclick = () => { const v = vs.find(x => x.versao === +b.dataset.res); guardarHist(ws); Object.assign(w, { itens: clone(v.itens), travas: new Set(v.travas || []), cores: clone(v.cores || {}), folgas: null, origem: 'restaurada da versão ' + v.versao, impacto: null }); marcarSujo(ws, s); limparCtx(ws); d.querySelector('[data-x]').click(); toast(`Versão ${v.versao} colocada no rascunho.`); render(); });
    }, botoes: [{ texto: 'Fechar', cls: 'pri' }] });
}

/* ---------- publicar ---------- */
async function publicarWS(ws) {
  const cod = ws.cod, cfg = cfgTransicao(cod), fora = colabsUnidade(cod).filter(c => modoT(cfg, c.id) === 'fora');
  if (fora.length) { await dialogo({ titulo: 'Não é possível publicar', corpo: `<p>Há colaborador(es) <b>fora da escala</b> nesta simulação: ${esc(fora.map(c => c.nome).join(', '))}.</p><p>Na escala oficial todos os ativos precisam ter escala. No painel <b>Simular → Colaboradores na simulação</b>, volte essas pessoas para a escala (e clique em Simular só para elas), ou registre a ausência em Ocorrências.</p>`, botoes: [{ texto: 'Entendi', valor: true }] }); return; }
  if (ws.tSalvar || ws.salvando) await salvarRascunhos(ws);
  const semAtual = C.monday(hoje()), cand = ws.semanas.filter(s => ws.W[s].itens);
  const linhas = cand.map(s => { const w = ws.W[s], doc = docEscala(w.key), pub = doc.publicada, b = relSemana(ws, s).rel.resumo.bloqueios, pre = w.fonte === 'rascunho' && s >= semAtual;
    return `<label class="chk" style="display:flex;margin:4px 0"><input type="checkbox" class="pv-w" value="${s}" ${pre ? 'checked' : ''}><span>Semana de ${C.fmtData(s).slice(0, 5)} a ${C.fmtData(C.addDays(s, 6)).slice(0, 5)} · ${w.fonte === 'rascunho' ? 'rascunho' : 'sem mudanças'}${w.folgas != null ? ` · <b>transição (${w.folgas} folga)</b>` : ''} · ${b ? `<b style="color:var(--red)">${b} bloqueio(s)</b>` : '0 bloqueio'}${pub ? ` · substitui a versão ${pub.versao}` : ' · primeira publicação'}${s < semAtual ? ' · <span class="chip bad">semana já iniciada</span>' : ''}</span></label>`; }).join('');
  const extras = cfg.extras;
  const ok = await dialogo({ titulo: 'Publicar escala', largura: 'min(720px,96vw)', corpo: `<p>Cada semana marcada vira uma <b>nova versão publicada</b> da unidade ${esc(cod)}. As versões anteriores ficam guardadas e podem ser restauradas. As cores e os dias travados vão junto.</p>${linhas || '<div class="empty">Nenhuma semana com escala.</div>'}
    ${extras.length ? `<div class="banner">Os colaboradores simulados (${esc(extras.map(x => x.nome).join(', '))}) <b>não</b> entram na escala oficial — não existem no cadastro. Os dias que eles cobriam ficam descobertos.</div>` : ''}
    ${cand.some(s => ws.W[s].folgas != null) ? '<div class="banner red"><b>Atenção:</b> semanas de transição com folgas acumuladas têm bloqueios legais (repouso mínimo e teto semanal). Publique só depois da validação com o jurídico ou o sindicato.</div>' : ''}`,
    botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Continuar', cls: 'pri', acao: d => { UI.pubSel = $$('.pv-w', d).filter(x => x.checked).map(x => x.value); if (!UI.pubSel.length) { toast('Marque ao menos uma semana.'); return false; } return true; } }] });
  if (!ok) return;
  const sel = UI.pubSel, nb = sel.reduce((a, s) => a + relSemana(ws, s).rel.resumo.bloqueios, 0);
  if (nb) { const r = await dialogo({ titulo: 'Escala com bloqueios', corpo: `<p>As semanas marcadas têm ${nb} bloqueio(s): regras obrigatórias ou coberturas mínimas não atendidas.</p><ul class="al">${sel.flatMap(s => relSemana(ws, s).rel.alertas.filter(a => a.nivel === 'bloqueio')).slice(0, 8).map(a => `<li class="bloqueio">${esc(a.msg)}</li>`).join('')}</ul><p>Publicar assim marca a escala como “publicada com pendências”.</p>`, botoes: [{ texto: 'Voltar e corrigir', valor: false }, { texto: 'Publicar com pendências', cls: 'danger', valor: true }] }); if (!r) return; }
  const jus = await pedirJustificativa('Publicar escala', `Serão publicadas ${sel.length} semana(s). Informe o motivo.`, true); if (jus === null) return;
  let feitas = 0;
  for (const s of sel) {
    const w = ws.W[s], key = w.key, doc = docEscala(key), agora = new Date().toISOString(), ctx0 = contexto(cod, s);
    const itens = Object.fromEntries(Object.entries(w.itens).filter(([id]) => !id.startsWith('sim-'))), travas = [...w.travas].filter(x => !x.startsWith('sim-')), cores = Object.fromEntries(Object.entries(w.cores).filter(([x]) => !x.startsWith('sim-')));
    const rel = C.relatorio(ctx0, C.estadoDeEscala(ctx0, itens)), nova = (doc.versoes || 0) + 1, base = (doc.publicada && doc.publicada.itens) || {}, mud = [];
    for (const p of ctx0.pessoas) for (let k = 0; k < 7; k++) { const a = (base[p.id] || [])[k], b = (itens[p.id] || [])[k]; if (difCelula(a, b)) mud.push(`${p.nome} ${C.SEMANA[k]}: ${txtTurno(a, p)} → ${txtTurno(b, p)}`); }
    const versao = { versao: nova, itens, travas, cores, resumo: rel.resumo, status: rel.resumo.bloqueios ? 'publicada com pendências' : 'publicada', em: agora, por: S.uid || '', justificativa: jus, origem: w.origem || 'edição', folgas: w.folgas };
    try { await S.db.doc(`escalas/${key}/versoes/v${nova}`).set(clone(versao)); } catch (e) { toast(`Não foi possível gravar a semana de ${C.fmtData(s)}. As seguintes não foram publicadas.`); break; }
    const okw = await gravar('escalas', key, { ...doc, unidade: cod, semana: s, publicada: versao, rascunho: null, versoes: nova }, { acao: `escala publicada — versão ${nova}${versao.status !== 'publicada' ? ' (com pendências)' : ''}`, justificativa: jus,
      resumo: { antes: doc.publicada ? `versão ${doc.publicada.versao} publicada` : 'sem escala', depois: mud.slice(0, 80).join('\n') || 'sem mudanças de turno' } });
    if (!okw) break; feitas++; ws.sujas.delete(s); w.fonte = 'publicada';
  }
  toast(feitas ? `${feitas} semana(s) publicada(s).` : 'Nada foi publicado.'); limparCtx(ws); render();
}

/* ---------- baixar ---------- */
async function exportarWS(ws) {
  const opts = [['tudo', `Período mostrado (${ws.semanas.length} semana(s))`], ...(ws.mes ? [['cal', `Mês de ${nomeMes(ws.mes)} (01 a ${fimMes(ws.mes).slice(8)})`]] : []), ...ws.semanas.map((s, i) => [s, `Semana ${i + 1} — ${C.fmtData(s).slice(0, 5)} a ${C.fmtData(C.addDays(s, 6)).slice(0, 5)}`])];
  const r = await dialogo({ titulo: 'Baixar escala', corpo: `<p>O arquivo sai como está na tela (com rascunhos ainda não publicados, se houver), com as cores do pincel.</p><div class="grid">${sel('x-per', 'Período', opts, ws.mes ? 'cal' : 'tudo')}${sel('x-fmt', 'Formato', [['pdf', 'PDF'], ['xlsx', 'Excel']], 'pdf')}</div>`,
    botoes: [{ texto: 'Cancelar', valor: null }, { texto: 'Baixar', cls: 'pri', acao: d => ({ per: val(d, 'x-per'), fmt: val(d, 'x-fmt') }) }] });
  if (!r) return;
  try {
    const D = dadosWS(ws, r.per);
    let buf; try { buf = r.fmt === 'pdf' ? await gerarPdf([D]) : await gerarExcel([D]); } catch (e) { if (e && e.message === 'lib') { toast('Não foi possível carregar o gerador de arquivos. Verifique a conexão e tente de novo.'); return; } throw e; }
    const nome = `escala_${ws.cod}_${r.per === 'cal' ? ws.mes : r.per === 'tudo' ? ws.semanas[0] + '_' + ws.semanas.length + 'sem' : r.per}.${r.fmt}`;
    await salvarArquivo(nome, new Blob([buf]));
  } catch (e) { console.error(e); toast('Não foi possível gerar o arquivo.'); }
}
function dadosWS(ws, per) {
  const ss = per === 'tudo' || per === 'cal' ? ws.semanas : [per], noPer = d => per !== 'cal' || d.startsWith(ws.mes), un = S.unidades[ws.cod];
  const dias = [], pessoas = new Map(), semanas = [], feriados = {}, cl = coresLinha(ws.cod); let rasc = false;
  for (const s of ss) {
    const w = ws.W[s], { ctx, est } = relSemana(ws, s), ds = [0, 1, 2, 3, 4, 5, 6].map(k => C.addDays(s, k));
    ctx.dias.forEach(d => { if (d.feriado) feriados[d.data] = d.feriado.nome; });
    if (!ds.some(noPer)) continue; ds.filter(noPer).forEach(d => dias.push({ data: d, dow: C.dow(d) }));
    const pub = escPub(w.key); if (w.fonte === 'rascunho') rasc = true;
    semanas.push({ semana: s, dias: ds.filter(noPer), sit: !w.itens ? 'sem escala' : w.fonte === 'rascunho' ? 'rascunho (ainda não publicado)' : 'publicada — versão ' + (pub ? pub.versao : 1), ok: !!w.itens, rasc: w.fonte === 'rascunho' });
    if (!w.itens) continue;
    ordemIdx(ctx).forEach(pi => { const p = ctx.pessoas[pi];
      if (!pessoas.has(p.id)) pessoas.set(p.id, { id: p.id, nome: p.nome, cargo: p.id.startsWith('sim-') ? 'simulado' : nomeCargo((S.colaboradores[p.id] || {}).cargo), cel: {}, cor: cl[p.id] ? PINCEL[cl[p.id]] : null });
      est[pi].forEach((x, k) => { const cor = w.cores[p.id + '|' + k] ? PINCEL[w.cores[p.id + '|' + k]] : null;
        pessoas.get(p.id).cel[ds[k]] = x.t === 'T' ? { t: 'T', e: x.e, s: C.fimTurno(x, p.jor), i: x.i == null || !C.ivDur(x, p.jor) ? null : x.i, iF: x.i == null ? null : x.i + C.ivDur(x, p.jor), min: C.minTrab(x, p.jor), cor } : x.t === 'A' ? { t: 'A', motivo: x.motivo || 'Ausente', cor } : { t: 'F', cor }; });
    });
  }
  const lst = ordenarIds(ws.cod, [...pessoas.keys()]).map(id => pessoas.get(id));
  for (const p of lst) { const cs = dias.map(d => [d, p.cel[d.data]]).filter(([, c]) => c);
    p.tot = { trab: cs.filter(([, c]) => c.t === 'T').length, folgas: cs.filter(([, c]) => c.t === 'F').length, aus: cs.filter(([, c]) => c.t === 'A').length, dom: cs.filter(([d, c]) => c.t === 'T' && d.dow === 0).length, fer: cs.filter(([d, c]) => c.t === 'T' && feriados[d.data]).length, min: cs.reduce((t, [, c]) => t + (c.t === 'T' ? c.min : 0), 0) }; }
  const ini = per === 'cal' ? ws.mes + '-01' : ss[0], fim = per === 'cal' ? fimMes(ws.mes) : C.addDays(ss[ss.length - 1], 6), rot = rotulosCor(ws.cod);
  const trans = ss.filter(s => ws.W[s].folgas != null);
  return { cod: ws.cod, un, mes: per === 'cal' ? ws.mes : '', titulo: per === 'cal' ? `${nomeMes(ws.mes)} (${C.fmtData(ini)} a ${C.fmtData(fim)})` : `${C.fmtData(ini)} a ${C.fmtData(fim)}`, dias, semanas, pessoas: lst, feriados,
    modo: trans.length ? 'sim' : rasc ? 'atual' : 'pub', nota: trans.length ? `Inclui semana(s) de transição com folgas acumuladas (${trans.map(s => C.fmtData(s).slice(0, 5)).join(', ')}); depende de validação jurídica.` : '',
    legendaCores: [1, 2, 3, 4].filter(i => rot[i - 1]).map(i => ({ ...PINCEL[i], rotulo: rot[i - 1] })) };
}
