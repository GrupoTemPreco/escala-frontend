/* ===== BASE DA INTERFACE: estado, banco de dados, utilitários, gráficos ===== */
const C = window.Core;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const num = (v, d = 0) => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d });
const hoje = () => new Date().toISOString().slice(0, 10);
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || ('id-' + Date.now());
const lsGet = (k, d) => { try { const v = localStorage.getItem('sige:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem('sige:' + k, JSON.stringify(v)); } catch (e) { } };

const COLECOES = ['unidades', 'funcoes', 'cargos', 'jornadas', 'colaboradores', 'feriados', 'ocorrencias', 'escalas', 'vendas'];
const S = { db: null, user: null, uid: null, podeEscrever: true, estado: 'carregando', nomes: {}, base: null, regras: null, historico: [], recebidas: new Set() };
COLECOES.forEach(c => S[c] = {});
const UI = { un: lsGet('un', '02'), semana: lsGet('semana', C.monday(hoje())), esc: null, sim: null, gerando: null };

/* ---------- avisos ---------- */
function toast(msg) { const d = document.createElement('div'); d.textContent = msg; $('#toast').appendChild(d); setTimeout(() => d.remove(), 4200); }

/* ---------- diálogo (substitui alert/confirm/prompt, que o navegador bloqueia aqui) ---------- */
function dialogo({ titulo, corpo, botoes = [], largura, aoAbrir }) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    if (largura) d.style.width = largura;
    d.innerHTML = `<div class="dlg-h"><h3 style="margin:0">${esc(titulo)}</h3><button class="sm" data-x aria-label="Fechar">✕</button></div><div class="dlg-b">${corpo}</div><div class="dlg-f"></div>`;
    const f = d.querySelector('.dlg-f');
    for (const b of botoes) {
      const el = document.createElement('button'); el.textContent = b.texto; if (b.cls) el.className = b.cls;
      el.onclick = async () => { if (b.acao) { const r = await b.acao(d); if (r === false) return; res(r === undefined ? b.valor : r); } else res(b.valor); d.close(); d.remove(); };
      f.appendChild(el);
    }
    d.querySelector('[data-x]').onclick = () => { res(null); d.close(); d.remove(); };
    d.addEventListener('cancel', () => { res(null); d.remove(); });
    document.body.appendChild(d); d.showModal();
    if (aoAbrir) { try { aoAbrir(d); } catch (e) { console.error(e); } }
    const first = d.querySelector('.dlg-b input,.dlg-b select,.dlg-b textarea'); first && first.focus();
  });
}
async function pedirJustificativa(titulo, texto, obrigatoria = true) {
  return dialogo({ titulo, corpo: `<p>${esc(texto)}</p><label for="jus">Justificativa${obrigatoria ? ' (obrigatória)' : ''}</label><textarea id="jus" maxlength="500"></textarea>`,
    botoes: [{ texto: 'Cancelar', valor: null }, { texto: 'Confirmar', cls: 'pri', acao: d => { const v = d.querySelector('#jus').value.trim(); if (obrigatoria && v.length < 5) { toast('Escreva a justificativa (mínimo 5 caracteres).'); return false; } return v || '—'; } }] });
}

/* ---------- banco de dados ---------- */
let renderPend = false;
function agendarRender() { if (renderPend) return; renderPend = true; requestAnimationFrame(() => { renderPend = false; render(); }); }

