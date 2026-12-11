/* ---------------- EXPORTAÇÃO MENSAL DA ESCALA (PDF / Excel) ---------------- */
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const LIBS = {
  excel: [['lib/exceljs.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js']],
  pdf: [['lib/jspdf.umd.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'],
    ['lib/jspdf.plugin.autotable.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js']]
};
function addScript(src) { return new Promise((ok, err) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); err(new Error(src)); }; document.head.appendChild(s); }); }
async function carregarLib(nome) {
  const pronto = () => nome === 'excel' ? window.ExcelJS : (window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API.autoTable && window.jspdf.jsPDF);
  if (pronto()) return pronto();
  for (const alternativas of LIBS[nome]) {
    let ok = false;
    for (const src of alternativas) { try { await addScript(src); ok = true; break; } catch (e) { } }
    if (!ok) throw new Error('lib');
  }
  return pronto();
}

const pad2 = n => String(n).padStart(2, '0');
const nomeMes = mes => { const [a, m] = mes.split('-').map(Number); return MESES[m - 1] + ' de ' + a; };

/* Junta as semanas que tocam o mês e devolve, para cada colaborador, a célula de cada dia. */
function dadosMes(cod, mes, modo) {
  const un = S.unidades[cod], [a, m] = mes.split('-').map(Number), nd = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const ini = mes + '-01', fim = mes + '-' + pad2(nd);
  const dias = []; for (let d = 1; d <= nd; d++) { const data = mes + '-' + pad2(d); dias.push({ data, dow: C.dow(data) }); }
  const pessoas = new Map(), semanas = [], feriados = {};
  for (let s = C.monday(ini); s <= fim; s = C.addDays(s, 7)) {
    const key = cod + '_' + s, pub = escPub(key), r = escRasc(key);
    let e = null, sit;
    if (modo === 'atual') { e = r || pub; sit = r ? 'rascunho (ainda não publicado)' : pub ? 'publicada — versão ' + pub.versao : 'sem escala'; }
    else { e = pub; sit = pub ? 'publicada — versão ' + pub.versao : r ? 'só existe rascunho — não incluída' : 'sem escala'; }
    const diasSem = [0, 1, 2, 3, 4, 5, 6].map(k => C.addDays(s, k)).filter(d => d >= ini && d <= fim);
    semanas.push({ semana: s, dias: diasSem, sit, ok: !!e, rasc: !!e && e === r });
    const ctx = contexto(cod, s); if (!ctx) continue;
    ctx.dias.forEach(d => { if (d.feriado) feriados[d.data] = d.feriado.nome; });
    if (!e) continue;
    const est = C.estadoDeEscala(ctx, e.itens);
    ordemIdx(ctx).forEach(pi => {
      const p = ctx.pessoas[pi];
      if (!pessoas.has(p.id)) pessoas.set(p.id, { id: p.id, nome: p.nome, cargo: nomeCargo((S.colaboradores[p.id] || {}).cargo), cel: {} });
      est[pi].forEach((x, k) => {
        const data = C.addDays(s, k); if (data < ini || data > fim) return;
        pessoas.get(p.id).cel[data] = x.t === 'T' ? { t: 'T', e: x.e, s: C.fimTurno(x, p.jor), i: x.i == null || !C.ivDur(x, p.jor) ? null : x.i, iF: x.i == null ? null : x.i + C.ivDur(x, p.jor), min: C.minTrab(x, p.jor) }
          : x.t === 'A' ? { t: 'A', motivo: x.motivo || 'Ausente' } : { t: 'F' };
      });
    });
  }
  const ordem = new Map((un.ordemEscala || []).map((id, i) => [id, i]));
  const lista = [...pessoas.values()].map((p, i) => ({ ...p, _i: i })).sort((x, y) => (ordem.has(x.id) ? ordem.get(x.id) : 1e6 + x._i) - (ordem.has(y.id) ? ordem.get(y.id) : 1e6 + y._i));
  for (const p of lista) {
    const cs = dias.map(d => [d, p.cel[d.data]]).filter(([, c]) => c);
    p.tot = { trab: cs.filter(([, c]) => c.t === 'T').length, folgas: cs.filter(([, c]) => c.t === 'F').length, aus: cs.filter(([, c]) => c.t === 'A').length,
      dom: cs.filter(([d, c]) => c.t === 'T' && d.dow === 0).length, fer: cs.filter(([d, c]) => c.t === 'T' && feriados[d.data]).length,
      min: cs.reduce((s, [, c]) => s + (c.t === 'T' ? c.min : 0), 0) };
  }
  return { cod, un, mes, titulo: nomeMes(mes), dias, semanas, pessoas: lista, feriados, modo };
}
const notaModo = D => D.modo === 'sim' ? 'RASCUNHO — não é a escala oficial. ' /* ADAPTADO */ + (D.nota || '') + ' ' : D.modo === 'atual' ? 'Inclui RASCUNHOS ainda não publicados. ' : 'Somente versões publicadas. ';
const celTxt = (c, curto) => !c ? '' : c.t === 'T' ? `${C.hhmm(c.e)}–${C.hhmm(c.s)}\n${c.i == null ? 'sem intervalo' : curto ? 'int ' + C.hhmm(c.i) : 'int ' + C.hhmm(c.i) + '–' + C.hhmm(c.iF)}` : c.t === 'F' ? 'FOLGA' : String(c.motivo || 'Ausente').toUpperCase();
const presentesDia = (D, data) => D.pessoas.filter(p => p.cel[data] && p.cel[data].t === 'T').length;
const resumoSemanas = D => D.semanas.map(s => `${C.fmtData(s.dias[0]).slice(0, 5)} a ${C.fmtData(s.dias[s.dias.length - 1]).slice(0, 5)}: ${s.sit}`).join('  |  ');
const agoraTxt = () => { const d = new Date(); return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };

