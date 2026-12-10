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
    cells.push(`<td style="vertical-align:top;height:84px;${f ? 'background:var(--redT)' : ''}"><b>${dd}</b> ${f ? `<br><small style="color:var(--red)">${esc(f.nome)}</small>` : ''}${com.map(c => `<br><small>${esc(c.nome)}</small>`).join('')}${oc.map(o => `<br><span class="chip demo">${esc(((S.colaboradores[o.colaborador] || {}).nome || '').split(' (')[0])}: ${esc(nomeOc(o.tipo))}</span>`).join('')}</td>`);
  }
  while (cells.length % 7) cells.push('<td></td>');
  const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push('<tr>' + cells.slice(i, i + 7).join('') + '</tr>');
  const anoF = UI.anoF || String(y);
  const fl = fer.filter(f => f.data.startsWith(anoF)).sort((a, b) => a.data.localeCompare(b.data));
  el.innerHTML = `<div class="top"><div><h1>Calendário e feriados</h1><div class="sub">${esc(cod + ' — ' + un.nome)}${un.municipio ? ' · ' + esc(un.municipio) + '/' + esc(un.uf || '') : ' · município não informado'}</div></div><div class="bar">${selUnidade()}<button id="ma">◀</button><input type="month" id="f-mes" value="${UI.mes}" aria-label="Mês"><button id="mp">▶</button></div></div>
  ${!un.municipio ? '<div class="banner">Sem município cadastrado, os feriados municipais não podem ser aplicados a esta unidade. Informe em Cadastro de unidades.</div>' : ''}
  <div class="banner blue">Feriados estaduais e municipais não vêm preenchidos: cadastre os do Rio de Janeiro e de cada município das lojas. Sexta-feira da Paixão e outros feriados religiosos dependem de lei municipal.</div>
  <div class="scroll"><table><thead><tr>${C.SEMANA.map(d => `<th>${d}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>
  <div class="top" style="margin-top:22px"><h2 style="margin:0">Feriados e datas comerciais</h2><div class="bar"><select id="f-ano">${[...new Set(fer.map(f => f.data.slice(0, 4)).concat([String(y)]))].sort().map(a => `<option ${a === anoF ? 'selected' : ''}>${a}</option>`).join('')}</select><button class="pri" id="nfer">+ Feriado ou data</button></div></div>
  <div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Nome</th><th>Tipo</th><th>Abrangência</th><th>Fonte</th><th></th></tr></thead><tbody>
  ${fl.map(f => `<tr class="${f.ativo === false ? 'inativo' : ''}"><td>${C.fmtData(f.data)} (${C.DOW[C.dow(f.data)]})</td><td>${esc(f.nome)}</td><td>${esc((TIPOS_FER.find(t => t[0] === f.tipo) || [, f.tipo])[1])}</td><td>${esc(f.tipo === 'estadual' ? f.uf : f.tipo === 'municipal' ? f.municipio : f.tipo === 'unidade' ? 'Unidade ' + f.unidade : 'Todas')}</td><td><small>${esc(f.fonte || '')}</small></td><td><button class="sm" data-f="${esc(f.id)}">Editar</button></td></tr>`).join('')}</tbody></table></div>`;
  ligarUnidade(el);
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
  const cod = UI.un === 'rede' ? 'rede' : unAtual();
  const cs = lista('colaboradores'), idsUn = cs.filter(c => cod === 'rede' || c.unidade === cod).map(c => c.id);
  const os = lista('ocorrencias').filter(o => idsUn.includes(o.colaborador)).sort((a, b) => (b.inicio || '').localeCompare(a.inicio || ''));
  el.innerHTML = `<div class="top"><div><h1>Ocorrências</h1><div class="sub">Férias, atestados, licenças, faltas e folgas compensatórias tiram a pessoa da escala nos dias informados e recalculam a cobertura.</div></div><div class="bar">${selUnidade('f-un', true)}<button class="pri" id="noc">+ Nova ocorrência</button></div></div>
  <div class="banner blue">Em atestados, registre só o período. Diagnóstico e CID são dados de saúde e não são necessários para a escala.</div>
  ${os.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Colaborador</th><th>Unidade</th><th>Tipo</th><th>Início</th><th>Fim</th><th class="n">Dias</th><th>Observação</th><th></th></tr></thead><tbody>
  ${os.map(o => { const c = S.colaboradores[o.colaborador] || {}; const n = o.fim ? (C.parseDate(o.fim) - C.parseDate(o.inicio)) / 864e5 + 1 : 1;
    return `<tr class="${o.ativo === false ? 'inativo' : ''}"><td>${esc(c.nome || o.colaborador)}</td><td>${esc(o.tipo === 'transferencia' ? o.de + ' → ' + o.para : c.unidade || '')}</td><td>${esc(nomeOc(o.tipo))}</td><td>${C.fmtData(o.inicio)}</td><td>${C.fmtData(o.fim)}</td><td class="n">${n}</td><td><small>${esc(o.obs || '')}</small></td><td>${o.tipo === 'transferencia' ? '' : `<button class="sm" data-o="${esc(o.id)}">Editar</button>`}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">Nenhuma ocorrência registrada.</div>'}`;
  ligarUnidade(el, true);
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
async function formOcorrencia(o) {
  const novo = !o; o = o || { colaborador: '', tipo: 'ferias', inicio: hoje(), fim: hoje(), obs: '', ativo: true };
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
  el.innerHTML = `<div class="top"><div><h1>Histórico de alterações</h1><div class="sub">Quem alterou, quando, o que mudou e por quê. Mostra os 400 registros mais recentes.</div></div></div>
  <div class="grid" style="margin-bottom:12px">${sel('h-e', 'Tipo de registro', Object.entries(ENT), UI.fh.ent, { vazio: 'Todos' })}${campo('h-q', 'Buscar', UI.fh.q)}</div>
  ${hs.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Quando</th><th>Quem</th><th>Registro</th><th>Ação</th><th>Justificativa</th><th>Antes / depois</th></tr></thead><tbody>
  ${hs.map(h => `<tr><td style="white-space:nowrap">${esc(C.fmtData(h.quando.slice(0, 10)))} ${esc(h.quando.slice(11, 16))}</td><td>${esc(nomeUsuario(h.uid))}</td><td>${esc(ENT[h.entidade] || h.entidade)} <small>${esc(h.registro)}</small></td><td>${esc(h.acao)}</td><td>${esc(h.justificativa || '—')}</td>
  <td><details><summary>ver</summary><b>Antes</b><pre>${esc(h.antes || '—')}</pre><b>Depois</b><pre>${esc(h.depois || '—')}</pre></details></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nenhuma alteração registrada.</div>'}`;
  $('#h-e', el).onchange = e => { UI.fh.ent = e.target.value; render(); };
  $('#h-q', el).onchange = e => { UI.fh.q = e.target.value; render(); };
}
