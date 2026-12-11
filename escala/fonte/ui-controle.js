/* ===== CONTROLE: calendário, ocorrências, relatórios, histórico ===== */
const TIPOS_OC = [['ferias', 'Férias'], ['atestado', 'Atestado médico'], ['licenca', 'Licença'], ['falta_just', 'Falta justificada'], ['falta_injust', 'Falta injustificada'], ['folga_comp', 'Folga compensatória']];
const nomeOc = t => (TIPOS_OC.find(x => x[0] === t) || [, t === 'transferencia' ? 'Transferência' : t])[1];
const TIPOS_FER = [['nacional', 'Nacional'], ['estadual', 'Estadual'], ['municipal', 'Municipal'], ['unidade', 'Só uma unidade'], ['comercial', 'Data comercial (não é feriado)']];

/* ---------------- CALENDÁRIO ---------------- */
function vCalendario(el) {
  const cod = unAtual(), un = S.unidades[cod];
  UI.mes = UI.mes || UI.semana.slice(0, 7);
  const [y, m] = UI.mes.split('-').map(Number), ini = `${UI.mes}-01`, nDias = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const fer = feriadosL(), colsUn = lista('colaboradores').filter(c => c.unidade === cod).map(c => c.id);
  const ocs = lista('ocorrencias').filter(o => colsUn.includes(o.colaborador) && o.ativo !== false && o.tipo !== 'transferencia');
  const offset = (C.dow(ini) + 6) % 7, cells = [];
  for (let i = 0; i < offset; i++) cells.push('<td></td>');
  for (let dd = 1; dd <= nDias; dd++) {
    const d = `${UI.mes}-${String(dd).padStart(2, '0')}`, f = C.feriadoEm(d, un, fer), com = fer.filter(x => x.data === d && x.tipo === 'comercial');
    const oc = ocs.filter(o => d >= o.inicio && d <= (o.fim || o.inicio));
    cells.push(`<td class="${f ? 'fer' : ''} ${d === hoje() ? 'hj' : ''}"><b>${dd}</b> ${f ? `<br><small style="color:var(--red)">${esc(f.nome)}</small>` : ''}${com.map(c => `<br><small>${esc(c.nome)}</small>`).join('')}${oc.map(o => `<br><span class="chip demo">${esc(((S.colaboradores[o.colaborador] || {}).nome || '').split(' (')[0])}: ${esc(nomeOc(o.tipo))}</span>`).join('')}</td>`);
  }
  while (cells.length % 7) cells.push('<td></td>');
  const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push('<tr>' + cells.slice(i, i + 7).join('') + '</tr>');
  const anoF = UI.anoF || String(y);
  const fl = fer.filter(f => f.data.startsWith(anoF)).sort((a, b) => a.data.localeCompare(b.data));
  /* ADAPTADO: calendário + lista do mês lado a lado; tabela do ano recolhida; avisos numa nota */
  const doMes = fer.filter(f => f.data.startsWith(UI.mes) && f.ativo !== false && (f.tipo === 'comercial' || C.feriadoEm(f.data, un, [f]))).sort((a, b) => a.data.localeCompare(b.data));
  const ocMes = ocs.filter(o => o.inicio <= `${UI.mes}-31` && (o.fim || o.inicio) >= ini);
  el.innerHTML = `<div class="pg-h"><div><h1>Calendário e feriados</h1><div class="sub">${esc(cod + ' · ' + un.nome)}${un.municipio ? ' · ' + esc(un.municipio) + '/' + esc(un.uf || '') : ' · município não informado'}</div></div>
    <div class="acoes"><span class="semana-ctl"><button id="ma" aria-label="Mês anterior">‹</button><input type="month" id="f-mes" value="${UI.mes}" aria-label="Mês"><button id="mp" aria-label="Próximo mês">›</button></span><button class="pri" id="nfer">+ Feriado ou data</button></div></div>
  <div class="cal-dup"><div class="scroll"><table class="cal"><thead><tr>${C.SEMANA.map(d => `<th>${d.slice(0, 3)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>
  <div class="card tabela"><div class="card-h"><h3>Neste mês</h3></div><div class="cal-lista">
    ${doMes.map(f => `<div class="clicavel" data-f="${esc(f.id)}"><b>${C.fmtData(f.data).slice(0, 5)}</b> <span>${esc(f.nome)}</span> <span class="chip sm ${f.tipo === 'comercial' ? '' : 'bad'}">${esc((TIPOS_FER.find(t => t[0] === f.tipo) || [, f.tipo])[1])}</span></div>`).join('')}
    ${ocMes.map(o => `<div><b>${C.fmtData(o.inicio).slice(0, 5)}${o.fim && o.fim !== o.inicio ? '–' + C.fmtData(o.fim).slice(0, 5) : ''}</b> <span>${esc(((S.colaboradores[o.colaborador] || {}).nome || '').split(' (')[0])}</span> <span class="chip demo sm">${esc(nomeOc(o.tipo))}</span></div>`).join('')}
    ${!doMes.length && !ocMes.length ? '<p class="muted" style="margin:0">Nenhum feriado, data comercial ou ocorrência.</p>' : ''}</div></div></div>
  <p class="nota" style="margin-top:8px">${!un.municipio ? '<b>Sem município cadastrado nesta loja:</b> feriados municipais não são aplicados (informe em Unidades). ' : ''}Feriados estaduais e municipais não vêm preenchidos; Sexta-feira da Paixão e outros religiosos dependem de lei municipal.</p>
  <details class="secao"><summary>Todos os feriados e datas de <select id="f-ano" onclick="event.stopPropagation()">${[...new Set(fer.map(f => f.data.slice(0, 4)).concat([String(y)]))].sort().map(a => `<option ${a === anoF ? 'selected' : ''}>${a}</option>`).join('')}</select> <span class="muted">(${fl.length})</span></summary>
  <div class="scroll"><table class="lista"><thead><tr><th>Data</th><th>Nome</th><th>Tipo</th><th>Abrangência</th><th>Fonte</th></tr></thead><tbody>
  ${fl.map(f => `<tr class="clicavel ${f.ativo === false ? 'inativo' : ''}" data-f="${esc(f.id)}"><td>${C.fmtData(f.data)} (${C.DOW[C.dow(f.data)]})</td><td>${esc(f.nome)}</td><td>${esc((TIPOS_FER.find(t => t[0] === f.tipo) || [, f.tipo])[1])}</td><td>${esc(f.tipo === 'estadual' ? f.uf : f.tipo === 'municipal' ? f.municipio : f.tipo === 'unidade' ? 'Unidade ' + f.unidade : 'Todas')}</td><td><small class="muted">${esc(f.fonte || '')}</small></td></tr>`).join('')}</tbody></table></div></details>`;
  const setM = v => { UI.mes = v; render(); };
  $('#f-mes', el).onchange = e => e.target.value && setM(e.target.value);
  $('#ma', el).onclick = () => setM(C.addDays(ini, -1).slice(0, 7)); $('#mp', el).onclick = () => setM(C.addDays(ini, nDias).slice(0, 7));
  $('#f-ano', el).onchange = e => { UI.anoF = e.target.value; render(); };
  $('#nfer', el).onclick = () => formFeriado(null); $$('[data-f]', el).forEach(b => b.onclick = () => formFeriado(S.feriados[b.dataset.f]));
}
async function formFeriado(f) {
  const novo = !f; f = f || { data: '', nome: '', tipo: 'municipal', uf: 'RJ', municipio: '', unidade: '', ativo: true, fonte: '' };
  await dialogo({ titulo: novo ? 'Novo feriado ou data' : f.nome, corpo: `<div class="grid">${campo('h-d', 'Data', f.data, { tipo: 'date' })}${campo('h-n', 'Nome', f.nome, { cls: 'w2' })}${sel('h-t', 'Tipo', TIPOS_FER, f.tipo)}${campo('h-uf', 'UF (estadual)', f.uf || '')}${campo('h-m', 'Município (municipal)', f.municipio || '')}${sel('h-u', 'Unidade (se só uma)', unidadesOrd().map(u => [u.cod, u.cod + ' — ' + u.nome]), f.unidade, { vazio: '—' })}${campo('h-fo', 'Fonte (lei, decreto)', f.fonte || '', { cls: 'w2' })}<div><label class="chk" style="margin-top:26px"><input type="checkbox" id="h-a" ${f.ativo !== false ? 'checked' : ''}>Ativo</label></div></div>`,
    botoes: [{ texto: 'Cancelar' }, { texto: 'Salvar', cls: 'pri', acao: async d => { const dt = val(d, 'h-d'), n = val(d, 'h-n'); if (!dt || !n) { toast('Informe data e nome.'); return false; }
      const t = val(d, 'h-t'); if (t === 'municipal' && !val(d, 'h-m')) { toast('Informe o município.'); return false; }
      const id = f.id || (t + '-' + dt + '-' + slug(n).slice(0, 20));
      return await gravar('feriados', id, { ...f, data: dt, nome: n, tipo: t, uf: val(d, 'h-uf').toUpperCase(), municipio: val(d, 'h-m'), unidade: val(d, 'h-u'), fonte: val(d, 'h-fo'), ativo: val(d, 'h-a') }, { acao: novo ? 'inclusão' : 'alteração' }); } }] });
}

/* ---------------- OCORRÊNCIAS ---------------- */
function vOcorrencias(el) {
  /* ADAPTADO: filtros (quando, tipo, nome) e tabela compacta; aviso de saúde vira nota curta */
  const cod = UI.un === 'rede' ? 'rede' : unAtual(), f = UI.foc || (UI.foc = { qd: 'vigentes', tipo: '', q: '' }), hj = hoje();
  const cs = lista('colaboradores'), idsUn = cs.filter(c => cod === 'rede' || c.unidade === cod).map(c => c.id);
  const quando = o => { const fim = o.fim || o.inicio; return fim < hj ? 'passadas' : o.inicio > hj ? 'futuras' : 'atuais'; };
  const todas = lista('ocorrencias').filter(o => idsUn.includes(o.colaborador));
  const os = todas.filter(o => (f.qd === 'todas' || (f.qd === 'vigentes' ? quando(o) !== 'passadas' : quando(o) === f.qd)) && (!f.tipo || o.tipo === f.tipo) && (!f.q || ((S.colaboradores[o.colaborador] || {}).nome || '').toLowerCase().includes(f.q.toLowerCase())))
    .sort((a, b) => f.qd === 'passadas' || f.qd === 'todas' ? (b.inicio || '').localeCompare(a.inicio || '') : (a.inicio || '').localeCompare(b.inicio || ''));
  const QD = [['vigentes', 'Atuais e próximas'], ['atuais', 'Em andamento'], ['futuras', 'Próximas'], ['passadas', 'Passadas'], ['todas', 'Todas']];
  el.innerHTML = `<div class="pg-h"><div><h1>Ocorrências</h1><div class="sub">${cod === 'rede' ? 'Todas as lojas' : esc(cod + ' · ' + (S.unidades[cod] || {}).nome)} · ${os.length} de ${todas.length} · tiram a pessoa da escala nos dias informados</div></div>
    <div class="acoes"><input type="search" id="oc-q" placeholder="Buscar por nome" value="${esc(f.q)}" aria-label="Buscar por nome"><select id="oc-t" aria-label="Tipo"><option value="">Todos os tipos</option>${TIPOS_OC.map(([k, t]) => `<option value="${k}" ${f.tipo === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}<option value="transferencia" ${f.tipo === 'transferencia' ? 'selected' : ''}>Transferência</option></select><button class="pri" id="noc">+ Nova</button></div></div>
  <div class="seg" style="margin-bottom:10px">${QD.map(([k, t]) => `<button data-qd="${k}" class="${f.qd === k ? 'on' : ''}">${t}</button>`).join('')}</div>
  ${os.length ? `<div class="card tabela"><div class="scroll"><table class="lista"><thead><tr><th>Colaborador</th>${cod === 'rede' ? '<th>Loja</th>' : ''}<th>Tipo</th><th>Período</th><th class="n">Dias</th><th>Observação</th></tr></thead><tbody>
  ${os.map(o => { const c = S.colaboradores[o.colaborador] || {}; const n = o.fim ? (C.parseDate(o.fim) - C.parseDate(o.inicio)) / 864e5 + 1 : 1, tr = o.tipo === 'transferencia';
    return `<tr class="${o.ativo === false ? 'inativo' : ''}${tr ? '' : ' clicavel'}" ${tr ? '' : `data-o="${esc(o.id)}"`}><td><b>${esc(c.nome || o.colaborador)}</b>${quando(o) === 'atuais' ? ' <span class="chip blue sm">em andamento</span>' : ''}</td>${cod === 'rede' ? `<td><b class="cod">${esc(c.unidade || '')}</b></td>` : ''}<td>${esc(nomeOc(o.tipo))}${tr ? ` <small class="muted">${esc(o.de + ' → ' + o.para)}</small>` : ''}</td><td>${C.fmtData(o.inicio)}${o.fim && o.fim !== o.inicio ? ' a ' + C.fmtData(o.fim) : ''}</td><td class="n">${n}</td><td><small class="muted">${esc(o.obs || '')}</small></td></tr>`; }).join('')}</tbody></table></div></div>` : '<div class="empty">Nenhuma ocorrência neste filtro.</div>'}
  <p class="nota" style="margin-top:10px">Em atestados, registre só o período: diagnóstico e CID não são necessários para a escala.</p>`;
  $$('[data-qd]', el).forEach(b => b.onclick = () => { f.qd = b.dataset.qd; render(); });
  $('#oc-t', el).onchange = e => { f.tipo = e.target.value; render(); };
  $('#oc-q', el).onchange = e => { f.q = e.target.value; render(); };
  $('#noc', el).onclick = () => formOcorrencia(null); $$('[data-o]', el).forEach(b => b.onclick = () => formOcorrencia(S.ocorrencias[b.dataset.o]));
}
function checarInicioFerias(colId, inicio) {
  const c = S.colaboradores[colId]; if (!c) return null; const un = S.unidades[c.unidade]; if (!un) return null;
  const avisos = [];
  for (const n of [1, 2]) {
    const d = C.addDays(inicio, n), f = C.feriadoEm(d, un, feriadosL());
    if (f) avisos.push(`${C.fmtData(d)} é feriado (${f.nome})`);
    const esc0 = escVigente(c.unidade + '_' + C.monday(d)), it = esc0 && esc0.itens[colId], x = it && it[(C.dow(d) + 6) % 7];
    if (x && x.t === 'F') avisos.push(`${C.fmtData(d)} é dia de repouso na escala`);
  }
  return avisos.length ? `O início das férias cai nos 2 dias anteriores a feriado ou repouso: ${avisos.join('; ')}. A Portaria MTE 2.041/2026 (art. 4º, §5º) e a CLT (art. 134, §3º) vedam esse início.` : null;
}
async function formOcorrencia(o, pre = {}) { /* ADAPTADO: pre = valores iniciais (ex.: colaborador vindo da ficha) */
  const novo = !o; o = o || { colaborador: '', tipo: 'ferias', inicio: hoje(), fim: hoje(), obs: '', ativo: true, ...pre };
  const cs = lista('colaboradores').filter(c => c.situacao !== 'inativo' && (UI.un === 'rede' || c.unidade === unAtual())).sort((a, b) => a.nome.localeCompare(b.nome));
  await dialogo({ titulo: novo ? 'Nova ocorrência' : 'Editar ocorrência', corpo: `<div class="grid">${sel('o-c', 'Colaborador', cs.map(c => [c.id, c.unidade + ' · ' + c.nome]), o.colaborador, { cls: 'w2' })}${sel('o-t', 'Tipo', TIPOS_OC, o.tipo)}${campo('o-i', 'Início', o.inicio, { tipo: 'date' })}${campo('o-f', 'Fim', o.fim, { tipo: 'date' })}<div><label class="chk" style="margin-top:26px"><input type="checkbox" id="o-a" ${o.ativo !== false ? 'checked' : ''}>Ativa</label></div>${area('o-o', 'Observação', o.obs || '')}</div><div id="o-av"></div>`,
    botoes: [{ texto: 'Cancelar' }, { texto: 'Salvar', cls: 'pri', acao: async d => {
      const dados = { ...o, colaborador: val(d, 'o-c'), tipo: val(d, 'o-t'), inicio: val(d, 'o-i'), fim: val(d, 'o-f') || val(d, 'o-i'), obs: val(d, 'o-o'), ativo: val(d, 'o-a') };
      if (!dados.colaborador || !dados.inicio) { toast('Informe colaborador e início.'); return false; }
      if (dados.fim < dados.inicio) { toast('O fim não pode ser antes do início.'); return false; }
      let jus = '';
      if (dados.tipo === 'ferias') { const av = checarInicioFerias(dados.colaborador, dados.inicio); if (av) { jus = await pedirJustificativa('Início de férias vedado', av + ' Para registrar mesmo assim, justifique.'); if (jus === null) return false; } }
      return await gravar('ocorrencias', o.id || ('oc-' + Date.now().toString(36)), dados, { acao: novo ? 'inclusão' : 'alteração', justificativa: jus });
    } }] });
}

/* ---------------- RELATÓRIOS ---------------- */
const csv = rows => rows.map(r => r.map(v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(';')).join('\r\n');
async function baixar(nome, conteudo) {
  let dl = null; try { dl = await claude.use('downloads'); } catch (e) { }
  if (dl) { try { await dl.save({ filename: nome, data: '﻿' + conteudo }); return; } catch (e) { } }
  await dialogo({ titulo: nome, corpo: `<p>O download não está disponível nesta visualização. Copie o conteúdo e cole numa planilha.</p><textarea id="cp" style="min-height:260px">${esc(conteudo)}</textarea>`, botoes: [{ texto: 'Copiar', acao: async d => { try { await navigator.clipboard.writeText(d.querySelector('#cp').value); toast('Copiado.'); } catch (e) { d.querySelector('#cp').select(); } return false; } }, { texto: 'Fechar', cls: 'pri' }] });
}
function vRelatorios(el) {
  const cod = unAtual(), un = S.unidades[cod], key = cod + '_' + UI.semana, e = escVigente(key), sit = escSituacao(key);
  el.innerHTML = `<div class="top"><div><h1>Relatórios gerenciais</h1><div class="sub">Escala do mês em PDF ou Excel e relatórios em CSV (abrem direto no Excel).</div></div><div class="bar">${selUnidade()}<input type="date" id="f-sem" value="${UI.semana}" aria-label="Semana"></div></div>
  <div class="card" style="margin-bottom:14px;border-color:var(--blue)"><h3 style="margin-top:0">Escala do mês inteiro — PDF ou Excel</h3><p class="muted">Para visualizar e enviar aos gestores. Uma unidade ou todas as unidades num só arquivo. Por padrão traz só as versões publicadas.</p><button class="pri" id="rM">Baixar escala do mês</button></div>
  <div class="cols">
  <div class="card"><h3 style="margin-top:0">Escala da semana — unidade ${esc(cod)}</h3><p class="muted">${e ? 'Situação: ' + esc(sit.txt) + (sit.pub ? ' — o arquivo traz a versão publicada' : ' — o arquivo traz o rascunho') : 'Sem escala salva nesta semana.'}</p><button class="pri" id="r1" ${!e ? 'disabled' : ''}>Baixar escala (CSV)</button></div>
  <div class="card"><h3 style="margin-top:0">Cobertura por meia hora — unidade ${esc(cod)}</h3><p class="muted">Necessidade, escalados e faltas por função.</p><button id="r2" ${!e ? 'disabled' : ''}>Baixar cobertura (CSV)</button></div>
  <div class="card"><h3 style="margin-top:0">Escalas consolidadas da rede</h3><p class="muted">Todas as unidades com escala na semana de ${C.fmtData(UI.semana)}.</p><button id="r3">Baixar consolidado (CSV)</button></div>
  <div class="card"><h3 style="margin-top:0">Colaboradores</h3><p class="muted">Cadastro de todas as unidades, com competências e jornada.</p><button id="r4">Baixar colaboradores (CSV)</button></div>
  <div class="card"><h3 style="margin-top:0">Vendas por hora</h3><p class="muted">Cupons e faturamento por dia e hora da unidade ${esc(cod)}.</p><button id="r5">Baixar vendas (CSV)</button></div>
  </div>`;
  ligarUnidade(el);
  $('#rM', el).onclick = () => exportarMes(cod);
  $('#f-sem', el).onchange = ev => { if (ev.target.value) { UI.semana = C.monday(ev.target.value); lsSet('semana', UI.semana); render(); } };
  const linhasEscala = (c, esc0) => { const ctx = contexto(c, UI.semana), est = C.estadoDeEscala(ctx, esc0.itens); return ordemIdx(ctx).map(pi => { const p = ctx.pessoas[pi]; return [c, p.nome, nomeCargo((S.colaboradores[p.id] || {}).cargo), ...est[pi].map(x => x.t === 'T' ? `${C.hhmm(x.e)}-${C.hhmm(C.fimTurno(x, p.jor))} (${x.i == null || !C.ivDur(x, p.jor) ? 'sem intervalo' : 'int ' + C.hhmm(x.i) + '-' + C.hhmm(x.i + C.ivDur(x, p.jor))})` : x.t === 'A' ? 'Ausente: ' + (x.motivo || '') : 'Folga'), C.hhmm(est[pi].reduce((t, x) => t + (x.t === 'T' ? C.minTrab(x, p.jor) : 0), 0))]; }); };
  const cab = ['Unidade', 'Colaborador', 'Cargo', ...C.SEMANA.map((d, k) => d + ' ' + C.fmtData(C.addDays(UI.semana, k))), 'Horas'];
  if (e) {
    $('#r1', el).onclick = () => baixar(`escala_${cod}_${UI.semana}.csv`, csv([cab, ...linhasEscala(cod, e)]));
    $('#r2', el).onclick = () => { const ctx = contexto(cod, UI.semana), rel = C.relatorio(ctx, C.estadoDeEscala(ctx, e.itens)), rows = [['Data', 'Faixa', 'Cupons (dia mais cheio)', 'Escalados', 'Função', 'Necessário', 'Mínimo', 'Atribuídos', 'Falta']];
      rel.dias.forEach(d => d.slots.forEach(s => Object.entries(s.f).forEach(([f, v]) => rows.push([ctx.dias[d.k].data, C.hhmm(s.t) + '-' + C.hhmm(s.t + 30), num(s.cupons, 1), s.presentes, nomeFuncao(f), v.des, v.ind, s.atrib[f] || 0, s.dDes[f] || 0]))));
      baixar(`cobertura_${cod}_${UI.semana}.csv`, csv(rows)); };
  }
  $('#r3', el).onclick = () => { const rows = [cab]; for (const u of unidadesOrd()) { const e2 = escVigente(u.cod + '_' + UI.semana); if (e2) rows.push(...linhasEscala(u.cod, e2)); } baixar(`escalas_rede_${UI.semana}.csv`, csv(rows)); };
  $('#r4', el).onclick = () => baixar('colaboradores.csv', csv([['Unidade', 'Nome', 'Cargo', 'Competências', 'Jornada', 'Contrato', 'Situação', 'Sexo', 'Admissão', 'Demonstrativo'], ...lista('colaboradores').sort((a, b) => a.unidade.localeCompare(b.unidade)).map(c => [c.unidade, c.nome, nomeCargo(c.cargo), (c.funcoes || []).map(nomeFuncao).join(', '), (S.jornadas[c.jornadaId] || {}).nome || '', c.contrato, c.situacao, c.sexo, c.admissao, c.demonstrativo ? 'sim' : 'não'])]));
  $('#r5', el).onclick = () => baixar(`vendas_${cod}.csv`, csv([['Unidade', 'Data', 'Dia', 'Hora', 'Faturamento', 'Cupons'], ...C.linhasUnidade(lotes(), cod).map(r => [cod, r[0], C.DOW[C.dow(r[0])], r[1], String(r[2]).replace('.', ','), r[3]])]));
}

/* ---------------- HISTÓRICO ---------------- */
const ENT = { unidades: 'Unidade', colaboradores: 'Colaborador', funcoes: 'Função', cargos: 'Cargo', jornadas: 'Jornada', config: 'Regras', feriados: 'Feriado', ocorrencias: 'Ocorrência', escalas: 'Escala', vendas: 'Vendas' };
function vHistorico(el) {
  UI.fh = UI.fh || { ent: '', q: '' };
  const hs = S.historico.filter(h => (!UI.fh.ent || h.entidade === UI.fh.ent) && (!UI.fh.q || JSON.stringify(h).toLowerCase().includes(UI.fh.q.toLowerCase())));
  /* ADAPTADO: 50 por página */
  const POR = 50, pags = Math.max(1, Math.ceil(hs.length / POR)), pag = Math.min(UI.fh.pag || 1, pags), vis = hs.slice((pag - 1) * POR, pag * POR);
  el.innerHTML = `<div class="pg-h"><div><h1>Histórico de alterações</h1><div class="sub">${hs.length} registro(s) · quem alterou, quando, o que mudou e por quê</div></div>
    <div class="acoes"><select id="h-e" aria-label="Tipo de registro"><option value="">Todos os registros</option>${Object.entries(ENT).map(([k, t]) => `<option value="${esc(k)}" ${UI.fh.ent === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><input type="search" id="h-q" placeholder="Buscar" value="${esc(UI.fh.q)}" aria-label="Buscar"></div></div>
  ${hs.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Quando</th><th>Quem</th><th>Registro</th><th>Ação</th><th>Justificativa</th><th>Antes / depois</th></tr></thead><tbody>
  ${vis.map(h => `<tr><td style="white-space:nowrap">${esc(C.fmtData(h.quando.slice(0, 10)))} ${esc(h.quando.slice(11, 16))}</td><td>${esc(nomeUsuario(h.uid))}</td><td>${esc(ENT[h.entidade] || h.entidade)} <small>${esc(h.registro)}</small></td><td>${esc(h.acao)}</td><td>${esc(h.justificativa || '—')}</td>
  <td>${h.antes || h.depois ? `<details><summary>ver</summary><b>Antes</b><pre>${esc(h.antes || '—')}</pre><b>Depois</b><pre>${esc(h.depois || '—')}</pre></details>` : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table></div>
  ${pags > 1 ? `<div class="paginas"><button class="sm" id="h-ant" ${pag <= 1 ? 'disabled' : ''}>‹ Anterior</button><span class="muted">página ${pag} de ${pags}</span><button class="sm" id="h-prx" ${pag >= pags ? 'disabled' : ''}>Próxima ›</button></div>` : ''}` : '<div class="empty">Nenhuma alteração registrada.</div>'}`;
  { const a = $('#h-ant', el), b = $('#h-prx', el); if (a) a.onclick = () => { UI.fh.pag = pag - 1; render(); }; if (b) b.onclick = () => { UI.fh.pag = pag + 1; render(); }; }
  $('#h-e', el).onchange = e => { UI.fh.ent = e.target.value; UI.fh.pag = 1; render(); };
  $('#h-q', el).onchange = e => { UI.fh.q = e.target.value; UI.fh.pag = 1; render(); };
}