/* ---------- Excel: uma aba por unidade, mês em colunas ---------- */
async function gerarExcel(lista) {
  const ExcelJS = await carregarLib('excel');
  const wb = new ExcelJS.Workbook(); wb.creator = 'Sistema de Gestão de Escalas'; wb.created = new Date();
  const cor = { tm: 'FFFFF5C2', ti: 'FFDCF3DF', tt: 'FFDCEBFF', F: 'FFEDEDED', A: 'FFFBE0E6', cab: 'FF2B2B2B', dom: 'FFC62828', vazio: 'FFFAFAFA' };
  const borda = { top: { style: 'thin', color: { argb: 'FFBDBDBD' } }, left: { style: 'thin', color: { argb: 'FFBDBDBD' } }, bottom: { style: 'thin', color: { argb: 'FFBDBDBD' } }, right: { style: 'thin', color: { argb: 'FFBDBDBD' } } };
  const usados = new Set();
  const linha = (ws, r, vals) => { vals.forEach((v, j) => { ws.getCell(r, j + 1).value = v; }); return ws.getRow(r); };
  for (const D of lista) {
    let nome = (D.cod + ' ' + D.un.nome).replace(/[\[\]\*\?\/\\:]/g, ' ').slice(0, 31); while (usados.has(nome)) nome = nome.slice(0, 28) + ' ' + usados.size; usados.add(nome);
    const nd = D.dias.length, tot = ['Dias trab.', 'Folgas', 'Ausências', 'Domingos trab.', 'Feriados trab.', 'Horas'];
    const ws = wb.addWorksheet(nome, { views: [{ state: 'frozen', xSplit: 2, ySplit: 5 }], pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } } });
    ws.getColumn(1).width = 24; ws.getColumn(2).width = 14;
    for (let j = 0; j < nd; j++) ws.getColumn(3 + j).width = 12;
    tot.forEach((t, j) => ws.getColumn(3 + nd + j).width = 10);
    const ult = 2 + nd + tot.length;
    ws.mergeCells(1, 1, 1, ult); Object.assign(ws.getCell(1, 1), { value: `${D.modo === 'sim' ? 'SIMULAÇÃO de escala' : 'Escala de trabalho'} — ${D.titulo} — Unidade ${D.cod} ${D.un.nome}` }); ws.getCell(1, 1).font = { bold: true, size: 14 };
    ws.mergeCells(2, 1, 2, ult); ws.getCell(2, 1).value = 'Semanas: ' + resumoSemanas(D); ws.getCell(2, 1).font = { size: 9 }; ws.getCell(2, 1).alignment = { wrapText: true, vertical: 'top' }; ws.getRow(2).height = 28;
    ws.mergeCells(3, 1, 3, ult); ws.getCell(3, 1).value = `Gerado em ${agoraTxt()} · ${notaModo(D)} · Horário = entrada–saída; "int" = intervalo intrajornada.`; ws.getCell(3, 1).font = { size: 9, italic: true, color: { argb: 'FF555555' } };
    const cab = linha(ws, 5, ['Colaborador', 'Cargo', ...D.dias.map(d => `${d.data.slice(8)}\n${C.DOW[d.dow]}${D.feriados[d.data] ? '\nFeriado' : ''}`), ...tot]);
    cab.height = D.dias.some(d => D.feriados[d.data]) ? 42 : 30;
    cab.eachCell((c, j) => { const d = D.dias[j - 3]; const vermelho = d && (d.dow === 0 || D.feriados[d.data]); c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9 }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: vermelho ? cor.dom : cor.cab } }; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; c.border = borda; });
    let r = 6;
    if (!D.pessoas.length) { ws.mergeCells(r, 1, r, ult); ws.getCell(r, 1).value = 'Nenhuma semana deste mês tem escala ' + (D.modo === 'atual' ? 'salva.' : 'publicada.'); r++; }
    for (const p of D.pessoas) {
      const row = linha(ws, r++, [p.nome, p.cargo, ...D.dias.map(d => celTxt(p.cel[d.data], true)), p.tot.trab, p.tot.folgas, p.tot.aus, p.tot.dom, p.tot.fer, C.hhmm(p.tot.min)]);
      row.height = 28;
      row.eachCell({ includeEmpty: true }, (c, j) => {
        c.border = borda; c.font = { size: 9, bold: j === 1 }; c.alignment = { horizontal: j <= 2 ? 'left' : 'center', vertical: 'middle', wrapText: true };
        if (j <= 2 && p.cor) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: p.cor.argb } };
        const d = D.dias[j - 3]; if (!d) return; const x = p.cel[d.data];
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: x && x.cor ? x.cor.argb : x ? (x.t === 'T' ? cor[C.faixaEntrada(x.e)] : cor[x.t]) : cor.vazio } };
        if (x && x.t === 'F') c.font = { size: 9, bold: true, color: { argb: 'FF666666' } };
      });
    }
    const pres = linha(ws, r++, ['Presentes no dia', '', ...D.dias.map(d => presentesDia(D, d.data))]);
    pres.eachCell({ includeEmpty: true }, (c, j) => { if (j > 2 + nd) return; c.font = { bold: true, size: 9 }; c.alignment = { horizontal: j <= 2 ? 'left' : 'center' }; c.border = borda; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4F5F7' } }; });
    r++;
    const fer = Object.entries(D.feriados).filter(([d]) => d.startsWith(D.mes));
    if (fer.length) { ws.getCell(r, 1).value = 'Feriados: ' + fer.map(([d, n]) => `${C.fmtData(d).slice(0, 5)} ${n}`).join(' · '); ws.getCell(r, 1).font = { size: 9 }; r++; }
    ws.getCell(r, 1).value = 'Legenda: amarelo = manhã (entrada até 08:00) · verde = intermediário (entrada 08:01–12:00) · azul = tarde (entrada a partir de 12:01) · cinza = folga · rosa = ausência (férias, atestado etc.) · em branco = semana sem escala no arquivo.'; ws.getCell(r, 1).font = { size: 9, color: { argb: 'FF555555' } };
    (D.legendaCores || []).forEach(lc => { r++; ws.getCell(r, 1).value = lc.rotulo; ws.getCell(r, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: lc.argb } }; ws.getCell(r, 1).font = { size: 9, bold: true }; ws.getCell(r, 1).border = borda; });
  }
  return await wb.xlsx.writeBuffer();
}

