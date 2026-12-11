/* ===== NAVEGAÇÃO E INICIALIZAÇÃO ===== */
const ROTAS = {
  painel: ['Painel', vPainel], unidades: ['Cadastro de unidades', vUnidades], colaboradores: ['Colaboradores', vColaboradores], cargos: ['Cargos e funções', vCargos], jornadas: ['Jornadas de trabalho', vJornadas],
  vendas: ['Análise de vendas', vVendas], dimensionamento: ['Dimensionamento', vDimensionamento], escalas: ['Simulador de escalas', vEscalasW], calendario: ['Calendário e feriados', vCalendario],
  ocorrencias: ['Ocorrências', vOcorrencias], simulador: ['Simulador de escalas', el => { location.replace('#escalas'); }], relatorios: ['Relatórios gerenciais', vRelatorios], historico: ['Histórico de alterações', vHistorico] };
const MENU = [['', '', ['painel']], ['Cadastros', 'ln-cad', ['unidades', 'colaboradores', 'cargos', 'jornadas']], ['Inteligência', 'ln-int', ['vendas', 'dimensionamento']],
  ['Operação', 'ln-op', ['escalas', 'calendario', 'ocorrencias']], ['Controle', 'ln-ctl', ['relatorios', 'historico']]];
let rotaAnt = null;
const rota = () => { const h = location.hash.replace('#', ''); return ROTAS[h] ? h : 'painel'; };
function render() {
  const r = rota(), nav = $('#nav');
  /* ADAPTADO: barra única no topo — menus que abrem ao passar o mouse (ou clicar) e a loja escolhida vale para todas as telas */
  const grupoDe = k => MENU.find(([, , itens]) => itens.includes(k));
  const gAtual = grupoDe(r);
  nav.innerHTML = `<div class="menu">${MENU.map(([t, cls, itens]) => !t
      ? itens.map(k => `<a class="mi ${k === r ? 'on' : ''}" href="#${k}">${ROTAS[k][0]}</a>`).join('')
      : `<div class="dd ${cls} ${gAtual && gAtual[0] === t ? 'on' : ''}"><button class="mi" aria-haspopup="true">${t} <span class="car">▾</span></button><div class="ddm">${itens.map(k => `<a class="${k === r ? 'on' : ''}" href="#${k}">${ROTAS[k][0]}</a>`).join('')}</div></div>`).join('')}</div>
    <div class="topo-dir"><button class="mi" id="g-ia" title="Assistente de IA">✦ Assistente</button>${lista('unidades').length ? (() => { /* ADAPTADO: seletor de loja no estilo dos menus — "Loja 02" grande e o nome pequeno */
      const rot = cod => /^\d+$/.test(cod) ? 'Loja ' + cod : cod, at = UI.un === 'rede' ? null : S.unidades[UI.un];
      const item = (cod, t, sub) => `<button data-gun="${esc(cod)}" class="${cod === UI.un ? 'on' : ''}"><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
      return `<div class="dd loja-dd"><button class="mi loja-bt" aria-label="Escolher loja"><span><b>${esc(at ? rot(at.cod) : 'Todas as lojas')}</b><small>${esc(at ? at.nome : 'rede inteira')}</small></span><span class="car">▾</span></button>
      <div class="ddm dir loja-m">${item('rede', 'Todas as lojas', 'rede inteira')}<hr>${unidadesOrd().filter(u => u.ativa !== false || u.cod === UI.un).map(u => item(u.cod, rot(u.cod), u.nome)).join('')}</div></div>`; })() : ''}</div>`;
  $$('[data-gun]').forEach(b => b.onclick = async () => { b.closest('.dd').classList.remove('aberto'); if (UI.ws && (UI.ws.tSalvar || UI.ws.salvando)) await salvarRascunhos(UI.ws); UI.un = b.dataset.gun; lsSet('un', UI.un); UI.esc = null; UI.sim = null; render(); });
  const main = $('#main'), y = window.scrollY;
  let aviso = '';
  if (S.estado === 'carregando') aviso = '<div class="banner blue">Carregando dados…</div>';
  else if (S.estado === 'lento') aviso = '<div class="banner">Os dados estão demorando para chegar. O que aparece pode estar desatualizado.</div>';
  else if (S.estado === 'sem-banco') aviso = '<div class="banner red">Não foi possível entrar. Abra a Escala pelo Hub (se já está no Hub, recarregue a página).</div>'; /* ADAPTADO */
  else if (S.estado === 'erro') aviso = '<div class="banner red">Não foi possível ler o banco de dados. Recarregue a página mais tarde.</div>';
  else if (S.estado === 'pronto' && !lista('unidades').length) aviso = '<div class="banner">O banco ainda não tem as unidades cadastradas.</div>';
  if (!S.podeEscrever) aviso += '<div class="banner">Seu acesso a esta página é só de leitura.</div>';
  const cont = document.createElement('div');
  if (!lista('unidades').length && (S.estado === 'carregando' || S.estado === 'lento') && r !== 'vendas') cont.innerHTML = '<div class="empty">Carregando cadastros…</div>';
  else try { ROTAS[r][1](cont); } catch (e) { console.error(e); cont.innerHTML = `<div class="banner red">Erro ao montar a tela: ${esc(e.message)}</div>`; }
  main.innerHTML = '<button class="menu-btn" id="mb" aria-label="Abrir menu">☰ Menu</button>' + aviso;
  main.appendChild(cont);
  $('#mb').onclick = () => nav.classList.toggle('open');
  if (rotaAnt !== r) { window.scrollTo(0, 0); rotaAnt = r; nav.classList.remove('open'); document.title = ROTAS[r][0] + ' · Gestão de Escalas'; } else window.scrollTo(0, y);
}
window.addEventListener('hashchange', render);
/* ADAPTADO: menus suspensos (topo e "⋯") abrem no clique e fecham ao clicar fora ou escolher; Esc fecha painéis */
document.addEventListener('click', e => {
  const b = e.target.closest('.dd > button'), d = b && b.parentElement, ab = d && d.classList.contains('aberto');
  document.querySelectorAll('.dd.aberto').forEach(x => { if (x !== d || ab) x.classList.remove('aberto'); });
  if (d && !ab) d.classList.add('aberto');
  if (!b && e.target.closest('.ddm')) document.querySelectorAll('.dd.aberto').forEach(x => x.classList.remove('aberto'));
});
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; document.querySelectorAll('.dd.aberto').forEach(x => x.classList.remove('aberto')); if (UI.painel) { UI.painel = null; render(); } });
window.addEventListener('beforeunload', e => { if (UI.ws && (UI.ws.tSalvar || UI.ws.salvando || UI.ws.sujas.size)) { salvarRascunhos(UI.ws); e.preventDefault(); e.returnValue = ''; } });
render();
iniciarDados();
