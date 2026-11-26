/* Calculadora Trabalhista uFiscal — interface */
(function () {
  'use strict';
  const C = window.CalcTrab;
  const { fmtMoeda: R, num, br, dt } = C.util;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ct:' + k); return v ? JSON.parse(v) : d; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem('ct:' + k, JSON.stringify(v)); } catch (_) { /* navegação privada */ } },
  };

  /* ---------------- tabelas (editáveis) ---------------- */
  const clone = (o) => JSON.parse(JSON.stringify(o, (k, v) => (v === Infinity ? 'Infinity' : v)), (k, v) => (v === 'Infinity' ? Infinity : v));
  let TAB = (() => { const t = store.get('tabelas'); return t && t.ano ? clone(t) : clone(C.TABELAS_2026); })();
  const salvarTab = () => store.set('tabelas', JSON.parse(JSON.stringify(TAB, (k, v) => (v === Infinity ? 'Infinity' : v))));

  /* ---------------- formulários (esquema) ---------------- */
  const hoje = new Date().toISOString().slice(0, 10);
  const anoAtual = new Date().getFullYear();
  const RISCO = [['nenhum', 'Nenhum'], ['insal10', 'Insalubridade grau mínimo (10%)'], ['insal20', 'Insalubridade grau médio (20%)'], ['insal40', 'Insalubridade grau máximo (40%)'], ['periculosidade', 'Periculosidade (30% do salário)']];
  const BASE_INSAL = [['minimo', 'Salário mínimo (padrão)'], ['salario', 'Salário base (se a convenção mandar)'], ['outro', 'Outro valor (piso da categoria)']];
  const CATEG = [['normal', 'Empregado urbano'], ['rural', 'Empregado rural'], ['aprendiz', 'Aprendiz (FGTS 2%)'], ['domestico', 'Empregado doméstico']];
  const MESES = [['', 'Não verificar'], ...['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'].map((m, i) => [String(i + 1), m])];
  const TIPOS = Object.entries(C.TIPOS_RESCISAO).map(([k, v]) => [k, v.nome]);
  const emp = ['sem_justa_causa', 'acordo'];
  const isInsal = (v) => String(v.risco).startsWith('insal');
  const camposRemuneracao = [
    { n: 'salario', l: 'Salário base mensal', t: 'money', h: 'Para horista, informe o salário mensal equivalente.' },
    { n: 'risco', l: 'Adicional de insalubridade / periculosidade', t: 'select', o: RISCO, h: 'Não são cumuláveis (art. 193, §2º).' },
    { n: 'baseInsalubridade', l: 'Base da insalubridade', t: 'select', o: BASE_INSAL, show: isInsal },
    { n: 'baseInsalubridadeValor', l: 'Valor da base', t: 'money', show: (v) => isInsal(v) && v.baseInsalubridade === 'outro' },
    { n: 'gratificacao', l: 'Gratificações e outros fixos mensais', t: 'money' },
    { n: 'mediaVariaveis', l: 'Média mensal de variáveis', t: 'money', h: 'Horas extras, comissões, adicional noturno etc. (com DSR) — média dos últimos 12 meses ou do período.' },
  ];

  const FORMS = {
    rescisao: [
      { sec: 'Contrato' },
      { n: 'empregado', l: 'Empregado (opcional)', t: 'text' },
      { n: 'empresa', l: 'Empresa (opcional)', t: 'text' },
      { n: 'tipo', l: 'Motivo do desligamento', t: 'select', o: TIPOS, larga: true },
      { n: 'categoria', l: 'Categoria', t: 'select', o: CATEG },
      { n: 'admissao', l: 'Data de admissão', t: 'date' },
      { n: 'saida', l: 'Último dia trabalhado', t: 'date', d: hoje, h: 'No aviso trabalhado, é o último dia do aviso.' },
      { n: 'avisoEmp', l: 'Aviso prévio', t: 'select', o: [['indenizado', 'Indenizado'], ['trabalhado', 'Trabalhado']], show: (v) => emp.includes(v.tipo) || (v.tipo === 'antecipada_empregador' && v.clausulaAssecuratoria) },
      { n: 'avisoEmpregado', l: 'Aviso prévio do empregado', t: 'select', o: [['trabalhado', 'Cumprido (trabalhado)'], ['nao_cumprido', 'Não cumprido — descontar'], ['dispensado', 'Dispensado pela empresa']], show: (v) => v.tipo === 'pedido_demissao' || (v.tipo === 'antecipada_empregado' && v.clausulaAssecuratoria) },
      { n: 'terminoContrato', l: 'Término previsto do contrato', t: 'date', show: (v) => v.tipo === 'antecipada_empregador' || v.tipo === 'antecipada_empregado' },
      { n: 'clausulaAssecuratoria', l: 'Contrato tem cláusula de rescisão antecipada (art. 481)', t: 'check', show: (v) => v.tipo === 'antecipada_empregador' || v.tipo === 'antecipada_empregado' },
      { n: 'descontarArt480', l: 'Descontar indenização do art. 480 (prejuízo do empregador)', t: 'check', show: (v) => v.tipo === 'antecipada_empregado' && !v.clausulaAssecuratoria },
      { sec: 'Remuneração' },
      ...camposRemuneracao,
      { n: 'variaveisMes', l: 'Variáveis do mês da saída', t: 'money', h: 'HE, comissões, adicionais do próprio mês (com DSR).' },
      { n: 'faltasMes', l: 'Faltas injustificadas no mês da saída (dias)', t: 'dec' },
      { n: 'dsrPerdidosMes', l: 'DSR perdidos no mês da saída', t: 'int' },
      { sec: 'Férias e 13º' },
      { n: 'feriasVencidas', l: 'Períodos de férias vencidos e não gozados', t: 'int', d: '0', h: 'A dobra (art. 137) é aplicada sozinha quando o prazo de concessão já passou.' },
      { n: 'faltasPeriodoAtual', l: 'Faltas injustificadas no período aquisitivo atual', t: 'int', d: '0' },
      { n: 'adiantamento13', l: '1ª parcela do 13º já paga no ano', t: 'money' },
      { n: 'mesesPerdidos13', l: 'Meses do ano com mais de 15 faltas', t: 'int', d: '0' },
      { sec: 'FGTS' },
      { n: 'saldoFgts', l: 'Saldo do FGTS para fins rescisórios', t: 'money', h: 'Do extrato da Caixa (depósitos + JAM). <a href="#" data-estimar>Estimar pelo tempo de casa</a>.' },
      { sec: 'Descontos e dependentes', adv: true },
      { n: 'dependentesIR', l: 'Dependentes para o IRRF', t: 'int', d: '0' },
      { n: 'filhosSalarioFamilia', l: 'Filhos até 14 anos (salário-família)', t: 'int', d: '0' },
      { n: 'pensao', l: 'Pensão alimentícia (valor)', t: 'money' },
      { n: 'outrosDescontos', l: 'Adiantamentos e outros descontos', t: 'money' },
      { sec: 'Verbas adicionais', adv: true },
      { n: 'mesDataBase', l: 'Mês da data-base da categoria (Lei 7.238/84)', t: 'select', o: MESES, h: 'Verifica a indenização adicional quando a dispensa cai nos 30 dias antes da data-base.' },
      { n: 'multa477', l: 'Pagamento fora do prazo — multa do art. 477, §8º', t: 'check' },
      { sec: 'Seguro-desemprego', adv: true },
      { n: 'mediaUltimos3', l: 'Média dos 3 últimos salários', t: 'money', h: 'Em branco usa a remuneração informada.' },
      { n: 'mesesSeguro', l: 'Meses trabalhados (carência)', t: 'int', h: 'Em branco usa o tempo deste contrato. Doméstico: 15 meses nos últimos 24, 3 parcelas de 1 salário mínimo.' },
      { n: 'solicitacaoSeguro', l: 'Solicitação', t: 'select', o: [['1', '1ª solicitação'], ['2', '2ª solicitação'], ['3', '3ª ou mais']] },
      { btn: 'Calcular rescisão' },
    ],
    ferias: [
      { sec: 'Férias' },
      { n: 'inicio', l: 'Início das férias', t: 'date' },
      { n: 'faltas', l: 'Faltas injustificadas no período aquisitivo', t: 'int', d: '0' },
      { n: 'diasGozo', l: 'Dias de gozo (em branco = todos)', t: 'int', h: 'Pode fracionar em até 3 períodos: um de 14+ dias e os demais de 5+ (art. 134, §1º).' },
      { n: 'abono', l: 'Vender 1/3 das férias (abono pecuniário)', t: 'check' },
      { n: 'dobra', l: 'Férias em dobro (concedidas fora do prazo)', t: 'check' },
      { n: 'adiantar13', l: 'Adiantar a 1ª parcela do 13º', t: 'check' },
      { sec: 'Remuneração' },
      ...camposRemuneracao,
      { sec: 'Descontos', adv: true },
      { n: 'outrosRendimentosMes', l: 'Salário dos dias trabalhados no mesmo mês', t: 'money', h: 'Para o INSS da competência sair certo quando as férias começam no meio do mês.' },
      { n: 'dependentesIR', l: 'Dependentes para o IRRF', t: 'int', d: '0' },
      { n: 'pensao', l: 'Pensão alimentícia (valor)', t: 'money' },
      { n: 'categoria', l: 'Categoria', t: 'select', o: CATEG },
      { btn: 'Calcular férias' },
    ],
    decimo: [
      { sec: '13º salário' },
      { n: 'ano', l: 'Ano', t: 'int', d: String(anoAtual) },
      { n: 'admissao', l: 'Data de admissão', t: 'date' },
      { n: 'mesesPerdidos', l: 'Meses com mais de 15 faltas', t: 'int', d: '0' },
      { n: 'primeiraPaga', l: '1ª parcela paga (em branco = 50%)', t: 'money', h: 'Se foi adiantada nas férias, informe o valor pago.' },
      { sec: 'Remuneração' },
      ...camposRemuneracao,
      { sec: 'Descontos', adv: true },
      { n: 'dependentesIR', l: 'Dependentes para o IRRF', t: 'int', d: '0' },
      { n: 'pensao13', l: 'Pensão alimentícia sobre o 13º', t: 'money' },
      { n: 'categoria', l: 'Categoria', t: 'select', o: CATEG },
      { btn: 'Calcular 13º' },
    ],
    folha: [
      { sec: 'Competência e jornada' },
      { n: 'competencia', l: 'Competência', t: 'month', d: hoje.slice(0, 7) },
      { n: 'jornadaSemanal', l: 'Jornada semanal contratual', t: 'select', o: [['44', '44 horas (divisor 220)'], ['42', '42 horas (divisor 210)'], ['40', '40 horas (divisor 200)'], ['36', '36 horas (divisor 180)'], ['30', '30 horas (divisor 150)']], h: 'EC 141/2026: 42h a partir de dez/2026 e 40h a partir de dez/2027, sem reduzir salário.' },
      { n: 'divisor', l: 'Divisor próprio (opcional)', t: 'dec', h: 'Use se a convenção fixar outro divisor.' },
      { n: 'categoria', l: 'Categoria', t: 'select', o: CATEG },
      { sec: 'Remuneração' },
      ...camposRemuneracao.filter((c) => c.n !== 'mediaVariaveis'),
      { n: 'comissoes', l: 'Comissões do mês', t: 'money' },
      { sec: 'Horas extras e noturnas' },
      { n: 'horasHe1', l: 'Horas extras (1)', t: 'dec' },
      { n: 'pctHe1', l: 'Adicional (1) %', t: 'dec', d: '50' },
      { n: 'horasHe2', l: 'Horas extras (2)', t: 'dec', h: 'Domingos e feriados não compensados.' },
      { n: 'pctHe2', l: 'Adicional (2) %', t: 'dec', d: '100' },
      { n: 'horasNoturnas', l: 'Horas trabalhadas entre 22h e 5h (relógio)', t: 'dec', h: 'A calculadora converte para hora noturna reduzida (52min30s).' },
      { n: 'pctNoturno', l: 'Adicional noturno %', t: 'dec', h: 'Em branco: 20% urbano, 25% rural.' },
      { n: 'feriados', l: 'Feriados no mês (em dia útil)', t: 'int', d: '0' },
      { n: 'sabadoUtil', l: 'Sábado é dia útil para o DSR', t: 'check', d: true },
      { sec: 'Faltas e descontos', adv: true },
      { n: 'faltas', l: 'Faltas injustificadas (dias)', t: 'dec' },
      { n: 'dsrPerdidos', l: 'DSR perdidos (semanas com falta)', t: 'int' },
      { n: 'atrasosHoras', l: 'Atrasos (horas)', t: 'dec' },
      { n: 'valeTransporte', l: 'Custo mensal do vale-transporte', t: 'money', h: 'Desconto de até 6% do salário base.' },
      { n: 'dependentesIR', l: 'Dependentes para o IRRF', t: 'int', d: '0' },
      { n: 'filhosSalarioFamilia', l: 'Filhos até 14 anos (salário-família)', t: 'int', d: '0' },
      { n: 'pensao', l: 'Pensão alimentícia (valor)', t: 'money' },
      { n: 'outrosDescontos', l: 'Outros descontos', t: 'money' },
      { sec: 'Custo para a empresa', adv: true },
      { n: 'regime', l: 'Regime tributário', t: 'select', o: Object.entries(C.ENCARGOS).map(([k, v]) => [k, v.nome]) },
      { n: 'rat', l: 'RAT %', t: 'select', o: [['1', '1%'], ['2', '2%'], ['3', '3%']], d: '2', show: (v) => v.regime === 'normal' || v.regime === 'simples_iv' },
      { n: 'fap', l: 'FAP', t: 'dec', d: '1', show: (v) => v.regime === 'normal' || v.regime === 'simples_iv' },
      { n: 'terceiros', l: 'Terceiros (Sistema S, salário-educação, Incra) %', t: 'dec', d: '5,8', show: (v) => v.regime === 'normal' },
      { btn: 'Calcular folha' },
    ],
  };

  function inputHtml(f) {
    const id = `${f.form}-${f.n}`;
    if (f.t === 'check') return `<label class="check"><input type="checkbox" id="${id}" name="${f.n}"><span>${f.l}</span></label>`;
    let ctl;
    if (f.t === 'select') ctl = `<select id="${id}" name="${f.n}">${f.o.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select>`;
    else {
      const type = { date: 'date', month: 'month', int: 'number' }[f.t] || 'text';
      const extra = f.t === 'money' ? ' inputmode="decimal" placeholder="0,00"' : f.t === 'dec' ? ' inputmode="decimal"' : f.t === 'int' ? ' inputmode="numeric" min="0" step="1"' : '';
      ctl = `<input type="${type}" id="${id}" name="${f.n}"${extra}>`;
    }
    return `<label for="${id}">${f.l}</label>${ctl}${f.h ? `<small>${f.h}</small>` : ''}`;
  }

  function montarForm(nome) {
    const form = $(`#f-${nome}`);
    const grupos = [];
    let g = null;
    for (const f of FORMS[nome]) {
      if (f.sec) { g = { titulo: f.sec, adv: f.adv, campos: [] }; grupos.push(g); continue; }
      if (f.btn) { grupos.push({ btn: f.btn }); continue; }
      f.form = nome;
      g.campos.push(f);
    }
    let html = '', advAberto = false;
    for (const gr of grupos) {
      if (gr.btn) {
        html += `<div class="row" style="margin-top:18px"><button class="btn pri" type="submit">${gr.btn}</button><button class="btn ghost" type="button" data-limpar>Limpar</button></div>`;
        continue;
      }
      const campos = `<div class="grid">${gr.campos.map((f) => `<div class="campo${f.larga || f.t === 'check' ? ' larga' : ''}" data-campo="${f.n}">${inputHtml(f)}</div>`).join('')}</div>`;
      if (gr.adv) html += `<details class="mais"${advAberto ? ' open' : ''}><summary>${gr.titulo}</summary>${campos}</details>`;
      else html += `<h3>${gr.titulo}</h3>${campos}`;
    }
    form.innerHTML = `<h2>${{ rescisao: 'Dados da rescisão', ferias: 'Dados das férias', decimo: 'Dados do 13º', folha: 'Dados da folha' }[nome]}</h2>${html}`;

    const salvos = store.get('form-' + nome, {});
    for (const f of FORMS[nome]) {
      if (!f.n) continue;
      const el = form.elements[f.n];
      const v = salvos[f.n] !== undefined ? salvos[f.n] : f.d;
      if (v === undefined) continue;
      if (f.t === 'check') el.checked = !!v; else el.value = v;
    }
    const atualizar = () => {
      const v = ler(nome);
      for (const f of FORMS[nome]) if (f.n && f.show) form.querySelector(`[data-campo="${f.n}"]`).style.display = f.show(v) ? '' : 'none';
      store.set('form-' + nome, v);
    };
    form.addEventListener('input', atualizar);
    form.addEventListener('change', atualizar);
    form.addEventListener('submit', (ev) => { ev.preventDefault(); calcular(nome); });
    form.querySelector('[data-limpar]').addEventListener('click', () => {
      store.set('form-' + nome, {});
      montarForm(nome);
      $(`#r-${nome}`).innerHTML = '<div class="card res-vazio">Formulário limpo.</div>';
    });
    const est = form.querySelector('[data-estimar]');
    if (est) est.addEventListener('click', (ev) => { ev.preventDefault(); estimarFgts(); });
    atualizar();
  }

  function ler(nome) {
    const form = $(`#f-${nome}`);
    const v = {};
    for (const f of FORMS[nome]) {
      if (!f.n) continue;
      const el = form.elements[f.n];
      v[f.n] = f.t === 'check' ? el.checked : el.value;
    }
    return v;
  }

  function estimarFgts() {
    const v = ler('rescisao');
    const adm = dt(v.admissao), saida = dt(v.saida);
    const nota = (t) => { const el = $('#f-rescisao [data-campo="saldoFgts"] small'); el.innerHTML = esc(t); };
    if (!adm || !saida || !num(v.salario)) { nota('Informe admissão, saída e salário para estimar.'); return; }
    const meses = C.util.mesesCompletos(adm, saida);
    const risco = v.risco === 'periculosidade' ? num(v.salario) * 0.3 : isInsal(v) ? (v.baseInsalubridade === 'salario' ? num(v.salario) : num(v.baseInsalubridadeValor) || TAB.salarioMinimo) * ({ insal10: 0.1, insal20: 0.2, insal40: 0.4 }[v.risco]) : 0;
    const rem = num(v.salario) + risco + num(v.gratificacao) + num(v.mediaVariaveis);
    const aliq = v.categoria === 'aprendiz' ? TAB.fgts.aprendiz : TAB.fgts.aliquota;
    const est = C.util.r2(rem * aliq * meses * (1 + 1 / 12 + 1 / 36));
    const el = $('#f-rescisao').elements.saldoFgts;
    el.value = est.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
    el.dispatchEvent(new Event('input', { bubbles: true }));
    nota(`Estimativa: ${meses} meses de depósitos (salário, 13º e 1/3 de férias), sem juros e atualização. Use o extrato da Caixa sempre que possível.`);
  }

  /* ---------------- cálculo e saída ---------------- */
  const ultimo = {};
  function calcular(nome) {
    const v = ler(nome);
    const alvo = $(`#r-${nome}`);
    try {
      if (!num(v.salario)) throw new Error('Informe o salário base.');
      if (num(v.baseInsalubridadeValor) === 0 && v.baseInsalubridade === 'outro' && isInsal(v)) throw new Error('Informe o valor da base da insalubridade.');
      let html;
      if (nome === 'rescisao') {
        const e = { ...v, aviso: v.tipo === 'pedido_demissao' || v.tipo === 'antecipada_empregado' ? v.avisoEmpregado : v.avisoEmp };
        const r = C.calcRescisao(e, TAB);
        ultimo.rescisao = { v, r };
        html = htmlRescisao(v, r);
      } else if (nome === 'ferias') {
        const r = C.calcFerias(v, TAB);
        ultimo.ferias = { v, r };
        html = htmlFerias(v, r);
      } else if (nome === 'decimo') {
        const r = C.calc13(v, TAB);
        ultimo.decimo = { v, r };
        html = htmlDecimo(v, r);
      } else {
        const r = C.calcFolha(v, TAB);
        ultimo.folha = { v, r };
        html = htmlFolha(v, r);
      }
      alvo.innerHTML = html;
      alvo.querySelectorAll('[data-imprimir]').forEach((b) => b.addEventListener('click', () => imprimir(nome)));
      alvo.querySelectorAll('[data-copiar]').forEach((b) => b.addEventListener('click', () => copiar(nome, b)));
      if (window.innerWidth < 900) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      alvo.innerHTML = `<div class="card"><p class="erro">${esc(err.message)}</p></div>`;
    }
  }

  const dest = (rot, val, forte) => `<div class="dest${forte ? ' forte' : ''}"><span>${rot}</span><b>${val}</b></div>`;
  const incid = (x) => (x ? '✓' : '—');
  const botoes = `<div class="row" style="margin-top:14px"><button class="btn" data-imprimir type="button">Imprimir / PDF</button><button class="btn ghost" data-copiar type="button">Copiar resumo</button></div>`;
  const listaAvisos = (a) => (a && a.length ? `<ul class="avisos">${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');

  function tabINSS(i, titulo) {
    if (!i.base) return '';
    return `<p><b>${titulo}</b> — base ${R(i.base)}${i.teto ? ' (limitada ao teto)' : ''}</p><table><tr><th>Faixa</th><th class="v">Parcela</th><th class="v">Alíquota</th><th class="v">INSS</th></tr>${i.faixas.map((f) => `<tr><td>${R(f.de)} a ${R(f.ate)}</td><td class="v">${R(f.base)}</td><td class="v">${(f.aliq * 100).toLocaleString('pt-BR')}%</td><td class="v">${R(f.valor)}</td></tr>`).join('')}<tr class="tot"><td colspan="3">Total</td><td class="v">${R(i.valor)}</td></tr></table>`;
  }
  function tabIR(ir, titulo) {
    if (!ir.rendimentos) return '';
    return `<p><b>${titulo}</b></p><table>
      <tr><td>Rendimentos tributáveis</td><td class="v">${R(ir.rendimentos)}</td></tr>
      <tr><td>${ir.metodo === 'simplificado' ? 'Desconto simplificado (mais vantajoso)' : 'Deduções legais (INSS, dependentes, pensão)'}</td><td class="v">-${R(ir.deducao)}</td></tr>
      <tr><td>Base de cálculo</td><td class="v">${R(ir.base)}</td></tr>
      <tr><td>Imposto pela tabela (${(ir.aliq * 100).toLocaleString('pt-BR')}% − ${R(ir.deduzir)})</td><td class="v">${R(ir.impostoTabela)}</td></tr>
      <tr><td>Redução Lei 15.270/2025</td><td class="v">-${R(ir.reducao)}</td></tr>
      ${ir.dispensado ? `<tr><td>Retenção dispensada (até R$ 10 — Lei 9.430/96, art. 67)</td><td class="v">-${R(ir.dispensado)}</td></tr>` : ''}
      <tr class="tot"><td>IRRF</td><td class="v">${R(ir.valor)}</td></tr></table>`;
  }

  function htmlRescisao(v, r) {
    const rows = r.linhas.map((l) => `<tr class="${l.grupo === 'd' ? 'desc' : ''}"><td>${esc(l.desc)}${l.ref ? `<div class="ref">${esc(l.ref)}</div>` : ''}</td><td class="v">${R(l.valor)}</td>${l.grupo === 'p' ? `<td class="i">${incid(l.inc.inss)}</td><td class="i">${incid(l.inc.ir)}</td><td class="i">${incid(l.inc.fgts)}</td>` : '<td class="i"></td><td class="i"></td><td class="i"></td>'}</tr>`).join('');
    const s = r.seguro;
    return `<div class="card">
      <h2>Resultado</h2>
      <div class="destaques">
        ${dest('Líquido a receber', R(r.liquido), true)}
        ${dest('Total bruto', R(r.proventos))}
        ${r.fgts.domestico32 ? dest('Indenização 3,2% do mês (doméstico)', R(r.fgts.domestico32)) : r.fgts.percMulta ? dest(`Multa FGTS ${Math.round(r.fgts.percMulta * 100)}%`, R(r.fgts.multa)) : dest('Multa do FGTS', 'não há')}
        ${dest('FGTS do mês (depositar)', R(r.fgts.mes))}
        ${r.fgts.saque !== 'não' ? dest(`Saque FGTS (${r.fgts.saque})`, r.fgts.saldoInformado ? R(r.fgts.totalSaque) : 'informe o saldo') : dest('Saque do FGTS', 'não')}
        ${s ? dest('Seguro-desemprego', s.direito ? `${s.parcelas}× ${R(s.parcela)}` : 'sem carência') : ''}
      </div>
      <p class="small"><b>${esc(r.tipo)}</b><br>Tempo de serviço: ${r.tempoServico} · Aviso: ${r.aviso.diasDevidos ? `${r.aviso.diasDevidos} dias${r.aviso.diasIndenizados ? `, ${r.aviso.diasIndenizados.toLocaleString('pt-BR')} indenizados` : r.aviso.desconto ? ', descontado' : r.aviso.diasTrabalhados ? ', cumprido' : ''}` : 'não se aplica'} · Projeção: <b>${r.projecao}</b> · Pagar até <b>${r.prazoPagamento}</b></p>
      <div class="scroll"><table>
        <tr><th>Verba</th><th class="v">Valor</th><th class="i">INSS</th><th class="i">IRRF</th><th class="i">FGTS</th></tr>
        ${rows}
        <tr class="tot"><td>Total de proventos</td><td class="v">${R(r.proventos)}</td><td colspan="3"></td></tr>
        <tr class="tot"><td>Total de descontos</td><td class="v">${R(r.descontos)}</td><td colspan="3"></td></tr>
        <tr class="tot"><td>Líquido</td><td class="v">${R(r.liquido)}</td><td colspan="3"></td></tr>
      </table></div>
      ${listaAvisos(r.avisos)}
      ${botoes}
    </div>
    <div class="card memoria">
      <h2>Memória de cálculo</h2>
      <p>Remuneração considerada: salário ${R(r.remuneracao.salario)}${r.remuneracao.risco.valor ? ` + ${esc(r.remuneracao.risco.desc.toLowerCase())} ${R(r.remuneracao.risco.valor)}` : ''}${r.remuneracao.gratificacao ? ` + gratificações ${R(r.remuneracao.gratificacao)}` : ''}${r.remuneracao.medias ? ` + médias ${R(r.remuneracao.medias)}` : ''} = <b>${R(r.remuneracao.rem)}</b>. Saldo de salário sobre a parte fixa (${R(r.remuneracao.fixoMensal)}).</p>
      <p>Avos: 13º ${r.avos.decimoTerceiro}/12 até a saída e ${r.avos.decimoTerceiroProj}/12 com a projeção; férias proporcionais ${r.avos.feriasSaida}/12 até a saída e ${r.avos.feriasProj}/12 com a projeção${r.avos.diasFeriasAtual < 30 ? ` (${r.avos.diasFeriasAtual} dias de direito)` : ''}.</p>
      ${r.ferias.length ? `<details open><summary>Períodos de férias pagos</summary><table><tr><th>Período aquisitivo</th><th>Situação</th><th class="v">Férias + 1/3</th></tr>${r.ferias.map((f) => `<tr><td>${f.ini} a ${f.fim}</td><td>${f.tipo === 'vencidas' ? (f.dobra ? '<span class="pill no">vencidas em dobro</span>' : '<span class="pill">vencidas</span>') : `<span class="pill ok">proporcionais ${f.avos}/12</span>`}</td><td class="v">${R((f.valor + f.terco) * (f.dobra ? 2 : 1))}</td></tr>`).join('')}</table></details>` : ''}
      <details><summary>INSS</summary>${tabINSS(r.inss.mes, 'Sobre salário')}${tabINSS(r.inss.decimo, 'Sobre 13º salário')}</details>
      <details><summary>IRRF</summary>${tabIR(r.irrf.mes, 'Sobre salário')}${tabIR(r.irrf.decimo, 'Sobre 13º salário (tributação exclusiva)')}</details>
      <details><summary>FGTS</summary><table>
        <tr><td>Base do mês rescisório (saldo, variáveis, aviso indenizado e 13º, menos faltas)</td><td class="v">${R(r.fgts.base)}</td></tr>
        <tr><td>Depósito do mês (${(r.fgts.aliquota * 100).toLocaleString('pt-BR')}%)</td><td class="v">${R(r.fgts.mes)}</td></tr>
        <tr><td>Saldo para fins rescisórios informado</td><td class="v">${R(r.fgts.saldoInformado)}</td></tr>
        <tr><td>Base da multa</td><td class="v">${R(r.fgts.baseMulta)}</td></tr>
        <tr class="tot"><td>Multa ${Math.round(r.fgts.percMulta * 100)}% (recolher por GRRF/FGTS Digital)</td><td class="v">${R(r.fgts.multa)}</td></tr></table></details>
      ${s ? `<details><summary>Seguro-desemprego</summary><p>Parcela estimada ${R(s.parcela)}${s.calculada && s.calculada !== s.parcela ? ` (calculada ${R(s.calculada)}, paga arredondada para cima — Lei 7.998/90, art. 4º, §4º)` : ''} · ${s.parcelas} parcela(s) · total ${R(s.total)}. Carência: ${s.carencia} meses${s.domestico ? ' nos últimos 24 (doméstico, LC 150/2015)' : ''}. O valor oficial é definido pelo MTE no pedido.</p></details>` : ''}
    </div>`;
  }

  function linhasSimples(linhas) {
    return linhas.map((l) => `<tr class="${l.grupo === 'd' ? 'desc' : ''}"><td>${esc(l.desc)}${l.ref ? `<div class="ref">${esc(l.ref)}</div>` : ''}${l.inc && typeof l.inc === 'string' ? `<div class="ref">${esc(l.inc)}</div>` : ''}</td><td class="v">${R(l.valor)}</td></tr>`).join('');
  }

  function htmlFerias(v, r) {
    return `<div class="card">
      <h2>Resultado</h2>
      <div class="destaques">
        ${dest('Líquido das férias', R(r.liquido), true)}
        ${dest('Total bruto', R(r.proventos))}
        ${dest('FGTS (8%)', R(r.fgts))}
        ${r.pagamento ? dest('Pagar até', r.pagamento) : ''}
        ${r.retorno ? dest('Retorno ao trabalho', r.retorno) : ''}
      </div>
      <p class="small">Remuneração: ${R(r.rem)} · Direito: ${r.direito} dias · Gozo: ${r.diasGozo} dias${r.diasAbono ? ` · Abono: ${r.diasAbono} dias` : ''}</p>
      <div class="scroll"><table><tr><th>Verba</th><th class="v">Valor</th></tr>${linhasSimples(r.linhas)}
        <tr class="tot"><td>Líquido</td><td class="v">${R(r.liquido)}</td></tr></table></div>
      ${listaAvisos(r.avisos)}${botoes}
    </div>
    <div class="card memoria"><h2>Memória de cálculo</h2>
      <p>INSS sobre férias + 1/3 (${R(r.inss.base)}). Abono pecuniário e seu 1/3 não têm INSS nem FGTS. O abono é isento de IRRF, mas o 1/3 sobre o abono entra no IRRF (Solução de Consulta COSIT 209/2021). O IRRF das férias é calculado em separado do salário do mês.</p>
      <details><summary>IRRF</summary>${tabIR(r.irrf, 'Sobre as férias')}</details>
    </div>`;
  }

  function htmlDecimo(v, r) {
    return `<div class="card">
      <h2>Resultado</h2>
      <div class="destaques">
        ${dest('Total líquido', R(r.liquidoTotal), true)}
        ${dest(`1ª parcela (até ${r.prazos.primeira})`, R(r.primeira))}
        ${dest(`2ª parcela (até ${r.prazos.segunda})`, R(r.segunda))}
        ${dest('13º bruto', R(r.total))}
        ${dest('FGTS total', R(r.fgts))}
      </div>
      <div class="scroll"><table><tr><th>Item</th><th class="v">Valor</th></tr>
        <tr><td>13º salário<div class="ref">${r.avos}/12 de ${R(r.rem)}</div></td><td class="v">${R(r.total)}</td></tr>
        <tr class="desc"><td>(−) 1ª parcela já paga</td><td class="v">${R(-r.primeira)}</td></tr>
        <tr class="desc"><td>(−) INSS</td><td class="v">${R(-r.inss.valor)}</td></tr>
        <tr class="desc"><td>(−) IRRF${r.irrf.reducao ? '<div class="ref">c/ redutor Lei 15.270</div>' : ''}</td><td class="v">${R(-r.irrf.valor)}</td></tr>
        ${num(v.pensao13) ? `<tr class="desc"><td>(−) Pensão alimentícia</td><td class="v">${R(-num(v.pensao13))}</td></tr>` : ''}
        <tr class="tot"><td>2ª parcela líquida</td><td class="v">${R(r.segunda)}</td></tr></table></div>
      <p class="small">FGTS: ${R(r.fgts1)} na competência da 1ª parcela e ${R(r.fgts2)} na da 2ª. INSS e IRRF incidem só na 2ª parcela, sobre o valor total.</p>
      ${botoes}
    </div>
    <div class="card memoria"><h2>Memória de cálculo</h2>
      <details open><summary>INSS</summary>${tabINSS(r.inss, 'Sobre o 13º')}</details>
      <details><summary>IRRF</summary>${tabIR(r.irrf, 'Tributação exclusiva na fonte')}</details>
    </div>`;
  }

  function htmlFolha(v, r) {
    const c = r.custo;
    return `<div class="card">
      <h2>Resultado</h2>
      <div class="destaques">
        ${dest('Salário líquido', R(r.liquido), true)}
        ${dest('Salário bruto', R(r.bruto))}
        ${dest('Valor da hora', R(r.hora))}
        ${dest('FGTS do mês', R(r.fgts))}
        ${dest('Custo mensal estimado', R(c.total))}
      </div>
      <p class="small">Divisor ${r.divisor} · base da hora ${R(r.baseHora)} · DSR: ${r.dias.uteis} dias úteis e ${r.dias.repouso} de repouso${r.dias.comp ? ` (${r.dias.comp.domingos} domingos)` : ''}</p>
      <div class="scroll"><table><tr><th>Verba</th><th class="v">Valor</th></tr>${linhasSimples(r.linhas)}
        <tr class="tot"><td>Total de proventos</td><td class="v">${R(r.proventos)}</td></tr>
        <tr class="tot"><td>Total de descontos</td><td class="v">${R(r.descontos)}</td></tr>
        <tr class="tot"><td>Líquido</td><td class="v">${R(r.liquido)}</td></tr></table></div>
      ${botoes}
    </div>
    <div class="card memoria"><h2>Custo para a empresa</h2>
      <p class="small">${esc(c.regime)}</p>
      <table>
        <tr><td>Remuneração bruta</td><td class="v">${R(r.bruto)}</td></tr>
        <tr><td>Contribuição patronal (${(c.aliqPatronal * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%)</td><td class="v">${R(c.encargoMes)}</td></tr>
        <tr><td>FGTS</td><td class="v">${R(c.fgts)}</td></tr>
        ${c.indenizacaoDomestico ? `<tr><td>Indenização compensatória doméstico (3,2%)</td><td class="v">${R(c.indenizacaoDomestico)}</td></tr>` : ''}
        <tr><td>Provisão de 13º (1/12)</td><td class="v">${R(c.prov13)}</td></tr>
        <tr><td>Provisão de férias + 1/3 (1/12)</td><td class="v">${R(c.provFerias)}</td></tr>
        <tr><td>Encargos sobre as provisões</td><td class="v">${R(c.encProv)}</td></tr>
        <tr class="tot"><td>Custo mensal</td><td class="v">${R(c.total)}</td></tr>
      </table>
      ${c.vtObs ? `<p class="small">Vale-transporte: a empresa ainda arca com ${R(c.vtObs)} por mês além do desconto.</p>` : ''}
      <details><summary>INSS</summary>${tabINSS(r.inss, 'Sobre a remuneração')}</details>
      <details><summary>IRRF</summary>${tabIR(r.irrf, 'Sobre a remuneração')}</details>
    </div>`;
  }

  /* ---------------- impressão e cópia ---------------- */
  const TITULOS = { rescisao: 'Demonstrativo de cálculo rescisório', ferias: 'Demonstrativo de férias', decimo: 'Demonstrativo de 13º salário', folha: 'Demonstrativo de folha mensal' };
  function imprimir(nome) {
    const { v, r } = ultimo[nome];
    const res = $(`#r-${nome} .card table`).outerHTML;
    const meta = [];
    if (v.empresa) meta.push(`<div><b>Empresa:</b> ${esc(v.empresa)}</div>`);
    if (v.empregado) meta.push(`<div><b>Empregado:</b> ${esc(v.empregado)}</div>`);
    if (nome === 'rescisao') {
      meta.push(`<div><b>Motivo:</b> ${esc(r.tipo)}</div>`, `<div><b>Admissão:</b> ${r.adm} · <b>Saída:</b> ${r.saida}</div>`, `<div><b>Projeção do aviso:</b> ${r.projecao}</div>`, `<div><b>Prazo de pagamento:</b> ${r.prazoPagamento}</div>`, `<div><b>FGTS do mês:</b> ${R(r.fgts.mes)} · <b>Multa:</b> ${R(r.fgts.multa)}</div>`);
    }
    $('#printArea').innerHTML = `<div class="cab"><img class="logo" src="assets/logo-ufiscal.png" alt="uFiscal"><div style="text-align:right"><h1>${TITULOS[nome]}</h1><div>Emitido em ${br(dt(new Date().toISOString().slice(0, 10)))}</div></div></div>
      <div class="meta">${meta.join('')}</div>${res}
      ${nome === 'rescisao' ? '<div class="ass"><div>Empregador</div><div>Empregado</div></div>' : ''}
      <div class="rod">Cálculo de conferência gerado pela Calculadora Trabalhista uFiscal com tabelas de ${TAB.ano}. Não substitui o TRCT oficial. uFiscal · Contabilidade · Assessoria Tributária · Consultoria Contábil · (75) 99942-8001 · ufiscal.cont@gmail.com · www.ufiscal.com.br</div>`;
    try { window.print(); } catch (_) { /* impressão bloqueada neste ambiente */ }
  }

  function copiar(nome, btn) {
    const { r } = ultimo[nome];
    let txt;
    if (nome === 'rescisao') {
      txt = [`*Rescisão — ${r.tipo}*`, `Admissão ${r.adm} · saída ${r.saida} · projeção ${r.projecao}`, ...r.linhas.map((l) => `${l.desc}${l.ref ? ` (${l.ref})` : ''}: ${R(l.valor)}`), `*Líquido: ${R(r.liquido)}*`, `FGTS do mês: ${R(r.fgts.mes)} · multa: ${R(r.fgts.multa)}`, `Pagar até ${r.prazoPagamento}`];
    } else if (nome === 'decimo') {
      txt = ['*13º salário*', `Bruto: ${R(r.total)} (${r.avos}/12)`, `1ª parcela: ${R(r.primeira)}`, `INSS: ${R(r.inss.valor)} · IRRF: ${R(r.irrf.valor)}`, `*2ª parcela: ${R(r.segunda)}*`];
    } else {
      txt = [`*${TITULOS[nome]}*`, ...r.linhas.map((l) => `${l.desc}${l.ref ? ` (${l.ref})` : ''}: ${R(l.valor)}`), `*Líquido: ${R(r.liquido)}*`];
    }
    txt.push('', 'Calculado com a Calculadora Trabalhista uFiscal');
    const s = txt.join('\n');
    const ok = () => { btn.textContent = 'Copiado!'; setTimeout(() => (btn.textContent = 'Copiar resumo'), 1800); };
    if (navigator.clipboard) navigator.clipboard.writeText(s).then(ok, () => fallback(s, ok)); else fallback(s, ok);
  }
  function fallback(s, ok) { const t = document.createElement('textarea'); t.value = s; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (_) { /* */ } t.remove(); }

  /* ---------------- aba de tabelas ---------------- */
  function montarTabelas() {
    const p = (v) => (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 4 });
    const m = (v) => (v === Infinity ? '' : v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }));
    const inp = (k, v, w = '') => `<input type="text" inputmode="decimal" data-k="${k}" value="${v}"${w ? ` style="width:${w}"` : ''}>`;
    $('#tabelas').innerHTML = `<h2>Tabelas de ${TAB.ano}</h2>
      <p class="small">Valores usados em todos os cálculos. Já vêm atualizados para 2026; se sair portaria nova, ajuste aqui e salve (fica gravado só neste navegador).</p>
      <div class="grid">
        <div class="campo"><label>Salário mínimo</label>${inp('salarioMinimo', m(TAB.salarioMinimo))}<small>Decreto 12.797/2025</small></div>
        <div class="campo"><label>Dedução por dependente (IRRF)</label>${inp('irrf.dependente', m(TAB.irrf.dependente))}</div>
        <div class="campo"><label>Desconto simplificado mensal</label>${inp('irrf.descontoSimplificado', m(TAB.irrf.descontoSimplificado))}</div>
        <div class="campo"><label>Salário-família — cota</label>${inp('salarioFamilia.cota', m(TAB.salarioFamilia.cota))}</div>
        <div class="campo"><label>Salário-família — limite</label>${inp('salarioFamilia.limite', m(TAB.salarioFamilia.limite))}<small>Portaria Interministerial MPS/MF 13/2026</small></div>
      </div>
      <h3>INSS — empregado, doméstico e avulso</h3>
      <div class="scroll"><table class="tab-ed"><tr><th>Até (R$)</th><th>Alíquota %</th></tr>
        ${TAB.inss.faixas.map((f, i) => `<tr><td>${inp(`inss.faixas.${i}.ate`, m(f.ate))}</td><td>${inp(`inss.faixas.${i}.aliq%`, p(f.aliq))}</td></tr>`).join('')}</table></div>
      <p class="small">Portaria Interministerial MPS/MF nº 13/2026. A última faixa é o teto.</p>
      <h3>IRRF — tabela progressiva mensal</h3>
      <div class="scroll"><table class="tab-ed"><tr><th>Até (R$)</th><th>Alíquota %</th><th>Parcela a deduzir</th></tr>
        ${TAB.irrf.faixas.map((f, i) => `<tr><td>${f.ate === Infinity ? 'acima' : inp(`irrf.faixas.${i}.ate`, m(f.ate))}</td><td>${inp(`irrf.faixas.${i}.aliq%`, p(f.aliq))}</td><td>${inp(`irrf.faixas.${i}.deduzir`, m(f.deduzir))}</td></tr>`).join('')}</table></div>
      <h3>Redução do IRRF — Lei 15.270/2025</h3>
      <div class="grid">
        <div class="campo"><label>Isenção até (rendimentos)</label>${inp('irrf.redutor.limiteIsencao', m(TAB.irrf.redutor.limiteIsencao))}</div>
        <div class="campo"><label>Redução máxima</label>${inp('irrf.redutor.reducaoMaxima', m(TAB.irrf.redutor.reducaoMaxima))}</div>
        <div class="campo"><label>Redução gradual até</label>${inp('irrf.redutor.limiteFaixa', m(TAB.irrf.redutor.limiteFaixa))}</div>
        <div class="campo"><label>Fórmula: A − B × rendimentos — A</label>${inp('irrf.redutor.a', m(TAB.irrf.redutor.a))}</div>
        <div class="campo"><label>B</label>${inp('irrf.redutor.b', String(TAB.irrf.redutor.b).replace('.', ','))}</div>
      </div>
      <h3>Seguro-desemprego</h3>
      <div class="grid">
        <div class="campo"><label>Faixa 1 até (× 0,8)</label>${inp('seguroDesemprego.faixa1', m(TAB.seguroDesemprego.faixa1))}</div>
        <div class="campo"><label>Faixa 2 até</label>${inp('seguroDesemprego.faixa2', m(TAB.seguroDesemprego.faixa2))}</div>
        <div class="campo"><label>Parcela fixa da faixa 2</label>${inp('seguroDesemprego.fixo2', m(TAB.seguroDesemprego.fixo2))}</div>
        <div class="campo"><label>Teto</label>${inp('seguroDesemprego.teto', m(TAB.seguroDesemprego.teto))}</div>
        <div class="campo"><label>Piso</label>${inp('seguroDesemprego.piso', m(TAB.seguroDesemprego.piso))}</div>
      </div>
      <div class="row" style="margin-top:18px"><button class="btn pri" type="button" id="tab-salvar">Salvar tabelas</button><button class="btn ghost" type="button" id="tab-restaurar">Restaurar valores de 2026</button><span id="tab-msg" class="small"></span></div>`;
    $('#tab-salvar').onclick = () => {
      document.querySelectorAll('#tabelas [data-k]').forEach((el) => {
        let k = el.dataset.k, perc = k.endsWith('%');
        if (perc) k = k.slice(0, -1);
        const path = k.split('.');
        let o = TAB;
        for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
        const n = num(el.value);
        o[path[path.length - 1]] = perc ? n / 100 : n;
      });
      salvarTab();
      $('#tab-msg').textContent = 'Tabelas salvas.';
    };
    $('#tab-restaurar').onclick = () => { TAB = clone(C.TABELAS_2026); salvarTab(); montarTabelas(); $('#tab-msg').textContent = 'Valores de 2026 restaurados.'; };
  }

  /* ---------------- abas ---------------- */
  function abrir(aba) {
    document.querySelectorAll('.abas button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === aba)));
    document.querySelectorAll('.painel').forEach((p) => p.classList.toggle('ativo', p.id === 'p-' + aba));
    if (location.hash !== '#' + aba) history.replaceState(null, '', '#' + aba);
  }
  document.querySelectorAll('.abas button').forEach((b) => b.addEventListener('click', () => abrir(b.dataset.aba)));

  ['rescisao', 'ferias', 'decimo', 'folha'].forEach(montarForm);
  montarTabelas();
  const h = location.hash.slice(1);
  if (['rescisao', 'ferias', 'decimo', 'folha', 'tabelas'].includes(h)) abrir(h);
})();
