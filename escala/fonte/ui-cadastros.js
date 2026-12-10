/* ===== CADASTROS: unidades, colaboradores, cargos e funções, jornadas e regras ===== */
const unAtual = () => (S.unidades[UI.un] ? UI.un : (S.unidades['02'] ? '02' : (unidadesOrd()[0] || {}).cod));
const nomeFuncao = id => (S.funcoes[id] || {}).nome || id;
const nomeCargo = id => (S.cargos[id] || {}).nome || id || '—';
const TIPOS = ['util', 'sab', 'dom', 'feriado'];
const resumoHorario = un => TIPOS.map(t => { const f = (un.funcionamento || {})[t] || {}; return `${C.TIPOS_DIA[t].replace('Dia útil', 'Útil')}: ${f.aberto === false || !f.abre ? 'fechada' : f.abre + '–' + f.fecha}`; }).join(' · ');
const JANELAS = [['todo', 'Todo o funcionamento'], ['abertura', 'Primeira hora (abertura)'], ['fechamento', 'Última hora (fechamento)'], ['pontas', 'Abertura e fechamento'], ['faixa', 'Faixa específica']];

/* ---------------- UNIDADES ---------------- */
function vUnidades(el) {
  const us = unidadesOrd(), cols = lista('colaboradores');
  el.innerHTML = `<div class="top"><div><h1>Cadastro de unidades</h1><div class="sub">${us.length} unidades. Cada uma tem horário, parâmetros de produtividade e coberturas mínimas próprios.</div></div>
  <div class="bar"><button class="pri" id="nova">+ Nova unidade</button></div></div>
  ${us.some(u => !u.municipio) ? `<div class="banner">Endereço e município ainda não foram informados para ${us.filter(u => !u.municipio).length} unidades. O município é necessário para aplicar os feriados municipais.</div>` : ''}
  <div class="scroll"><table class="stack"><thead><tr><th>Código</th><th>Unidade</th><th>Município</th><th>Funcionamento</th><th class="n">Colaboradores cadastrados</th><th class="n">Na planilha de dez/26</th><th>Situação</th><th></th></tr></thead><tbody>
  ${us.map(u => `<tr class="${u.ativa === false ? 'inativo' : ''}"><td><b>${esc(u.cod)}</b></td><td>${esc(u.nome)} ${u.piloto ? '<span class="chip blue">piloto</span>' : ''}${u.regras && Object.keys(u.regras).length ? ' <span class="chip">regras próprias</span>' : ''}<br><small>${esc(u.nomeERP || '')}</small></td><td>${esc(u.municipio || '—')}</td>
  <td><small>${esc(resumoHorario(u))}</small>${u.funcionamentoFonte ? '<br><span class="chip demo">horário estimado — confirmar</span>' : ''}</td>
  <td class="n">${cols.filter(c => c.unidade === u.cod && c.situacao !== 'inativo').length}</td><td class="n">${esc(u.qtdPlanilha ?? '—')}</td><td>${u.ativa === false ? 'Inativa' : 'Ativa'}</td>
  <td><div class="bar" style="gap:4px;flex-wrap:nowrap"><button class="sm" data-ed="${esc(u.cod)}">Editar</button><button class="sm" data-rf="${esc(u.cod)}">Regras de folga${(u.regrasFolga || []).length ? ' (' + u.regrasFolga.length + ')' : ''}</button><button class="sm" data-dg="${esc(u.cod)}">Domingos</button></div></td></tr>`).join('')}</tbody></table></div>`;
  $('#nova', el).onclick = () => formUnidade(null);
  $$('[data-ed]', el).forEach(b => b.onclick = () => formUnidade(S.unidades[b.dataset.ed]));
  $$('[data-rf]', el).forEach(b => b.onclick = () => formRegrasFolga(b.dataset.rf));
  $$('[data-dg]', el).forEach(b => b.onclick = () => verDomingos(b.dataset.dg));
}
async function formUnidade(u) {
  const novo = !u; u = u || { cod: '', nome: '', funcionamento: { util: { aberto: true, abre: '07:00', fecha: '22:00' }, sab: { aberto: true, abre: '07:00', fecha: '22:00' }, dom: { aberto: true, abre: '07:00', fecha: '22:00' }, feriado: { aberto: true, abre: '07:00', fecha: '22:00' } }, parametros: { tmaBalcao: '', tmaCaixa: '', ocupacao: 85, percentil: 80, estimativa: true }, minimos: {}, ativa: true, uf: 'RJ' };
  const p = u.parametros || {}, fs = funcoesL();
  const corpo = `<div class="grid">
    ${campo('u-cod', 'Código', u.cod, { attrs: novo ? 'maxlength="6"' : 'readonly' })}${campo('u-nome', 'Nome', u.nome, { cls: 'w2' })}
    ${campo('u-erp', 'Nome no sistema de vendas', u.nomeERP || '', { cls: 'w2' })}${campo('u-end', 'Endereço', u.endereco || '', { cls: 'w2' })}
    ${campo('u-mun', 'Município', u.municipio || '')}${campo('u-uf', 'UF', u.uf || '', { attrs: 'maxlength="2"' })}
  </div>
  <h3>Horário e dias de funcionamento</h3>${u.funcionamentoFonte ? `<div class="banner">${esc(u.funcionamentoFonte)}</div>` : ''}
  <div class="scroll"><table><thead><tr><th>Tipo de dia</th><th>Funciona</th><th>Abre</th><th>Fecha</th></tr></thead><tbody>
  ${TIPOS.map(t => { const f = (u.funcionamento || {})[t] || {}; return `<tr><td>${C.TIPOS_DIA[t]}</td><td><label class="chk"><input type="checkbox" id="fa-${t}" ${f.aberto !== false ? 'checked' : ''}>sim</label></td><td><input type="time" id="fb-${t}" value="${esc(f.abre || '')}"></td><td><input type="time" id="fc-${t}" value="${esc(f.fecha || '')}"></td></tr>`; }).join('')}</tbody></table></div>
  <div class="grid" style="margin-top:10px">${campo('u-prep', 'Minutos de preparo antes de abrir', u.preparoMin || 0, { tipo: 'number', attrs: 'min="0" step="5"' })}${campo('u-fech', 'Minutos de fechamento após fechar', u.fechamentoMin || 0, { tipo: 'number', attrs: 'min="0" step="5"' })}</div>
  <h3>Parâmetros de produtividade</h3>
  <div class="banner">Estes números convertem cupons por hora em pessoas. Enquanto não forem medidos na loja, são <b>estimativas</b> e todos os cálculos de necessidade aparecem marcados como tal.</div>
  <div class="grid">${campo('p-tb', 'Minutos por atendimento no balcão', p.tmaBalcao ?? '', { tipo: 'number', attrs: 'min="0" step="0.5"' })}${campo('p-tc', 'Minutos por atendimento no caixa', p.tmaCaixa ?? '', { tipo: 'number', attrs: 'min="0" step="0.5"' })}
  ${campo('p-oc', 'Ocupação-alvo (%)', p.ocupacao ?? 85, { tipo: 'number', attrs: 'min="10" max="100"' })}${campo('p-pc', 'Percentil do movimento (dia mais cheio)', p.percentil ?? 80, { tipo: 'number', attrs: 'min="50" max="100"' })}
  <div class="full"><label class="chk"><input type="checkbox" id="p-est" ${p.estimativa !== false ? 'checked' : ''}>Valores ainda não medidos (estimativa)</label></div></div>
  <h3>Cobertura mínima indispensável por função</h3><p class="muted">O gerador não publica escala sem estas coberturas. Itens marcados como demonstrativos precisam ser confirmados pela gerência.</p>
  <div class="scroll"><table><thead><tr><th>Função</th><th>Qtd. mínima</th><th>Quando</th><th>Faixa (se específica)</th></tr></thead><tbody>
  ${fs.map(f => { const m = (u.minimos || {})[f.id] || {}; return `<tr><td>${esc(f.nome)}${m.demonstrativo ? ' <span class="chip demo">demonstrativo</span>' : ''}${m.base ? `<br><small>${esc(m.base)}</small>` : ''}</td><td><input type="number" min="0" id="m-q-${esc(f.id)}" value="${esc(m.qtd || 0)}" style="width:80px"></td><td><select id="m-j-${esc(f.id)}">${JANELAS.map(([k, t]) => `<option value="${k}" ${k === (m.janela || 'todo') ? 'selected' : ''}>${t}</option>`).join('')}</select></td><td style="white-space:nowrap"><input type="time" id="m-i-${esc(f.id)}" value="${esc(m.ini || '')}" style="width:110px"> a <input type="time" id="m-f-${esc(f.id)}" value="${esc(m.fim || '')}" style="width:110px"></td></tr>`; }).join('')}</tbody></table></div>
  <h3>Regras específicas desta unidade</h3>
  <p class="muted">Marque “personalizar” só no que for diferente da rede — por exemplo, uma cláusula da convenção coletiva do município desta loja. O que não estiver marcado segue a regra da rede, inclusive se ela mudar depois.</p>
  <div class="scroll"><table class="ru"><thead><tr><th>Regra</th><th>Na rede</th><th>Personalizar</th><th>Nesta unidade</th></tr></thead><tbody>
  ${(() => { const g = regras(), ur = u.regras || {}, up = ur.pesos || {}; const fmt = (tp, v, k) => tp === 'bool' ? (v ? 'Sim' : 'Não') : tp === 'hhmm' ? C.hhmm(v) : /^maxFolgas/.test(k) && !+v ? 'automático' : String(v ?? '—');
    const inp = (id, tp, v) => tp === 'bool' ? `<select id="${id}"><option value="1" ${v ? 'selected' : ''}>Sim</option><option value="" ${!v ? 'selected' : ''}>Não</option></select>` : `<input id="${id}" ${tp === 'hhmm' ? 'type="text" placeholder="hh:mm"' : 'type="number" min="0"'} value="${esc(tp === 'hhmm' ? (v == null ? '' : C.hhmm(v)) : (v ?? ''))}">`;
    return REGRAS_DEF.map(([k, nome, tp]) => `<tr><td>${esc(nome)}</td><td><small>${esc(fmt(tp, g[k], k))}</small></td><td><label class="chk"><input type="checkbox" class="ru-on" data-k="${k}" ${k in ur ? 'checked' : ''}>sim</label></td><td>${inp('ru-' + k, tp, k in ur ? ur[k] : g[k])}</td></tr>`).join('')
      + PESOS_DEF.map(([k, nome, pad]) => `<tr><td>Peso: ${esc(nome)}</td><td><small>${esc(String((g.pesos || {})[k] ?? pad))}</small></td><td><label class="chk"><input type="checkbox" class="ru-on" data-p="${k}" ${k in up ? 'checked' : ''}>sim</label></td><td>${inp('rp-' + k, 'num', k in up ? up[k] : ((g.pesos || {})[k] ?? pad))}</td></tr>`).join(''); })()}
  </tbody></table></div>
  <div class="grid">${area('u-robs', 'Fundamento das regras próprias (cláusula, acordo, observação)', u.regrasObs || '')}</div>
  <div class="grid" style="margin-top:10px">${area('u-part', 'Particularidades operacionais', u.particularidades || '')}${area('u-obs', 'Observações', u.observacoes || '')}
  <div><label class="chk"><input type="checkbox" id="u-piloto" ${u.piloto ? 'checked' : ''}>Unidade piloto</label></div><div><label class="chk"><input type="checkbox" id="u-ativa" ${u.ativa !== false ? 'checked' : ''}>Unidade ativa</label></div></div>`;
  const ligarRu = d => { const up = () => $$('.ru-on', d).forEach(c => { const id = c.dataset.k ? 'ru-' + c.dataset.k : 'rp-' + c.dataset.p; const x = d.querySelector('#' + id); if (x) x.disabled = !c.checked; }); $$('.ru-on', d).forEach(c => c.onchange = up); up(); };
  await dialogo({ titulo: novo ? 'Nova unidade' : `Unidade ${u.cod} — ${u.nome}`, largura: 'min(900px,96vw)', corpo, aoAbrir: ligarRu, botoes: [{ texto: 'Cancelar' }, { texto: 'Salvar', cls: 'pri', acao: async d => {
    const cod = val(d, 'u-cod'); if (!/^[0-9A-Za-z_-]{1,6}$/.test(cod)) { toast('Código inválido (até 6 letras ou números).'); return false; }
    if (novo && S.unidades[cod]) { toast('Já existe uma unidade com esse código.'); return false; }
    if (!val(d, 'u-nome')) { toast('Informe o nome.'); return false; }
    const func = {}; for (const t of TIPOS) func[t] = { aberto: val(d, 'fa-' + t), abre: val(d, 'fb-' + t), fecha: val(d, 'fc-' + t) };
    for (const t of TIPOS) if (func[t].aberto && (!func[t].abre || !func[t].fecha || C.toMin(func[t].fecha) <= C.toMin(func[t].abre))) { toast(`Horário inválido em ${C.TIPOS_DIA[t]}.`); return false; }
    const minimos = {}; for (const f of fs) { const q = +val(d, 'm-q-' + f.id) || 0; if (q > 0) { const old = (u.minimos || {})[f.id] || {}; minimos[f.id] = { ...old, qtd: q, janela: val(d, 'm-j-' + f.id), ini: val(d, 'm-i-' + f.id), fim: val(d, 'm-f-' + f.id) }; } }
    const ur = {}, upes = {};
    for (const [k, nome, tp] of REGRAS_DEF) { const on = d.querySelector(`.ru-on[data-k="${k}"]`); if (!on || !on.checked) continue; const v = val(d, 'ru-' + k);
      if (tp === 'bool') ur[k] = !!v; else if (tp === 'hhmm') { const m = C.toMin(v); if (m == null) { toast('Use hh:mm em: ' + nome); return false; } ur[k] = m; } else { if (v === '' || isNaN(+v)) { toast('Informe o valor de: ' + nome); return false; } ur[k] = +v; } }
    for (const [k, nome] of PESOS_DEF) { const on = d.querySelector(`.ru-on[data-p="${k}"]`); if (!on || !on.checked) continue; const v = val(d, 'rp-' + k); if (v === '' || isNaN(+v)) { toast('Informe o peso: ' + nome); return false; } upes[k] = +v; }
    if (Object.keys(upes).length) ur.pesos = upes;
    const padrao = null; // escala padrão desativada a pedido do RH (02/12/2026): a geração segue rodízio de domingos e regras de folga
    const mudouHorario = JSON.stringify(func) !== JSON.stringify(u.funcionamento);
    const dados = { ...u, cod, nome: val(d, 'u-nome'), nomeERP: val(d, 'u-erp'), endereco: val(d, 'u-end'), municipio: val(d, 'u-mun'), uf: val(d, 'u-uf').toUpperCase(),
      funcionamento: func, preparoMin: +val(d, 'u-prep') || 0, fechamentoMin: +val(d, 'u-fech') || 0, funcionamentoFonte: mudouHorario ? '' : (u.funcionamentoFonte || ''),
      parametros: { tmaBalcao: val(d, 'p-tb') === '' ? '' : +val(d, 'p-tb'), tmaCaixa: val(d, 'p-tc') === '' ? '' : +val(d, 'p-tc'), ocupacao: +val(d, 'p-oc') || 85, percentil: +val(d, 'p-pc') || 80, estimativa: val(d, 'p-est') },
      minimos, regras: ur, regrasObs: val(d, 'u-robs'), padrao, particularidades: val(d, 'u-part'), observacoes: val(d, 'u-obs'), piloto: val(d, 'u-piloto'), ativa: val(d, 'u-ativa') };
    let jus = ''; if (!novo) { jus = await pedirJustificativa('Motivo da alteração', 'Informe o motivo da alteração no cadastro da unidade.', false); if (jus === null) return false; }
    return await gravar('unidades', cod, dados, { acao: novo ? 'inclusão' : (u.ativa !== false && dados.ativa === false ? 'inativação' : 'alteração'), justificativa: jus }) ? true : false;
  } }] });
}