async function iniciarDados() {
  /* ADAPTADO: a base de vendas vem da API (não fica pública nos arquivos do site).
     Correção: quando a base chega depois do banco, a demanda já calculada (com vendas vazias) é descartada. */
  window.ESCALA_BASE_VENDAS().then(j => { S.base = j; invalidar('vendas'); agendarRender(); }).catch(() => { S.base = { lotes: [] }; S.erroBase = true; agendarRender(); });
  const timer = setTimeout(() => { if (S.estado === 'carregando') { S.estado = 'lento'; agendarRender(); } }, 10000);
  let db = null;
  try { db = await claude.use('db'); } catch (e) { db = null; }
  try { S.user = await claude.use('user'); } catch (e) { S.user = null; }
  if (S.user) { try { S.uid = await S.user.id(); } catch (e) { } try { const c = await S.user.can('data.write'); if (c === false) S.podeEscrever = false; } catch (e) { } }
  /* ADAPTADO: quem pode publicar e configurar (admin do Hub ou responsável pelo RH) */
  try { const eu = await window.ESCALA_EU(); S.podePublicar = !!(eu && eu.podeConfigurar); S.eu = eu; } catch (e) { S.podePublicar = false; }
  if (!db) { clearTimeout(timer); S.estado = 'sem-banco'; agendarRender(); return; }
  S.db = db;
  const ok = nome => { S.recebidas.add(nome); if (S.recebidas.size >= COLECOES.length + 1) { clearTimeout(timer); S.estado = 'pronto'; } agendarRender(); };
  const erro = e => { clearTimeout(timer); S.estado = 'erro'; S.erroDb = e && e.code; agendarRender(); };
  for (const c of COLECOES) db.collection(c).onSnapshot(snap => { S[c] = Object.fromEntries(snap.docs.map(d => [d.id, { ...d.data(), id: d.id }])); invalidar(c); if (!snap.metadata.fromCache) ok(c); else agendarRender(); }, erro);
  db.doc('config/regras').onSnapshot(s => { S.regras = s.exists ? s.data() : null; invalidar('regras'); if (!s.metadata.fromCache) ok('regras'); }, erro);
  db.collection('historico').orderBy('quando', 'desc').limit(400).onSnapshot(s => { S.historico = s.docs.map(d => ({ ...d.data(), id: d.id })); resolverNomes(S.historico.map(h => h.uid)); agendarRender(); }, () => { });
}
async function resolverNomes(ids) {
  if (!S.user || !S.user.profiles) return;
  const falt = [...new Set(ids.filter(i => i && !(i in S.nomes)))]; if (!falt.length) return;
  try { const ps = await S.user.profiles(falt); for (const i of falt) S.nomes[i] = (ps[i] && ps[i].name) || ''; agendarRender(); } catch (e) { }
}
const nomeUsuario = id => !id ? 'sistema' : id === S.uid ? 'Você' : (S.nomes[id] || 'Usuário');

/* gravação com histórico */
async function gravar(col, id, dados, { acao = 'alteração', justificativa = '', resumo } = {}) {
  if (!S.db) { toast('Banco de dados indisponível: nada foi salvo.'); return false; }
  if (!S.podeEscrever) { toast('Seu acesso é só de leitura.'); return false; }
  const antes = S[col] ? S[col][id] : null;
  const limpo = JSON.parse(JSON.stringify(dados)); delete limpo.id;
  limpo.atualizadoEm = new Date().toISOString(); limpo.atualizadoPor = S.uid || '';
  try {
    await S.db.doc(col + '/' + id).set(limpo);
    const corta = o => { if (!o) return null; const c = { ...o }; delete c.id; delete c.atualizadoEm; delete c.atualizadoPor; const s = JSON.stringify(c); return s.length > 12000 ? s.slice(0, 12000) + '…' : s; };
    await S.db.collection('historico').add({ quando: new Date().toISOString(), uid: S.uid || '', entidade: col, registro: id, acao,
      antes: resumo ? (resumo.antes || '') : corta(antes), depois: resumo ? (resumo.depois || '') : corta(limpo), justificativa: justificativa || '' });
    return true;
  } catch (e) {
    /* ADAPTADO: mostra a mensagem do servidor (validação, permissão, regra de publicação) */
    toast(e && e.code === 'api' && e.message ? e.message : 'Não foi possível salvar. Tente de novo.');
    return false;
  }
}