/* ---------- PDF: por unidade, uma tabela por semana + resumo do mês ---------- */
async function gerarPdf(lista) {
  const jsPDF = await carregarLib('pdf');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 10;
  const corFx = { tm: [255, 245, 194], ti: [220, 243, 223], tt: [220, 235, 255] }, corF = [237, 237, 237], corA = [251, 224, 230], cab = [43, 43, 43], verm = [198, 40, 40];
  let titulo = '';
  const topo = D => { titulo = `${D.modo === 'sim' ? 'SIMULAÇÃO de escala' : 'Escala de trabalho'} — ${D.titulo} — Unidade ${D.cod} ${D.un.nome}`; doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(20); doc.text(titulo, M, 13); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(90); doc.text(doc.splitTextToSize(notaModo(D) + 'Semanas: ' + resumoSemanas(D), W - 2 * M), M, 18); return 18 + 3.2 * doc.splitTextToSize('Semanas: ' + resumoSemanas(D), W - 2 * M).length + 2; };
  const cont = () => { doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(60); doc.text(titulo + ' (continuação)', M, 10); return 14; };
  lista.forEach((D, ui) => {
    if (ui) doc.addPage();
    let y = topo(D);
    for (const s of D.semanas) {
      if (!s.dias.length) continue;
      const pes = D.pessoas.filter(p => s.dias.some(d => p.cel[d]));
      const altura = 14 + 9.6 * (pes.length ? pes.length + 1 : 1);
      if (y + altura > H - 12 && (altura < H - 30 || y > H / 2)) { doc.addPage(); y = cont(); }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(20);
      doc.text(`Semana de ${C.fmtData(s.dias[0]).slice(0, 5)} a ${C.fmtData(s.dias[s.dias.length - 1]).slice(0, 5)}`, M, y + 3);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(s.ok && !s.rasc ? 90 : 198, s.ok && !s.rasc ? 90 : 40, s.ok && !s.rasc ? 90 : 40);
      doc.text(s.sit, M + 52, y + 3);
      const head = [['Colaborador', ...s.dias.map(d => `${C.DOW[C.dow(d)]} ${C.fmtData(d).slice(0, 5)}${D.feriados[d] ? '\n' + D.feriados[d] : ''}`), 'Horas']];
      const body = pes.length ? [...pes.map(p => [p.nome + '\n' + (p.cargo || ''), ...s.dias.map(d => celTxt(p.cel[d])), C.hhmm(s.dias.reduce((t, d) => t + (p.cel[d] && p.cel[d].t === 'T' ? p.cel[d].min : 0), 0))]),
        ['Presentes no dia', ...s.dias.map(d => String(presentesDia(D, d))), '']]
        : [[{ content: s.ok ? 'Escala sem colaboradores.' : 'Semana sem escala ' + (D.modo === 'atual' ? 'salva.' : 'publicada.'), colSpan: s.dias.length + 2, styles: { halign: 'center', textColor: [198, 40, 40] } }]];
      doc.autoTable({
        startY: y + 5, head, body, theme: 'grid', margin: { left: M, right: M, top: 14 }, rowPageBreak: 'avoid',
        styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.3, halign: 'center', valign: 'middle', lineColor: [190, 190, 190], lineWidth: 0.15, textColor: 20 },
        headStyles: { fillColor: cab, textColor: 255, fontStyle: 'bold', fontSize: 7.5 },
        columnStyles: { 0: { halign: 'left', cellWidth: 42 }, [s.dias.length + 1]: { cellWidth: 16 } },
        didParseCell: h => {
          if (h.section === 'head' && h.column.index > 0 && h.column.index <= s.dias.length) { const d = s.dias[h.column.index - 1]; if (C.dow(d) === 0 || D.feriados[d]) h.cell.styles.fillColor = verm; }
          if (h.section !== 'body' || !pes.length) return;
          if (h.row.index === pes.length) { h.cell.styles.fontStyle = 'bold'; h.cell.styles.fillColor = [244, 245, 247]; return; }
          if (h.column.index === 0) { h.cell.styles.fontStyle = 'bold'; if (pes[h.row.index].cor) h.cell.styles.fillColor = pes[h.row.index].cor.rgb; return; }
          const d = s.dias[h.column.index - 1]; if (!d) return; const x = pes[h.row.index].cel[d];
          if (!x) return; h.cell.styles.fillColor = x.cor ? x.cor.rgb : x.t === 'T' ? corFx[C.faixaEntrada(x.e)] : x.t === 'F' ? corF : corA; if (x.t !== 'T') { h.cell.styles.fontStyle = 'bold'; h.cell.styles.textColor = x.t === 'F' ? 100 : [150, 30, 60]; }
        },
      });
      y = doc.lastAutoTable.finalY + 6;
    }
    // resumo do mês
    if (D.pessoas.length) {
      const altR = 16 + 6.2 * D.pessoas.length;
      if (y + altR > H - 12 && (altR < H - 30 || y > H / 2)) { doc.addPage(); y = cont(); }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(20); doc.text(`Resumo de ${D.titulo}`, M, y + 3);
      doc.autoTable({ startY: y + 5, theme: 'grid', margin: { left: M, right: M, top: 14 }, rowPageBreak: 'avoid',
        head: [['Colaborador', 'Cargo', 'Dias trabalhados', 'Folgas', 'Ausências', 'Domingos trabalhados', 'Feriados trabalhados', 'Horas no mês']],
        body: D.pessoas.map(p => [p.nome, p.cargo || '', p.tot.trab, p.tot.folgas, p.tot.aus, p.tot.dom, p.tot.fer, C.hhmm(p.tot.min)]),
        styles: { fontSize: 8, cellPadding: 1.3, halign: 'center', lineColor: [190, 190, 190], lineWidth: 0.15, textColor: 20 }, headStyles: { fillColor: cab, textColor: 255 },
        columnStyles: { 0: { halign: 'left', fontStyle: 'bold' }, 1: { halign: 'left' } } });
      y = doc.lastAutoTable.finalY + 5;
    }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(90);
    if (y > H - 16) { doc.addPage(); y = cont(); }
    doc.text('Legenda: amarelo = manhã (entrada até 08:00) · verde = intermediário (08:01–12:00) · azul = tarde (a partir de 12:01) · cinza = folga · rosa = ausência · colunas em vermelho = domingo ou feriado. Horário = entrada–saída; int = intervalo.', M, y + 2);
    let xL = M; (D.legendaCores || []).forEach(lc => { if (y + 8 > H - 8) { doc.addPage(); y = cont(); xL = M; } doc.setFillColor(...lc.rgb); doc.rect(xL, y + 4.6, 4, 3, 'F'); doc.setTextColor(40); doc.text(lc.rotulo, xL + 5, y + 7); xL += 9 + doc.getTextWidth(lc.rotulo); });
  });
  const n = doc.getNumberOfPages(), quando = agoraTxt();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(120); doc.text(`Gerado em ${quando} pelo Sistema de Gestão de Escalas`, M, H - 5); doc.text(`Página ${i} de ${n}`, W - M, H - 5, { align: 'right' }); }
  return doc.output('arraybuffer');
}

