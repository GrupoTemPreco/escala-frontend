/* ===== OPERAÇÃO: painel, vendas, dimensionamento, escalas, simulador ===== */
const COR_TIPO = { util: 'var(--blue)', sab: 'var(--amber)', dom: 'var(--red)', feriado: 'var(--green)' };
const horasAbertas = (un, tipo) => { const f = C.funcionamento(un, tipo); if (!f.aberto) return []; const a = []; for (let h = Math.floor((f.abre - f.preparo) / 60); h * 60 < f.fecha + f.fechamento; h++) a.push(h); return a; };
const estimativaBanner = un => { const p = un.parametros || {}; if (!(+p.tmaBalcao) && !(+p.tmaCaixa)) return `<div class="banner red">Sem tempo de atendimento cadastrado para a unidade ${esc(un.cod)}: a necessidade considera só as coberturas mínimas. <a href="#unidades">Cadastrar parâmetros</a></div>`; return p.estimativa !== false ? `<div class="banner"><b>Necessidade estimada.</b> Usa ${esc(p.tmaBalcao)} min por atendimento no balcão, ${esc(p.tmaCaixa)} min no caixa, ocupação de ${esc(p.ocupacao)}% e o percentil ${esc(p.percentil)} do movimento. Esses tempos ainda não foram medidos na loja. <a href="#unidades">Ajustar</a></div>` : ''; };

/* ---------------- PAINEL ---------------- */
function vPainel(el) {
  const us = unidadesOrd().filter(u => u.ativa !== false), cols = lista('colaboradores').filter(c => c.situacao !== 'inativo'), L = lotes();
  const alvo0 = unAtual(), rede = UI.un === 'rede' || !alvo0, alvo = rede ? null : alvo0;
  const fat = cod => L.filter(l => l.unidade === cod).reduce((s, l) => s + l.linhas.reduce((a, x) => a + x[2], 0), 0);
  const cup = cod => L.filter(l => l.unidade === cod).reduce((s, l) => s + l.linhas.reduce((a, x) => a + x[3], 0), 0);
  const per = [...new Set(L.map(l => l.periodo))].sort();
  const sel = rede ? us : us.filter(u => u.cod === alvo);
  const fT = sel.reduce((s, u) => s + fat(u.cod), 0), cT = sel.reduce((s, u) => s + cup(u.cod), 0);
  const nCol = cols.filter(c => rede || c.unidade === alvo), demo = nCol.filter(c => c.demonstrativo).length;
  // viabilidade e alertas por unidade (semana selecionada)
  const linhasV = [], alertas = [];
  for (const u of sel) {
    const ctx = contexto(u.cod, UI.semana); if (!ctx) continue;
    const v = C.viabilidade(ctx); linhasV.push({ u, v, n: ctx.pessoas.length });
    const e = escVigente(u.cod + '_' + UI.semana);
    if (e) { const rel = C.relatorio(ctx, C.estadoDeEscala(ctx, e.itens)); rel.alertas.filter(a => a.nivel === 'bloqueio').slice(0, rede ? 3 : 12).forEach(a => alertas.push({ u, a })); }
  }
  const crit = []; for (const u of sel) { const pf = perfil(u.cod); if (!pf) continue; for (const t of ['util', 'dom']) { const arr = pf[t]; const h = arr.indexOf(Math.max(...arr)); if (arr[h] > 0) crit.push({ u, t, h, v: arr[h] }); } }
  crit.sort((a, b) => b.v - a.v);
  const escSemana = sel.filter(u => escVigente(u.cod + '_' + UI.semana));
  el.innerHTML = `<div class="top"><div><h1>Painel gerencial</h1><div class="sub">${rede ? 'Rede' : 'Unidade ' + esc(alvo) + ' — ' + esc(S.unidades[alvo].nome)} · semana de ${C.fmtData(UI.semana)} · vendas de ${per.map(p => esc(p)).join(', ') || '—'}</div></div>
  <div class="bar">${selUnidade('f-un', true)}<input type="date" id="f-sem" value="${UI.semana}" aria-label="Semana"></div></div>
  ${demo ? `<div class="banner">${demo} dos ${nCol.length} colaboradores contados aqui são registros demonstrativos. Indicadores de pessoal e cobertura valem como teste do sistema, não como retrato real.</div>` : ''}
  <div class="kpis">
    <div class="kpi" style="--lc:var(--red)"><b>${us.length}</b><span>unidades ativas</span></div>
    <div class="kpi" style="--lc:var(--red)"><b>${nCol.length}</b><span>colaboradores ativos cadastrados${rede ? '' : ' na unidade'}</span></div>
    <div class="kpi" style="--lc:var(--blue)"><b>${brl(fT)}</b><span>faturamento (${per.join(', ')})</span></div>
    <div class="kpi" style="--lc:var(--blue)"><b>${num(cT)}</b><span>cupons fiscais · ticket ${brl(cT ? fT / cT : 0)}</span></div>
    <div class="kpi" style="--lc:var(--green)"><b>${num(linhasV.reduce((s, x) => s + x.v.horasDesejaveis, 0))} h</b><span>necessidade estimada na semana</span></div>
    <div class="kpi" style="--lc:var(--green)"><b>${num(linhasV.reduce((s, x) => s + x.v.horasDisponiveis, 0))} h</b><span>horas disponíveis do quadro cadastrado</span></div>
    <div class="kpi" style="--lc:var(--amber)"><b>${escSemana.length}/${sel.length}</b><span>unidades com escala nesta semana</span></div>
  </div>
  <div class="cols">
    <div class="card"><h3 style="margin-top:0">Faturamento por unidade</h3>${hbars(us.map(u => ({ l: u.cod + ' ' + u.nome, v: fat(u.cod), c: !rede && u.cod === alvo ? 'var(--red)' : '' })), { fmt: brl })}</div>
    <div class="card"><h3 style="margin-top:0">Colaboradores por unidade</h3><div class="legend"><span><i style="background:var(--blue)"></i>cadastrados ativos</span><span><i style="background:var(--ink2);opacity:.45"></i>na planilha de dez/26</span></div>
      ${us.map(u => hbars([{ l: u.cod + ' ' + u.nome, v: cols.filter(c => c.unidade === u.cod).length }, { l: '', v: +u.qtdPlanilha || 0, g: true }], { max: Math.max(12, ...us.map(x => +x.qtdPlanilha || 0)) })).join('')}</div>
  </div>
  <h2>Cobertura e dimensionamento — semana de ${C.fmtData(UI.semana)}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>Unidade</th><th class="n">Colaboradores</th><th class="n">Horas mínimas</th><th class="n">Necessidade estimada (h)</th><th class="n">Horas disponíveis</th><th class="n">Saldo (h)</th><th>Escala</th></tr></thead><tbody>
  ${linhasV.map(({ u, v, n }) => { const sd = v.horasDisponiveis - v.horasDesejaveis, sit = escSituacao(u.cod + '_' + UI.semana); return `<tr><td>${esc(u.cod)} ${esc(u.nome)}</td><td class="n">${n}</td><td class="n">${num(v.horasIndispensaveis)}</td><td class="n">${num(v.horasDesejaveis)}</td><td class="n">${num(v.horasDisponiveis)}</td><td class="n" style="color:${sd < 0 ? 'var(--red)' : 'var(--green)'}"><b>${sd > 0 ? '+' : ''}${num(sd)}</b></td><td>${sit.txt ? `<span class="chip ${sit.ok ? 'ok' : 'demo'}">${esc(sit.txt)}</span>` : '<span class="chip">sem escala</span>'}</td></tr>`; }).join('')}</tbody></table></div>
  <p class="muted">Horas mínimas = coberturas indispensáveis cadastradas. Necessidade estimada inclui a demanda por cupons. Horas disponíveis = colaboradores ativos × jornada semanal. Funções sem nenhum colaborador apto ficam fora da soma e aparecem como alerta.</p>
  <div class="cols"><div class="card"><h3 style="margin-top:0">Horários críticos (maior movimento, dia mais cheio)</h3><table><thead><tr><th>Unidade</th><th>Dia</th><th>Hora</th><th class="n">Cupons/h</th></tr></thead><tbody>${crit.slice(0, 10).map(c => `<tr><td>${esc(c.u.cod)} ${esc(c.u.nome)}</td><td>${C.TIPOS_DIA[c.t]}</td><td>${c.h}h–${c.h + 1}h</td><td class="n">${num(c.v)}</td></tr>`).join('')}</tbody></table></div>
  <div class="card"><h3 style="margin-top:0">Alertas de escala</h3>${alertas.length ? `<ul class="al">${alertas.map(({ u, a }) => `<li class="${a.nivel}"><b>${esc(u.cod)}</b> · ${esc(a.msg)}</li>`).join('')}</ul>` : `<div class="empty">Nenhuma escala salva com bloqueios nesta semana.${escSemana.length ? '' : ' Ainda não há escala salva para a semana.'}</div>`}</div></div>`;
  ligarUnidade(el, true);
  $('#f-sem', el).onchange = e => { if (e.target.value) { UI.semana = C.monday(e.target.value); lsSet('semana', UI.semana); render(); } };
}