/* ---------- dados derivados (com cache) ---------- */
const cache = {};
function invalidar(c) { if (['vendas', 'feriados', 'unidades'].includes(c)) { cache.lotes = null; cache.perfis = {}; } if (c === 'regras') cache.perfis = {}; }
const lista = c => Object.values(S[c] || {});
const unidadesOrd = () => lista('unidades').sort((a, b) => a.cod.localeCompare(b.cod));
const funcoesL = () => lista('funcoes').sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99) || a.nome.localeCompare(b.nome));
const feriadosL = () => lista('feriados');
const regras = () => S.regras || { maxDiariaMin: 480, interjornadaMin: 660, repousosSemana: 2, maxDiasSeguidos: 6, domingoJanelaSemanas: 3, intervaloMinAposEntrada: 180, intervaloMaxAposEntrada: 300, pesos: { desejavel: 10, excesso: 1, variacao: 4, domingo: 15 } };
// Regras da rede com as exceções cadastradas na unidade (só os itens personalizados substituem os da rede).
function regrasUnidade(cod) { const g = regras(), u = ((S.unidades[cod] || {}).regras) || {}; return { ...g, ...u, pesos: { ...(g.pesos || {}), ...(u.pesos || {}) } }; }
const padraoUnidade = () => null; // escala padrão desativada (02/12/2026)
function lotes() {
  if (cache.lotes) return cache.lotes;
  const imp = lista('vendas').map(v => ({ ...v, linhas: typeof v.linhas === 'string' ? JSON.parse(v.linhas) : v.linhas }));
  return (cache.lotes = C.mesclarLotes((S.base && S.base.lotes) || [], imp));
}
function perfil(cod) {
  cache.perfis = cache.perfis || {};
  const un = S.unidades[cod]; if (!un) return null;
  const p = (un.parametros || {}).percentil || 80, k = cod + '|' + p;
  if (!cache.perfis[k]) cache.perfis[k] = C.perfilDemanda(C.linhasUnidade(lotes(), cod), un, feriadosL(), p);
  return cache.perfis[k];
}
/* escalas: versão publicada (vigente) e rascunho em edição */
function escPub(key) { const e = S.escalas[key]; if (!e) return null; if ('publicada' in e || 'rascunho' in e) return e.publicada || null; return e.itens && String(e.status || '').startsWith('publicada') ? { itens: e.itens, versao: 1, status: e.status, em: e.atualizadoEm, por: e.atualizadoPor } : null; }
function escRasc(key) { const e = S.escalas[key]; if (!e) return null; if ('publicada' in e || 'rascunho' in e) return e.rascunho || null; return e.itens && !String(e.status || '').startsWith('publicada') ? { itens: e.itens, em: e.atualizadoEm, por: e.atualizadoPor } : null; }
const escVigente = key => escPub(key) || escRasc(key);
function escSituacao(key) { const p = escPub(key), r = escRasc(key); return { pub: p, rasc: r, txt: p && r ? `publicada v${p.versao} + rascunho` : p ? `publicada v${p.versao}${p.status === 'publicada com pendências' ? ' (com pendências)' : ''}` : r ? 'rascunho' : '', ok: !!p && !r }; }
function contexto(cod, semana, extras = {}) {
  const un = S.unidades[cod]; if (!un) return null;
  const sim = extras.anteriores || {}, antDe = d => sim[d] ? { itens: sim[d] } : escVigente(cod + '_' + d);
  const ant = [antDe(C.addDays(semana, -7)), antDe(C.addDays(semana, -14)), antDe(C.addDays(semana, -21))];
  const occ = lista('ocorrencias').filter(o => o.tipo !== 'transferencia').concat(extras.ocorrencias || []);
  return C.contexto({ un, semana, colaboradores: lista('colaboradores').filter(c => !(extras.remover || []).includes(c.id)).concat((extras.adicionar || []).map(c => ({ ...c, unidade: cod }))), jornadas: S.jornadas, funcoes: funcoesL(), feriados: feriadosL(),
    ocorrencias: occ, perfil: perfil(cod), regras: regrasUnidade(cod), escalasAnteriores: ant, padrao: extras.semPadrao ? null : padraoUnidade(cod), regrasFolga: (S.unidades[cod] || {}).regrasFolga || [], folgasSemana: extras.folgasSemana ?? null, folgasPor: extras.folgasPor || null });
}