/* ---------- diálogo ---------- */
async function exportarMes(codPadrao) {
  const cod = codPadrao || unAtual(), mes0 = UI.expMes || UI.semana.slice(0, 7);
  const situ = (cods, mes, modo) => { let ok = 0, rasc = 0, sem = 0; for (const c of cods) for (const s of dadosMesSemanas(c, mes)) { const p = escPub(c + '_' + s), r = escRasc(c + '_' + s); if (modo === 'atual' ? (p || r) : p) ok++; else sem++; if (modo === 'atual' && r) rasc++; } return { ok, rasc, sem }; };
  await dialogo({ titulo: 'Baixar escala do mês', largura: '560px',
    corpo: `<div class="grid"><label>Mês<input type="month" id="x-mes" value="${mes0}"></label>
      ${sel('x-abr', 'Unidades', [['un', cod ? `Só a unidade ${cod} — ${(S.unidades[cod] || {}).nome || ''}` : 'Unidade atual'], ['rede', 'Todas as unidades (um arquivo)']], UI.expAbr || 'un')}
      ${sel('x-fmt', 'Formato', [['pdf', 'PDF — para visualizar e enviar aos gestores'], ['xlsx', 'Excel — planilha do mês inteiro']], UI.expFmt || 'pdf')}
      ${sel('x-mod', 'Versão', [['publicada', 'Somente versões publicadas (recomendado)'], ['atual', 'Incluir rascunhos ainda não publicados']], UI.expMod || 'publicada')}
      <div class="full" id="x-info"></div></div>
      <p class="muted" style="margin-bottom:0">PDF: uma tabela por semana, com entrada, saída e intervalo, e um resumo do mês por colaborador. Excel: uma aba por unidade com o mês inteiro em colunas. Alterações ainda não salvas na tela não entram no arquivo.</p>`,
    aoAbrir: d => {
      const atual = () => ({ mes: d.querySelector('#x-mes').value, abr: d.querySelector('#x-abr').value, mod: d.querySelector('#x-mod').value });
      const info = () => { const a = atual(); if (!/^\d{4}-\d{2}$/.test(a.mes)) return; const cods = a.abr === 'rede' ? unidadesOrd().map(u => u.cod) : [cod];
        const r = situ(cods, a.mes, a.mod), tot = r.ok + r.sem;
        d.querySelector('#x-info').innerHTML = `<div class="banner ${r.sem ? '' : 'green'}" style="margin:0">${nomeMes(a.mes)}: <b>${r.ok} de ${tot}</b> semana(s)${a.abr === 'rede' ? ' (somando as unidades)' : ''} com escala ${a.mod === 'atual' ? 'salva' : 'publicada'}.${r.sem ? ` ${r.sem} sairão como “sem escala”.` : ''}${r.rasc ? ` ${r.rasc} vêm de rascunho, ainda não publicado.` : ''}</div>`; };
      d.querySelectorAll('select,input').forEach(x => x.onchange = info); info();
    },
    botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Baixar arquivo', cls: 'pri', acao: async d => {
      const mes = d.querySelector('#x-mes').value, abr = d.querySelector('#x-abr').value, fmt = d.querySelector('#x-fmt').value, mod = d.querySelector('#x-mod').value;
      if (!/^\d{4}-\d{2}$/.test(mes)) { toast('Escolha o mês.'); return false; }
      Object.assign(UI, { expMes: mes, expAbr: abr, expFmt: fmt, expMod: mod });
      const btn = [...d.querySelectorAll('.dlg-f button')].pop(); btn.disabled = true; btn.textContent = 'Gerando arquivo…';
      try {
        const cods = abr === 'rede' ? unidadesOrd().map(u => u.cod) : [cod];
        const lista = cods.map(c => dadosMes(c, mes, mod));
        let buf; try { buf = fmt === 'pdf' ? await gerarPdf(lista) : await gerarExcel(lista); } catch (e) { if (e && e.message === 'lib') { toast('Não foi possível carregar o gerador de arquivos. Verifique a conexão e tente de novo.'); return false; } throw e; }
        const nome = `escala_${mes}_${abr === 'rede' ? 'todas-unidades' : cod + '-' + String((S.unidades[cod] || {}).nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').toLowerCase()}.${fmt}`;
        const ok = await salvarArquivo(nome, new Blob([buf]));
        if (ok && S.db) { try { await S.db.collection('historico').add({ quando: new Date().toISOString(), uid: S.uid || '', entidade: 'escalas', registro: abr === 'rede' ? 'rede_' + mes : cod + '_' + mes, acao: `exportação da escala do mês (${fmt.toUpperCase()})`, antes: '', depois: `${nomeMes(mes)} · ${mod === 'atual' ? 'com rascunhos' : 'somente publicadas'}`, justificativa: '' }); } catch (e) { } }
        return ok;
      } catch (e) { console.error(e); toast('Não foi possível gerar o arquivo.'); return false; }
      finally { btn.disabled = false; btn.textContent = 'Baixar arquivo'; }
    } }] });
}
function dadosMesSemanas(cod, mes) { const [a, m] = mes.split('-').map(Number), fim = mes + '-' + pad2(new Date(Date.UTC(a, m, 0)).getUTCDate()), r = []; for (let s = C.monday(mes + '-01'); s <= fim; s = C.addDays(s, 7)) r.push(s); return r; }
async function salvarArquivo(nome, blob) {
  let dl = null; try { dl = await claude.use('downloads'); } catch (e) { }
  if (!dl) { toast('O download não está disponível nesta visualização. Abra o sistema no navegador do computador.'); return false; }
  try { await dl.save({ filename: nome, data: blob }); toast('Arquivo pronto: ' + nome); return true; }
  catch (e) {
    const c = e && e.code;
    toast(c === 'declined' ? 'Download cancelado.' : c === 'rate_limited' ? 'Já há um download aguardando confirmação. Tente de novo em instantes.' : c === 'host_unavailable' ? 'Este aplicativo não salva arquivos. Abra o sistema no navegador ou no computador.' : 'Não foi possível baixar o arquivo.');
    return false;
  }
}