/* ---------------- ANÁLISE DE VENDAS ---------------- */
function vVendas(el) {
  const L = lotes(), rede = UI.un === 'rede' || !unAtual(), cod = rede ? null : unAtual();
  const pers = [...new Set(L.map(l => l.periodo))].sort(); UI.per = pers.includes(UI.per) ? UI.per : (pers[pers.length - 1] || '');
  const ls = L.filter(l => (rede || l.unidade === cod) && (!UI.per || l.periodo === UI.per));
  const linhas = ls.flatMap(l => l.linhas);
  const un = cod ? S.unidades[cod] : null, fer = feriadosL();
  const dia = new Map(); for (const [d, h, v, q] of linhas) { const x = dia.get(d) || { v: 0, q: 0 }; x.v += v; x.q += q; dia.set(d, x); }
  const datas = [...dia.keys()].sort(), fT = linhas.reduce((s, x) => s + x[2], 0), cT = linhas.reduce((s, x) => s + x[3], 0);
  const tipoD = d => un ? C.tipoDia(d, un, fer) : (C.feriadoEm(d, { uf: 'RJ' }, fer.filter(f => f.tipo === 'nacional')) ? 'feriado' : (C.dow(d) === 0 ? 'dom' : C.dow(d) === 6 ? 'sab' : 'util'));
  const ord = [...datas].sort((a, b) => dia.get(b).v - dia.get(a).v);
  const hrs = Array.from({ length: 24 }, () => ({ v: 0, q: 0 })); for (const [, h, v, q] of linhas) { hrs[h].v += v; hrs[h].q += q; }
  const hAb = hrs.map((x, h) => ({ h, ...x })).filter(x => x.q > 0);
  const top = [...hAb].sort((a, b) => b.q - a.q), cnt = {}; datas.forEach(d => { const k = C.dow(d); cnt[k] = (cnt[k] || 0) + 1; });
  const mat = Array.from({ length: 7 }, () => new Array(24).fill(0));
  for (const [d, h, , q] of linhas) mat[C.dow(d)][h] += q;
  const horasV = hAb.length ? Array.from({ length: hAb[hAb.length - 1].h - hAb[0].h + 1 }, (_, i) => hAb[0].h + i).filter(h => hrs[h].q / Math.max(1, datas.length) >= 0.5) : [];
  const ordemDow = [1, 2, 3, 4, 5, 6, 0];
  const pf = cod ? perfil(cod) : null;
  el.innerHTML = `<div class="top"><div><h1>Análise de vendas</h1><div class="sub">${rede ? 'Rede' : esc(cod + ' — ' + un.nome)} · ${datas.length ? C.fmtData(datas[0]) + ' a ' + C.fmtData(datas[datas.length - 1]) : 'sem dados'}</div></div>
  <div class="bar">${selUnidade('f-un', true)}<select id="f-per" aria-label="Período">${pers.map(p => `<option ${p === UI.per ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select><button id="imp" class="pri">Importar relatório</button></div></div>
  ${S.erroBase ? '<div class="banner red">A base de vendas original não pôde ser carregada.</div>' : ''}
  ${!linhas.length ? '<div class="empty">Sem vendas para este filtro.</div>' : `
  <div class="kpis"><div class="kpi"><b>${brl(fT)}</b><span>faturamento</span></div><div class="kpi"><b>${num(cT)}</b><span>cupons fiscais</span></div><div class="kpi"><b>${brl(fT / cT)}</b><span>ticket médio</span></div>
  <div class="kpi" style="--lc:var(--green)"><b>${brl(fT / datas.length)}</b><span>média por dia · ${num(cT / datas.length)} cupons</span></div>
  <div class="kpi" style="--lc:var(--amber)"><b>${C.fmtData(ord[0]).slice(0, 5)} (${C.DOW[C.dow(ord[0])]})</b><span>maior dia: ${brl(dia.get(ord[0]).v)} · ${num(dia.get(ord[0]).q)} cupons</span></div>
  <div class="kpi" style="--lc:var(--amber)"><b>${C.fmtData(ord[ord.length - 1]).slice(0, 5)} (${C.DOW[C.dow(ord[ord.length - 1])]})</b><span>menor dia: ${brl(dia.get(ord[ord.length - 1]).v)} · ${num(dia.get(ord[ord.length - 1]).q)} cupons</span></div></div>
  <h2>Faturamento por dia</h2><div class="legend">${Object.entries(C.TIPOS_DIA).map(([k, t]) => `<span><i style="background:${COR_TIPO[k]}"></i>${t}</span>`).join('')}</div>
  ${colunasSVG(datas.map(d => ({ l: d.slice(8), v: dia.get(d).v, c: COR_TIPO[tipoD(d)], t: `${C.fmtData(d)} (${C.DOW[C.dow(d)]}) · ${num(dia.get(d).q)} cupons` })), { fmt: v => 'R$ ' + num(v / 1000) + ' mil' })}
  <h2>Cupons por hora e dia da semana (média)</h2><p class="muted">Média de cupons em cada hora, por dia da semana. É a base do dimensionamento.</p>
  ${heat(ordemDow.map(k => C.DOW[k] + ` (${cnt[k] || 0})`), horasV.map(h => h + 'h'), (i, j) => cnt[ordemDow[i]] ? mat[ordemDow[i]][horasV[j]] / cnt[ordemDow[i]] : null, { fmt: v => num(v) })}
  ${pf ? `<h2>Curva por tipo de dia — dia mais cheio (percentil ${esc((un.parametros || {}).percentil || 80)})</h2>${linhasSVG(['util', 'sab', 'dom'].map(t => ({ n: C.TIPOS_DIA[t] + ` (${pf.dias[t]} dias)`, c: COR_TIPO[t], v: horasV.map(h => pf[t][h]) })), horasV.map(h => h + 'h'), { fmtY: v => num(v) })}` : ''}
  <div class="cols"><div class="card"><h3 style="margin-top:0">Horários de maior movimento</h3><table><thead><tr><th>Hora</th><th class="n">Cupons</th><th class="n">Média/dia</th><th class="n">Faturamento</th><th class="n">Ticket</th></tr></thead><tbody>${top.slice(0, 5).map(x => `<tr><td>${x.h}h–${x.h + 1}h</td><td class="n">${num(x.q)}</td><td class="n">${num(x.q / datas.length, 1)}</td><td class="n">${brl(x.v)}</td><td class="n">${brl(x.v / x.q)}</td></tr>`).join('')}</tbody></table></div>
  <div class="card"><h3 style="margin-top:0">Horários de menor movimento (loja aberta)</h3><table><thead><tr><th>Hora</th><th class="n">Cupons</th><th class="n">Média/dia</th><th class="n">Faturamento</th><th class="n">Ticket</th></tr></thead><tbody>${top.filter(x => horasV.includes(x.h)).slice(-5).reverse().map(x => `<tr><td>${x.h}h–${x.h + 1}h</td><td class="n">${num(x.q)}</td><td class="n">${num(x.q / datas.length, 1)}</td><td class="n">${brl(x.v)}</td><td class="n">${brl(x.v / x.q)}</td></tr>`).join('')}</tbody></table></div></div>`}
  <h2>Relatórios de vendas</h2><div class="scroll"><table><thead><tr><th>Unidade</th><th>Período</th><th>Arquivo</th><th class="n">Cupons</th><th class="n">Faturamento</th>${S.podePublicar ? '<th></th>' : ''}</tr></thead><tbody>
  ${L.filter(l => rede || l.unidade === cod).sort((a, b) => a.unidade.localeCompare(b.unidade) || a.periodo.localeCompare(b.periodo)).map(l => `<tr><td>${esc(l.unidade)}</td><td>${esc(l.periodo)}</td><td>${l.importadoEm ? `${esc(l.arquivo || 'relatório importado')} <span class="muted">· importado em ${C.fmtData(l.importadoEm.slice(0, 10))}</span>` : `${esc(l.arquivo || 'relatório original')} <span class="muted">· base de outubro/2026</span>`}</td><td class="n">${num(l.linhas.reduce((s, x) => s + x[3], 0))}</td><td class="n">${brl(l.linhas.reduce((s, x) => s + x[2], 0))}</td>${S.podePublicar ? `<td class="n"><button class="sm danger" data-excluir-lote="${esc(l.unidade)}|${esc(l.periodo)}|${l.origem === 'base' ? 'base' : 'importado'}">Excluir</button></td>` : ''}</tr>`).join('')}</tbody></table></div>
  <p class="muted">Um relatório importado para a mesma unidade e mês substitui o anterior. Quando um mês não for mais necessário, exclua o relatório: ele sai do cálculo da demanda e do banco.</p>`; /* ADAPTADO: excluir relatórios antigos */
  ligarUnidade(el, true);
  const fp = $('#f-per', el); if (fp) fp.onchange = () => { UI.per = fp.value; render(); };
  $('#imp', el).onclick = importarRelatorio;
  /* ADAPTADO: excluir relatório de vendas (só admin ou responsável pelo RH; o back confere) */
  $$('[data-excluir-lote]', el).forEach(b => b.onclick = async () => {
    const [unidade, periodo, origem] = b.dataset.excluirLote.split('|');
    const restantes = lotes().filter(l => l.unidade === unidade && l.periodo !== periodo).length;
    const ok = await dialogo({ titulo: 'Excluir relatório de vendas', corpo: `<p>Excluir o relatório de <b>${esc(periodo)}</b> da unidade <b>${esc(unidade)}</b>? Ele sai do cálculo da demanda e do banco, e não dá para desfazer (só importando de novo).</p>${restantes ? '' : '<p class="banner red">É o único relatório desta unidade: sem ele, o dimensionamento e o simulador ficam sem curva de vendas até você importar outro.</p>'}`,
      botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Excluir', cls: 'danger', valor: true }] });
    if (!ok) return;
    try {
      await window.ESCALA_API('DELETE', `/vendas/lotes/${encodeURIComponent(unidade)}/${encodeURIComponent(periodo)}?origem=${origem}`);
      S.base = await window.ESCALA_BASE_VENDAS(); await window.ESCALA_RECARREGAR('vendas'); invalidar('vendas'); toast('Relatório excluído.'); render();
    } catch (e) { toast(e.message || 'Não foi possível excluir.'); }
  });
}
async function carregarPdfJs() {
  if (window.pdfjsLib) return window.pdfjsLib;
  const add = src => new Promise((ok, err) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = err; document.head.appendChild(s); });
  await add('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js');
  await add('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
  return window.pdfjsLib;
}
const lerArquivo = (f, comoTexto) => (comoTexto ? (f.text ? f.text() : null) : (f.arrayBuffer ? f.arrayBuffer() : null)) || new Promise((ok, err) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = err; comoTexto ? r.readAsText(f) : r.readAsArrayBuffer(f); });
async function lerPdf(file) {
  const lib = await carregarPdfJs(); const pdf = await lib.getDocument({ data: await lerArquivo(file, false) }).promise; const out = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent(), rows = new Map();
    for (const it of tc.items) { if (!it.str || !it.str.trim()) continue; const y = Math.round(it.transform[5]); const k = [...rows.keys()].find(z => Math.abs(z - y) <= 2) ?? y; if (!rows.has(k)) rows.set(k, []); rows.get(k).push([it.transform[4], it.str.trim()]); }
    [...rows.entries()].sort((a, b) => b[0] - a[0]).forEach(([, it]) => out.push(it.sort((a, b) => a[0] - b[0]).map(x => x[1]).join(' ')));
  }
  return out;
}
const numBR = s => +String(s).replace(/\./g, '').replace(',', '.');
function parseRelatorio(linhasTxt) {
  let cod = null, h = null, totV = null, totQ = null; const rows = [];
  for (const l of linhasTxt) {
    let m;
    if (!cod && (m = l.match(/(?:Apelido|C[óo]d\.)\s*Un\.?\s*Neg\.?:?\s*(\d{1,3})/i))) cod = m[1].padStart(2, '0');
    if ((m = l.match(/Hor[áa]rio:\s*(\d{1,2}):00/i))) { h = +m[1]; continue; }
    if ((m = l.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+([\d.]+,\d{2})\s+([\d.]+)\s*$/)) && h != null) rows.push([`${m[3]}-${m[2]}-${m[1]}`, h, numBR(m[4]), +m[5].replace(/\./g, '')]);
    if ((m = l.match(/Total Geral\s+([\d.]+,\d{2})\s+([\d.]+)/i))) { totV = numBR(m[1]); totQ = +m[2].replace(/\./g, ''); }
  }
  return { cod, rows, totV, totQ };
}
function parseCsv(txt) {
  const ls = txt.split(/\r?\n/).filter(x => x.trim()); if (!ls.length) return { rows: [] };
  const sep = ls[0].includes(';') ? ';' : ',', hd = ls[0].toLowerCase().split(sep).map(s => s.trim());
  const ix = n => hd.findIndex(x => n.some(y => x.includes(y)));
  const iU = ix(['cod', 'unidade', 'loja']), iD = ix(['data']), iH = ix(['hora']), iV = ix(['valor', 'venda']), iQ = ix(['qtd', 'cupom', 'cupons', 'quant']);
  if (iD < 0 || iH < 0 || iV < 0 || iQ < 0) return { erro: 'O CSV precisa das colunas data, hora, valor e qtd (ou cupons).' };
  const rows = []; let cod = null;
  for (const l of ls.slice(1)) { const c = l.split(sep).map(s => s.trim()); let d = c[iD]; if (/^\d{2}\/\d{2}\/\d{4}$/.test(d)) d = d.slice(6) + '-' + d.slice(3, 5) + '-' + d.slice(0, 2); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    const v = sep === ';' ? numBR(c[iV]) : +c[iV]; rows.push([d, parseInt(c[iH]), v, +c[iQ]]); if (iU >= 0 && !cod) cod = String(c[iU]).padStart(2, '0'); }
  return { cod, rows };
}
async function importarRelatorio() {
  let dados = null;
  const corpo = `<p>Envie o relatório <b>Análise de Venda</b> do ERP em PDF, com data e quantidade de vendas por horário, ou um CSV com as colunas data, hora, valor e qtd.</p>
  <input type="file" id="i-arq" accept=".pdf,.csv,.txt"><div id="i-res" style="margin-top:12px"></div><div style="margin-top:10px">${sel('i-un', 'Unidade', unidadesOrd().map(u => [u.cod, u.cod + ' — ' + u.nome]), unAtual())}</div>`;
  const preparar = d => {
    $('#i-arq', d).onchange = async e => {
      const f = e.target.files[0]; if (!f) return; const res = $('#i-res', d); res.textContent = 'Lendo o arquivo…'; dados = null;
      try {
        let p; if (/\.pdf$/i.test(f.name)) p = parseRelatorio(await lerPdf(f)); else p = parseCsv(await lerArquivo(f, true));
        if (p.erro) { res.innerHTML = `<div class="banner red">${esc(p.erro)}</div>`; return; }
        if (!p.rows.length) { res.innerHTML = '<div class="banner red">Nenhuma linha de data por horário encontrada. Exporte o relatório com as colunas Data, Venda e Qtd. Venda por horário.</div>'; return; }
        const v = p.rows.reduce((s, x) => s + x[2], 0), q = p.rows.reduce((s, x) => s + x[3], 0);
        const confere = p.totV == null ? null : Math.abs(v - p.totV) < 0.05 && q === p.totQ;
        if (p.cod && S.unidades[p.cod]) $('#i-un', d).value = p.cod;
        dados = { rows: p.rows, arquivo: f.name };
        res.innerHTML = `<div class="banner ${confere === false ? 'red' : 'green'}">${p.rows.length} linhas · ${num(q)} cupons · ${brl(v)}${p.cod ? ` · unidade ${esc(p.cod)} identificada no relatório` : ''}.${confere === true ? ' Os totais conferem com o “Total Geral” do relatório.' : confere === false ? ' Atenção: os totais não conferem com o “Total Geral” do relatório.' : ''}</div>`;
      } catch (er) { res.innerHTML = '<div class="banner red">Não foi possível ler o arquivo.</div>'; }
    };
  };
  await dialogo({ titulo: 'Importar relatório de vendas', corpo, aoAbrir: preparar, botoes: [{ texto: 'Cancelar' }, { texto: 'Importar', cls: 'pri', acao: async d => {
    if (!dados || !dados.rows.length) { toast('Selecione um arquivo válido.'); return false; }
    const cod = val(d, 'i-un'), ds = dados.rows.map(r => r[0]).sort(), m1 = ds[0].slice(0, 7), m2 = ds[ds.length - 1].slice(0, 7);
    const periodo = m1 === m2 ? m1 : ds[0] + '_a_' + ds[ds.length - 1];
    const id = cod + '_' + periodo.replace(/[^0-9A-Za-z_-]/g, '-');
    const ok = await gravar('vendas', id, { unidade: cod, periodo, arquivo: dados.arquivo, linhas: JSON.stringify(dados.rows), importadoEm: new Date().toISOString(),
      totalValor: dados.rows.reduce((s, x) => s + x[2], 0), totalCupons: dados.rows.reduce((s, x) => s + x[3], 0) }, { acao: 'importação de vendas', resumo: { antes: '', depois: `${dados.arquivo}: ${dados.rows.length} linhas, período ${periodo}` } });
    if (ok) toast('Relatório importado.'); return ok;
  } }] });
}

/* ---------------- DIMENSIONAMENTO ---------------- */
function vDimensionamento(el) {
  const cod = unAtual(), un = S.unidades[cod]; if (!un) { el.innerHTML = '<div class="empty">Cadastre uma unidade.</div>'; return; }
  UI.tdim = UI.tdim || 'util';
  const pf = perfil(cod), fs = funcoesL(), nec = C.necessidades(un, UI.tdim, pf, fs), hrs = horasAbertas(un, UI.tdim);
  const ctx = contexto(cod, UI.semana), v = C.viabilidade(ctx);
  const porHora = (fid, h, k) => Math.max(0, ...nec.slots.filter(s => s.hora === h).map(s => s.f[fid] ? s.f[fid][k] : 0));
  const fsUsadas = fs.filter(f => nec.slots.some(s => s.f[f.id]));
  const esc0 = escVigente(cod + '_' + UI.semana), itens = (UI.esc && UI.esc.key === cod + '_' + UI.semana && UI.esc.itens) || (esc0 ? esc0.itens : null);
  let cobertura = '', descobertos = [], sugest = [];
  if (itens) {
    const est = C.estadoDeEscala(ctx, itens), rel = C.relatorio(ctx, est);
    const hs = [...new Set(ctx.dias.flatMap(d => d.slots.map(s => s.hora)))].sort((a, b) => a - b);
    const cel = (k, h) => { const ss = rel.dias[k].slots.filter(s => Math.floor(s.t / 60) === h); if (!ss.length) return null; const dif = s => s.presentes - Object.entries(s.f).reduce((a, [f, x]) => a + (ctx.qualif[f] ? x.des : 0), 0); return Math.min(...ss.map(dif)); };
    cobertura = `<h3>Escalados menos necessários, por hora</h3><div class="legend"><span><i style="background:rgba(230,38,31,.6)"></i>falta de pessoas</span><span><i style="background:rgba(0,160,90,.6)"></i>pessoas além da necessidade</span></div>${heat(ctx.dias.map(d => `${C.SEMANA[d.k]} ${C.fmtData(d.data).slice(0, 5)}`), hs.map(h => h + 'h'), (i, j) => cel(i, hs[j]), { diverge: true, fmt: v => (v > 0 ? '+' : '') + v })}`;
    descobertos = rel.alertas.filter(a => a.tipo === 'descoberto' || a.tipo === 'insuficiente');
    for (const d of rel.dias) {
      const exc = d.slots.filter(s => s.livres > 0), fal = d.slots.filter(s => Object.entries(s.dDes).some(([f, x]) => x > 0 && ctx.qualif[f]));
      if (exc.length >= 2 && fal.length >= 2) sugest.push(`${C.SEMANA[d.k]}: há pessoas além da necessidade em ${C.hhmm(exc[0].t)}–${C.hhmm(exc[exc.length - 1].t + 30)} e falta em ${C.hhmm(fal[0].t)}–${C.hhmm(fal[fal.length - 1].t + 30)}. Deslocar entradas na direção da falta ou mover o intervalo para a faixa com sobra reduz a diferença.`);
    }
  }
  const pessoas42 = h => h / ((ctx.pessoas[0] ? ctx.pessoas[0].jor.diariaMin * ctx.pessoas[0].jor.diasTrab : 2520) / 60);
  const semQual = fs.filter(f => !ctx.qualif[f.id] && ctx.dias.some(d => d.slots.some(s => s.f[f.id] && s.f[f.id].ind > 0)));
  el.innerHTML = `<div class="top"><div><h1>Dimensionamento de equipes</h1><div class="sub">${esc(cod + ' — ' + un.nome)} · necessidade por faixa e função, a partir dos cupons e das coberturas mínimas</div></div><div class="bar">${selUnidade()}<input type="date" id="f-sem" value="${UI.semana}" aria-label="Semana"></div></div>
  ${estimativaBanner(un)}
  ${semQual.length ? `<div class="banner red">Sem nenhum colaborador apto: ${semQual.map(f => esc(f.nome)).join(', ')}. Essas funções têm cobertura mínima obrigatória e ficam descobertas até que alguém com a competência seja cadastrado.</div>` : ''}
  <div class="kpis"><div class="kpi" style="--lc:var(--red)"><b>${num(v.horasIndispensaveis)} h</b><span>mínimos indispensáveis na semana</span></div><div class="kpi"><b>${num(v.horasDesejaveis)} h</b><span>necessidade estimada na semana</span></div>
  <div class="kpi" style="--lc:var(--green)"><b>${num(v.horasDisponiveis)} h</b><span>disponíveis: ${ctx.pessoas.length} pessoas ativas</span></div>
  <div class="kpi" style="--lc:var(--amber)"><b>${v.horasDisponiveis >= v.horasDesejaveis ? 'Suficiente' : num(pessoas42(v.horasDesejaveis - v.horasDisponiveis), 1) + ' pessoas'}</b><span>${v.horasDisponiveis >= v.horasDesejaveis ? 'o quadro cobre a necessidade em horas' : 'faltam, em jornada completa, para cobrir toda a necessidade estimada'}</span></div></div>
  <div class="banner blue"><b>É possível implementar 5x2 com o quadro atual?</b> ${v.horasDisponiveis < v.horasIndispensaveis ? 'Não: as horas disponíveis não cobrem nem os mínimos indispensáveis.' : v.horasDisponiveis < v.horasDesejaveis ? `Em horas, o quadro cobre os mínimos, mas não toda a demanda estimada (faltam ${num(v.horasDesejaveis - v.horasDisponiveis)} h por semana). A escala gerada mostrará onde a falta se concentra.` : 'Em horas, sim. A viabilidade final depende da distribuição por função e horário, que o gerador verifica.'} O resultado depende dos tempos de atendimento, ainda estimados.</div>
  <h2>Necessidade por faixa horária</h2><div class="tabs">${Object.entries(C.TIPOS_DIA).map(([k, t]) => `<button data-t="${k}" class="${k === UI.tdim ? 'on' : ''}">${t}${pf && pf.dias[k] ? ` (${pf.dias[k]} dias)` : k === 'feriado' && pf && pf.feriadoFonte ? ' (usa domingo)' : ''}</button>`).join('')}</div>
  ${nec.aberto ? `<p class="muted">Cada célula mostra a necessidade estimada; entre parênteses, o mínimo indispensável quando houver.</p>${heat(['Cupons/hora (dia mais cheio)', ...fsUsadas.map(f => f.nome), 'Total de pessoas'], hrs.map(h => h + 'h'), (i, j) => {
    const h = hrs[j]; if (i === 0) return Math.round((pf && pf[UI.tdim] ? pf[UI.tdim][h] : 0));
    if (i === fsUsadas.length + 1) return fsUsadas.reduce((s, f) => s + (ctx.qualif[f.id] ? porHora(f.id, h, 'des') : 0), 0);
    const f = fsUsadas[i - 1]; return porHora(f.id, h, 'des'); }, { fmt: v => String(v) })}` : '<div class="empty">A unidade não funciona neste tipo de dia.</div>'}
  <h2>Necessidade × escala da semana de ${C.fmtData(UI.semana)}</h2>
  ${itens ? cobertura + `<div class="cols"><div class="card"><h3 style="margin-top:0">Horários descobertos ou insuficientes</h3>${descobertos.length ? `<ul class="al">${descobertos.map(a => `<li class="${a.nivel}">${esc(a.msg)}</li>`).join('')}</ul>` : '<div class="empty">Nenhum.</div>'}</div>
  <div class="card"><h3 style="margin-top:0">Possibilidades de redistribuição</h3>${sugest.length ? `<ul class="al">${sugest.map(s => `<li class="info">${esc(s)}</li>`).join('')}</ul>` : '<div class="empty">Nenhuma combinação de sobra e falta no mesmo dia.</div>'}</div></div>`
    : `<div class="empty">Ainda não há escala para esta semana. <a href="#escalas">Gerar em Gestão de escalas</a></div>`}`;
  ligarUnidade(el);
  $('#f-sem', el).onchange = e => { if (e.target.value) { UI.semana = C.monday(e.target.value); lsSet('semana', UI.semana); UI.esc = null; render(); } };
  $$('[data-t]', el).forEach(b => b.onclick = () => { UI.tdim = b.dataset.t; render(); });
}

/* ---------------- GESTÃO DE ESCALAS ---------------- */
function escAtual() {
  const cod = unAtual(), key = cod + '_' + UI.semana;
  if (!UI.esc || UI.esc.key !== key) { const s = escRasc(key) || escPub(key); UI.esc = { key, cod, itens: s ? JSON.parse(JSON.stringify(s.itens)) : null, base: s ? s.itens : null, mod: new Set(), impacto: null, restaurada: null }; }
  return UI.esc;
}
/* documento da escala no formato com versões (converte o formato antigo) */
function docEscala(key) {
  const e = S.escalas[key]; if (!e) return { publicada: null, rascunho: null, versoes: 0 };
  const pub = escPub(key), r = escRasc(key);
  return { unidade: e.unidade, semana: e.semana, publicada: pub, rascunho: r, versoes: e.versoes || (pub ? pub.versao || 1 : 0) };
}
const difCelula = (a, b) => JSON.stringify(a ? (a.t === 'T' ? C.copiaTurno(a) : { t: a.t }) : null) !== JSON.stringify(b ? (b.t === 'T' ? C.copiaTurno(b) : { t: b.t }) : null);
const txtTurno = (x, p) => x ? (x.t === 'T' ? `${C.hhmm(x.e)}–${C.hhmm(p ? C.fimTurno(x, p.jor) : x.s != null ? x.s : x.e)}${x.i != null ? ' int ' + C.hhmm(x.i) : ' sem intervalo'}${x.iv != null ? ' (' + x.iv + ' min)' : ''}` : x.t === 'F' ? 'folga' : 'ausente') : '—';
const quem = (id, em) => `${em ? C.fmtData(String(em).slice(0, 10)) + ' ' + String(em).slice(11, 16) : ''}${id ? ' · ' + nomeUsuario(id) : ''}`;
function cel(x, p) { if (x.t === 'T') { const iv = C.ivDur(x, p.jor), man = (C.manual(x) && !x.red) || (p.fixa != null && x.e !== p.fixa); return `<b>${C.hhmm(x.e)}–${C.hhmm(C.fimTurno(x, p.jor))}</b>${man ? ' <span class="man" title="Horário ajustado manualmente">✎</span>' : ''}<br><small>${x.i == null || !iv ? 'sem intervalo' : 'intervalo ' + C.hhmm(x.i) + (x.iv != null ? ' (' + iv + ' min)' : '')}${x.red ? ' · reduzido' : ''}</small>`; } if (x.t === 'A') return `<b>Ausente</b><br><small>${esc(x.motivo || '')}</small>`; return 'Folga'; }
function vEscalas(el) {
  const E = escAtual(), un = S.unidades[E.cod]; if (!un) { el.innerHTML = '<div class="empty">Cadastre uma unidade.</div>'; return; }
  const ctx = contexto(E.cod, UI.semana), sit = escSituacao(E.key), pub = sit.pub, rasc = sit.rasc;
  const difPub = (pid, k) => pub && E.itens && difCelula((pub.itens[pid] || [])[k], (E.itens[pid] || [])[k]);
  const nDif = pub && E.itens ? ctx.pessoas.reduce((s, p) => s + [0, 1, 2, 3, 4, 5, 6].filter(k => difPub(p.id, k)).length, 0) : 0;
  let corpo = '';
  if (UI.gerando && UI.gerando.key === E.key) corpo = `<div class="card"><b>Gerando escala…</b><div class="prog"><i style="width:${Math.round(UI.gerando.p * 100)}%"></i></div><small>Testando combinações de folgas, horários de entrada e intervalos.</small></div>`;
  else if (!ctx.pessoas.length) corpo = `<div class="empty">Nenhum colaborador ativo na unidade ${esc(E.cod)}. <a href="#colaboradores">Cadastrar colaboradores</a></div>`;
  else if (!E.itens) corpo = `<div class="empty">Ainda não há escala para esta semana.<br><br><button class="pri" id="gerar2">Gerar escala automática</button></div>`;
  else {
    const est = C.estadoDeEscala(ctx, E.itens), rel = C.relatorio(ctx, est), r = rel.resumo, ordem = ordemIdx(ctx);
    const hs = [...new Set(ctx.dias.flatMap(d => d.slots.map(s => s.hora)))].sort((a, b) => a - b);
    const celH = (k, h) => { const ss = rel.dias[k].slots.filter(s => Math.floor(s.t / 60) === h); if (!ss.length) return null; return Math.min(...ss.map(s => s.presentes - Object.entries(s.f).reduce((a, [f, x]) => a + (ctx.qualif[f] ? x.des : 0), 0))); };
    const fol = rel.folgas;
    const grupos = { bloqueio: rel.alertas.filter(a => a.nivel === 'bloqueio'), alerta: rel.alertas.filter(a => a.nivel === 'alerta'), info: rel.alertas.filter(a => a.nivel === 'info') };
    corpo = `<div class="kpis"><div class="kpi" style="--lc:var(--red)"><b>${num(r.faltaIndH, 1)} h</b><span>de mínimos descobertos</span></div><div class="kpi" style="--lc:var(--amber)"><b>${num(r.faltaDesH, 1)} h</b><span>abaixo da necessidade estimada</span></div><div class="kpi" style="--lc:var(--green)"><b>${num(r.excessoH, 1)} h</b><span>de pessoas além da necessidade</span></div><div class="kpi"><b>${num(r.horasPlanejadas)} h</b><span>de trabalho planejadas</span></div><div class="kpi" style="--lc:var(--red)"><b>${r.bloqueios}</b><span>bloqueios</span></div></div>
    ${E.impacto ? `<div class="banner ${E.impacto.piora ? 'red' : 'green'}"><b>Impacto da última alteração:</b> ${esc(E.impacto.txt)}</div>` : ''}
    <div class="bar ordem"><span class="muted">Posição na escala:</span><button class="sm" id="ord-ent">Organizar por horário de entrada</button><button class="sm" id="ord-cad">Ordem do cadastro</button><span class="muted">Use ▲ ▼ ou arraste o nome para mover alguém. A posição é só visual e fica salva para a unidade.</span></div>
    <div class="scroll"><table class="esc"><thead><tr><th>Colaborador</th>${ctx.dias.map(d => `<th>${C.SEMANA[d.k]} ${C.fmtData(d.data).slice(0, 5)}<br><small class="${d.feriado ? 'fer' : ''}">${d.feriado ? esc(d.feriado.nome) : d.aberto ? C.hhmm(d.abre) + '–' + C.hhmm(d.fecha) : 'fechada'}</small></th>`).join('')}<th class="n">Horas</th></tr></thead><tbody>
    ${ordem.map((pi, pos) => { const p = ctx.pessoas[pi]; return `<tr data-row="${pi}"><td class="nm"><div class="nmw"><div class="mv"><button class="sm" data-up="${pos}" ${pos === 0 ? 'disabled' : ''} aria-label="Subir ${esc(p.nome)}" title="Subir">▲</button><button class="sm" data-dn="${pos}" ${pos === ordem.length - 1 ? 'disabled' : ''} aria-label="Descer ${esc(p.nome)}" title="Descer">▼</button></div><div class="who" draggable="true" data-drag="${pi}" title="Arraste para mudar a posição"><b>${esc(p.nome)}</b><small>${fol.grupos[pi] ? `<span class="tn ${fol.grupos[pi]}">${C.NOME_TURNO[fol.grupos[pi]]}</span> ` : ''}${[...p.comps].map(f => esc(nomeFuncao(f))).join(' · ')}</small></div></div></td>${est[pi].map((x, k) => `<td class="c ${x.t} ${x.t === 'T' ? C.faixaEntrada(x.e) : ''} ${E.mod.has(p.id + '|' + k) ? 'mod' : ''} ${UI.compPub && difPub(p.id, k) ? 'dif' : ''}" data-p="${pi}" data-k="${k}" tabindex="0">${cel(x, p)}</td>`).join('')}<td class="n">${C.hhmm(est[pi].reduce((t, x) => t + (x.t === 'T' ? C.minTrab(x, p.jor) : 0), 0))}</td></tr>`; }).join('')}
    <tr><td><b>Presentes no pico</b></td>${rel.dias.map(d => `<td class="n">${d.slots.length ? Math.max(...d.slots.map(s => s.presentes)) : '—'}</td>`).join('')}<td></td></tr>
    ${['M', 'T'].map(g => `<tr class="fol"><td><b>Folgas — ${C.NOME_TURNO[g]}</b><br><small>até ${g === 'M' ? fol.maxM : fol.maxT} por dia</small></td>${ctx.dias.map(d => { const l = fol.dist.find(x => x.k === d.k); if (!l) return '<td class="n">—</td>'; const mx = g === 'M' ? fol.maxM : fol.maxT; return `<td class="n ${l[g] > mx ? 'ruim' : ''}">${l[g]}</td>`; }).join('')}<td></td></tr>`).join('')}
    <tr class="fol"><td><b>Folgas — total</b><br><small>até ${fol.maxD} por dia</small></td>${ctx.dias.map(d => { const l = fol.dist.find(x => x.k === d.k); return l ? `<td class="n ${l.total > fol.maxD ? 'ruim' : ''}">${l.total}</td>` : '<td class="n">—</td>'; }).join('')}<td></td></tr></tbody></table></div>
    <div class="legend" style="margin-top:8px"><span><i class="lg tm"></i>manhã — entrada até 08:00</span><span><i class="lg ti"></i>intermediário — entrada de 08:01 a 12:00</span><span><i class="lg tt"></i>tarde — entrada a partir de 12:01</span><span><i class="lg fg"></i>folga</span><span><i class="lg au"></i>ausência (férias, atestado…)</span></div>
    <p class="muted">Clique numa célula para alterar folga, entrada ou intervalo. As linhas “Folgas” mostram quantas pessoas estão fora (folga ou ausência) em cada dia e turno; em vermelho, acima do equilíbrio da semana. Marca amarela à esquerda: alterada e ainda não salva.${pub ? ' Contorno tracejado: diferente da versão publicada (ative em “Comparar com a publicada”).' : ''}</p>
    <h2>Cobertura por hora</h2><div class="legend"><span><i style="background:rgba(230,38,31,.6)"></i>faltam pessoas</span><span><i style="background:rgba(0,160,90,.6)"></i>pessoas além da necessidade</span><span>número = escalados menos necessários (pior meia hora)</span></div>
    ${heat(ctx.dias.map(d => `${C.SEMANA[d.k]} ${C.fmtData(d.data).slice(0, 5)}`), hs.map(h => h + 'h'), (i, j) => celH(i, hs[j]), { diverge: true, fmt: v => (v > 0 ? '+' : '') + v })}
    <h2>Alertas e conflitos</h2><div class="tabs">${['bloqueio', 'alerta', 'info'].map(n => `<button data-al="${n}" class="${(UI.alf || 'bloqueio') === n ? 'on' : ''}">${n === 'bloqueio' ? 'Bloqueios' : n === 'alerta' ? 'Alertas' : 'Informações'} (${grupos[n].length})</button>`).join('')}</div>
    ${grupos[UI.alf || 'bloqueio'].length ? `<ul class="al">${grupos[UI.alf || 'bloqueio'].map(a => `<li class="${a.nivel}">${esc(a.msg)}</li>`).join('')}</ul>` : '<div class="empty">Nada nesta categoria.</div>'}`;
  }
  const situacao = `${pub ? `<span class="chip ok">publicada — versão ${pub.versao}${pub.status === 'publicada com pendências' ? ' (com pendências)' : ''}</span>` : ''} ${rasc ? '<span class="chip demo">rascunho salvo</span>' : ''} ${!pub && !rasc ? '<span class="chip">não salva</span>' : ''} ${E.gerada ? '<span class="chip bad">escala gerada — ainda não salva</span>' : ''} ${E.restaurada ? `<span class="chip bad">versão ${E.restaurada} restaurada — ainda não salva</span>` : ''} ${E.mod.size ? `<span class="chip bad">${E.mod.size} alteração(ões) não salvas</span>` : ''}`;
  const aviso = pub && (rasc || E.mod.size || E.gerada || E.restaurada) ? `<div class="banner blue">Você está trabalhando num <b>rascunho</b>. A <b>versão ${pub.versao}</b>, publicada em ${esc(quem(pub.por, pub.em))}, continua valendo para a loja até você publicar de novo.${nDif ? ` O rascunho tem ${nDif} célula(s) diferentes da publicada.` : ''}</div>` : pub ? `<div class="banner green">Esta é a <b>versão ${pub.versao}</b> publicada em ${esc(quem(pub.por, pub.em))}. Para alterar, edite as células: as mudanças viram um rascunho, e a versão publicada só muda quando você publicar de novo.</div>` : '';
  el.innerHTML = `<div class="top"><div><h1>Gestão de escalas</h1><div class="sub">${esc(E.cod + ' — ' + un.nome)} · semana de ${C.fmtData(UI.semana)} a ${C.fmtData(C.addDays(UI.semana, 6))} · ${situacao}</div></div>
  <div class="bar">${selUnidade()}<button id="ant" aria-label="Semana anterior">◀</button><input type="date" id="f-sem" value="${UI.semana}" aria-label="Semana"><button id="prx" aria-label="Próxima semana">▶</button></div></div>
  ${estimativaBanner(un)}${aviso}${bannerUnidade(un, pub, E)}
  <div class="bar" style="margin:8px 0 14px"><button id="gerar" class="pri" ${UI.gerando ? 'disabled' : ''}>${E.itens ? 'Gerar de novo' : 'Gerar escala automática'}</button><button id="salvar" ${!E.itens ? 'disabled' : ''}>Salvar rascunho</button><button id="publicar" ${!E.itens ? 'disabled' : ''}>${pub ? 'Publicar nova versão' : 'Publicar'}</button><button id="desc" ${!E.mod.size && !E.gerada && !E.restaurada ? 'disabled' : ''}>Desfazer alterações não salvas</button>${rasc ? '<button id="descR" class="danger">Excluir rascunho salvo</button>' : ''}${pub ? `<button id="comp" class="${UI.compPub ? 'pri' : ''}">${UI.compPub ? 'Ocultar comparação' : 'Comparar com a publicada'}</button>` : ''}<button id="vers" ${!(S.escalas[E.key] && (S.escalas[E.key].versoes || pub)) ? 'disabled' : ''}>Versões publicadas (${(S.escalas[E.key] && S.escalas[E.key].versoes) || (pub ? 1 : 0)})</button><a class="btn" href="#simulador">Simular cenário</a><button id="exp">Baixar escala do mês (PDF/Excel)</button></div>
  ${corpo}`;
  const pendente = () => E.itens && (E.mod.size || E.gerada || E.restaurada);
  const confirmarSaida = async () => !pendente() || await dialogo({ titulo: 'Alterações não salvas', corpo: '<p>Esta escala tem alterações que ainda não foram salvas. Se continuar, elas serão descartadas.</p>', botoes: [{ texto: 'Voltar', valor: false }, { texto: 'Descartar e continuar', cls: 'danger', valor: true }] });
  const su = $('#f-un', el); if (su) su.onchange = async () => { if (!(await confirmarSaida())) { su.value = E.cod; return; } UI.un = su.value; lsSet('un', UI.un); UI.esc = null; UI.sim = null; render(); };
  const mud = async n => { if (!(await confirmarSaida())) return; UI.semana = C.addDays(UI.semana, n); lsSet('semana', UI.semana); render(); };
  $('#ant', el).onclick = () => mud(-7); $('#prx', el).onclick = () => mud(7);
  $('#f-sem', el).onchange = async e => { const v = e.target.value; if (!v) return; if (!(await confirmarSaida())) { e.target.value = UI.semana; return; } UI.semana = C.monday(v); lsSet('semana', UI.semana); render(); };
  const g = () => gerarEscala(E, ctx); $('#gerar', el).onclick = g; const g2 = $('#gerar2', el); if (g2) g2.onclick = g;
  $('#salvar', el).onclick = () => salvarEscala(E, ctx, 'rascunho');
  $('#publicar', el).onclick = () => salvarEscala(E, ctx, 'publicada');
  $('#desc', el).onclick = () => { UI.esc = null; render(); };
  const dR = $('#descR', el); if (dR) dR.onclick = () => excluirRascunho(E);
  const cp = $('#comp', el); if (cp) cp.onclick = () => { UI.compPub = !UI.compPub; render(); };
  $('#vers', el).onclick = () => verVersoes(E, ctx);
  const dp = $('#defpad', el); if (dp) dp.onclick = () => definirPadrao(E.cod, E.key, pub);
  const sp = $('#segpad', el); if (sp) sp.onclick = () => alternarPadrao(E.cod);
  $('#exp', el).onclick = () => exportarMes(E.cod);
  $$('[data-al]', el).forEach(b => b.onclick = () => { UI.alf = b.dataset.al; render(); });
  $$('td.c', el).forEach(td => { const f = () => editarCelula(E, ctx, +td.dataset.p, +td.dataset.k); td.onclick = f; td.onkeydown = e => { if (e.key === 'Enter') f(); }; });
  if (E.itens && ctx.pessoas.length) ligarOrdem(el, E, ctx);
}
function ligarOrdem(el, E, ctx) {
  const cod = E.cod, ids = () => ordemIdx(ctx).map(i => ctx.pessoas[i].id);
  const aplicar = (lista, foco) => { definirOrdem(cod, lista); render(); if (foco) { const b = $(foco); if (b && !b.disabled) b.focus(); } };
  const mover = (de, para) => { const l = ids(); if (para < 0 || para >= l.length) return; const [x] = l.splice(de, 1); l.splice(para, 0, x); return l; };
  $$('[data-up]', el).forEach(b => b.onclick = e => { e.stopPropagation(); const i = +b.dataset.up; aplicar(mover(i, i - 1), `[data-up="${i - 1}"]`); });
  $$('[data-dn]', el).forEach(b => b.onclick = e => { e.stopPropagation(); const i = +b.dataset.dn; aplicar(mover(i, i + 1), `[data-dn="${i + 1}"]`); });
  const oe = $('#ord-ent', el); if (oe) oe.onclick = () => {
    const est = C.estadoDeEscala(ctx, E.itens);
    // entrada mais comum da semana (desempate: a mais cedo); quem não trabalha na semana vai para o fim
    const chave = pi => { const es = est[pi].filter(x => x.t === 'T').map(x => x.e); if (!es.length) return 1e9; const f = {}; es.forEach(e => f[e] = (f[e] || 0) + 1); return Object.keys(f).map(Number).sort((a, b) => f[b] - f[a] || a - b)[0]; };
    const atual = ordemIdx(ctx), pos = new Map(atual.map((pi, i) => [pi, i]));
    aplicar(atual.slice().sort((a, b) => chave(a) - chave(b) || pos.get(a) - pos.get(b)).map(i => ctx.pessoas[i].id));
  };
  const oc = $('#ord-cad', el); if (oc) oc.onclick = () => aplicar(ctx.pessoas.map(p => p.id));
  // arrastar e soltar (computador)
  let arrastando = null;
  $$('[data-drag]', el).forEach(g => {
    g.ondragstart = e => { arrastando = +g.dataset.drag; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(arrastando)); } catch (x) { } g.closest('tr').classList.add('arr'); };
    g.ondragend = () => { arrastando = null; $$('tr.arr,tr.alvo', el).forEach(t => t.classList.remove('arr', 'alvo')); };
  });
  $$('tr[data-row]', el).forEach(tr => {
    tr.ondragover = e => { if (arrastando == null) return; e.preventDefault(); $$('tr.alvo', el).forEach(t => t.classList.remove('alvo')); tr.classList.add('alvo'); };
    tr.ondrop = e => { if (arrastando == null) return; e.preventDefault(); const l = ids(), de = l.indexOf(ctx.pessoas[arrastando].id), para = l.indexOf(ctx.pessoas[+tr.dataset.row].id); arrastando = null; if (de < 0 || para < 0 || de === para) { render(); return; } aplicar(mover(de, para)); };
  });
}
async function gerarEscala(E, ctx) {
  if (E.itens && (E.mod.size || escVigente(E.key))) { const ok = await dialogo({ titulo: 'Gerar de novo?', corpo: '<p>A escala atual desta semana será substituída pela nova sugestão (só é gravada quando você salvar).</p>', botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Gerar', cls: 'pri', valor: true }] }); if (!ok) return; }
  UI.gerando = { key: E.key, p: 0 }; render();
  const ger = C.criarGerador(ctx, { semente: Date.now() % 100000 });
  const loop = () => { const r = ger.passo(2500); UI.gerando.p = r.progresso; const bar = $('.prog i'); if (bar) bar.style.width = Math.round(r.progresso * 100) + '%';
    if (!r.feito) return setTimeout(loop, 0);
    E.itens = C.itensDeEstado(ctx, ger.melhorEstado()); E.mod = new Set(); E.impacto = null; E.gerada = true; UI.gerando = null; render(); toast('Escala gerada. Revise e salve.'); };
  setTimeout(loop, 30);
}
async function editarCelula(E, ctx, pi, k) {
  const p = ctx.pessoas[pi], est = C.estadoDeEscala(ctx, E.itens), x = est[pi][k], dia = ctx.dias[k];
  if (x.t === 'A') { toast(`${p.nome} está ausente neste dia (${x.motivo}). Altere em Ocorrências.`); return; }
  const ivPad = +p.jor.intervaloMin || 0, D = p.D;
  // ponto de partida: o turno atual; se for folga, o horário fixo do cadastro, a 1ª sugestão do dia ou a abertura
  const e0 = x.t === 'T' ? x.e : p.fixa != null ? p.fixa : p.cand[k].length ? p.cand[k][0] : (dia.aberto ? dia.ini : 480);
  const ini = x.t === 'T' ? x : C.novoTurno(ctx, p, k, e0);
  const s0 = C.fimTurno(ini, p.jor), iv0 = ini.i == null ? 0 : C.ivDur(ini, p.jor), i0 = ini.i == null ? '' : C.hhmm(ini.i);
  const durOpts = [...new Set([0, 15, 30, 45, 60, 90, 120, ivPad, iv0])].sort((a, b) => a - b);
  const corpo = `<p><b>${esc(p.nome)}</b> · ${C.SEMANA[k]} ${C.fmtData(dia.data)} ${dia.feriado ? '(' + esc(dia.feriado.nome) + ')' : ''}</p>
  <p class="muted" style="margin-top:-6px">Jornada: ${C.hhmm(+p.jor.diariaMin)} de trabalho + ${ivPad} min de intervalo${p.fixa != null ? ` · Horário fixo do cadastro: entrada ${C.hhmm(p.fixa)} (usado só pela geração automática)` : ''}${dia.aberto ? ` · Loja: ${C.hhmm(dia.ini)}–${C.hhmm(dia.fim)} (com preparo e fechamento)` : ' · Loja fechada neste dia'}</p>
  <div class="grid"><div class="full"><label class="chk"><input type="radio" name="e-t" value="T" ${x.t === 'T' ? 'checked' : ''}>Trabalha</label><label class="chk"><input type="radio" name="e-t" value="F" ${x.t !== 'T' ? 'checked' : ''}>Folga</label></div>
  ${campo('e-e', 'Entrada', C.hhmm(ini.e), { tipo: 'time' })}${campo('e-s', 'Saída', C.hhmm(s0 >= 1440 ? 1439 : s0), { tipo: 'time' })}
  ${campo('e-i', 'Início do intervalo', i0, { tipo: 'time' })}
  ${sel('e-iv', 'Duração do intervalo', durOpts.map(m => [m, m ? (m < 60 ? m + ' min' : C.hhmm(m).replace(':00', ' h').replace(/^0/, '')) + (m === ivPad ? ' (padrão da jornada)' : '') : 'Sem intervalo']), iv0)}
  <div class="full bar" style="gap:6px"><button type="button" class="sm" id="e-pad">Saída pela jornada (${C.hhmm(+p.jor.diariaMin)} + intervalo)</button><button type="button" class="sm" id="e-sug">Intervalo sugerido (menor movimento)</button>${p.fixa != null ? `<button type="button" class="sm" id="e-fix">Voltar ao horário fixo (${C.hhmm(p.fixa)})</button>` : ''}</div></div>
  <p id="e-res" style="margin-bottom:4px"></p><ul class="al" id="e-al" style="margin:0"></ul>`;
  const ler = d => { const e = C.toMin(val(d, 'e-e')), sRaw = C.toMin(val(d, 'e-s')), iv = +val(d, 'e-iv') || 0, i = iv ? C.toMin(val(d, 'e-i')) : null;
    const s = sRaw != null && e != null && sRaw <= e && sRaw === 0 ? 1440 : sRaw; return { e, s, iv, i }; };
  const montar = v => { const o = { t: 'T', e: v.e, i: v.iv ? v.i : null }; if (v.s !== v.e + D) o.s = v.s; if (v.iv !== ivPad) o.iv = v.iv; if (p.red && p.red[k] && v.s === p.red[k].fim) o.red = 1; return o; };
  const preparar = d => {
    const trabalha = () => d.querySelector('input[name=e-t]:checked').value === 'T';
    let ult = { e: ini.e, s: s0, i: ini.i };
    const atual = () => {
      const t = trabalha(); ['e-e', 'e-s', 'e-i', 'e-iv'].forEach(id => $('#' + id, d).disabled = !t); $$('.bar button', d).forEach(b => b.disabled = !t);
      $('#e-i', d).disabled = !t || !(+val(d, 'e-iv'));
      const res = $('#e-res', d), ul = $('#e-al', d);
      if (!t) { res.textContent = 'Dia de folga.'; ul.innerHTML = ''; return; }
      const v = ler(d);
      if (v.e == null || v.s == null || (v.iv && v.i == null)) { res.textContent = 'Preencha entrada, saída e início do intervalo.'; ul.innerHTML = ''; return; }
      const sh = montar(v), mt = C.minTrab(sh, p.jor);
      res.innerHTML = `Turno <b>${C.hhmm(v.e)}–${C.hhmm(v.s)}</b>${v.iv ? `, intervalo ${C.hhmm(v.i)}–${C.hhmm(v.i + v.iv)}` : ', sem intervalo'} · <b>${C.hhmm(mt)}</b> de trabalho no dia (jornada: ${C.hhmm(+p.jor.diariaMin)}).`;
      const al = C.checarTurno(ctx, p, k, sh);
      ul.innerHTML = al.length ? al.map(([n, m]) => `<li class="${n}">${esc(m.replace(p.nome + ': ' + C.SEMANA[k] + ' — ', ''))}</li>`).join('') : '<li class="info">Sem conflitos neste turno. O impacto na cobertura aparece depois de aplicar.</li>';
    };
    // mudar a entrada desloca saída e intervalo junto, mantendo a duração
    $('#e-e', d).onchange = () => { const v = ler(d); if (v.e != null && ult.e != null) { const dt = v.e - ult.e; if (ult.s != null) $('#e-s', d).value = C.hhmm(Math.min(1439, ult.s + dt)); if (ult.i != null && +val(d, 'e-iv')) $('#e-i', d).value = C.hhmm(ult.i + dt); } ult = { e: v.e, s: C.toMin(val(d, 'e-s')), i: C.toMin(val(d, 'e-i')) }; atual(); };
    $('#e-s', d).onchange = $('#e-i', d).onchange = () => { ult = { e: C.toMin(val(d, 'e-e')), s: C.toMin(val(d, 'e-s')), i: C.toMin(val(d, 'e-i')) }; atual(); };
    $('#e-iv', d).onchange = () => { const v = ler(d); if (+val(d, 'e-iv') && !val(d, 'e-i') && v.e != null) $('#e-i', d).value = C.hhmm(C.melhorIntervalo(ctx, k, v.e, { ...p.jor, intervaloMin: +val(d, 'e-iv') })); atual(); };
    $('#e-pad', d).onclick = () => { const e = C.toMin(val(d, 'e-e')); if (e == null) return; $('#e-iv', d).value = String(ivPad); $('#e-s', d).value = C.hhmm(Math.min(1439, e + D)); if (ivPad && !val(d, 'e-i')) $('#e-i', d).value = C.hhmm(C.melhorIntervalo(ctx, k, e, p.jor)); ult = { e, s: e + D, i: C.toMin(val(d, 'e-i')) }; atual(); };
    $('#e-sug', d).onclick = () => { const v = ler(d); if (v.e == null) return; if (!v.iv) $('#e-iv', d).value = String(ivPad || 60); const ivx = +val(d, 'e-iv'), jor = { ...p.jor, intervaloMin: ivx, diariaMin: Math.max(0, (v.s || v.e + D) - v.e - ivx) }; $('#e-i', d).value = C.hhmm(C.melhorIntervalo(ctx, k, v.e, jor)); ult.i = C.toMin(val(d, 'e-i')); atual(); };
    const fx = $('#e-fix', d); if (fx) fx.onclick = () => { const e = p.fixa; $('#e-e', d).value = C.hhmm(e); $('#e-iv', d).value = String(ivPad); $('#e-s', d).value = C.hhmm(Math.min(1439, e + D)); $('#e-i', d).value = ivPad ? C.hhmm(C.melhorIntervalo(ctx, k, e, p.jor)) : ''; ult = { e, s: e + D, i: C.toMin(val(d, 'e-i')) }; atual(); };
    $$('input[name=e-t]', d).forEach(r => r.onchange = atual);
    atual();
  };
  await dialogo({ titulo: 'Alterar horário', corpo, largura: '600px', aoAbrir: preparar, botoes: [{ texto: 'Cancelar' }, { texto: 'Aplicar', cls: 'pri', acao: d => {
    const t = d.querySelector('input[name=e-t]:checked').value;
    let item = { t: 'F' };
    if (t === 'T') {
      const v = ler(d);
      if (v.e == null || v.s == null) { toast('Informe entrada e saída.'); return false; }
      if (v.s <= v.e) { toast('A saída precisa ser depois da entrada.'); return false; }
      if (v.iv && v.i == null) { toast('Informe o início do intervalo ou escolha "Sem intervalo".'); return false; }
      if (v.iv && (v.i < v.e || v.i + v.iv > v.s)) { toast('O intervalo precisa ficar dentro do turno.'); return false; }
      item = montar(v);
    }
    const relA = C.relatorio(ctx, est), antes = relA.resumo, alAntes = new Set(relA.alertas.map(a => a.msg));
    const novo = JSON.parse(JSON.stringify(E.itens)); novo[p.id] = novo[p.id] || est[pi].map(c => ({ ...c }));
    novo[p.id][k] = item;
    if (!difCelula(item, E.itens[p.id] && E.itens[p.id][k])) return true;
    const rel2 = C.relatorio(ctx, C.estadoDeEscala(ctx, novo)), depois = rel2.resumo;
    const novos = rel2.alertas.filter(a => !alAntes.has(a.msg) && a.nivel !== 'info'), resolv = alAntes.size - rel2.alertas.filter(a => alAntes.has(a.msg)).length;
    E.itens = novo; E.mod.add(p.id + '|' + k);
    const dI = depois.faltaIndH - antes.faltaIndH, dD = depois.faltaDesH - antes.faltaDesH;
    E.impacto = { piora: dI > 0 || depois.bloqueios > antes.bloqueios, txt: `mínimos descobertos ${dI > 0 ? '+' : ''}${num(dI, 1)} h; necessidade não atendida ${dD > 0 ? '+' : ''}${num(dD, 1)} h; bloqueios ${antes.bloqueios} → ${depois.bloqueios}. ${novos.length ? 'Novo: ' + novos.slice(0, 3).map(a => a.msg).join(' | ') : ''}${resolv > 0 ? ` ${resolv} alerta(s) resolvido(s).` : ''}` };
    render(); return true;
  } }] });
}
async function salvarEscala(E, ctx, status) {
  const est = C.estadoDeEscala(ctx, E.itens), rel = C.relatorio(ctx, est), doc = docEscala(E.key), agora = new Date().toISOString();
  let st = status;
  if (status === 'publicada' && rel.resumo.bloqueios) {
    const r = await dialogo({ titulo: 'Escala com bloqueios', corpo: `<p>Há ${rel.resumo.bloqueios} bloqueio(s): regras obrigatórias ou coberturas mínimas não atendidas.</p><ul class="al">${rel.alertas.filter(a => a.nivel === 'bloqueio').slice(0, 8).map(a => `<li class="bloqueio">${esc(a.msg)}</li>`).join('')}</ul><p>Publicar assim exige justificativa e a escala fica marcada como “publicada com pendências”.</p>`,
      botoes: [{ texto: 'Voltar e corrigir', valor: false }, { texto: 'Publicar com pendências', cls: 'danger', valor: true }] });
    if (!r) return; st = 'publicada com pendências';
  }
  const ref = st === 'rascunho' ? (doc.rascunho || doc.publicada) : doc.publicada, base = (ref && ref.itens) || {}, mud = [];
  for (const p of ctx.pessoas) for (let k = 0; k < 7; k++) { const a = (base[p.id] || [])[k], b = (E.itens[p.id] || [])[k]; if (difCelula(a, b)) mud.push(`${p.nome} ${C.SEMANA[k]}: ${txtTurno(a, p)} → ${txtTurno(b, p)}`); }
  const nova = (doc.versoes || 0) + 1;
  const texto = st === 'rascunho' ? (doc.publicada ? `A versão ${doc.publicada.versao} publicada continua valendo. Registre o motivo das alterações.` : 'Registre o motivo ou uma observação.') : (doc.publicada ? `Será publicada a versão ${nova}, substituindo a versão ${doc.publicada.versao}. ${mud.length} célula(s) mudam em relação a ela.` : 'Será publicada a versão 1 desta semana.') + (E.restaurada ? ` Conteúdo restaurado da versão ${E.restaurada}.` : '');
  const jus = await pedirJustificativa(st === 'rascunho' ? 'Salvar rascunho' : 'Publicar escala', texto, st !== 'rascunho'); if (jus === null) return;
  let novoDoc;
  if (st === 'rascunho') novoDoc = { ...doc, unidade: E.cod, semana: UI.semana, rascunho: { itens: E.itens, resumo: rel.resumo, em: agora, por: S.uid || '', origem: E.gerada ? 'gerada automaticamente' : E.restaurada ? 'restaurada da versão ' + E.restaurada : 'edição manual' } };
  else {
    const versao = { versao: nova, itens: E.itens, resumo: rel.resumo, status: st, em: agora, por: S.uid || '', justificativa: jus, origem: E.restaurada ? 'restaurada da versão ' + E.restaurada : E.gerada ? 'gerada automaticamente' : 'edição' };
    try { await S.db.doc(`escalas/${E.key}/versoes/v${nova}`).set(versao); } catch (e) { toast('Não foi possível gravar a versão. Nada foi publicado.'); return; }
    novoDoc = { ...doc, unidade: E.cod, semana: UI.semana, publicada: versao, rascunho: null, versoes: nova };
  }
  const ok = await gravar('escalas', E.key, novoDoc, { acao: st === 'rascunho' ? 'escala salva (rascunho)' : `escala publicada — versão ${nova}${st === 'publicada com pendências' ? ' (com pendências)' : ''}`, justificativa: jus,
    resumo: { antes: ref ? (st === 'rascunho' && doc.rascunho ? 'rascunho anterior' : `versão ${ref.versao || 1} publicada`) : 'sem escala', depois: mud.slice(0, 80).join('\n') || 'sem mudanças de turno' } });
  if (ok) { E.base = JSON.parse(JSON.stringify(E.itens)); E.mod = new Set(); E.gerada = false; E.restaurada = null; toast(st === 'rascunho' ? 'Rascunho salvo. A versão publicada continua valendo.' : `Versão ${nova} publicada.`); render(); }
}
async function excluirRascunho(E) {
  const doc = docEscala(E.key);
  const jus = await pedirJustificativa('Excluir rascunho salvo', doc.publicada ? `O rascunho será apagado e a tela volta a mostrar a versão ${doc.publicada.versao} publicada.` : 'O rascunho será apagado. Esta semana ficará sem escala.', false); if (jus === null) return;
  const ok = await gravar('escalas', E.key, { ...doc, rascunho: null }, { acao: 'rascunho excluído', justificativa: jus, resumo: { antes: 'rascunho salvo', depois: doc.publicada ? `vale a versão ${doc.publicada.versao}` : 'sem escala' } });
  if (ok) { UI.esc = null; toast('Rascunho excluído.'); render(); }
}
async function verVersoes(E, ctx) {
  let vs = [];
  try { const q = await S.db.collection(`escalas/${E.key}/versoes`).get(); vs = q.docs.map(d => d.data()).sort((a, b) => b.versao - a.versao); } catch (e) { }
  const doc = docEscala(E.key);
  if (!vs.length && doc.publicada) vs = [doc.publicada];
  resolverNomes(vs.map(v => v.por));
  const tabela = v => `<div class="scroll"><table class="esc"><thead><tr><th>Colaborador</th>${C.SEMANA.map((d, k) => `<th>${d} ${C.fmtData(C.addDays(UI.semana, k)).slice(0, 5)}</th>`).join('')}</tr></thead><tbody>${ordemIdx(ctx).map(i => ctx.pessoas[i]).map(p => `<tr><td>${esc(p.nome)}</td>${[0, 1, 2, 3, 4, 5, 6].map(k => { const x = (v.itens[p.id] || [])[k] || { t: 'F' }; const dif = E.itens && difCelula(x, (E.itens[p.id] || [])[k]); return `<td class="c ${x.t} ${x.t === 'T' ? C.faixaEntrada(x.e) : ''} ${dif ? 'dif' : ''}" style="cursor:default">${cel(x, p)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  const nd = v => E.itens ? ctx.pessoas.reduce((s, p) => s + [0, 1, 2, 3, 4, 5, 6].filter(k => difCelula((v.itens[p.id] || [])[k], (E.itens[p.id] || [])[k])).length, 0) : 0;
  const corpo = vs.length ? `<p>Cada publicação fica guardada. Restaurar uma versão coloca o conteúdo dela na tela como alteração não salva; a versão publicada atual só muda quando você publicar de novo.</p>
  <table><thead><tr><th>Versão</th><th>Publicada em</th><th>Situação</th><th>Justificativa</th><th class="n">Diferenças p/ a tela</th><th></th></tr></thead><tbody>
  ${vs.map(v => `<tr><td><b>${v.versao}</b>${doc.publicada && v.versao === doc.publicada.versao ? ' <span class="chip ok">vigente</span>' : ''}</td><td>${esc(quem(v.por, v.em))}</td><td>${esc(v.status || 'publicada')}</td><td><small>${esc(v.justificativa || '—')}</small></td><td class="n">${nd(v)}</td><td style="white-space:nowrap"><button class="sm" data-ver="${v.versao}">Ver</button> <button class="sm" data-res="${v.versao}">Restaurar</button></td></tr>`).join('')}</tbody></table><div id="v-tab" style="margin-top:12px"></div>` : '<div class="empty">Nenhuma versão publicada nesta semana.</div>';
  await dialogo({ titulo: 'Versões publicadas da escala', largura: 'min(1100px,96vw)', corpo, aoAbrir: d => {
    $$('[data-ver]', d).forEach(b => b.onclick = () => { const v = vs.find(x => x.versao === +b.dataset.ver); $('#v-tab', d).innerHTML = `<h3>Versão ${v.versao}</h3><p class="muted">Contorno tracejado: diferente do que está na tela agora.</p>` + tabela(v); });
    $$('[data-res]', d).forEach(b => b.onclick = () => { const v = vs.find(x => x.versao === +b.dataset.res); E.itens = JSON.parse(JSON.stringify(v.itens)); E.restaurada = v.versao; E.mod = new Set(); E.impacto = null; d.querySelector('[data-x]').click(); toast(`Versão ${v.versao} carregada. Salve como rascunho ou publique.`); render(); });
  }, botoes: [{ texto: 'Fechar', cls: 'pri' }] });
}

/* ---------------- SIMULADOR ---------------- */
function vSimulador(el) {
  const cod = unAtual(), un = S.unidades[cod], key = cod + '_' + UI.semana;
  if (!UI.sim || UI.sim.key !== key) UI.sim = { key, acoes: [], res: null };
  const Sm = UI.sim, salvo = escVigente(key), baseItens = (UI.esc && UI.esc.key === key && UI.esc.itens) || (salvo && salvo.itens);
  const ctx = contexto(cod, UI.semana), pes = ctx ? ordemIdx(ctx).map(i => ctx.pessoas[i]) : [];
  const descr = a => { const n = (S.colaboradores[a.col] || {}).nome || a.col; return a.tipo === 'aus' ? `${n} ausente em ${a.dias.map(k => C.SEMANA[k]).join(', ')}` : a.tipo === 'folga' ? `${n}: folga de ${C.SEMANA[a.de]} passa para ${C.SEMANA[a.para]}` : a.tipo === 'fora' ? `${n} fora da escala na semana` : `${n}: entrada às ${a.ent} em todos os dias de trabalho`; };
  el.innerHTML = `<div class="top"><div><h1>Simulador de escalas</h1><div class="sub">${esc(cod + ' — ' + un.nome)} · semana de ${C.fmtData(UI.semana)} · teste mudanças sem alterar a escala</div></div><div class="bar">${selUnidade()}<input type="date" id="f-sem" value="${UI.semana}" aria-label="Semana"></div></div>
  ${!baseItens ? `<div class="empty">Não há escala para esta semana. <a href="#escalas">Gere uma em Gestão de escalas</a> e volte aqui.</div>` : `
  <div class="cols"><div class="card"><h3 style="margin-top:0">Montar cenário</h3>
  <div class="grid">${sel('s-t', 'Mudança', [['aus', 'Ausência em dias'], ['folga', 'Mover folga'], ['fora', 'Retirar da semana'], ['ent', 'Mudar entrada']], 'aus')}${sel('s-c', 'Colaborador', pes.map(p => [p.id, p.nome]), pes[0] && pes[0].id)}
  <div class="full" id="s-x"></div></div><div class="bar" style="margin-top:8px"><button id="s-add">Adicionar ao cenário</button></div>
  <h3>Cenário</h3>${Sm.acoes.length ? `<ul class="al">${Sm.acoes.map((a, i) => `<li class="info">${esc(descr(a))} <button class="sm" data-rm="${i}">remover</button></li>`).join('')}</ul>` : '<div class="empty">Nenhuma mudança adicionada.</div>'}
  <div class="bar" style="margin-top:10px"><button class="pri" id="s-run" ${!Sm.acoes.length ? 'disabled' : ''}>Simular impacto</button><button id="s-opt" ${!Sm.acoes.length ? 'disabled' : ''}>Reotimizar com o cenário</button></div></div>
  <div class="card"><h3 style="margin-top:0">Resultado</h3>${Sm.res ? resSim(Sm.res) : '<div class="empty">Monte o cenário e clique em “Simular impacto”.</div>'}${UI.gerando && UI.gerando.key === 'sim' ? `<div class="prog"><i style="width:${Math.round(UI.gerando.p * 100)}%"></i></div>` : ''}</div></div>`}`;
  ligarUnidade(el);
  $('#f-sem', el).onchange = e => { if (e.target.value) { UI.semana = C.monday(e.target.value); lsSet('semana', UI.semana); render(); } };
  el.insertAdjacentHTML('beforeend', cardTransicao(cod)); ligarTransicao(el, cod);
  if (!baseItens) return;
  const x = $('#s-x', el), tipo = $('#s-t', el);
  const extra = () => { const t = tipo.value; x.innerHTML = t === 'aus' ? `<label>Dias</label><div class="bar">${C.SEMANA.map((d, k) => `<label class="chk"><input type="checkbox" class="s-d" value="${k}">${d}</label>`).join('')}</div>`
    : t === 'folga' ? `<div class="grid">${sel('s-de', 'Folga atual em', C.SEMANA.map((d, k) => [k, d]), 0)}${sel('s-pa', 'Passa para', C.SEMANA.map((d, k) => [k, d]), 1)}</div>` : t === 'ent' ? campo('s-en', 'Nova entrada', '09:00', { tipo: 'time' }) : '<p class="muted">A pessoa sai da escala desta semana (por exemplo, desligamento ou transferência).</p>'; };
  tipo.onchange = extra; extra();
  $('#s-add', el).onclick = () => { const t = tipo.value, col = $('#s-c', el).value; let a = { tipo: t, col };
    if (t === 'aus') { a.dias = $$('.s-d', el).filter(c => c.checked).map(c => +c.value); if (!a.dias.length) return toast('Marque os dias.'); }
    if (t === 'folga') { a.de = +$('#s-de', el).value; a.para = +$('#s-pa', el).value; }
    if (t === 'ent') { a.ent = $('#s-en', el).value; if (!a.ent) return toast('Informe o horário.'); }
    Sm.acoes.push(a); Sm.res = null; render(); };
  $$('[data-rm]', el).forEach(b => b.onclick = () => { Sm.acoes.splice(+b.dataset.rm, 1); Sm.res = null; render(); });
  $('#s-run', el).onclick = () => { Sm.res = simular(cod, baseItens, Sm.acoes, false); render(); };
  $('#s-opt', el).onclick = () => simular(cod, baseItens, Sm.acoes, true);
}
function cenario(cod, baseItens, acoes) {
  const ocs = [], rem = [];
  acoes.forEach((a, i) => { if (a.tipo === 'aus') a.dias.forEach(k => ocs.push({ id: 'sim' + i + k, colaborador: a.col, tipo: 'simulação', inicio: C.addDays(UI.semana, k), fim: C.addDays(UI.semana, k) })); if (a.tipo === 'fora') rem.push(a.col); });
  const ctx = contexto(cod, UI.semana, { ocorrencias: ocs, remover: rem }), itens = JSON.parse(JSON.stringify(baseItens));
  for (const a of acoes) {
    const p = ctx.pessoas.find(q => q.id === a.col); if (!p || !itens[a.col]) continue;
    if (a.tipo === 'folga') { const de = itens[a.col][a.de], pa = itens[a.col][a.para]; if (de && de.t === 'F' && pa && pa.t === 'T') { itens[a.col][a.de] = { ...pa }; itens[a.col][a.para] = { t: 'F' }; } }
    if (a.tipo === 'ent') { const e = C.toMin(a.ent); itens[a.col] = itens[a.col].map((c, k) => c.t === 'T' ? C.novoTurno(ctx, p, k, e) : c); }
  }
  return { ctx, itens };
}
function simular(cod, baseItens, acoes, reotimizar) {
  const ctxB = contexto(cod, UI.semana), relB = C.relatorio(ctxB, C.estadoDeEscala(ctxB, baseItens));
  const { ctx, itens } = cenario(cod, baseItens, acoes);
  const fim = it => { const relN = C.relatorio(ctx, C.estadoDeEscala(ctx, it)); const ant = new Set(relB.alertas.map(a => a.msg));
    return { antes: relB.resumo, depois: relN.resumo, novos: relN.alertas.filter(a => !ant.has(a.msg) && a.nivel !== 'info'), itens: it, reot: reotimizar }; };
  if (!reotimizar) return fim(itens);
  UI.gerando = { key: 'sim', p: 0 }; render();
  const g = C.criarGerador(ctx, { semente: 7 });
  const loop = () => { const r = g.passo(2500); UI.gerando.p = r.progresso; const bar = $('.prog i'); if (bar) bar.style.width = Math.round(r.progresso * 100) + '%'; if (!r.feito) return setTimeout(loop, 0); UI.gerando = null; UI.sim.res = fim(C.itensDeEstado(ctx, g.melhorEstado())); render(); };
  setTimeout(loop, 30);
}
function resSim(r) {
  const lin = (n, a, b, menorMelhor = true) => { const d = b - a, bom = menorMelhor ? d <= 0 : d >= 0; return `<tr><td>${n}</td><td class="n">${num(a, 1)}</td><td class="n">${num(b, 1)}</td><td class="n" style="color:${d === 0 ? 'inherit' : bom ? 'var(--green)' : 'var(--red)'}"><b>${d > 0 ? '+' : ''}${num(d, 1)}</b></td></tr>`; };
  setTimeout(() => { const b = $('#s-apl'); if (b) b.onclick = async () => { const jus = await pedirJustificativa('Aplicar cenário como rascunho', 'A escala da semana será substituída pelo resultado do cenário (as ausências simuladas não viram ocorrências).'); if (jus === null) return;
    const ok = await gravar('escalas', UI.sim.key, { ...docEscala(UI.sim.key), unidade: unAtual(), semana: UI.semana, rascunho: { itens: r.itens, resumo: r.depois, origem: 'simulador', em: new Date().toISOString(), por: S.uid || '' } }, { acao: 'escala alterada pelo simulador', justificativa: jus, resumo: { antes: 'escala anterior', depois: 'resultado do cenário' } });
    if (ok) { UI.esc = null; toast('Cenário aplicado como rascunho.'); render(); } }; }, 0);
  return `<table><thead><tr><th>Indicador</th><th class="n">Antes</th><th class="n">Depois</th><th class="n">Diferença</th></tr></thead><tbody>
  ${lin('Mínimos descobertos (h)', r.antes.faltaIndH, r.depois.faltaIndH)}${lin('Abaixo da necessidade (h)', r.antes.faltaDesH, r.depois.faltaDesH)}${lin('Além da necessidade (h)', r.antes.excessoH, r.depois.excessoH)}${lin('Bloqueios', r.antes.bloqueios, r.depois.bloqueios)}${lin('Horas planejadas', r.antes.horasPlanejadas, r.depois.horasPlanejadas, false)}</tbody></table>
  <p class="muted">${r.reot ? 'Escala reotimizada com o cenário.' : 'Mesma escala, com as mudanças aplicadas e sem reotimizar.'}</p>
  ${r.novos.length ? `<h3>Novos problemas</h3><ul class="al">${r.novos.slice(0, 20).map(a => `<li class="${a.nivel}">${esc(a.msg)}</li>`).join('')}</ul>` : '<div class="banner green">Nenhum novo bloqueio ou alerta.</div>'}
  <div class="bar" style="margin-top:10px"><button id="s-apl">Aplicar como rascunho da semana</button></div>`;
}

/* ---------- escala padrão e regras próprias da unidade ---------- */
function bannerUnidade(un, pub, E) {
  const pd = un.padrao, nr = Object.keys(un.regras || {}).filter(k => k !== 'pesos').length + Object.keys((un.regras || {}).pesos || {}).length;
  const ehEsta = pd && pub && pd.origem === E.key && pd.versao === pub.versao;
  let h = '';
  if (nr) h += `<div class="banner blue">Esta unidade tem <b>${nr} regra(s) própria(s)</b>, diferentes da rede${un.regrasObs ? ': ' + esc(un.regrasObs) : ''}. Ver em Unidades → Editar.</div>`;
  return h;
}
async function definirPadrao(cod, key, pub) {
  const un = S.unidades[cod]; if (!un || !pub) return;
  const sem = key.split('_')[1];
  const ok = await dialogo({ titulo: 'Definir escala padrão', corpo: `<p>A <b>versão ${pub.versao}</b> da semana de ${C.fmtData(sem)} passa a ser o padrão da unidade ${esc(cod)} — ${esc(un.nome)}.</p><p>Ao gerar as próximas semanas, o sistema parte desse padrão (mesmos dias de folga e horários de cada pessoa) e só muda o que for preciso: férias e ausências, revezamento de domingos, regras legais e cobertura mínima. Quem não está no padrão (admissão nova) é distribuído normalmente.</p>${un.padrao ? `<p class="muted">Substitui o padrão atual (versão ${un.padrao.versao} da semana de ${C.fmtData(un.padrao.semana)}).</p>` : ''}`,
    botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Definir como padrão', cls: 'pri', valor: true }] });
  if (!ok) return;
  const padrao = { ativo: true, origem: key, semana: sem, versao: pub.versao, itens: pub.itens, definidoEm: new Date().toISOString() };
  if (await gravar('unidades', cod, { ...un, padrao }, { acao: 'escala padrão definida', resumo: { antes: un.padrao ? `v${un.padrao.versao} de ${un.padrao.semana}` : 'sem padrão', depois: `v${pub.versao} de ${sem}` } })) toast('Escala padrão definida.');
}
async function alternarPadrao(cod) {
  const un = S.unidades[cod]; if (!un || !un.padrao) return;
  const ativo = un.padrao.ativo === false;
  if (await gravar('unidades', cod, { ...un, padrao: { ...un.padrao, ativo } }, { acao: ativo ? 'escala padrão retomada' : 'escala padrão pausada' })) toast(ativo ? 'A geração volta a seguir o padrão.' : 'Padrão pausado.');
}

/* ---------- simulador: transição com folgas acumuladas ---------- */
const planoTransicao = (n1, mod) => { const p = Array(n1).fill(1); if (mod === 'seguinte') p.push(2 + n1); else for (let i = 0; i < n1; i++) p.push(3); return p; };
function cardTransicao(cod) {
  const T = UI.trans && UI.trans.cod === cod ? UI.trans : null;
  return `<div class="card" style="margin-top:14px"><h3 style="margin-top:0">Cenário de transição: folgas acumuladas</h3>
  <p class="muted">Simula a passagem do 6x1 para o 5x2: na(s) primeira(s) semana(s) cada colaborador tira só <b>1 folga</b>, e as folgas que ficaram faltando são compensadas nas semanas seguintes. O resultado é comparado com o 5x2 normal (2 folgas por semana) nas mesmas semanas, usando as mesmas regras (folga fixa, rodízio de domingos, regras da unidade). <b>Nada é gravado na escala.</b></p>
  <div class="grid">${sel('t-abr', 'Abrangência', [['mes', 'Mês inteiro (do dia 1 ao último dia)'], ['semanas', 'Só as semanas do plano']], T ? T.abr || 'mes' : 'mes')}${campo('t-mes', 'Mês', (T && T.mes) || C.addDays(UI.semana, 3).slice(0, 7), { tipo: 'month' })}${campo('t-ini', 'Primeira semana', (T && T.ini) || UI.semana, { tipo: 'date' })}${sel('t-n1', 'Semanas com 1 folga', [[1, '1 semana'], [2, '2 semanas']], T ? T.n1 : 1)}${sel('t-mod', 'Compensar as folgas acumuladas', [['seguinte', 'Todas na semana seguinte'], ['distribuir', 'Uma a mais por semana nas seguintes']], T ? T.mod : 'seguinte')}</div>
  <p class="muted" id="t-plano"></p>
  ${blocoColabTransicao(cod)}
  <div class="bar" style="margin-top:10px"><button class="pri" id="t-run" ${UI.gerando ? 'disabled' : ''}>Simular transição</button></div>
  ${UI.gerando && UI.gerando.key === 'trans' ? `<div class="prog"><i style="width:${Math.round(UI.gerando.p * 100)}%"></i></div><p class="muted" id="t-txt">${esc(UI.gerando.txt || '')}</p>` : ''}
  ${T && T.res ? resTransicao(T) : ''}</div>`;
}
function ligarTransicao(el, cod) {
  const pl = () => { const { ini, plano: p, mes } = lerPeriodoT(el); $('#t-ini', el).closest('div').style.display = mes ? 'none' : ''; $('#t-mes', el).closest('div').style.display = mes ? '' : 'none';
    $('#t-plano', el).innerHTML = (mes ? `Mês de <b>${esc(nomeMes(mes))}</b>: ${p.length} semanas, de ${C.fmtData(ini).slice(0, 5)} a ${C.fmtData(C.addDays(ini, 7 * p.length - 1)).slice(0, 5)} (a 1ª semana começa na segunda-feira da semana do dia 1). ` : '') + 'Plano por colaborador: ' + p.map((f, i) => `<b>${C.fmtData(C.addDays(ini, 7 * i)).slice(0, 5)}</b>: ${f} folga${f > 1 ? 's' : ''} (${7 - f} dias de trabalho)`).join(' → ') + `. Total: ${p.reduce((a, b) => a + b, 0)} folgas em ${p.length} semanas, igual ao 5x2 normal.`; };
  ['t-ini', 't-n1', 't-mod', 't-abr', 't-mes'].forEach(id => $('#' + id, el).onchange = pl); pl();
  const cfg = cfgTransicao(cod);
  $$('.t-sel', el).forEach(x => x.onchange = () => { cfg.modo[x.dataset.id] = x.value; const n = $('#t-nsel', el); if (n) n.textContent = contaSel(cod); });
  const tt = $('#t-todos', el); if (tt) tt.onclick = () => { cfg.modo = {}; render(); };
  const tn = $('#t-nenhum', el); if (tn) tn.onclick = () => { colabsUnidade(cod).forEach(c => cfg.modo[c.id] = 'normal'); render(); };
  $$('[data-xrm]', el).forEach(b => b.onclick = () => { cfg.extras.splice(+b.dataset.xrm, 1); render(); });
  $$('.t-xpl', el).forEach(x => x.onchange = () => { cfg.extras[+x.dataset.i].plano = x.checked; });
  const cg = $('#t-xcar', el); if (cg) cg.onchange = () => { const c = S.cargos[cg.value]; $$('.t-xf', el).forEach(x => x.checked = !!(c && (c.funcoesPadrao || []).includes(x.value))); }; if (cg) cg.onchange();
  const ad = $('#t-xadd', el); if (ad) ad.onclick = () => {
    const nome = $('#t-xnome', el).value.trim() || `Contratação ${cfg.extras.length + 1}`, funcoes = $$('.t-xf', el).filter(x => x.checked).map(x => x.value);
    if (!funcoes.length) return toast('Marque ao menos uma função.');
    cfg.extras.push({ id: 'sim-' + Date.now().toString(36), nome: nome + ' (simulado)', cargo: cg.value, funcoes, jornadaId: $('#t-xjor', el).value, entradaFixa: $('#t-xent', el).value, folgaFixa: [], domingos: null, situacao: 'ativo', contrato: 'CLT', sexo: '', disponibilidade: { dias: [], ini: '', fim: '' }, simulado: true, plano: $('#t-xpl', el).checked });
    render(); };
  $$('table.mes td.ed', el).forEach(td => { const f = () => editarDiaSim(+td.dataset.w, td.dataset.id, +td.dataset.k); td.onclick = f; td.onkeydown = e => { if (e.key === 'Enter') f(); }; });
  const df = $('#t-desf', el); if (df) df.onclick = desfazerEdicoesSim;
  const pb = $('#t-pub', el); if (pb) pb.onclick = () => publicarSimulacao($('#t-xper', el).value);
  const bx = $('#t-xbx', el); if (bx) bx.onclick = async () => { bx.disabled = true; bx.textContent = 'Gerando arquivo…'; try { await baixarSimulacao($('#t-xper', el).value, $('#t-xfmt', el).value); } finally { bx.disabled = false; bx.textContent = 'Baixar'; } };
  $('#t-run', el).onclick = () => { const P = lerPeriodoT(el); if (P.mes === null) return toast('Escolha o mês.'); simularTransicao(cod, P.ini, +$('#t-n1', el).value, $('#t-mod', el).value, P); };
}
async function simularTransicao(cod, ini, n1, mod, P = {}) {
  const plano = P.plano || planoTransicao(n1, mod), semanas = plano.map((_, i) => C.addDays(ini, 7 * i));
  { const cfg = cfgTransicao(cod), cs = colabsUnidade(cod); UI.trans = { cod, ini, n1, mod, plano, abr: P.mes ? 'mes' : 'semanas', mes: P.mes || null, res: null, nPlano: cs.filter(c => modoT(cfg, c.id) === 'plano').length + cfg.extras.filter(x => x.plano).length, nFora: cs.filter(c => modoT(cfg, c.id) === 'fora').map(c => c.nome), nExtras: cfg.extras.length }; } UI.gerando = { key: 'trans', p: 0, txt: 'Preparando…' }; render();
  const ant = { cen: {}, base: {} }, res = [], total = semanas.length * 2;
  try {
    for (let i = 0; i < semanas.length; i++) for (const [j, modo] of [[0, 'cen'], [1, 'base']]) {
      const cfg = cfgTransicao(cod), noPlano = [...colabsUnidade(cod).filter(c => modoT(cfg, c.id) === 'plano').map(c => c.id), ...cfg.extras.filter(x => x.plano).map(x => x.id)], fora = colabsUnidade(cod).filter(c => modoT(cfg, c.id) === 'fora').map(c => c.id);
      const params = modo === 'cen' ? { folgasPor: Object.fromEntries(noPlano.map(id => [id, plano[i]])), adicionar: JSON.parse(JSON.stringify(cfg.extras)), remover: fora } : {};
      const ctx = contexto(cod, semanas[i], { ...params, anteriores: ant[modo] });
      const g = C.criarGerador(ctx, { semente: 11 + i });
      UI.gerando.txt = `Semana de ${C.fmtData(semanas[i]).slice(0, 5)} — ${modo === 'cen' ? 'cenário (' + plano[i] + ' folga' + (plano[i] > 1 ? 's' : '') + ')' : '5x2 normal'}`;
      const t = $('#t-txt'); if (t) t.textContent = UI.gerando.txt;
      await new Promise(ok => { const loop = () => { const r = g.passo(2500); UI.gerando.p = (i * 2 + j + r.progresso) / total; const b = $('.prog i'); if (b) b.style.width = Math.round(UI.gerando.p * 100) + '%'; if (!r.feito) return setTimeout(loop, 0); ok(); }; setTimeout(loop, 0); });
      const est = g.melhorEstado(), itens = C.itensDeEstado(ctx, est), rel = C.relatorio(ctx, est);
      ant[modo][semanas[i]] = itens;
      const conta = re => rel.alertas.filter(a => a.nivel === 'bloqueio' && re.test(a.msg)).length;
      res[i] = res[i] || { semana: semanas[i], folgas: plano[i] };
      res[i][modo] = { alertas: rel.alertas.filter(a => a.nivel !== 'info'), params, ctx, E: { key: 'sim-' + semanas[i], itens, mod: new Set() }, orig: JSON.parse(JSON.stringify(itens)), resumo: rel.resumo, repouso: conta(/repouso/), teto: conta(/acima do teto/), seguidos: conta(/dias seguidos de trabalho/), domingo: conta(/domingo/i),
        grade: ordemIdx(ctx).map(pi => ({ id: ctx.pessoas[pi].id, nome: ctx.pessoas[pi].nome, dias: est[pi].map(x => x.t), turnos: est[pi].map(x => x.t === 'T' ? { e: x.e, s: C.fimTurno(x, ctx.pessoas[pi].jor) } : null) })) };
    }
    UI.trans.res = res;
  } catch (e) { console.error(e); toast('Não foi possível concluir a simulação.'); }
  UI.gerando = null; render();
}
function resTransicao(T) {
  const R = T.res, n = x => num(x, 1), soma = (m, f) => R.reduce((a, r) => a + f(r[m]), 0);
  const cel = (a, b, menor = true) => { const d = a - b, cor = d === 0 ? '' : (menor ? d < 0 : d > 0) ? 'var(--green)' : 'var(--red)'; return `<td class="n"><b style="color:${cor || 'inherit'}">${n(a)}</b> <small class="muted">/ ${n(b)}</small></td>`; };
  const leg = r => `${r.repouso ? r.repouso + ' repouso mínimo; ' : ''}${r.teto ? r.teto + ' teto semanal; ' : ''}${r.seguidos ? r.seguidos + ' dias seguidos; ' : ''}${r.domingo ? r.domingo + ' domingo' : ''}` || '—';
  const grade = r => `<div class="scroll"><table class="esc dg"><thead><tr><th>Colaborador</th>${C.SEMANA.map(d => `<th>${d}</th>`).join('')}</tr></thead><tbody>${r.grade.map(p => `<tr><td>${esc(p.nome)}</td>${p.dias.map(t => `<td class="n ${t}">${t === 'F' ? 'Folga' : t === 'A' ? 'Aus.' : '•'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  return `<h3>Resultado — cenário <small class="muted">/ 5x2 normal com a equipe atual</small></h3>
  <p class="muted">${T.nPlano} colaborador(es) no plano de folgas acumuladas${T.nExtras ? ` · ${T.nExtras} colaborador(es) simulado(s) incluído(s)` : ''}${T.nFora && T.nFora.length ? ` · excluído(s) do cenário: ${esc(T.nFora.join(', '))}` : ''}. Os demais seguem 2 folgas por semana.</p>
  <div class="scroll"><table><thead><tr><th>Semana</th><th class="n">Folgas por pessoa</th><th class="n">Mínimos descobertos (h)</th><th class="n">Abaixo da necessidade (h)</th><th class="n">Horas trabalhadas</th><th class="n">Bloqueios</th><th>Bloqueios legais do cenário</th></tr></thead><tbody>
  ${R.map(r => `<tr><td>${C.fmtData(r.semana).slice(0, 5)}</td><td class="n"><b>${r.folgas}</b> <small class="muted">/ 2</small></td>${cel(r.cen.resumo.faltaIndH, r.base.resumo.faltaIndH)}${cel(r.cen.resumo.faltaDesH, r.base.resumo.faltaDesH)}${cel(r.cen.resumo.horasPlanejadas, r.base.resumo.horasPlanejadas, false)}${cel(r.cen.resumo.bloqueios, r.base.resumo.bloqueios)}<td><small>${esc(leg(r.cen))}</small></td></tr>`).join('')}
  <tr class="fol"><td><b>Total</b></td><td class="n">${T.plano.reduce((a, b) => a + b, 0)} <small class="muted">/ ${2 * T.plano.length}</small></td>${cel(soma('cen', x => x.resumo.faltaIndH), soma('base', x => x.resumo.faltaIndH))}${cel(soma('cen', x => x.resumo.faltaDesH), soma('base', x => x.resumo.faltaDesH))}${cel(soma('cen', x => x.resumo.horasPlanejadas), soma('base', x => x.resumo.horasPlanejadas), false)}${cel(soma('cen', x => x.resumo.bloqueios), soma('base', x => x.resumo.bloqueios))}<td></td></tr></tbody></table></div>
  <p class="muted">Número em negrito = cenário; número menor ao lado = 5x2 normal. Verde = melhor que o 5x2 normal; vermelho = pior.</p>
  <div class="bar" style="margin:10px 0;gap:6px;flex-wrap:wrap;align-items:flex-end"><b>Baixar a simulação:</b>${sel('t-xper', 'Período', [...(T.mes ? [['cal', `Mês de ${nomeMes(T.mes)} (01 a ${new Date(Date.UTC(+T.mes.slice(0, 4), +T.mes.slice(5, 7), 0)).getUTCDate()})`]] : []), ['mes', `Período simulado inteiro (${R.length} semanas)`], ...R.map((r, i) => [String(i), `Semana ${i + 1} — ${C.fmtData(r.semana).slice(0, 5)} a ${C.fmtData(C.addDays(r.semana, 6)).slice(0, 5)}`])], T.mes ? 'cal' : 'mes')}${sel('t-xfmt', 'Formato', [['pdf', 'PDF'], ['xlsx', 'Excel']], 'pdf')}<button type="button" class="pri" id="t-xbx">Baixar</button><button type="button" class="danger" id="t-pub">Publicar como escala oficial</button></div>
  <h3>Visão mensal do cenário${T.editado ? ' <span class="chip">com edições manuais</span>' : ''}</h3>${mensalTransicao(R)}
  <details><summary>Alertas do cenário (${R.reduce((a, r) => a + (r.cen.alertas || []).length, 0)})</summary>${R.map(r => (r.cen.alertas || []).length ? `<h4 style="margin:8px 0 4px">Semana de ${C.fmtData(r.semana).slice(0, 5)}</h4><ul class="al">${r.cen.alertas.slice(0, 40).map(a => `<li class="${a.nivel}">${esc(a.msg)}</li>`).join('')}</ul>` : '').join('')}</details>
  ${R.map(r => `<details><summary>Ver escala simulada — semana de ${C.fmtData(r.semana).slice(0, 5)} (${r.folgas} folga${r.folgas > 1 ? 's' : ''})</summary>${grade(r.cen)}</details>`).join('')}
  <div class="banner" style="margin-top:10px"><b>Atenção jurídica:</b> na semana com 1 folga, cada pessoa trabalha 6 dias da jornada cadastrada (ex.: 6 × 8h24 = 50h24), acima do teto semanal configurado e do limite de 44 h semanais da Constituição (art. 7º, XIII), além da regra configurada de 2 repousos por semana. Compensar depois depende de mecanismo previsto em lei ou em norma coletiva (banco de horas/compensação). Use este cenário só para avaliar o impacto e valide com o jurídico ou o sindicato antes de adotar.</div>`;
}

function mensalTransicao(R) {
  const nomes = new Map(); R.forEach(r => r.cen.grade.forEach(p => { if (!nomes.has(p.id)) nomes.set(p.id, p.nome); }));
  const dias = R.flatMap((r, w) => C.SEMANA.map((d, k) => ({ w, k, data: C.addDays(r.semana, k) })));
  const cel = (id, w, k) => { const p = R[w].cen.grade.find(x => x.id === id); if (!p) return '<td class="n">—</td>'; const t = p.dias[k], tu = p.turnos && p.turnos[k];
    const sep = k === 0 && w > 0 ? ' style="border-left:2px solid var(--ink)"' : '', c0 = R[w].cen, mud = c0.orig && JSON.stringify((c0.E.itens[id] || [])[k] || null) !== JSON.stringify((c0.orig[id] || [])[k] || null);
    const at = ` data-w="${w}" data-id="${esc(id)}" data-k="${k}" tabindex="0" title="Clique para editar"`, mk = mud ? ' <span class="man" title="Editado na simulação">✎</span>' : '';
    return t === 'T' ? `<td class="c T ${C.faixaEntrada(tu.e)} ed"${sep}${at}><b>${C.hhmm(tu.e)}</b>${mk}<br><small>${C.hhmm(tu.s)}</small></td>` : t === 'F' ? `<td class="c F ed"${sep}${at}><b>F</b>${mk}</td>` : `<td class="c A"${sep}><small>Aus.</small></td>`; };
  const folgasP = id => R.reduce((a, r) => { const p = r.cen.grade.find(x => x.id === id); return a + (p ? p.dias.filter(t => t === 'F').length : 0); }, 0);
  const T = UI.trans;
  return `<p class="muted" style="margin:0 0 6px">Clique em qualquer dia para editar: trabalha ou folga, entrada, saída e intervalo. Os indicadores e alertas da simulação são recalculados a cada mudança. ${T && T.editado ? '<button type="button" class="sm" id="t-desf">Desfazer edições da simulação</button>' : ''}</p>
  <div class="scroll"><table class="esc mes"><thead><tr><th>Colaborador</th>${dias.map(d => `<th${d.k === 0 && d.w > 0 ? ' style="border-left:2px solid var(--ink)"' : ''} class="${d.k === 6 ? 'dom' : ''}">${C.SEMANA[d.k].slice(0, 3)}<br>${C.fmtData(d.data).slice(0, 5)}</th>`).join('')}<th class="n">Folgas</th></tr>
    <tr><th></th>${R.map((r, w) => `<th colspan="7" style="text-align:center${w > 0 ? ';border-left:2px solid var(--ink)' : ''}">Semana ${w + 1}: ${r.folgas} folga${r.folgas > 1 ? 's' : ''}</th>`).join('')}<th></th></tr></thead><tbody>
    ${[...nomes].map(([id, nome]) => `<tr><td class="nm"><b>${esc(nome)}</b></td>${dias.map(d => cel(id, d.w, d.k)).join('')}<td class="n"><b>${folgasP(id)}</b></td></tr>`).join('')}
    <tr class="fol"><td><b>Folgas no dia</b></td>${dias.map(d => `<td class="n"${d.k === 0 && d.w > 0 ? ' style="border-left:2px solid var(--ink)"' : ''}>${R[d.w].cen.grade.filter(p => p.dias[d.k] === 'F').length}</td>`).join('')}<td></td></tr></tbody></table></div>
    <div class="legend" style="margin-top:6px"><span><i class="lg tm"></i>manhã (até 08:00)</span><span><i class="lg ti"></i>intermediário (08:01–12:00)</span><span><i class="lg tt"></i>tarde (a partir de 12:01)</span><span><i class="lg fg"></i>F = folga</span><span><i class="lg au"></i>ausência</span></div>`;
}

/* seleção de colaboradores e contratações simuladas do cenário de transição (só na memória da tela) */
const colabsUnidade = cod => { const un = S.unidades[cod] || {}, o = new Map((un.ordemEscala || []).map((id, i) => [id, i])); return lista('colaboradores').filter(c => c.unidade === cod && c.situacao !== 'inativo').sort((a, b) => (o.has(a.id) ? o.get(a.id) : 999) - (o.has(b.id) ? o.get(b.id) : 999) || a.nome.localeCompare(b.nome)); };
const modoT = (cfg, id) => cfg.modo[id] || 'plano';
const contaSel = cod => { const cfg = cfgTransicao(cod), cs = colabsUnidade(cod), n = m => cs.filter(c => modoT(cfg, c.id) === m).length; return `${n('plano')} no plano · ${n('normal')} no 5x2 normal · ${n('fora')} excluído(s)`; };
function blocoColabTransicao(cod) {
  const cfg = cfgTransicao(cod), cols = colabsUnidade(cod);
  return `<details ${cols.some(c => modoT(cfg, c.id) !== 'plano') ? 'open' : ''}><summary><b>Colaboradores na simulação</b> — <span id="t-nsel">${contaSel(cod)}</span></summary>
  <p class="muted" style="margin:4px 0"><b>Segue o plano</b>: folgas acumuladas. <b>5x2 normal</b>: 2 folgas por semana (sem transição, as duas opções são iguais). <b>Excluído</b>: fica fora da escala (como se não estivesse na equipe — ex.: desligamento ou afastamento). A comparação com o 5x2 normal usa sempre a equipe atual completa.</p>
  <div class="scroll"><table class="tsel"><tbody>${cols.map(c => `<tr><td>${esc(c.nome)} <small class="muted">${esc((S.cargos[c.cargo] || {}).nome || '')}</small></td><td><select class="t-sel" data-id="${esc(c.id)}">${[['plano', 'Segue o plano'], ['normal', '5x2 normal'], ['fora', 'Excluído da simulação']].map(([v, t]) => `<option value="${v}" ${modoT(cfg, c.id) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>
  <div class="bar" style="margin-top:4px"><button type="button" class="sm" id="t-todos">Todos no plano</button><button type="button" class="sm" id="t-nenhum">Todos no 5x2 normal</button></div></details>
  <details ${cfg.extras.length ? 'open' : ''}><summary><b>Adicionar colaborador simulado</b>${cfg.extras.length ? ` — ${cfg.extras.length} adicionado(s)` : ''}</summary>
  <p class="muted" style="margin:4px 0">Para testar uma contratação ou um reforço. Existe só nesta simulação: não vai para o cadastro nem para a escala.</p>
  ${cfg.extras.length ? `<ul class="al">${cfg.extras.map((x, i) => `<li class="info">${esc(x.nome)} · ${esc((S.cargos[x.cargo] || {}).nome || x.cargo)} · ${x.funcoes.map(f => esc(nomeFuncao(f))).join(', ')}${x.entradaFixa ? ' · entrada ' + esc(x.entradaFixa) : ''} <label class="chk" style="display:inline-flex"><input type="checkbox" class="t-xpl" data-i="${i}" ${x.plano ? 'checked' : ''}>segue o plano</label> <button type="button" class="sm" data-xrm="${i}">remover</button></li>`).join('')}</ul>` : ''}
  <div class="grid">${campo('t-xnome', 'Nome (opcional)', '')}${sel('t-xcar', 'Cargo', lista('cargos').sort((a, b) => a.nome.localeCompare(b.nome)).map(c => [c.id, c.nome]), 'balconista')}${sel('t-xjor', 'Jornada', Object.values(S.jornadas).map(j => [j.id, j.nome]), Object.keys(S.jornadas).includes('j42') ? 'j42' : Object.keys(S.jornadas)[0])}${campo('t-xent', 'Entrada fixa (opcional)', '', { tipo: 'time' })}</div>
  <div class="grid">${funcoesL().map(f => `<label class="chk"><input type="checkbox" class="t-xf" value="${esc(f.id)}">${esc(f.nome)}</label>`).join('')}</div>
  <div class="bar" style="margin-top:4px"><label class="chk"><input type="checkbox" id="t-xpl">Segue o plano de folgas acumuladas</label><button type="button" class="sm" id="t-xadd">+ Adicionar à simulação</button></div></details>`;
}

/* edição manual dos dias na simulação de transição: recalcula as semanas em sequência (o histórico de uma semana afeta a seguinte) */
function recalcTransicao(T) {
  const ant = {};
  T.res.forEach(r => {
    const c = r.cen, ctx = contexto(T.cod, r.semana, { ...c.params, anteriores: ant }), est = C.estadoDeEscala(ctx, c.E.itens), rel = C.relatorio(ctx, est);
    const conta = re => rel.alertas.filter(a => a.nivel === 'bloqueio' && re.test(a.msg)).length;
    Object.assign(c, { ctx, resumo: rel.resumo, repouso: conta(/repouso/), teto: conta(/acima do teto/), seguidos: conta(/dias seguidos de trabalho/), domingo: conta(/domingo/i),
      alertas: rel.alertas.filter(a => a.nivel !== 'info'), grade: ordemIdx(ctx).map(pi => ({ id: ctx.pessoas[pi].id, nome: ctx.pessoas[pi].nome, dias: est[pi].map(x => x.t), turnos: est[pi].map(x => x.t === 'T' ? { e: x.e, s: C.fimTurno(x, ctx.pessoas[pi].jor) } : null) })) });
    ant[r.semana] = c.E.itens;
  });
  T.editado = T.res.some(r => JSON.stringify(r.cen.E.itens) !== JSON.stringify(r.cen.orig));
}
async function editarDiaSim(w, id, k) {
  const T = UI.trans; if (!T || !T.res || !T.res[w]) return;
  const c = T.res[w].cen, pi = c.ctx.pessoas.findIndex(p => p.id === id); if (pi < 0) return;
  if (!c.E.itens[id]) c.E.itens[id] = C.estadoDeEscala(c.ctx, c.E.itens)[pi].map(x => x.t === 'T' ? C.copiaTurno(x) : { t: x.t, ...(x.motivo ? { motivo: x.motivo } : {}) });
  await editarCelula(c.E, c.ctx, pi, k);
  recalcTransicao(T); render();
}
function desfazerEdicoesSim() { const T = UI.trans; if (!T || !T.res) return; T.res.forEach(r => { r.cen.E.itens = JSON.parse(JSON.stringify(r.cen.orig)); }); recalcTransicao(T); render(); }

/* exportação da simulação de transição: mesmo formato da escala do mês, marcado como SIMULAÇÃO */
function dadosSimulacao(T, sel) {
  const ws = sel === 'mes' || sel === 'cal' ? T.res.map((r, i) => i) : [+sel], un = S.unidades[T.cod], noMes = d => sel !== 'cal' || d.startsWith(T.mes);
  const ini = sel === 'cal' ? T.mes + '-01' : T.res[ws[0]].semana, fim = sel === 'cal' ? T.mes + '-' + String(new Date(Date.UTC(+T.mes.slice(0, 4), +T.mes.slice(5, 7), 0)).getUTCDate()).padStart(2, '0') : C.addDays(T.res[ws[ws.length - 1]].semana, 6);
  const dias = [], pessoas = new Map(), semanas = [], feriados = {};
  for (const w of ws) {
    const r = T.res[w], c = r.cen, ctx = c.ctx, est = C.estadoDeEscala(ctx, c.E.itens), ds = [0, 1, 2, 3, 4, 5, 6].map(k => C.addDays(r.semana, k));
    ds.filter(noMes).forEach(d => dias.push({ data: d, dow: C.dow(d) })); ctx.dias.forEach(d => { if (d.feriado) feriados[d.data] = d.feriado.nome; });
    if (!ds.some(noMes)) continue;
    semanas.push({ semana: r.semana, dias: ds.filter(noMes), sit: `${r.folgas} folga${r.folgas > 1 ? 's' : ''} por pessoa no plano`, ok: true, rasc: false });
    ordemIdx(ctx).forEach(pi => {
      const p = ctx.pessoas[pi];
      if (!pessoas.has(p.id)) pessoas.set(p.id, { id: p.id, nome: p.nome, cargo: nomeCargo((S.colaboradores[p.id] || {}).cargo || (T.res[w].cen.params.adicionar || []).find(x => x.id === p.id)?.cargo), cel: {} });
      est[pi].forEach((x, k) => { pessoas.get(p.id).cel[ds[k]] = x.t === 'T' ? { t: 'T', e: x.e, s: C.fimTurno(x, p.jor), i: x.i == null || !C.ivDur(x, p.jor) ? null : x.i, iF: x.i == null ? null : x.i + C.ivDur(x, p.jor), min: C.minTrab(x, p.jor) } : x.t === 'A' ? { t: 'A', motivo: x.motivo || 'Ausente' } : { t: 'F' }; });
    });
  }
  const lista = [...pessoas.values()];
  for (const p of lista) { const cs = dias.map(d => [d, p.cel[d.data]]).filter(([, c]) => c);
    p.tot = { trab: cs.filter(([, c]) => c.t === 'T').length, folgas: cs.filter(([, c]) => c.t === 'F').length, aus: cs.filter(([, c]) => c.t === 'A').length, dom: cs.filter(([d, c]) => c.t === 'T' && d.dow === 0).length, fer: cs.filter(([d, c]) => c.t === 'T' && feriados[d.data]).length, min: cs.reduce((s, [, c]) => s + (c.t === 'T' ? c.min : 0), 0) }; }
  const plano = ws.map(w => T.res[w].folgas).join(', ');
  return { cod: T.cod, un, mes: sel === 'cal' ? T.mes : '', titulo: sel === 'cal' ? `${nomeMes(T.mes)} (${C.fmtData(ini)} a ${C.fmtData(fim)})` : `${C.fmtData(ini)} a ${C.fmtData(fim)}`, dias, semanas, pessoas: lista, feriados, modo: 'sim',
    nota: `Plano de folgas acumuladas: ${plano} folga(s) por semana${T.editado ? '; com edições manuais' : ''}. Depende de validação jurídica antes de adotar.` };
}
async function baixarSimulacao(sel, fmt) {
  const T = UI.trans; if (!T || !T.res) return;
  try {
    const D = dadosSimulacao(T, sel);
    let buf; try { buf = fmt === 'pdf' ? await gerarPdf([D]) : await gerarExcel([D]); } catch (e) { if (e && e.message === 'lib') { toast('Não foi possível carregar o gerador de arquivos. Verifique a conexão e tente de novo.'); return; } throw e; }
    const per = sel === 'cal' ? `mes-${T.mes}` : sel === 'mes' ? `${T.res.length}-semanas` : `semana-${+sel + 1}`;
    const nome = sel === 'cal' ? `simulacao_${T.cod}_${per}.${fmt}` : `simulacao_${T.cod}_${T.res[sel === 'mes' ? 0 : +sel].semana}_${per}.${fmt}`;
    const ok = await salvarArquivo(nome, new Blob([buf]));
    if (ok && S.db) { try { await S.db.collection('historico').add({ quando: new Date().toISOString(), uid: S.uid || '', entidade: 'simulação', registro: T.cod, acao: `exportação da simulação de transição (${fmt.toUpperCase()})`, antes: '', depois: `${sel === 'cal' ? 'mês ' + T.mes : sel === 'mes' ? 'período inteiro' : 'semana ' + (+sel + 1)} · plano ${T.plano.join('/')}`, justificativa: '' }); } catch (e) { } }
  } catch (e) { console.error(e); toast('Não foi possível gerar o arquivo.'); }
}

// período da simulação: mês inteiro (semanas que cobrem do dia 1 ao último dia; após o plano, 2 folgas por semana) ou só as semanas do plano
function lerPeriodoT(el) {
  const base = planoTransicao(+$('#t-n1', el).value, $('#t-mod', el).value);
  if ($('#t-abr', el).value !== 'mes') return { ini: C.monday($('#t-ini', el).value || UI.semana), plano: base, mes: '' };
  const mes = $('#t-mes', el).value; if (!/^\d{4}-\d{2}$/.test(mes)) return { ini: UI.semana, plano: base, mes: null };
  const ini = C.monday(mes + '-01'), ult = mes + '-' + String(new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0)).getUTCDate()).padStart(2, '0');
  let n = 0; while (C.addDays(ini, 7 * n) <= ult) n++;
  const plano = base.slice(0, Math.max(n, base.length)); while (plano.length < n) plano.push(2);
  return { ini, plano, mes };
}

/* publicar a simulação: cada semana escolhida vira uma nova versão publicada da escala oficial */
async function publicarSimulacao(sel) {
  const T = UI.trans; if (!T || !T.res) return;
  const cfg = cfgTransicao(T.cod), fora = colabsUnidade(T.cod).filter(c => modoT(cfg, c.id) === 'fora');
  if (fora.length) { await dialogo({ titulo: 'Não é possível publicar', corpo: `<p>Há colaborador(es) <b>excluído(s) da simulação</b>: ${esc(fora.map(c => c.nome).join(', '))}.</p><p>Na escala oficial todos os colaboradores ativos precisam ter escala. Volte essas pessoas para “Segue o plano” ou “5x2 normal” e simule de novo — ou, se a pessoa vai estar afastada, registre a ausência em Ocorrências antes de simular.</p>`, botoes: [{ texto: 'Entendi', valor: true }] }); return; }
  const semAtual = C.monday(hoje()), pre = i => sel === 'mes' || sel === 'cal' ? T.res[i].semana >= semAtual : String(i) === sel;
  const extras = (T.res[0].cen.params.adicionar || []);
  const linhas = T.res.map((r, i) => { const doc = docEscala(T.cod + '_' + r.semana), pub = doc.publicada;
    return `<label class="chk" style="display:flex;margin:4px 0"><input type="checkbox" class="pv-w" value="${i}" ${pre(i) ? 'checked' : ''}><span>Semana ${i + 1} — ${C.fmtData(r.semana).slice(0, 5)} a ${C.fmtData(C.addDays(r.semana, 6)).slice(0, 5)} · ${r.folgas} folga(s) no plano · ${r.cen.resumo.bloqueios} bloqueio(s)${pub ? ` · <b>substitui a versão ${pub.versao} publicada</b>` : ' · sem escala publicada'}${doc.rascunho ? ' · o rascunho salvo será descartado' : ''}${r.semana < semAtual ? ' · <span class="chip bad">semana já iniciada</span>' : ''}</span></label>`; }).join('');
  const ok = await dialogo({ titulo: 'Publicar simulação como escala oficial', largura: 'min(720px,96vw)',
    corpo: `<p>Cada semana marcada vira uma <b>nova versão publicada</b> da escala da unidade ${esc(T.cod)}. As versões anteriores ficam guardadas em “Versões publicadas” e podem ser restauradas.</p>${linhas}
    ${extras.length ? `<div class="banner">Os colaboradores simulados (${esc(extras.map(x => x.nome).join(', '))}) <b>não</b> entram na escala oficial — eles não existem no cadastro. Os dias que eles cobriam ficarão descobertos.</div>` : ''}
    ${T.editado ? '<p class="muted">As edições manuais feitas na simulação serão publicadas.</p>' : ''}
    <div class="banner red"><b>Atenção:</b> as semanas com folgas acumuladas têm bloqueios legais (repouso mínimo e teto semanal). Publique só depois da validação com o jurídico ou o sindicato.</div>`,
    botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Publicar', cls: 'danger', acao: d => { const ws = $$('.pv-w', d).filter(x => x.checked).map(x => +x.value); if (!ws.length) { toast('Marque ao menos uma semana.'); return false; } UI.pubSel = ws; return true; } }] });
  if (!ok) return;
  const ws = UI.pubSel || [];
  const jus = await pedirJustificativa('Publicar simulação', `Serão publicadas ${ws.length} semana(s) a partir da simulação de transição (plano ${T.plano.join(', ')}). Informe o motivo.`, true); if (jus === null) return;
  let feitas = 0;
  for (const i of ws) {
    const r = T.res[i], key = T.cod + '_' + r.semana, doc = docEscala(key), agora = new Date().toISOString();
    const itens = Object.fromEntries(Object.entries(r.cen.E.itens).filter(([id]) => !id.startsWith('sim-')));
    const ctx = contexto(T.cod, r.semana), rel = C.relatorio(ctx, C.estadoDeEscala(ctx, itens)), nova = (doc.versoes || 0) + 1;
    const versao = { versao: nova, itens, resumo: rel.resumo, status: rel.resumo.bloqueios ? 'publicada com pendências' : 'publicada', em: agora, por: S.uid || '', justificativa: jus, origem: `simulação de transição (${r.folgas} folga(s) no plano)${T.editado ? ' com edições manuais' : ''}` };
    try { await S.db.doc(`escalas/${key}/versoes/v${nova}`).set(versao); } catch (e) { toast(`Não foi possível gravar a semana de ${C.fmtData(r.semana)}. As semanas seguintes não foram publicadas.`); break; }
    const okw = await gravar('escalas', key, { ...doc, unidade: T.cod, semana: r.semana, publicada: versao, rascunho: null, versoes: nova }, { acao: `escala publicada — versão ${nova} (a partir da simulação)${versao.status !== 'publicada' ? ' (com pendências)' : ''}`, justificativa: jus,
      resumo: { antes: doc.publicada ? `versão ${doc.publicada.versao} publicada` : 'sem escala', depois: `simulação de transição: ${r.folgas} folga(s) por pessoa no plano` } });
    if (!okw) break; feitas++;
  }
  if (UI.esc && ws.some(i => UI.esc.key === T.cod + '_' + T.res[i].semana)) UI.esc = null;
  toast(feitas ? `${feitas} semana(s) publicada(s) a partir da simulação.` : 'Nada foi publicado.'); render();
}