/* ---------- ordem de exibição dos colaboradores na escala (por unidade) ---------- */
// Devolve os índices de ctx.pessoas na ordem salva para a unidade; quem não está na lista vai para o fim, na ordem original.
function ordemIdx(ctx) {
  const ids = (UI.ordemLocal && UI.ordemLocal[ctx.un.cod]) || (S.unidades[ctx.un.cod] || {}).ordemEscala || [];
  const pos = new Map(ids.map((id, i) => [id, i]));
  return ctx.pessoas.map((p, i) => i).sort((a, b) => {
    const pa = pos.has(ctx.pessoas[a].id) ? pos.get(ctx.pessoas[a].id) : 1e6 + a, pb = pos.has(ctx.pessoas[b].id) ? pos.get(ctx.pessoas[b].id) : 1e6 + b;
    return pa - pb;
  });
}
// Grava a nova ordem (só visual: não muda horários nem folgas). Agrupa cliques seguidos numa única gravação.
function definirOrdem(cod, ids) {
  UI.ordemLocal = UI.ordemLocal || {}; UI.ordemLocal[cod] = ids.slice();
  clearTimeout(UI.ordemT);
  UI.ordemT = setTimeout(async () => {
    const un = S.unidades[cod]; if (!un) return;
    const antes = (un.ordemEscala || []).map(id => (S.colaboradores[id] || {}).nome || id).join(', ');
    const ok = await gravar('unidades', cod, { ...un, ordemEscala: ids }, { acao: 'ordem de exibição da escala alterada',
      resumo: { antes: antes || 'ordem do cadastro', depois: ids.map(id => (S.colaboradores[id] || {}).nome || id).join(', ') } });
    if (ok) toast('Posição dos colaboradores salva.');
  }, 1200);
}