/* ---------------- COLABORADORES ---------------- */
const SITU = [['ativo', 'Ativo'], ['inativo', 'Inativo']];
const CONTRATOS = [['CLT', 'CLT'], ['CLT tempo parcial', 'CLT — tempo parcial'], ['Estágio', 'Estágio (Lei 11.788/2008)'], ['Aprendiz', 'Aprendiz'], ['Intermitente', 'Intermitente']];
const SEXO = [['', 'Não informado'], ['F', 'Feminino'], ['M', 'Masculino']];
function vColaboradores(el) {
  const f = UI.fcol || (UI.fcol = { un: unAtual(), cargo: '', sit: 'ativo', q: '', comp: '' });
  const aCompletar = c => c.situacao !== 'inativo' && (c.competenciasSugeridas || !c.sexo || !c.admissao);
  let cs = lista('colaboradores').filter(c => (f.un === 'rede' || c.unidade === f.un) && (!f.cargo || c.cargo === f.cargo) && (!f.sit || (c.situacao || 'ativo') === f.sit) && (!f.q || c.nome.toLowerCase().includes(f.q.toLowerCase())) && (!f.comp || aCompletar(c)));
  cs.sort((a, b) => a.unidade.localeCompare(b.unidade) || a.nome.localeCompare(b.nome));
  const demo = cs.filter(c => c.demonstrativo).length, imp = cs.filter(c => c.origem === 'planilha-dez-2026' && aCompletar(c)).length;
  el.innerHTML = `<div class="top"><div><h1>Cadastro de colaboradores</h1><div class="sub">${cs.length} colaborador(es) no filtro.</div></div><div class="bar"><button class="pri" id="novo">+ Novo colaborador</button></div></div>
  ${imp ? `<div class="banner blue"><b>${imp} cadastro(s) importado(s) da planilha de escalas de dezembro/2026 com informações a completar.</b> Nome, unidade e cargo vieram da planilha. Faltam sexo, data de admissão e a confirmação das competências, que foram sugeridas pelo cargo. Use o filtro “A completar”.</div>` : ''}
  ${demo ? `<div class="banner"><b>${demo} registro(s) demonstrativo(s).</b> Foram montados a partir da estrutura da planilha de escalas (cargos e quantidade da unidade), sem nomes reais. Substitua pelos dados reais ou inative.</div>` : ''}
  <div class="grid" style="margin-bottom:12px"><div><label for="fc-un">Unidade</label><select id="fc-un"><option value="rede" ${f.un === 'rede' ? 'selected' : ''}>Todas</option>${unidadesOrd().map(u => `<option value="${esc(u.cod)}" ${f.un === u.cod ? 'selected' : ''}>${esc(u.cod)} — ${esc(u.nome)}</option>`).join('')}</select></div>
  ${sel('fc-cargo', 'Cargo', lista('cargos').map(c => [c.id, c.nome]), f.cargo, { vazio: 'Todos' })}${sel('fc-sit', 'Situação', SITU, f.sit, { vazio: 'Todas' })}${sel('fc-comp', 'Cadastro', [['1', 'A completar']], f.comp, { vazio: 'Todos' })}${campo('fc-q', 'Buscar por nome', f.q)}</div>
  ${cs.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Nome</th><th>Unidade</th><th>Cargo</th><th>Competências</th><th>Jornada</th><th>Contrato</th><th>Situação</th><th></th></tr></thead><tbody>
  ${cs.map(c => `<tr class="${c.situacao === 'inativo' ? 'inativo' : ''}"><td><b>${esc(c.nome)}</b>${c.demonstrativo ? ' <span class="chip demo">demonstrativo</span>' : ''}${aCompletar(c) ? ` <span class="chip blue" title="${esc([c.competenciasSugeridas ? 'competências sugeridas pelo cargo' : '', !c.sexo ? 'sexo' : '', !c.admissao ? 'admissão' : ''].filter(Boolean).join(', '))}">a completar</span>` : ''}</td><td>${esc(c.unidade)}</td><td>${esc(nomeCargo(c.cargo))}</td>
  <td>${(c.funcoes || []).map(x => `<span class="chip">${esc(nomeFuncao(x))}</span>`).join('') || '<span class="chip bad">nenhuma</span>'}</td><td><small>${esc((S.jornadas[c.jornadaId] || {}).nome || '—')}</small></td><td>${esc(c.contrato || '')}</td><td>${c.situacao === 'inativo' ? 'Inativo' : 'Ativo'}</td>
  <td style="white-space:nowrap"><button class="sm" data-ed="${esc(c.id)}">Editar</button> <button class="sm" data-tr="${esc(c.id)}">Transferir</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nenhum colaborador neste filtro. Use “+ Novo colaborador”.</div>'}`;
  const upd = () => { UI.fcol = { un: $('#fc-un', el).value, cargo: $('#fc-cargo', el).value, sit: $('#fc-sit', el).value, comp: $('#fc-comp', el).value, q: $('#fc-q', el).value }; render(); };
  ['#fc-un', '#fc-cargo', '#fc-sit', '#fc-comp'].forEach(s => $(s, el).onchange = upd);
  $('#fc-q', el).onchange = upd;
  $('#novo', el).onclick = () => formColab(null);
  $$('[data-ed]', el).forEach(b => b.onclick = () => formColab(S.colaboradores[b.dataset.ed]));
  $$('[data-tr]', el).forEach(b => b.onclick = () => transferir(S.colaboradores[b.dataset.tr]));
}
async function formColab(c) {
  const novo = !c; c = c || { nome: '', unidade: unAtual(), situacao: 'ativo', contrato: 'CLT', jornadaId: Object.keys(S.jornadas)[0] || '', funcoes: [], disponibilidade: { dias: [], ini: '', fim: '' } };
  const disp = c.disponibilidade || {};
  const corpo = `<div class="grid">${campo('c-nome', 'Nome completo', c.nome, { cls: 'w2' })}
  ${sel('c-un', 'Unidade', unidadesOrd().map(u => [u.cod, u.cod + ' — ' + u.nome]), c.unidade)}${sel('c-sexo', 'Sexo', SEXO, c.sexo || '')}
  ${campo('c-adm', 'Data de admissão', c.admissao || '', { tipo: 'date' })}${sel('c-cargo', 'Cargo', lista('cargos').map(x => [x.id, x.nome]), c.cargo, { vazio: 'Selecione' })}
  ${sel('c-contr', 'Tipo de contrato', CONTRATOS, c.contrato)}${sel('c-sit', 'Situação', SITU, c.situacao || 'ativo')}
  ${sel('c-jor', 'Jornada', Object.values(S.jornadas).map(j => [j.id, j.nome]), c.jornadaId)}${campo('c-ent', 'Horário de entrada fixo (opcional)', c.entradaFixa || '', { tipo: 'time' })}</div>
  <p class="muted" id="c-jinfo"></p>
  <h3>Funções e competências</h3>${c.competenciasSugeridas ? '<div class="banner blue">Competências sugeridas pelo cargo na importação da planilha. Confira e ajuste; ao salvar, ficam confirmadas.</div>' : ''}<p class="muted">Marque tudo o que a pessoa está apta a fazer. O gerador só a coloca em funções marcadas aqui.</p>
  <div class="grid">${funcoesL().map(f => `<label class="chk"><input type="checkbox" class="c-f" value="${esc(f.id)}" ${(c.funcoes || []).includes(f.id) ? 'checked' : ''}>${esc(f.nome)}</label>`).join('')}</div>
  <h3>Folga fixa na semana</h3><p class="muted">Dia(s) em que a pessoa sempre folga (ex.: toda quarta). A outra folga da semana é o domingo do rodízio ou um dia escolhido pelo gerador.</p>
  <div class="grid">${[1, 2, 3, 4, 5, 6, 0].map(k => `<label class="chk"><input type="checkbox" class="c-ff" value="${k}" ${(c.folgaFixa || []).includes(k) ? 'checked' : ''}>${C.DOW[k]}</label>`).join('')}</div>
  <p class="muted" id="c-ffav"></p>
  <h3>Domingos de folga (rodízio)</h3>
  ${c.domingos && c.domingos.origem === 'planilha-dez-2026' && !c.domingos.confirmado ? '<div class="banner blue">Rodízio preenchido a partir da planilha de dezembro/2026 (domingos de folga em dezembro). Confira o ciclo e salve para confirmar.</div>' : ''}
  <div class="grid">${sel('c-dm', 'Rodízio', [['', 'Sem rodízio definido — o sistema escolhe'], ['ciclo', 'Folga 1 domingo a cada N semanas'], ['todos', 'Folga todos os domingos']], (c.domingos || {}).modo || '')}
  ${campo('c-dn', 'A cada quantas semanas', (c.domingos || {}).cada || 3, { tipo: 'number', attrs: 'min="1" max="8"' })}${campo('c-dr', 'Um domingo de folga (referência)', (c.domingos || {}).ref || '', { tipo: 'date' })}</div>
  <p class="muted" id="c-dprev"></p>
  ${(() => { const rs = ((S.unidades[c.unidade] || {}).regrasFolga || []).filter(r => c.id && (r.pessoas || []).includes(c.id)); return rs.length ? `<h3>Regras de folga da unidade que envolvem esta pessoa</h3><ul>${rs.map(r => `<li>${esc(descRegraFolga(r))}</li>`).join('')}</ul><p class="muted">Para alterar, use Unidades → Regras de folga.</p>` : ''; })()}
  <h3>Disponibilidade (dias em que PODE trabalhar)</h3><p class="muted">Use só para restrição real de disponibilidade (ex.: só pode trabalhar de segunda a sexta). Deixe tudo desmarcado se a pessoa pode trabalhar em qualquer dia. <b>Não marque aqui os dias de folga</b> — para isso use “Folga fixa na semana”.</p>
  <div class="grid">${[1, 2, 3, 4, 5, 6, 0].map(k => `<label class="chk"><input type="checkbox" class="c-d" value="${k}" ${(disp.dias || []).includes(k) ? 'checked' : ''}>${C.DOW[k]}</label>`).join('')}</div>
  <div class="grid" style="margin-top:8px">${campo('c-di', 'Pode entrar a partir de', disp.ini || '', { tipo: 'time' })}${campo('c-df', 'Precisa sair até', disp.fim || '', { tipo: 'time' })}
  ${area('c-res', 'Restrições de horário', c.restricoes || '')}${area('c-obs', 'Observações operacionais', c.observacoes || '')}</div>`;
  const preparar = d => {
    const info = () => { const j = S.jornadas[$('#c-jor', d).value]; $('#c-jinfo', d).textContent = j ? `Jornada: ${C.hhmm(j.diariaMin)} de trabalho + ${j.intervaloMin} min de intervalo = ${C.hhmm(C.duracao(j))} na loja; ${j.diasTrab} dias de trabalho e ${j.diasDesc} de descanso por semana.` : ''; };
    $('#c-jor', d).onchange = info; info();
    const prev = () => {
      const modo = val(d, 'c-dm'), out = $('#c-dprev', d); $('#c-dn', d).disabled = $('#c-dr', d).disabled = modo !== 'ciclo';
      if (!modo) { out.textContent = 'O gerador escolhe os domingos de folga dentro das regras legais.'; return; }
      const dom = { modo, cada: +val(d, 'c-dn'), ref: val(d, 'c-dr') };
      if (modo === 'ciclo' && (!dom.ref || C.dow(dom.ref) !== 0)) { out.textContent = 'Informe uma data que seja domingo.'; return; }
      let ini = C.addDays(C.monday(hoje()), 6); const prox = []; for (let i = 0; i < 12 && prox.length < 4; i++, ini = C.addDays(ini, 7)) if (C.domingoFolga(dom, ini)) prox.push(C.fmtData(ini).slice(0, 5));
      const r = regrasUnidade(val(d, 'c-un')), jan = +r.domingoJanelaSemanas || 3, mul = val(d, 'c-sexo') === 'F' && r.aplicarRegraMulher, jm = +r.domingoMulherSemanas || 2;
      const av = modo === 'ciclo' && dom.cada > jan ? ` Atenção: ciclo maior que a regra configurada (folga em domingo pelo menos 1 vez a cada ${jan} semanas) — o sistema vai apontar bloqueio; valide com o jurídico ou a convenção coletiva.` : modo === 'ciclo' && mul && dom.cada > jm ? ` Atenção: para empregadas a regra configurada é domingo alternado (CLT art. 386, a cada ${jm} semanas).` : '';
      out.textContent = `Próximos domingos de folga: ${prox.join(', ') || '—'}.${av}`;
    };
    const ffav = () => { const ff = $$('.c-ff', d).filter(x => x.checked).length, dp = $$('.c-d', d).filter(x => x.checked).length, j = S.jornadas[$('#c-jor', d).value] || {}, nt = +j.diasTrab || 5, nd = +j.diasDesc || 2;
      const av = []; if (ff > nd) av.push(`${ff} dias de folga fixa — a jornada prevê ${nd} folgas por semana.`); if (dp && dp < nt) av.push(`Só ${dp} dia(s) marcados em Disponibilidade, mas a jornada prevê ${nt} dias de trabalho: a pessoa ficaria com folgas a mais. Se esses são dias de folga, marque-os em “Folga fixa”.`);
      $('#c-ffav', d).innerHTML = av.map(x => `<span class="chip bad">${esc(x)}</span>`).join(' '); };
    $$('.c-ff, .c-d', d).forEach(x => x.addEventListener('change', ffav)); $('#c-jor', d).addEventListener('change', ffav); ffav();
    ['c-dm', 'c-dn', 'c-dr', 'c-sexo', 'c-un'].forEach(id => { const x = $('#' + id, d); x.addEventListener('change', prev); x.addEventListener('input', prev); }); prev();
    $('#c-cargo', d).onchange = e => { const cg = S.cargos[e.target.value]; if (cg && !$$('.c-f', d).some(x => x.checked)) $$('.c-f', d).forEach(x => x.checked = (cg.funcoesPadrao || []).includes(x.value)); };
  };
  return dialogo({ titulo: novo ? 'Novo colaborador' : c.nome, largura: 'min(860px,96vw)', corpo, aoAbrir: preparar, botoes: [{ texto: 'Cancelar' }, { texto: 'Salvar', cls: 'pri', acao: async d => {
    if (!val(d, 'c-nome')) { toast('Informe o nome.'); return false; }
    if (!val(d, 'c-cargo')) { toast('Selecione o cargo.'); return false; }
    const dados = { ...c, nome: val(d, 'c-nome'), unidade: val(d, 'c-un'), sexo: val(d, 'c-sexo'), admissao: val(d, 'c-adm'), cargo: val(d, 'c-cargo'), contrato: val(d, 'c-contr'), situacao: val(d, 'c-sit'),
      jornadaId: val(d, 'c-jor'), entradaFixa: val(d, 'c-ent'), funcoes: $$('.c-f', d).filter(x => x.checked).map(x => x.value),
      disponibilidade: { dias: $$('.c-d', d).filter(x => x.checked).map(x => +x.value), ini: val(d, 'c-di'), fim: val(d, 'c-df') }, restricoes: val(d, 'c-res'), observacoes: val(d, 'c-obs'), competenciasSugeridas: false, demonstrativo: false };
    if (!dados.funcoes.length) { toast('Marque ao menos uma competência.'); return false; }
    dados.folgaFixa = $$('.c-ff', d).filter(x => x.checked).map(x => +x.value);
    { const j = S.jornadas[dados.jornadaId] || {}, nt = +j.diasTrab || 5; if (dados.disponibilidade.dias.length && dados.disponibilidade.dias.length < nt && !(await dialogo({ titulo: 'Conferir disponibilidade', corpo: `<p>Disponibilidade com só <b>${dados.disponibilidade.dias.length} dia(s)</b>, mas a jornada prevê <b>${nt} dias de trabalho</b>. A pessoa vai ficar com folgas a mais.</p><p>Se esses são os dias de <b>folga</b>, volte e marque-os em “Folga fixa na semana”.</p>`, botoes: [{ texto: 'Voltar e corrigir', valor: false }, { texto: 'Salvar assim mesmo', cls: 'danger', valor: true }] }))) return false; }
    const dm = val(d, 'c-dm');
    if (dm === 'ciclo') { const ref = val(d, 'c-dr'), n = +val(d, 'c-dn'); if (!ref || C.dow(ref) !== 0) { toast('No rodízio, informe uma data de referência que seja domingo.'); return false; } if (!(n >= 1 && n <= 8)) { toast('Informe o ciclo do rodízio (1 a 8 semanas).'); return false; } dados.domingos = { modo: 'ciclo', cada: n, ref, confirmado: true, origem: (c.domingos || {}).origem || 'manual' }; }
    else if (dm === 'todos') dados.domingos = { modo: 'todos', confirmado: true, origem: (c.domingos || {}).origem || 'manual' };
    else dados.domingos = null;
    const id = c.id || ('col-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    let jus = ''; if (!novo) { jus = await pedirJustificativa('Motivo da alteração', 'Informe o motivo da alteração no cadastro.', c.situacao !== 'inativo' && dados.situacao === 'inativo'); if (jus === null) return false; }
    return await gravar('colaboradores', id, dados, { acao: novo ? 'inclusão' : (c.situacao !== 'inativo' && dados.situacao === 'inativo' ? 'inativação' : 'alteração'), justificativa: jus }) ? true : false;
  } }] });
}
async function transferir(c) {
  const corpo = `<p>${esc(c.nome)} está na unidade <b>${esc(c.unidade)}</b>.</p><div class="grid">${sel('t-un', 'Nova unidade', unidadesOrd().filter(u => u.cod !== c.unidade).map(u => [u.cod, u.cod + ' — ' + u.nome]), '')}${campo('t-dt', 'A partir de', hoje(), { tipo: 'date' })}</div><label for="t-j" style="margin-top:10px">Justificativa (obrigatória)</label><textarea id="t-j"></textarea>`;
  await dialogo({ titulo: 'Transferir colaborador', corpo, botoes: [{ texto: 'Cancelar' }, { texto: 'Transferir', cls: 'pri', acao: async d => {
    const j = val(d, 't-j'); if (j.length < 5) { toast('Informe a justificativa.'); return false; }
    const novaUn = val(d, 't-un'), dt = val(d, 't-dt');
    const ok = await gravar('colaboradores', c.id, { ...c, unidade: novaUn }, { acao: `transferência ${c.unidade} → ${novaUn} em ${C.fmtData(dt)}`, justificativa: j });
    if (ok) await gravar('ocorrencias', 'oc-' + Date.now().toString(36), { colaborador: c.id, tipo: 'transferencia', inicio: dt, fim: dt, de: c.unidade, para: novaUn, obs: j, ativo: true }, { acao: 'inclusão', justificativa: j });
    return ok;
  } }] });
}

/* ---------------- CARGOS E FUNÇÕES ---------------- */
const DEMANDAS = [['balcao', 'Calculada pelos cupons — balcão'], ['caixa', 'Calculada pelos cupons — caixa'], ['fixa', 'Só pela cobertura mínima']];
function vCargos(el) {
  const fs = funcoesL(), cs = lista('cargos').sort((a, b) => a.nome.localeCompare(b.nome)), cols = lista('colaboradores').filter(c => c.situacao !== 'inativo');
  el.innerHTML = `<div class="top"><div><h1>Cargos e funções</h1><div class="sub">Cargo é o registro contratual. Função é a atividade que a pessoa sabe exercer; uma pessoa pode ter várias.</div></div></div>
  <div class="cols"><div class="card"><div class="top" style="margin:0"><h2 style="margin:0">Funções (competências)</h2><button class="sm pri" id="nf">+ Função</button></div>
  <table><thead><tr><th>Função</th><th>Como a necessidade é calculada</th><th class="n">Pessoas aptas</th><th></th></tr></thead><tbody>
  ${fs.map(f => `<tr><td><b>${esc(f.nome)}</b>${f.critica ? ' <span class="chip bad">crítica</span>' : ''}<br><small>${esc(f.descricao || '')}</small></td><td><small>${esc((DEMANDAS.find(x => x[0] === f.demanda) || [, '—'])[1])}</small></td><td class="n">${cols.filter(c => (c.funcoes || []).includes(f.id)).length}</td><td><button class="sm" data-f="${esc(f.id)}">Editar</button></td></tr>`).join('')}</tbody></table></div>
  <div class="card"><div class="top" style="margin:0"><h2 style="margin:0">Cargos</h2><button class="sm pri" id="nc">+ Cargo</button></div>
  <table><thead><tr><th>Cargo</th><th>Funções sugeridas ao cadastrar</th><th class="n">Ativos</th><th></th></tr></thead><tbody>
  ${cs.map(c => `<tr><td><b>${esc(c.nome)}</b></td><td>${(c.funcoesPadrao || []).map(x => `<span class="chip">${esc(nomeFuncao(x))}</span>`).join('')}</td><td class="n">${cols.filter(x => x.cargo === c.id).length}</td><td><button class="sm" data-c="${esc(c.id)}">Editar</button></td></tr>`).join('')}</tbody></table></div></div>`;
  $('#nf', el).onclick = () => formFuncao(null); $('#nc', el).onclick = () => formCargo(null);
  $$('[data-f]', el).forEach(b => b.onclick = () => formFuncao(S.funcoes[b.dataset.f]));
  $$('[data-c]', el).forEach(b => b.onclick = () => formCargo(S.cargos[b.dataset.c]));
}
async function formFuncao(f) {
  const novo = !f; f = f || { nome: '', demanda: 'fixa', critica: false, descricao: '' };
  await dialogo({ titulo: novo ? 'Nova função' : f.nome, corpo: `<div class="grid">${campo('f-n', 'Nome', f.nome, { cls: 'w2' })}${sel('f-d', 'Necessidade', DEMANDAS, f.demanda)}<div><label class="chk" style="margin-top:26px"><input type="checkbox" id="f-c" ${f.critica ? 'checked' : ''}>Função crítica</label></div>${area('f-ds', 'Descrição', f.descricao || '')}</div>`,
    botoes: [{ texto: 'Cancelar' }, { texto: 'Salvar', cls: 'pri', acao: async d => { const n = val(d, 'f-n'); if (!n) { toast('Informe o nome.'); return false; } const id = f.id || slug(n); if (novo && S.funcoes[id]) { toast('Já existe.'); return false; }
      return await gravar('funcoes', id, { ...f, nome: n, demanda: val(d, 'f-d'), critica: val(d, 'f-c'), descricao: val(d, 'f-ds') }, { acao: novo ? 'inclusão' : 'alteração' }); } }] });
}
async function formCargo(c) {
  const novo = !c; c = c || { nome: '', funcoesPadrao: [] };
  await dialogo({ titulo: novo ? 'Novo cargo' : c.nome, corpo: `${campo('g-n', 'Nome do cargo', c.nome)}<h3>Funções sugeridas</h3><div class="grid">${funcoesL().map(f => `<label class="chk"><input type="checkbox" class="g-f" value="${esc(f.id)}" ${(c.funcoesPadrao || []).includes(f.id) ? 'checked' : ''}>${esc(f.nome)}</label>`).join('')}</div>`,
    botoes: [{ texto: 'Cancelar' }, { texto: 'Salvar', cls: 'pri', acao: async d => { const n = val(d, 'g-n'); if (!n) { toast('Informe o nome.'); return false; } const id = c.id || slug(n);
      return await gravar('cargos', id, { ...c, nome: n, funcoesPadrao: $$('.g-f', d).filter(x => x.checked).map(x => x.value) }, { acao: novo ? 'inclusão' : 'alteração' }); } }] });
}

/* ---------------- JORNADAS E REGRAS ---------------- */
const REGRAS_DEF = [
  ['maxDiariaMin', 'Limite de trabalho por dia', 'hhmm', 'Constituição, art. 7º, XIII (redação da EC 141/2026): 8 h diárias', 'expresso'],
  ['cctAmpliaDiaria', 'Norma coletiva autoriza ampliar a jornada diária', 'bool', 'EC 141/2026, art. 7º; Portaria MTE 2.041/2026, art. 2º — depende de convenção ou acordo coletivo', 'validar'],
  ['maxDiariaCCTMin', 'Limite diário autorizado pela norma coletiva', 'hhmm', 'Conforme a cláusula da norma coletiva cadastrada', 'validar'],
  ['tetoSemanalMin', 'Teto semanal de trabalho', 'hhmm', 'Portaria MTE 2.041/2026, art. 16: 42 h até 15/12/2027; 40 h a partir de 16/12/2027', 'expresso'],
  ['repousosSemana', 'Repousos semanais (dias de 24 h)', 'n', 'Portaria MTE 2.041/2026, art. 4º', 'expresso'],
  ['interjornadaMin', 'Descanso mínimo entre jornadas', 'hhmm', 'CLT, art. 66 (11 h); a portaria (art. 4º, §2º) manda preservá-lo além dos repousos', 'expresso'],
  ['maxDiasSeguidos', 'Máximo de dias seguidos de trabalho', 'n', 'Portaria MTE 2.041/2026, art. 4º, §3º (regime compensatório); TST, Tema 265', 'validar'],
  ['domingoJanelaSemanas', 'Folga em domingo ao menos 1 vez a cada (semanas)', 'n', 'Portaria MTE 2.041/2026, art. 5º, §4º (comércio)', 'validar'],
  ['aplicarRegraMulher', 'Aplicar revezamento dominical das empregadas', 'bool', 'Portaria MTE 2.041/2026, art. 5º, §3º; CLT, art. 386', 'validar'],
  ['domingoMulherSemanas', 'Empregadas: folga em domingo a cada (semanas)', 'n', 'Interpretação de “quinzenal” — validar', 'validar'],
  ['intervaloMinAposEntrada', 'Intervalo começa no mínimo após a entrada', 'hhmm', 'Parâmetro operacional (o gerador põe o intervalo no menor movimento)', 'operacional'],
  ['intervaloMaxAposEntrada', 'Intervalo começa no máximo após a entrada', 'hhmm', 'Parâmetro operacional', 'operacional'],
  ['permitirFolgasSeguidas', 'Permitir folgas em dias seguidos (desmarcado = o gerador evita duas folgas consecutivas da mesma pessoa)', 'bool', 'Critério operacional de distribuição das folgas', 'operacional'],
  ['maxFolgasTurnoDia', 'Máximo de pessoas do mesmo turno de folga no mesmo dia (0 = automático, pelo equilíbrio da semana)', 'num', 'Critério operacional de distribuição das folgas', 'operacional'],
  ['maxFolgasDia', 'Máximo de pessoas de folga no mesmo dia (0 = automático)', 'num', 'Critério operacional de distribuição das folgas', 'operacional'],
];
const PESOS_DEF = [['desejavel', 'Falta na necessidade estimada', 10], ['excesso', 'Pessoas além da necessidade', 1], ['variacao', 'Mudança de horário na semana', 4], ['domingo', 'Trabalho no domingo (preferência de folga)', 15],
  ['folgaTurno', 'Folgas juntas no mesmo turno', 60], ['folgaDia', 'Folgas concentradas no mesmo dia', 15], ['folgaSeguida', 'Folgas em dias seguidos', 600]];
function vJornadas(el) {
  const js = Object.values(S.jornadas), r = regras(), cols = lista('colaboradores');
  const fmtR = (tp, v, k) => tp === 'bool' ? (v ? 'Sim' : 'Não') : tp === 'hhmm' ? C.hhmm(v) : /^maxFolgas/.test(k) && !+v ? 'automático' : String(v ?? '—');
  el.innerHTML = `<div class="top"><div><h1>Jornadas de trabalho</h1><div class="sub">Modelos de jornada usados pelos colaboradores e pelo gerador de escalas.</div></div><div class="bar"><button class="pri" id="nj">+ Nova jornada</button></div></div>
  <div class="scroll"><table class="stack"><thead><tr><th>Jornada</th><th>Modelo</th><th class="n">Trabalho por dia</th><th class="n">Intervalo</th><th class="n">Na loja</th><th class="n">Dias trab./desc.</th><th class="n">Semanal</th><th class="n">Pessoas</th><th></th></tr></thead><tbody>
  ${js.map(j => { const lim = r.cctAmpliaDiaria ? r.maxDiariaCCTMin : r.maxDiariaMin; const acima = lim && j.diariaMin > lim;
    return `<tr><td><b>${esc(j.nome)}</b>${acima ? ' <span class="chip bad">acima do limite diário configurado</span>' : ''}<br><small>${esc(j.obs || '')}</small></td><td>${esc(j.modelo || '')}</td><td class="n">${C.hhmm(j.diariaMin)}</td><td class="n">${j.intervaloMin} min</td><td class="n">${C.hhmm(C.duracao(j))}</td><td class="n">${j.diasTrab}/${j.diasDesc}</td><td class="n">${C.hhmm(j.diariaMin * j.diasTrab)}</td><td class="n">${cols.filter(c => c.jornadaId === j.id && c.situacao !== 'inativo').length}</td><td><button class="sm" data-j="${esc(j.id)}">Editar</button></td></tr>`; }).join('')}</tbody></table></div>
  <h2>Regras trabalhistas parametrizadas</h2>
  <p>O gerador e o validador usam estes valores. Itens marcados “validar” dependem de confirmação do jurídico ou da norma coletiva; nenhuma configuração é presumida como correta.</p>
  ${!r.cctAmpliaDiaria && js.some(j => j.diariaMin > r.maxDiariaMin) ? `<div class="banner red">A jornada de referência (8h24 por dia) está acima do limite diário de ${C.hhmm(r.maxDiariaMin)}. Sem norma coletiva que autorize, as escalas com ela ficam com bloqueio legal. Quando houver a cláusula, marque abaixo.</div>` : ''}
  <div class="scroll"><table class="stack"><thead><tr><th>Regra</th><th>Valor</th><th>Base</th><th>Situação</th></tr></thead><tbody>
  ${REGRAS_DEF.map(([k, nome, tp, base, st]) => `<tr><td>${esc(nome)}</td><td class="n"><b>${esc(fmtR(tp, r[k], k))}</b></td><td><small>${esc(base)}</small></td><td><span class="chip ${st === 'expresso' ? 'ok' : st === 'validar' ? 'demo' : ''}">${st === 'expresso' ? 'texto legal' : st === 'validar' ? 'validar' : 'operacional'}</span></td></tr>`).join('')}</tbody></table></div>
  <div class="bar" style="margin-top:10px"><button id="er">Editar regras</button></div>
  ${(() => { const us = unidadesOrd().filter(u => u.regras && Object.keys(u.regras).length); return us.length ? `<h2>Unidades com regras próprias</h2><ul>${us.map(u => `<li><b>${esc(u.cod)} — ${esc(u.nome)}</b>: ${Object.keys(u.regras).filter(k => k !== 'pesos').map(k => esc((REGRAS_DEF.find(x => x[0] === k) || [k, k])[1])).concat(Object.keys(u.regras.pesos || {}).map(k => 'peso: ' + esc((PESOS_DEF.find(x => x[0] === k) || [k, k])[1]))).join('; ')}${u.regrasObs ? ` <small>(${esc(u.regrasObs)})</small>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Nenhuma unidade tem regras próprias. Para criar, edite a unidade em Unidades.</p>'; })()}`;
  $('#nj', el).onclick = () => formJornada(null);
  $$('[data-j]', el).forEach(b => b.onclick = () => formJornada(S.jornadas[b.dataset.j]));
  $('#er', el).onclick = formRegras;
}
async function formJornada(j) {
  const novo = !j; j = j || { nome: '', diariaMin: 480, intervaloMin: 60, diasTrab: 5, diasDesc: 2, modelo: '5x2', ativa: true };
  const corpo = `<div class="grid">${campo('j-n', 'Nome', j.nome, { cls: 'w2' })}${sel('j-m', 'Modelo de escala', [['5x2', '5x2'], ['6x1', '6x1'], ['12x36', '12x36'], ['outro', 'Outro']], j.modelo)}
  ${campo('j-d', 'Trabalho efetivo por dia (hh:mm)', C.hhmm(j.diariaMin), { tipo: 'time' })}${campo('j-i', 'Intervalo (minutos)', j.intervaloMin, { tipo: 'number', attrs: 'min="0" step="5"' })}
  ${campo('j-dt', 'Dias trabalhados por semana', j.diasTrab, { tipo: 'number', attrs: 'min="1" max="7"' })}${campo('j-dd', 'Dias de descanso por semana', j.diasDesc, { tipo: 'number', attrs: 'min="0" max="6"' })}
  ${campo('j-e', 'Entrada de referência (opcional)', j.entradaRef || '', { tipo: 'time' })}${campo('j-s', 'Saída de referência (opcional)', j.saidaRef || '', { tipo: 'time' })}${area('j-o', 'Observações', j.obs || '')}</div><p class="muted" id="j-res"></p>`;
  const preparar = d => { const up = () => { const dm = C.toMin(val(d, 'j-d')) || 0, i = +val(d, 'j-i') || 0, dt = +val(d, 'j-dt') || 0; $('#j-res', d).textContent = `Permanência na loja: ${C.hhmm(dm + i)} por dia · ${C.hhmm(dm * dt)} de trabalho por semana.`; }; $$('input', d).forEach(x => x.oninput = up); up(); };
  return dialogo({ titulo: novo ? 'Nova jornada' : j.nome, corpo, aoAbrir: preparar, botoes: [{ texto: 'Cancelar' }, { texto: 'Salvar', cls: 'pri', acao: async d => {
    const n = val(d, 'j-n'), dm = C.toMin(val(d, 'j-d')); if (!n || !dm) { toast('Preencha nome e carga diária.'); return false; }
    const dt = +val(d, 'j-dt'), dd = +val(d, 'j-dd'); if (dt + dd > 7) { toast('Dias trabalhados + descanso não pode passar de 7.'); return false; }
    const id = j.id || slug(n);
    return await gravar('jornadas', id, { ...j, nome: n, modelo: val(d, 'j-m'), diariaMin: dm, intervaloMin: +val(d, 'j-i') || 0, diasTrab: dt, diasDesc: dd, semanalMin: dm * dt, entradaRef: val(d, 'j-e'), saidaRef: val(d, 'j-s'), obs: val(d, 'j-o') }, { acao: novo ? 'inclusão' : 'alteração' });
  } }] });
}
async function formRegras() {
  const r = regras(), pe = r.pesos || {};
  const corpo = `<div class="grid">${REGRAS_DEF.map(([k, nome, tp]) => tp === 'bool' ? `<div class="w2"><label class="chk"><input type="checkbox" id="r-${k}" ${r[k] ? 'checked' : ''}>${esc(nome)}</label></div>` : campo('r-' + k, nome, tp === 'hhmm' ? C.hhmm(r[k]) : r[k] ?? '', { tipo: tp === 'hhmm' ? 'text' : 'number', attrs: tp === 'hhmm' ? 'pattern="[0-9]{1,3}:[0-9]{2}" placeholder="hh:mm"' : 'min="0"' })).join('')}</div>
  <h3>Pesos do gerador (critérios de otimização)</h3><div class="grid">${campo('w-des', 'Falta na necessidade estimada', pe.desejavel ?? 10, { tipo: 'number' })}${campo('w-exc', 'Pessoas além da necessidade', pe.excesso ?? 1, { tipo: 'number' })}${campo('w-var', 'Mudança de horário na semana', pe.variacao ?? 4, { tipo: 'number' })}${campo('w-dom', 'Trabalho no domingo (preferência de folga)', pe.domingo ?? 15, { tipo: 'number' })}${campo('w-ft', 'Folgas juntas no mesmo turno', pe.folgaTurno ?? 60, { tipo: 'number' })}${campo('w-fd', 'Folgas concentradas no mesmo dia', pe.folgaDia ?? 15, { tipo: 'number' })}${campo('w-fs', 'Folgas em dias seguidos', pe.folgaSeguida ?? 600, { tipo: 'number' })}</div>`;
  await dialogo({ titulo: 'Regras trabalhistas e pesos', largura: 'min(860px,96vw)', corpo, botoes: [{ texto: 'Cancelar' }, { texto: 'Salvar', cls: 'pri', acao: async d => {
    const n = { ...r }; for (const [k, , tp] of REGRAS_DEF) { const v = val(d, 'r-' + k); n[k] = tp === 'bool' ? v : tp === 'hhmm' ? C.toMin(v) : +v; if (tp === 'hhmm' && n[k] == null) { toast('Use hh:mm em ' + k); return false; } }
    n.pesos = { desejavel: +val(d, 'w-des'), excesso: +val(d, 'w-exc'), variacao: +val(d, 'w-var'), domingo: +val(d, 'w-dom'), folgaTurno: +val(d, 'w-ft'), folgaDia: +val(d, 'w-fd'), folgaSeguida: +val(d, 'w-fs') };
    const jus = await pedirJustificativa('Motivo da alteração das regras', 'Regras trabalhistas mudam o resultado de todas as escalas. Registre o motivo (por exemplo, a cláusula da norma coletiva).'); if (jus === null) return false;
    return await gravar('config', 'regras', n, { acao: 'alteração de regras', justificativa: jus });
  } }] });
}

/* ---------------- REGRAS DE FOLGA DA UNIDADE ---------------- */
const TIPOS_RF = [['naoJuntos', 'Não folgar no mesmo dia'], ['minPresentes', 'Pelo menos N trabalhando'], ['diaFixo', 'Folga fixa nestes dias'], ['diaProibido', 'Não folgar nestes dias']];
const DIAS_RF = [1, 2, 3, 4, 5, 6, 0];
function descRegraFolga(r) {
  const nomes = (r.pessoas || []).map(id => (S.colaboradores[id] || {}).nome || id).join(', ');
  const dias = r.dias && r.dias.length ? ' — ' + DIAS_RF.filter(k => r.dias.includes(k)).map(k => C.DOW[k]).join(', ') : ' — todos os dias';
  const t = r.tipo === 'naoJuntos' ? `${nomes}: não folgar no mesmo dia` : r.tipo === 'minPresentes' ? `${nomes}: pelo menos ${r.min || 1} trabalhando` : r.tipo === 'diaFixo' ? `${nomes}: folga fixa` : `${nomes}: não folgar`;
  return `${t}${dias} · ${r.forca === 'preferencia' ? 'preferência' : 'obrigatória'}${r.motivo ? ' · ' + r.motivo : ''}${r.ativo === false ? ' · (desativada)' : ''}`;
}
async function formRegrasFolga(cod) {
  const un = S.unidades[cod]; if (!un) return;
  const cols = lista('colaboradores').filter(c => c.unidade === cod && c.situacao !== 'inativo').sort((a, b) => a.nome.localeCompare(b.nome));
  let regras = JSON.parse(JSON.stringify(un.regrasFolga || []));
  const card = (r, i) => {
    const fora = (r.pessoas || []).filter(id => !cols.some(c => c.id === id));
    return `<div class="card rf" data-i="${i}" style="margin-bottom:10px">
    <div class="grid">${sel('rf-t-' + i, 'Tipo de regra', TIPOS_RF, r.tipo || 'naoJuntos')}${sel('rf-f-' + i, 'Força', [['obrigatoria', 'Obrigatória — o gerador não quebra'], ['preferencia', 'Preferência — pode ceder se necessário']], r.forca || 'obrigatoria')}
    ${campo('rf-m-' + i, 'Quantos precisam estar trabalhando', r.min || 1, { tipo: 'number', attrs: 'min="1"', cls: 'rf-min' })}
    ${campo('rf-mo-' + i, 'Motivo', r.motivo || '', { cls: 'w2' })}</div>
    <p class="muted" style="margin:6px 0 2px">Colaboradores</p><div class="grid">${cols.map(c => `<label class="chk"><input type="checkbox" class="rf-p" value="${esc(c.id)}" ${(r.pessoas || []).includes(c.id) ? 'checked' : ''}>${esc(c.nome)}</label>`).join('')}</div>
    ${fora.length ? `<div class="banner">Esta regra inclui pessoa(s) que não estão mais ativas nesta unidade: ${fora.map(id => esc((S.colaboradores[id] || {}).nome || id)).join(', ')}. Elas serão retiradas ao salvar.</div>` : ''}
    <p class="muted" style="margin:6px 0 2px">Dias em que vale (nenhum marcado = todos os dias)</p><div class="grid">${DIAS_RF.map(k => `<label class="chk"><input type="checkbox" class="rf-d" value="${k}" ${(r.dias || []).includes(k) ? 'checked' : ''}>${C.DOW[k]}</label>`).join('')}</div>
    <div class="bar" style="margin-top:6px"><label class="chk"><input type="checkbox" class="rf-a" ${r.ativo !== false ? 'checked' : ''}>Ativa</label><button type="button" class="sm danger rf-del">Excluir regra</button></div></div>`;
  };
  const ler = d => $$('.rf', d).map(cd => { const i = cd.dataset.i; return { id: (regras[i] && regras[i].id) || ('rf-' + Date.now().toString(36) + i), tipo: val(cd, 'rf-t-' + i), forca: val(cd, 'rf-f-' + i), min: +val(cd, 'rf-m-' + i) || 1, motivo: val(cd, 'rf-mo-' + i).trim(),
    pessoas: $$('.rf-p', cd).filter(x => x.checked).map(x => x.value), dias: $$('.rf-d', cd).filter(x => x.checked).map(x => +x.value), ativo: $('.rf-a', cd).checked }; });
  const desenhar = d => { const box = $('#rf-lista', d); box.innerHTML = regras.length ? regras.map(card).join('') : '<p class="muted">Nenhuma regra de folga nesta unidade.</p>'; ligar(d); };
  const ligar = d => {
    $$('.rf', d).forEach(cd => { const i = cd.dataset.i, t = $('#rf-t-' + i, cd), mn = cd.querySelector('.rf-min');
      const up = () => { if (mn) mn.style.display = t.value === 'minPresentes' ? '' : 'none'; }; t.onchange = up; up();
      $('.rf-del', cd).onclick = () => { regras = ler(d); regras.splice(+i, 1); desenhar(d); }; });
  };
  await dialogo({ titulo: `Regras de folga — ${cod} ${un.nome}`, largura: 'min(860px,96vw)',
    corpo: `<p class="muted">Combinações de folga específicas desta loja. Exemplo: dois vendedores de destaque que não podem folgar no mesmo dia. <b>Obrigatória</b>: o gerador não quebra (só cede a regras legais, e avisa). <b>Preferência</b>: o gerador evita, mas pode ceder para cumprir a cobertura mínima. Toda escala mostra alerta quando uma regra não é cumprida, inclusive em edição manual.</p>
    <div id="rf-lista"></div><button type="button" class="sm" id="rf-nova">+ Nova regra</button>`,
    aoAbrir: d => { desenhar(d); $('#rf-nova', d).onclick = () => { regras = ler(d); regras.push({ tipo: 'naoJuntos', forca: 'obrigatoria', pessoas: [], dias: [], ativo: true }); desenhar(d); }; },
    botoes: [{ texto: 'Cancelar' }, { texto: 'Salvar regras', cls: 'pri', acao: async d => {
      const novas = ler(d);
      for (const [n, r] of novas.entries()) {
        const minP = r.tipo === 'naoJuntos' || r.tipo === 'minPresentes' ? 2 : 1;
        if (r.pessoas.length < minP) { toast(`Regra ${n + 1}: marque ${minP === 2 ? 'pelo menos 2 colaboradores' : 'pelo menos 1 colaborador'}.`); return false; }
        if ((r.tipo === 'diaFixo' || r.tipo === 'diaProibido') && !r.dias.length) { toast(`Regra ${n + 1}: marque os dias.`); return false; }
        if (r.tipo === 'minPresentes' && r.min > r.pessoas.length) { toast(`Regra ${n + 1}: o mínimo é maior que o número de pessoas marcadas.`); return false; }
        if (r.tipo !== 'minPresentes') delete r.min;
      }
      const jus = await pedirJustificativa('Motivo da alteração', 'Por que as regras de folga desta unidade estão mudando?', false); if (jus === null) return false;
      return await gravar('unidades', cod, { ...S.unidades[cod], regrasFolga: novas }, { acao: 'regras de folga alteradas', justificativa: jus, resumo: { antes: (un.regrasFolga || []).map(descRegraFolga).join(' | ') || 'nenhuma', depois: novas.map(descRegraFolga).join(' | ') || 'nenhuma' } }) ? true : false;
    } }] });
}

/* ---------------- VISÃO DOS DOMINGOS DA UNIDADE ---------------- */
async function verDomingos(cod) {
  const un = S.unidades[cod]; if (!un) return;
  const ordem = new Map((un.ordemEscala || []).map((id, i) => [id, i]));
  const cols = lista('colaboradores').filter(c => c.unidade === cod && c.situacao !== 'inativo').sort((a, b) => (ordem.has(a.id) ? ordem.get(a.id) : 999) - (ordem.has(b.id) ? ordem.get(b.id) : 999) || a.nome.localeCompare(b.nome));
  const r = regrasUnidade(cod), jan = +r.domingoJanelaSemanas || 3, jm = +r.domingoMulherSemanas || 2;
  let d0 = C.addDays(C.monday(UI.semana || hoje()), 6); const doms = []; for (let i = 0; i < 8; i++) doms.push(C.addDays(d0, 7 * i));
  const occ = lista('ocorrencias').filter(o => o.ativo !== false && ['ferias', 'atestado', 'licenca', 'afastamento', 'falta'].includes(o.tipo));
  const ausente = (id, d) => occ.find(o => o.colaborador === id && o.inicio <= d && (o.fim || o.inicio) >= d);
  const aviso = c => { const dm = c.domingos; if (!dm || dm.modo !== 'ciclo') return ''; if (+dm.cada > jan) return `ciclo de ${dm.cada} semanas acima da regra configurada (${jan})`; if (c.sexo === 'F' && r.aplicarRegraMulher && +dm.cada > jm) return `empregada: regra de domingo alternado (a cada ${jm})`; return ''; };
  const linhas = cols.map(c => `<tr><td><b>${esc(c.nome)}</b><br><small>${c.domingos ? (c.domingos.modo === 'todos' ? 'todos os domingos' : `a cada ${c.domingos.cada} semanas`) + (c.domingos.origem === 'planilha-dez-2026' && !c.domingos.confirmado ? ' · da planilha, a confirmar' : '') : '<span class="muted">sem rodízio</span>'}</small>${aviso(c) ? `<br><span class="chip bad">${esc(aviso(c))}</span>` : ''}</td>
    ${doms.map(d => { const a = ausente(c.id, d), f = C.domingoFolga(c.domingos, d); return `<td class="n ${a ? 'A' : f === true ? 'F' : f === false ? 'T' : ''}">${a ? esc(a.tipo) : f === true ? 'Folga' : f === false ? 'Trabalha' : '?'}</td>`; }).join('')}</tr>`).join('');
  const tot = doms.map(d => { const fol = cols.filter(c => ausente(c.id, d) || C.domingoFolga(c.domingos, d) === true).length, tra = cols.filter(c => !ausente(c.id, d) && C.domingoFolga(c.domingos, d) === false).length, sem = cols.length - fol - tra; return { fol, tra, sem }; });
  await dialogo({ titulo: `Domingos — ${cod} ${un.nome}`, largura: 'min(1000px,96vw)', corpo: `<p class="muted">Domingos de folga pelo rodízio cadastrado em cada colaborador (Colaboradores → Editar → Domingos de folga), com férias e afastamentos. “?” = sem rodízio: o gerador escolhe. Domingo ${un.funcionamento && un.funcionamento.dom && un.funcionamento.dom.aberto === false ? 'fechado' : 'aberto ' + esc((un.funcionamento.dom || {}).abre || '') + '–' + esc((un.funcionamento.dom || {}).fecha || '')}.</p>
    <div class="scroll"><table class="esc dg"><thead><tr><th>Colaborador</th>${doms.map(d => `<th>${C.fmtData(d).slice(0, 5)}</th>`).join('')}</tr></thead><tbody>${linhas}
    <tr class="fol"><td><b>De folga ou ausente</b></td>${tot.map(t => `<td class="n">${t.fol}</td>`).join('')}</tr>
    <tr class="fol"><td><b>Trabalhando pelo rodízio</b></td>${tot.map(t => `<td class="n ${t.tra === 0 && !t.sem ? 'ruim' : ''}">${t.tra}</td>`).join('')}</tr>
    <tr class="fol"><td><b>Sem rodízio definido</b></td>${tot.map(t => `<td class="n">${t.sem}</td>`).join('')}</tr></tbody></table></div>`,
    botoes: [{ texto: 'Fechar' }] });
}
