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
  nav.innerHTML = `<div class="brand">Sistema Inteligente<br>de Gestão de Escalas<small>12 drogarias · piloto: unidade 02</small></div>` + MENU.map(([t, cls, itens]) => `${t ? `<div class="ln-t">${t}</div>` : ''}<div class="linha ${cls || 'ln-ctl'}" style="${!t ? '--lc:#ffffff' : ''}">${itens.map(k => `<a class="st ${k === r ? 'on' : ''}" href="#${k}">${ROTAS[k][0]}</a>`).join('')}</div>`).join('');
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
window.addEventListener('beforeunload', e => { if (UI.ws && (UI.ws.tSalvar || UI.ws.salvando || UI.ws.sujas.size)) { salvarRascunhos(UI.ws); e.preventDefault(); e.returnValue = ''; } });
render();
iniciarDados();
