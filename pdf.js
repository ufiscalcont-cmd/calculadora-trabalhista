/* Calculadora Trabalhista uFiscal — geração de PDF em papel timbrado (jsPDF + AutoTable) */
(function () {
  'use strict';
  const CONTATO = 'uFiscal · Paripiranga/BA · WhatsApp (75) 99942-8001 · ufiscal.cont@gmail.com · www.ufiscal.com.br';
  const SERVICOS = 'Contabilidade · Assessoria Tributária · Consultoria Contábil';
  const M = 15;            // margem lateral (mm)
  const TOPO = 38;         // início do conteúdo, abaixo do cabeçalho
  const BASE = 276;        // fim da área útil, acima do rodapé

  // a fonte padrão do PDF (WinAnsi) não tem alguns símbolos: troca por equivalentes
  const t = (s) => String(s ?? '')
    .replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/→/g, '->').replace(/−/g, '-')
    .replace(/✓/g, 'sim').replace(/[   ]/g, ' ').replace(/[^\x00-\xFF—–“”‘’•…€]/g, '');

  let logoCache = null;
  async function logo() {
    if (logoCache) return logoCache;
    try {
      const resp = await fetch('assets/logo-ufiscal.png');
      const blob = await resp.blob();
      logoCache = await new Promise((ok, erro) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = erro; fr.readAsDataURL(blob); });
    } catch (_) { logoCache = ''; }
    return logoCache;
  }

  function timbrado(doc, img, rodapeAviso) {
    const W = doc.internal.pageSize.getWidth();
    doc.setFillColor(0, 0, 0);
    doc.rect(0, 0, W, 28, 'F');
    if (img) doc.addImage(img, 'PNG', M, 6, 41.2, 16);
    else { doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text('uFiscal', M, 18); }
    doc.setTextColor(255); doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
    doc.text(t(SERVICOS), W - M, 15.5, { align: 'right' });
    doc.setDrawColor(200); doc.setLineWidth(0.2); doc.line(M, 30.5, W - M, 30.5);
    // rodapé
    doc.setDrawColor(0); doc.setLineWidth(0.4); doc.line(M, 280, W - M, 280);
    doc.setTextColor(70); doc.setFont('helvetica', 'normal');
    let fs = 7; doc.setFontSize(fs);
    while (fs > 5.6 && doc.getTextWidth(t(rodapeAviso)) > W - 2 * M) { fs -= 0.2; doc.setFontSize(fs); }
    doc.text(t(rodapeAviso), M, 284.5);
    doc.setTextColor(0); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5);
    doc.text(t(CONTATO), M, 289.5);
  }

  /**
   * modelo: { titulo, subtitulo, meta: [[rótulo, valor]], destaques: [[rótulo, valor]], colunas: [...],
   *           alinhar: {índice: 'right'|'center'}, linhas: [{celulas: [...], desconto: bool}], totais: [[rótulo, valor]],
   *           extras: [{titulo, linhas: [[rótulo, valor]]}], observacoes: [...], assinaturas: [...], aviso, rodapeAviso, arquivo }
   */
  async function gerar(modelo) {
    if (!window.jspdf || !window.jspdf.jsPDF) throw new Error('Biblioteca de PDF não carregou. Recarregue a página.');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();
    const img = await logo();
    const L = W - 2 * M;
    let y = TOPO;
    const novaPaginaSe = (alt) => { if (y + alt > BASE) { doc.addPage(); timbrado(doc, img, modelo.rodapeAviso); y = TOPO; } };
    timbrado(doc, img, modelo.rodapeAviso);

    // título
    doc.setTextColor(0); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
    doc.text(t(modelo.titulo), M, y + 4);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(90);
    doc.text(t(modelo.subtitulo), M, y + 9.5);
    y += 15;

    // dados do cálculo em duas colunas
    if (modelo.meta && modelo.meta.length) {
      const col = L / 2, linhaH = 4.6;
      const linhas = Math.ceil(modelo.meta.length / 2);
      doc.setFontSize(8.5);
      modelo.meta.forEach(([k, v], i) => {
        const cx = M + (i % 2) * col, cy = y + Math.floor(i / 2) * linhaH;
        doc.setFont('helvetica', 'bold'); doc.setTextColor(0);
        doc.text(t(k) + ':', cx, cy);
        const kw = doc.getTextWidth(t(k) + ': ');
        doc.setFont('helvetica', 'normal'); doc.setTextColor(40);
        doc.text(doc.splitTextToSize(t(v), col - kw - 3)[0] || '', cx + kw, cy);
      });
      y += linhas * linhaH + 3;
    }

    // destaques (caixas)
    if (modelo.destaques && modelo.destaques.length) {
      const porLinha = Math.min(4, modelo.destaques.length), gap = 3;
      const bw = (L - gap * (porLinha - 1)) / porLinha, bh = 14;
      modelo.destaques.forEach(([k, v], i) => {
        if (i % porLinha === 0 && i > 0) y += bh + gap;
        const bx = M + (i % porLinha) * (bw + gap);
        if (i === 0) { doc.setFillColor(0, 0, 0); doc.rect(bx, y, bw, bh, 'F'); doc.setTextColor(200); }
        else { doc.setDrawColor(200); doc.setLineWidth(0.3); doc.rect(bx, y, bw, bh); doc.setTextColor(95); }
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.2);
        doc.text(doc.splitTextToSize(t(k), bw - 4)[0], bx + 2.5, y + 4.6);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(i === 0 ? 255 : 0);
        doc.text(t(v), bx + 2.5, y + 11);
      });
      y += bh + 6;
    }

    // tabela principal
    const alinhar = modelo.alinhar || {};
    const colStyles = {};
    Object.entries(alinhar).forEach(([i, a]) => { colStyles[i] = { halign: a }; });
    if (modelo.larguras) Object.entries(modelo.larguras).forEach(([i, w]) => { colStyles[i] = { ...(colStyles[i] || {}), cellWidth: w }; });
    const corpo = modelo.linhas.map((l) => l.celulas.map(t));
    const totais = (modelo.totais || []).map(([k, v]) => {
      const row = new Array(modelo.colunas.length).fill('');
      row[0] = t(k); row[modelo.colValor] = t(v);
      return row;
    });
    doc.autoTable({
      startY: y, margin: { left: M, right: M, top: TOPO, bottom: 297 - BASE },
      head: [modelo.colunas.map(t)], body: corpo, foot: totais, showFoot: 'lastPage',
      theme: 'plain', styles: { font: 'helvetica', fontSize: 8.4, cellPadding: { top: 1.6, bottom: 1.6, left: 1.8, right: 1.8 }, textColor: 20, lineColor: [225, 225, 225], lineWidth: { bottom: 0.2 } },
      headStyles: { fillColor: [0, 0, 0], textColor: 255, fontStyle: 'bold', fontSize: 8 },
      footStyles: { fontStyle: 'bold', textColor: 0, fillColor: [242, 242, 242], lineWidth: { top: 0.4 }, lineColor: [0, 0, 0] },
      columnStyles: colStyles,
      didParseCell: (d) => {
        if (d.section === 'head' && alinhar[d.column.index]) d.cell.styles.halign = alinhar[d.column.index];
        if (d.section === 'foot' && alinhar[d.column.index]) d.cell.styles.halign = alinhar[d.column.index];
        if (d.section === 'body' && modelo.linhas[d.row.index] && modelo.linhas[d.row.index].desconto && d.column.index === modelo.colValor) d.cell.styles.textColor = [176, 32, 38];
      },
      didDrawPage: (d) => { if (d.pageNumber > 1) timbrado(doc, img, modelo.rodapeAviso); },
    });
    y = doc.lastAutoTable.finalY + 6;

    // tabelas extras (memória, custo, FGTS)
    for (const ex of modelo.extras || []) {
      novaPaginaSe(18);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(0);
      doc.text(t(ex.titulo), M, y); y += 2;
      doc.autoTable({
        startY: y, margin: { left: M, right: M, top: TOPO, bottom: 297 - BASE }, body: ex.linhas.map((r) => r.map(t)), theme: 'plain',
        styles: { fontSize: 8, cellPadding: 1.2, textColor: 30, lineColor: [230, 230, 230], lineWidth: { bottom: 0.15 } },
        columnStyles: { 1: { halign: 'right', cellWidth: 42 } },
        didParseCell: (d) => { if (ex.negritoUltima && d.row.index === ex.linhas.length - 1) d.cell.styles.fontStyle = 'bold'; },
        didDrawPage: (d) => { if (d.pageNumber > 1) timbrado(doc, img, modelo.rodapeAviso); },
      });
      y = doc.lastAutoTable.finalY + 5;
    }

    // observações
    if (modelo.observacoes && modelo.observacoes.length) {
      novaPaginaSe(14);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(0);
      doc.text('Observações', M, y); y += 4.5;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(40);
      for (const o of modelo.observacoes) {
        const ls = doc.splitTextToSize(t(o), L - 5);
        novaPaginaSe(ls.length * 3.6 + 1);
        doc.text('•', M, y); doc.text(ls, M + 4, y);
        y += ls.length * 3.6 + 1.2;
      }
      y += 2;
    }

    // aviso de responsabilidade (sempre)
    {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.2);
      const ls = doc.splitTextToSize(t(modelo.aviso), L - 8);
      const h = ls.length * 3.7 + 11;
      novaPaginaSe(h + 2);
      doc.setFillColor(243, 243, 243); doc.setDrawColor(0); doc.setLineWidth(0.5);
      doc.rect(M, y, L, h, 'F'); doc.line(M, y, M, y + h);
      doc.setFont('helvetica', 'bold'); doc.setTextColor(0); doc.setFontSize(9);
      doc.text('Aviso importante', M + 4, y + 5.5);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.2); doc.setTextColor(30);
      doc.text(ls, M + 4, y + 10);
      y += h + 6;
    }

    // assinaturas
    if (modelo.assinaturas && modelo.assinaturas.length) {
      novaPaginaSe(26);
      y += 14;
      const n = modelo.assinaturas.length, gap = 14, w = (L - gap * (n - 1)) / n;
      doc.setDrawColor(0); doc.setLineWidth(0.3); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(0);
      modelo.assinaturas.forEach((a, i) => {
        const x = M + i * (w + gap);
        doc.line(x, y, x + w, y);
        doc.text(t(a), x + w / 2, y + 4.5, { align: 'center' });
      });
    }

    // numeração
    const total = doc.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(90);
      doc.text(`Página ${i} de ${total}`, W - M, 289.5, { align: 'right' });
    }
    return doc;
  }

  async function salvar(modelo) {
    const doc = await gerar(modelo);
    doc.save(modelo.arquivo || 'calculo-ufiscal.pdf');
    return doc;
  }

  window.UfPDF = { gerar, salvar, t };
})();