/* ---------- gráficos ---------- */
function hbars(rows, { fmt = v => num(v), max } = {}) {
  const m = max || Math.max(1, ...rows.map(r => r.v));
  return rows.map(r => `<div class="hbar"><span>${esc(r.l)}</span><div class="tr" title="${esc(r.l)}: ${esc(fmt(r.v))}"><div class="fl ${r.g ? 'g' : ''}" style="width:${(100 * r.v / m).toFixed(1)}%;${r.c ? 'background:' + r.c : ''}"></div></div><span class="v">${esc(fmt(r.v))}</span></div>`).join('');
}
function heat(linhas, colunas, valor, { fmt = v => num(v), cor = 'var(--blue)', max, diverge = false, titulo } = {}) {
  const vals = linhas.flatMap((l, i) => colunas.map((c, j) => valor(i, j))).filter(v => v != null);
  const m = max || Math.max(1, ...vals.map(Math.abs));
  const bg = v => { if (v == null) return 'transparent'; if (diverge) { const a = Math.min(1, Math.abs(v) / m) * 0.75; return v < 0 ? `rgba(230,38,31,${a.toFixed(2)})` : v > 0 ? `rgba(0,160,90,${a.toFixed(2)})` : 'transparent'; } return `color-mix(in srgb, ${cor} ${Math.round(Math.min(1, v / m) * 80)}%, transparent)`; };
  return `<div class="scroll"><table class="heat">${titulo ? `<caption style="text-align:left;font-size:13px;color:var(--ink2);padding:4px 0">${esc(titulo)}</caption>` : ''}<thead><tr><th class="lb"></th>${colunas.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${linhas.map((l, i) => `<tr><td class="lb">${esc(l)}</td>${colunas.map((c, j) => { const v = valor(i, j); return `<td style="background:${bg(v)}" title="${esc(l)} · ${esc(c)}: ${v == null ? '—' : esc(fmt(v))}">${v == null ? '' : esc(fmt(v))}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function linhasSVG(series, xs, { h = 260, fmtY = v => num(v), yMax } = {}) {
  const W = 760, L = 44, R = 16, T = 14, B = 30, mx = yMax || Math.max(1, ...series.flatMap(s => s.v)) * 1.08;
  const X = i => L + i * (W - L - R) / Math.max(1, xs.length - 1), Y = v => T + (h - T - B) * (1 - v / mx);
  const ticks = [0, .25, .5, .75, 1].map(f => mx * f);
  return `<div class="fig"><svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Gráfico de linhas">${ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(t) + 4}" text-anchor="end" font-size="11" fill="var(--ink2)">${esc(fmtY(t))}</text>`).join('')}
  ${xs.map((x, i) => (xs.length <= 16 || i % 2 === 0) ? `<text x="${X(i)}" y="${h - 10}" text-anchor="middle" font-size="11" fill="var(--ink2)">${esc(x)}</text>` : '').join('')}
  ${series.map(s => `<polyline fill="none" stroke="${s.c}" stroke-width="${s.w || 2.5}" ${s.dash ? 'stroke-dasharray="5 4"' : ''} points="${s.v.map((v, i) => X(i) + ',' + Y(v)).join(' ')}"/>${s.v.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="2.6" fill="${s.c}"><title>${esc(s.n)} · ${esc(xs[i])}: ${esc(fmtY(v))}</title></circle>`).join('')}`).join('')}</svg></div>
  <div class="legend">${series.map(s => `<span><i style="background:${s.c}"></i>${esc(s.n)}</span>`).join('')}</div>`;
}
function colunasSVG(items, { h = 220, fmt = v => num(v) } = {}) { // items: [{l, v, c, t}]
  const W = 760, L = 50, R = 8, T = 12, B = 34, mx = Math.max(1, ...items.map(i => i.v)) * 1.05, bw = (W - L - R) / items.length;
  const Y = v => T + (h - T - B) * (1 - v / mx);
  const ticks = [0, .5, 1].map(f => mx * f);
  return `<div class="fig"><svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Gráfico de colunas">${ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(t) + 4}" text-anchor="end" font-size="11" fill="var(--ink2)">${esc(fmt(t))}</text>`).join('')}
  ${items.map((it, i) => `<rect x="${L + i * bw + 1.5}" y="${Y(it.v)}" width="${Math.max(1, bw - 3)}" height="${Math.max(0, h - B - Y(it.v))}" rx="2" fill="${it.c || 'var(--blue)'}"><title>${esc(it.t || it.l)}: ${esc(fmt(it.v))}</title></rect>${(items.length <= 16 || i % 2 === 0) ? `<text x="${L + i * bw + bw / 2}" y="${h - 14}" text-anchor="middle" font-size="10.5" fill="var(--ink2)">${esc(it.l)}</text>` : ''}`).join('')}</svg></div>`;
}

/* ---------- campos de formulário ---------- */
const campo = (id, rot, v = '', { tipo = 'text', cls = '', attrs = '' } = {}) => `<div class="${cls}"><label for="${id}">${esc(rot)}</label><input id="${id}" type="${tipo}" value="${esc(v)}" ${attrs}></div>`;
const area = (id, rot, v = '', cls = 'full') => `<div class="${cls}"><label for="${id}">${esc(rot)}</label><textarea id="${id}">${esc(v)}</textarea></div>`;
const sel = (id, rot, opts, v, { cls = '', vazio } = {}) => `<div class="${cls}"><label for="${id}">${esc(rot)}</label><select id="${id}">${vazio ? `<option value="">${esc(vazio)}</option>` : ''}${opts.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
const val = (d, id) => { const el = d.querySelector('#' + id); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; };
const selUnidade = (id = 'f-un', inclRede = false) => `<select id="${id}" aria-label="Unidade">${inclRede ? `<option value="rede" ${UI.un === 'rede' ? 'selected' : ''}>Rede — 12 unidades</option>` : ''}${unidadesOrd().map(u => `<option value="${esc(u.cod)}" ${u.cod === UI.un ? 'selected' : ''}>${esc(u.cod)} — ${esc(u.nome)}${u.piloto ? ' (piloto)' : ''}</option>`).join('')}</select>`;
function ligarUnidade(el, inclRede) { const s = $('#f-un', el); if (s) s.onchange = () => { UI.un = s.value; lsSet('un', UI.un); UI.esc = null; UI.sim = null; render(); }; }
