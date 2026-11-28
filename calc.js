/*!
 * Calculadora Trabalhista uFiscal — motor de cálculo
 * Funções puras, sem dependências. Funciona no navegador (window.CalcTrab) e no Node (require).
 * Tabelas vigentes em 2026. Fontes no README.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CalcTrab = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ============================== TABELAS ============================== */
  const TABELAS_2026 = {
    ano: 2026,
    salarioMinimo: 1621.00, // Decreto 12.797/2025
    inss: { // Portaria Interministerial MPS/MF nº 13/2026
      faixas: [
        { ate: 1621.00, aliq: 0.075 },
        { ate: 2902.84, aliq: 0.09 },
        { ate: 4354.27, aliq: 0.12 },
        { ate: 8475.55, aliq: 0.14 },
      ],
    },
    irrf: { // Lei 15.270/2025 (redutor) e tabela progressiva mensal vigente desde 05/2025
      faixas: [
        { ate: 2428.80, aliq: 0, deduzir: 0 },
        { ate: 2826.65, aliq: 0.075, deduzir: 182.16 },
        { ate: 3751.05, aliq: 0.15, deduzir: 394.16 },
        { ate: 4664.68, aliq: 0.225, deduzir: 675.49 },
        { ate: Infinity, aliq: 0.275, deduzir: 908.73 },
      ],
      dependente: 189.59,
      descontoSimplificado: 607.20,
      simplificadoNo13: false, // o desconto simplificado mensal não é aplicado na tributação exclusiva do 13º
      dispensaAte: 10.00, // retenção ≤ R$ 10 dispensada para rendimentos que vão ao ajuste anual (Lei 9.430/96, art. 67)
      redutor: { limiteIsencao: 5000.00, reducaoMaxima: 312.89, limiteFaixa: 7350.00, a: 978.62, b: 0.133145 },
    },
    salarioFamilia: { cota: 67.54, limite: 1980.38 },
    seguroDesemprego: { // MTE, vigência 11/01/2026
      faixa1: 2222.17, faixa2: 3703.99, fixo2: 1777.74, teto: 2518.65, piso: 1621.00,
    },
    fgts: { aliquota: 0.08, aprendiz: 0.02 },
  };

  /* ============================== UTILITÁRIOS ============================== */
  // arredondamento comercial em centavos (meio para cima), imune a erros de ponto flutuante (ex.: 155,685)
  const r2 = (v) => {
    const n = Math.round((Math.abs(v) + 1e-9) * 100) / 100;
    return v < 0 ? -n : n;
  };
  const num = (v, def = 0) => {
    if (v === null || v === undefined || v === '') return def;
    if (typeof v === 'number') return isFinite(v) ? v : def;
    let s = String(v).trim().replace(/[R$\s]/g, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');   // 3.000,50
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // 3.000 (milhar sem centavos)
    const n = parseFloat(s);
    return isFinite(n) ? n : def;
  };
  const DIA = 86400000;
  const dt = (s) => {
    if (s instanceof Date) return new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()));
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  };
  const iso = (d) => d.toISOString().slice(0, 10);
  const br = (d) => d ? `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}` : '';
  const addDias = (d, n) => new Date(d.getTime() + n * DIA);
  const diasNoMes = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const addMeses = (d, n) => {
    const y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
    const ty = y + Math.floor(m / 12), tm = ((m % 12) + 12) % 12;
    return new Date(Date.UTC(ty, tm, Math.min(d.getUTCDate(), diasNoMes(ty, tm))));
  };
  const difDias = (a, b) => Math.round((b - a) / DIA); // b - a em dias
  const anosCompletos = (ini, fim) => {
    let k = 0;
    while (addMeses(ini, 12 * (k + 1)) <= addDias(fim, 1)) k++;
    return k;
  };
  const mesesCompletos = (ini, fim) => {
    let k = 0;
    while (addMeses(ini, k + 1) <= addDias(fim, 1)) k++;
    return k;
  };

  /* ============================== TRIBUTOS ============================== */
  function calcINSS(base, tab = TABELAS_2026) {
    base = Math.max(0, num(base));
    let ant = 0, total = 0;
    const faixas = [];
    for (const f of tab.inss.faixas) {
      if (base <= ant) break;
      const parte = Math.min(base, f.ate) - ant;
      const v = parte * f.aliq;
      faixas.push({ de: ant, ate: f.ate, aliq: f.aliq, base: r2(parte), valor: r2(v) });
      total += v;
      ant = f.ate;
    }
    const teto = tab.inss.faixas[tab.inss.faixas.length - 1].ate;
    const valor = r2(total);
    return { base: r2(base), valor, faixas, teto: base > teto, aliqEfetiva: base > 0 ? valor / base : 0 };
  }

  function impostoTabela(base, tab) {
    if (base <= 0) return { aliq: 0, deduzir: 0, valor: 0 };
    const f = tab.irrf.faixas.find((x) => base <= x.ate);
    return { aliq: f.aliq, deduzir: f.deduzir, valor: Math.max(0, r2(base * f.aliq - f.deduzir)) };
  }

  function reducaoLei15270(rendimentos, imposto, tab) {
    const R = tab.irrf.redutor;
    if (!R || imposto <= 0) return 0;
    if (rendimentos <= R.limiteIsencao) return r2(Math.min(imposto, R.reducaoMaxima));
    if (rendimentos <= R.limiteFaixa) return r2(Math.min(imposto, Math.max(0, R.a - R.b * rendimentos)));
    return 0;
  }

  /**
   * IRRF com escolha automática entre deduções legais e desconto simplificado, e redutor da Lei 15.270/2025.
   * @param {object} p {rendimentos, inss, dependentes, pensao, outrasDeducoes, simplificado(bool), redutor(bool)}
   */
  function calcIRRF(p, tab = TABELAS_2026) {
    const rend = Math.max(0, num(p.rendimentos));
    const dep = Math.max(0, Math.floor(num(p.dependentes)));
    const dedLegais = r2(num(p.inss) + dep * tab.irrf.dependente + num(p.pensao) + num(p.outrasDeducoes));
    const opcoes = [{ metodo: 'deducoes', deducao: dedLegais }];
    if (p.simplificado !== false) opcoes.push({ metodo: 'simplificado', deducao: tab.irrf.descontoSimplificado });
    let melhor = null;
    for (const o of opcoes) {
      const base = Math.max(0, r2(rend - o.deducao));
      const t = impostoTabela(base, tab);
      const reducao = p.redutor === false ? 0 : reducaoLei15270(rend, t.valor, tab);
      const valor = Math.max(0, r2(t.valor - reducao));
      const cand = { metodo: o.metodo, deducao: o.deducao, base, aliq: t.aliq, deduzir: t.deduzir, impostoTabela: t.valor, reducao, valor };
      // menor imposto; empate → maior dedução (como a Receita apresenta)
      if (!melhor || cand.valor < melhor.valor - 0.0001 || (Math.abs(cand.valor - melhor.valor) < 0.0001 && cand.deducao > melhor.deducao)) melhor = cand;
    }
    melhor.rendimentos = r2(rend);
    melhor.deducoesLegais = dedLegais;
    melhor.dispensado = 0;
    if (!p.exclusiva && tab.irrf.dispensaAte && melhor.valor > 0 && melhor.valor <= tab.irrf.dispensaAte) {
      melhor.dispensado = melhor.valor; // não retido (Lei 9.430/96, art. 67)
      melhor.valor = 0;
    }
    return melhor;
  }

  function calcSalarioFamilia(remuneracao, filhos, fracao = 1, tab = TABELAS_2026) {
    filhos = Math.max(0, Math.floor(num(filhos)));
    if (!filhos || num(remuneracao) > tab.salarioFamilia.limite) return 0;
    return r2(tab.salarioFamilia.cota * filhos * Math.min(1, Math.max(0, fracao)));
  }

  function calcSeguroDesemprego(p, tab = TABELAS_2026) {
    const S = tab.seguroDesemprego;
    const media = num(p.mediaSalarios);
    let parcela;
    if (media <= S.faixa1) parcela = media * 0.8;
    else if (media <= S.faixa2) parcela = (media - S.faixa1) * 0.5 + S.fixo2;
    else parcela = S.teto;
    const calculada = r2(Math.min(S.teto, Math.max(S.piso, parcela)));
    parcela = Math.ceil(calculada - 1e-9); // valor pago: unidade inteira imediatamente superior (Lei 7.998/90, art. 4º, §4º)
    const meses = num(p.mesesTrabalhados);
    const sol = Math.max(1, Math.floor(num(p.solicitacao, 1)));
    let qtd = 0, carencia;
    if (sol === 1) { carencia = 12; qtd = meses >= 24 ? 5 : meses >= 12 ? 4 : 0; }
    else if (sol === 2) { carencia = 9; qtd = meses >= 24 ? 5 : meses >= 12 ? 4 : meses >= 9 ? 3 : 0; }
    else { carencia = 6; qtd = meses >= 24 ? 5 : meses >= 12 ? 4 : meses >= 6 ? 3 : 0; }
    return { parcela, calculada, parcelas: qtd, total: r2(parcela * qtd), carencia, direito: qtd > 0 };
  }

  /* ============================== AVOS E PRAZOS ============================== */
  // Avos de 13º no ano: mês com 15 ou mais dias trabalhados conta 1/12 (Lei 4.090/62, art. 1º, §2º)
  function avos13(adm, fim, ano) {
    let avos = 0;
    for (let m = 0; m < 12; m++) {
      const ini = new Date(Date.UTC(ano, m, 1));
      const fimMes = new Date(Date.UTC(ano, m, diasNoMes(ano, m)));
      const a = adm > ini ? adm : ini;
      const b = fim < fimMes ? fim : fimMes;
      if (b >= a && difDias(a, b) + 1 >= 15) avos++;
    }
    return avos;
  }

  // Avos de férias contados a partir do início do período aquisitivo (art. 146, parágrafo único)
  function avosFerias(inicio, fim) {
    let avos = 0;
    for (let m = 0; m < 12; m++) {
      const ps = addMeses(inicio, m);
      if (fim < ps) break;
      const pe = addDias(addMeses(inicio, m + 1), -1);
      if (fim >= pe) { avos++; continue; }
      if (difDias(ps, fim) + 1 >= 15) avos++;
      break;
    }
    return avos;
  }

  // Dias de férias conforme faltas injustificadas no período aquisitivo (art. 130 CLT)
  function diasFeriasPorFaltas(faltas) {
    faltas = num(faltas);
    if (faltas <= 5) return 30;
    if (faltas <= 14) return 24;
    if (faltas <= 23) return 18;
    if (faltas <= 32) return 12;
    return 0;
  }

  // Aviso prévio proporcional (Lei 12.506/2011): 30 dias + 3 por ano completo, até 90
  function diasAvisoPrevio(adm, saida) {
    const anos = anosCompletos(adm, saida);
    return Math.min(90, 30 + 3 * anos);
  }

  function divisorPorJornada(horasSemanais) {
    const h = num(horasSemanais, 44);
    return r2(h * 5); // 44h→220, 42h→210, 40h→200 (Súmula 431 TST), 36h→180, 30h→150
  }

  function diasSaldo(adm, saida) {
    const y = saida.getUTCFullYear(), m = saida.getUTCMonth();
    const ini = new Date(Date.UTC(y, m, 1));
    const inicio = adm > ini ? adm : ini;
    const dias = difDias(inicio, saida) + 1;
    const mesInteiro = inicio.getTime() === ini.getTime() && saida.getUTCDate() === diasNoMes(y, m);
    return mesInteiro ? 30 : Math.min(30, dias);
  }

  // Contagem de dias úteis e de repouso de uma competência (para DSR)
  function diasCompetencia(ano, mes1a12, feriados = 0, sabadoUtil = true) {
    const m = mes1a12 - 1, n = diasNoMes(ano, m);
    let domingos = 0, sabados = 0;
    for (let d = 1; d <= n; d++) {
      const w = new Date(Date.UTC(ano, m, d)).getUTCDay();
      if (w === 0) domingos++;
      if (w === 6) sabados++;
    }
    const repouso = domingos + num(feriados) + (sabadoUtil ? 0 : sabados);
    return { diasMes: n, domingos, sabados, uteis: n - repouso, repouso };
  }

  /* ============================== RESCISÃO ============================== */
  const TIPOS_RESCISAO = {
    sem_justa_causa: { nome: 'Dispensa sem justa causa (pelo empregador)', aviso: 'empregador', fatorAviso: 1, prop: 1, multa: 0.40, saque: '100%', seguro: true, l7238: true },
    pedido_demissao: { nome: 'Pedido de demissão', aviso: 'empregado', fatorAviso: 1, prop: 1, multa: 0, saque: 'não', seguro: false },
    justa_causa: { nome: 'Dispensa por justa causa (art. 482)', aviso: null, prop: 0, sem13: true, multa: 0, saque: 'não', seguro: false },
    acordo: { nome: 'Acordo entre as partes (art. 484-A)', aviso: 'empregador', fatorAviso: 0.5, prop: 1, multa: 0.20, saque: 'até 80%', seguro: false },
    rescisao_indireta: { nome: 'Rescisão indireta (art. 483)', aviso: 'empregador', fatorAviso: 1, prop: 1, multa: 0.40, saque: '100%', seguro: true, forcaIndenizado: true },
    culpa_reciproca: { nome: 'Culpa recíproca (art. 484 / Súmula 14 TST)', aviso: 'empregador', fatorAviso: 0.5, prop: 0.5, multa: 0.20, saque: '100%', seguro: false, forcaIndenizado: true },
    termino_contrato: { nome: 'Término do contrato por prazo determinado / experiência', aviso: null, prop: 1, multa: 0, saque: '100%', seguro: false },
    antecipada_empregador: { nome: 'Rescisão antecipada do contrato a prazo pelo empregador (art. 479)', aviso: null, prop: 1, multa: 0.40, saque: '100%', seguro: true, art479: true },
    antecipada_empregado: { nome: 'Rescisão antecipada do contrato a prazo pelo empregado (art. 480)', aviso: null, prop: 1, multa: 0, saque: 'não', seguro: false, art480: true },
    falecimento: { nome: 'Falecimento do empregado', aviso: null, prop: 1, multa: 0, saque: '100% (dependentes)', seguro: false },
  };

  /**
   * Monta férias (vencidas e proporcionais) até a data "fim" (projetada ou não).
   * Vencidos não gozados = os N últimos períodos completos na data de saída.
   */
  function montarFerias(p, fim) {
    const { adm, saida, vencidosNaoGozados, diasAtual, rem, fatorProp } = p;
    const completosSaida = (() => { let k = 0; while (addDias(addMeses(adm, 12 * (k + 1)), -1) <= saida) k++; return k; })();
    const gozados = Math.max(0, completosSaida - vencidosNaoGozados);
    const itens = [];
    for (let k = gozados; k < 60; k++) {
      const ini = addMeses(adm, 12 * k);
      if (ini > fim) break;
      const fimPer = addDias(addMeses(adm, 12 * (k + 1)), -1);
      const dias = k === completosSaida ? diasAtual : 30;
      if (fimPer <= fim) {
        const limiteConcessivo = addDias(addMeses(adm, 12 * (k + 2)), -1);
        const dobra = limiteConcessivo < saida;
        const proj = k >= completosSaida; // período completado pela projeção do aviso
        const valor = r2(rem * dias / 30);
        itens.push({ tipo: 'vencidas', ini, fim: fimPer, dias, avos: 12, dobra, proj, valor, terco: r2(valor / 3) });
      } else {
        const avos = avosFerias(ini, fim);
        if (avos > 0 && fatorProp > 0) {
          const valor = r2(rem * avos / 12 * dias / 30 * fatorProp);
          itens.push({ tipo: 'proporcionais', ini, fim: fimPer, dias, avos, dobra: false, valor, terco: r2(valor / 3) });
        }
        break;
      }
    }
    return { itens, completosSaida, gozados };
  }

  /**
   * Cálculo completo de rescisão.
   * Campos de entrada (todos opcionais exceto datas e salário): ver index.html / README.
   */
  function calcRescisao(e, tab = TABELAS_2026) {
    const avisos = [];
    const tipo = TIPOS_RESCISAO[e.tipo] || TIPOS_RESCISAO.sem_justa_causa;
    const adm = dt(e.admissao), saida = dt(e.saida);
    if (!adm || !saida) throw new Error('Informe as datas de admissão e de saída.');
    if (saida < adm) throw new Error('A data de saída é anterior à admissão.');

    const salario = num(e.salario);
    const risco = adicionalRisco(e, salario, tab);
    const grat = num(e.gratificacao);
    const medias = num(e.mediaVariaveis);
    const fixoMensal = r2(salario + risco.valor + grat); // salário + adicionais fixos mensais
    const rem = r2(fixoMensal + medias);                 // remuneração para aviso, férias e 13º
    const categoria = e.categoria || 'normal';
    const aliqFgts = categoria === 'aprendiz' ? tab.fgts.aprendiz : tab.fgts.aliquota;

    // ---------- aviso prévio ----------
    let modoAviso = e.aviso || 'indenizado';
    const diasLei = diasAvisoPrevio(adm, saida);
    let diasAvisoDevidos = 0, diasIndenizados = 0, diasTrabalhados = 0, descontoAviso = 0;
    let tipoEf = tipo;
    if ((e.tipo === 'antecipada_empregador' || e.tipo === 'antecipada_empregado') && e.clausulaAssecuratoria) {
      tipoEf = e.tipo === 'antecipada_empregador' ? TIPOS_RESCISAO.sem_justa_causa : TIPOS_RESCISAO.pedido_demissao;
      avisos.push('Contrato com cláusula assecuratória (art. 481): aplicadas as regras do contrato por prazo indeterminado.');
    }
    if (tipoEf.forcaIndenizado) modoAviso = 'indenizado';
    if (tipoEf.aviso === 'empregador') {
      diasAvisoDevidos = diasLei;
      if (modoAviso === 'trabalhado') {
        diasTrabalhados = 30;
        diasIndenizados = (diasLei - 30) * tipoEf.fatorAviso;
        if (diasLei > 30) avisos.push(`Aviso trabalhado: 30 dias cumpridos (já pagos no saldo de salário) e ${diasLei - 30} dias proporcionais indenizados.`);
      } else if (modoAviso === 'dispensado') {
        diasIndenizados = 0;
        avisos.push('Aviso prévio dado pelo empregador não pode ser simplesmente dispensado sem pagamento: confira se não é caso de aviso indenizado.');
      } else {
        diasIndenizados = diasLei * tipoEf.fatorAviso;
      }
    } else if (tipoEf.aviso === 'empregado') {
      diasAvisoDevidos = 30; // o proporcional só favorece o empregado (Lei 12.506/2011; TST)
      if (modoAviso === 'trabalhado') diasTrabalhados = 30;
      // não cumprido (ou "indenizado" pelo empregado): desconto de 30 dias (art. 487, §2º)
      else if (modoAviso === 'nao_cumprido' || modoAviso === 'indenizado') descontoAviso = r2(rem);
      // 'dispensado': o empregador libera o cumprimento — nada a pagar ou descontar
    }
    const diasProjecao = Math.floor(diasIndenizados + 1e-9);
    const fimProj = addDias(saida, diasProjecao);

    // ---------- saldo de salário ----------
    const dSaldo = diasSaldo(adm, saida);
    const saldo = r2(fixoMensal / 30 * dSaldo);
    const variaveisMes = num(e.variaveisMes); // horas extras, comissões etc. do mês da rescisão (já com DSR)

    const linhas = [];
    const add = (cod, desc, ref, valor, inc, grupo = 'p') => {
      valor = r2(valor);
      if (Math.abs(valor) < 0.005) return;
      linhas.push({ cod, desc, ref, valor, inc, grupo });
    };
    // inc: m = INSS/IR mensal; t = INSS/IR 13º; f = FGTS; n = sem incidência
    add('50', 'Saldo de salário', `${dSaldo} dias`, saldo, { inss: 'm', ir: 'm', fgts: 1 });
    add('51', 'Variáveis do mês (HE, comissões, adicionais, DSR)', '', variaveisMes, { inss: 'm', ir: 'm', fgts: 1 });
    // faltas + DSR perdidos nunca passam dos dias de saldo do mês
    const faltasMes = Math.min(dSaldo, num(e.faltasMes)), dsrMes = Math.min(dSaldo - faltasMes, num(e.dsrPerdidosMes));
    if (faltasMes + dsrMes > 0) add('—', 'Faltas e DSR perdidos no mês da saída', `${fmtNum(faltasMes)} falta(s) + ${fmtNum(dsrMes)} DSR`, -(fixoMensal / 30) * (faltasMes + dsrMes), { inss: 'm', ir: 'm', fgts: 1 }, 'd');

    // salário-família proporcional
    const remMes = fixoMensal + variaveisMes;
    const sf = calcSalarioFamilia(remMes, e.filhosSalarioFamilia, dSaldo / 30, tab);
    add('—', 'Salário-família', `${num(e.filhosSalarioFamilia)} filho(s)`, sf, { inss: 0, ir: 0, fgts: 0 });

    // aviso indenizado
    const avisoInd = r2(rem / 30 * diasIndenizados);
    add('69', 'Aviso prévio indenizado', `${fmtDias(diasIndenizados)} dias`, avisoInd, { inss: 0, ir: 0, fgts: 1 });

    // ---------- 13º ----------
    let avos13Saida = 0, avos13Proj = 0;
    if (!tipoEf.sem13) {
      const ano = saida.getUTCFullYear();
      avos13Saida = avos13(adm, saida, ano);
      const fimAno = new Date(Date.UTC(ano, 11, 31));
      avos13Proj = avos13(adm, fimProj < fimAno ? fimProj : fimAno, ano);
      if (fimProj > fimAno) avos13Proj += avos13(adm, fimProj, ano + 1);
      const perdidos = Math.max(0, Math.floor(num(e.mesesPerdidos13)));
      avos13Saida = Math.max(0, avos13Saida - perdidos);
      avos13Proj = Math.max(avos13Saida, avos13Proj - perdidos);
    }
    const fator13 = tipoEf.prop;
    const v13 = r2(rem * avos13Saida / 12 * fator13);
    const v13Aviso = r2(rem * (avos13Proj - avos13Saida) / 12 * fator13);
    add('63', '13º salário proporcional', `${avos13Saida}/12${fator13 < 1 ? ' × 50%' : ''}`, v13, { inss: 't', ir: 't', fgts: 1 });
    add('70', '13º salário sobre aviso indenizado', `${avos13Proj - avos13Saida}/12${fator13 < 1 ? ' × 50%' : ''}`, v13Aviso, { inss: 't', ir: 't', fgts: 1 });

    // ---------- férias ----------
    const faltas = num(e.faltasPeriodoAtual);
    const diasAtual = diasFeriasPorFaltas(faltas);
    if (faltas > 5) avisos.push(`${faltas} faltas injustificadas no período aquisitivo atual: férias reduzidas para ${diasAtual} dias (art. 130).`);
    const pf = { adm, saida, vencidosNaoGozados: Math.max(0, Math.floor(num(e.feriasVencidas))), diasAtual, rem, fatorProp: tipoEf.prop };
    const fSaida = montarFerias(pf, saida);
    const fProj = montarFerias(pf, fimProj);
    if (pf.vencidosNaoGozados > fSaida.completosSaida) avisos.push(`Foram informados ${pf.vencidosNaoGozados} períodos vencidos, mas o contrato só tem ${fSaida.completosSaida} período(s) aquisitivo(s) completo(s). Considerados ${fSaida.completosSaida}.`);
    let totFeriasSaida = 0;
    for (const it of fSaida.itens) {
      const per = `${br(it.ini)} a ${br(it.fim)}`;
      if (it.tipo === 'vencidas') {
        add('65', `Férias vencidas${it.dobra ? ' (em dobro — art. 137)' : ''}`, `${it.dias} dias · ${per}`, it.valor * (it.dobra ? 2 : 1), { inss: 0, ir: 0, fgts: 0 });
        add('68', `1/3 constitucional s/ férias vencidas${it.dobra ? ' (em dobro)' : ''}`, per, it.terco * (it.dobra ? 2 : 1), { inss: 0, ir: 0, fgts: 0 });
        totFeriasSaida += (it.valor + it.terco) * (it.dobra ? 2 : 1);
      } else {
        add('66', 'Férias proporcionais', `${it.avos}/12${it.dias < 30 ? ` · ${it.dias} dias` : ''}${tipoEf.prop < 1 ? ' × 50%' : ''}`, it.valor, { inss: 0, ir: 0, fgts: 0 });
        add('68', '1/3 constitucional s/ férias proporcionais', '', it.terco, { inss: 0, ir: 0, fgts: 0 });
        totFeriasSaida += it.valor + it.terco;
      }
    }
    if (tipoEf === TIPOS_RESCISAO.justa_causa) {
      // Súmula 171 TST: na justa causa não há férias proporcionais
      const so = linhas.filter((l) => l.cod === '66' || (l.cod === '68' && l.desc.includes('proporcionais')));
      so.forEach((l) => { linhas.splice(linhas.indexOf(l), 1); totFeriasSaida -= l.valor; });
    }
    const totFeriasProj = fProj.itens.reduce((s, it) => s + (it.valor + it.terco) * (it.dobra ? 2 : 1), 0);
    const feriasAviso = tipoEf === TIPOS_RESCISAO.justa_causa ? 0 : r2(totFeriasProj - fSaida.itens.reduce((s, it) => s + (it.valor + it.terco) * (it.dobra ? 2 : 1), 0));
    const pS = fSaida.itens.find((i) => i.tipo === 'proporcionais'), pP = fProj.itens.find((i) => i.tipo === 'proporcionais');
    const mesmoPeriodo = pS && pP && pS.ini.getTime() === pP.ini.getTime() && fProj.itens.length === fSaida.itens.length;
    if (feriasAviso > 0 && mesmoPeriodo) {
      const extra = pP.avos - pS.avos;
      const v = r2(rem * extra / 12 * pS.dias / 30 * tipoEf.prop);
      add('71', 'Férias sobre aviso indenizado', `${extra}/12`, v, { inss: 0, ir: 0, fgts: 0 });
      add('71', '1/3 constitucional s/ férias do aviso', '', r2(v / 3), { inss: 0, ir: 0, fgts: 0 });
    } else if (feriasAviso > 0) {
      add('71', 'Férias + 1/3 sobre aviso indenizado', 'projeção', feriasAviso, { inss: 0, ir: 0, fgts: 0 });
    }
    const avosFeriasSaida = (fSaida.itens.find((i) => i.tipo === 'proporcionais') || {}).avos || 0;
    const avosFeriasProj = (fProj.itens.find((i) => i.tipo === 'proporcionais') || {}).avos || 0;

    // ---------- indenizações ----------
    if (tipoEf.art479 || tipoEf.art480) {
      const termo = dt(e.terminoContrato);
      if (!termo) avisos.push('Informe a data prevista de término do contrato para calcular a indenização dos arts. 479/480.');
      else if (termo > saida) {
        const restantes = difDias(saida, termo);
        const ind = r2(rem / 30 * restantes / 2);
        if (tipoEf.art479) add('—', 'Indenização art. 479 CLT (metade dos dias restantes)', `${restantes} dias`, ind, { inss: 0, ir: 0, fgts: 0 });
        if (tipoEf.art480 && e.descontarArt480) add('—', 'Indenização ao empregador art. 480 (limite)', `${restantes} dias`, -ind, {}, 'd');
      }
    }
    // Lei 7.238/84, art. 9º — dispensa nos 30 dias que antecedem a data-base (Súmulas 182, 242 e 314 TST)
    let l7238 = false;
    const mesDB = Math.floor(num(e.mesDataBase));
    if (mesDB >= 1 && mesDB <= 12 && (tipoEf.l7238 || e.tipo === 'rescisao_indireta')) {
      let y = fimProj.getUTCFullYear();
      let db = new Date(Date.UTC(y, mesDB - 1, 1));
      if (db <= fimProj) db = new Date(Date.UTC(y + 1, mesDB - 1, 1));
      const ini30 = addDias(db, -30);
      if (fimProj >= ini30 && fimProj < db) {
        l7238 = true;
        add('—', 'Indenização adicional Lei 7.238/84, art. 9º', `data-base ${br(db)}`, fixoMensal, { inss: 0, ir: 0, fgts: 0 });
      }
    }
    if (mesDB >= 1 && mesDB <= 12) {
      let db1 = new Date(Date.UTC(saida.getUTCFullYear(), mesDB - 1, 1));
      if (db1 <= saida) db1 = new Date(Date.UTC(saida.getUTCFullYear() + 1, mesDB - 1, 1));
      if (db1 <= fimProj) avisos.push(`A projeção do aviso (${br(fimProj)}) alcança a data-base de ${br(db1)}: as verbas devem ser pagas com o salário já reajustado e não cabe a indenização da Lei 7.238 (Súmula 314 TST). Informe o salário reajustado.`);
    }
    {
      const termo = dt(e.terminoContrato);
      const aPrazo = ['termino_contrato', 'antecipada_empregador', 'antecipada_empregado'].includes(e.tipo);
      const fimContrato = e.tipo === 'termino_contrato' ? saida : termo;
      if (aPrazo && fimContrato && difDias(adm, fimContrato) + 1 > 731) avisos.push('Contrato por prazo determinado não pode passar de 2 anos (art. 445). Acima disso ele vira prazo indeterminado: use dispensa sem justa causa ou pedido de demissão.');
      else if (aPrazo && fimContrato && difDias(adm, fimContrato) + 1 > 90) avisos.push('Se era contrato de experiência, ele passou de 90 dias (art. 445, parágrafo único) e virou prazo indeterminado. Confira o tipo de contrato.');
      if (termo && termo <= saida && e.tipo !== 'termino_contrato' && aPrazo) avisos.push('A data prevista de término é igual ou anterior à saída: talvez seja caso de "Término do contrato".');
    }
    if (e.multa477) add('—', 'Multa art. 477, §8º CLT (atraso no pagamento)', '1 salário', salario, { inss: 0, ir: 0, fgts: 0 });
    for (const o of (e.outrosProventos || [])) add('—', o.desc || 'Outro provento', '', num(o.valor), { inss: o.inss ? 'm' : 0, ir: o.ir ? 'm' : 0, fgts: o.fgts ? 1 : 0 });

    // ---------- descontos ----------
    const sum = (fn) => r2(linhas.filter((l) => l.grupo === 'p').reduce((s, l) => s + (fn(l) ? l.valor : 0), 0));
    const base = (fn) => r2(linhas.reduce((s, l) => s + (l.inc && fn(l) ? l.valor : 0), 0)); // inclui faltas do mês
    const baseInssMes = base((l) => l.inc.inss === 'm');
    const baseInss13 = base((l) => l.inc.inss === 't');
    const inssMes = calcINSS(baseInssMes, tab);
    const inss13 = calcINSS(baseInss13, tab);
    const dep = num(e.dependentesIR);
    // pensão limitada ao que sobra depois de faltas e INSS (o líquido não pode ficar negativo)
    // o desconto do art. 480 sai da lista e volta depois, já dentro do limite do art. 477, §5º
    const l480 = linhas.find((l) => l.desc.includes('art. 480'));
    if (l480) linhas.splice(linhas.indexOf(l480), 1);
    const pensaoInf = num(e.pensao);
    const jaSaiu = -r2(linhas.filter((l) => l.grupo === 'd').reduce((s, l) => s + l.valor, 0));
    const ir13 = calcIRRF({ rendimentos: base((l) => l.inc.ir === 't'), inss: inss13.valor, dependentes: dep, simplificado: tab.irrf.simplificadoNo13, exclusiva: true }, tab);
    const irDe = (pens) => calcIRRF({ rendimentos: base((l) => l.inc.ir === 'm'), inss: inssMes.valor, dependentes: dep, pensao: pens }, tab);
    // a pensão reduz o IRRF mensal; o maior valor (ao centavo) que cabe junto com os tributos no que sobra
    const disp = Math.max(0, r2(sum(() => true) - jaSaiu - inssMes.valor - inss13.valor - ir13.valor));
    const cabe = (c) => c / 100 + irDe(c / 100).valor <= disp + 1e-9;
    let pensao = Math.min(pensaoInf, disp);
    if (pensao > 0 && !cabe(Math.round(pensao * 100))) {
      let lo = 0, hi = Math.round(pensao * 100);
      while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (cabe(m)) lo = m; else hi = m; }
      pensao = lo / 100;
    }
    if (pensao < pensaoInf) avisos.push(`A pensão informada (${fmtMoeda(pensaoInf)}) passa do valor disponível. Descontados ${fmtMoeda(pensao)}.`);
    const irMes = irDe(pensao);
    add('112.1', 'INSS sobre salário', pct(inssMes.aliqEfetiva), -inssMes.valor, {}, 'd');
    add('112.2', 'INSS sobre 13º salário', pct(inss13.aliqEfetiva), -inss13.valor, {}, 'd');
    add('114.1', 'IRRF sobre salário', irMes.reducao > 0 ? 'c/ redutor Lei 15.270' : '', -irMes.valor, {}, 'd');
    add('114.2', 'IRRF sobre 13º salário', ir13.reducao > 0 ? 'c/ redutor Lei 15.270' : '', -ir13.valor, {}, 'd');
    add('—', 'Pensão alimentícia', '', -pensao, {}, 'd');
    // descontos não legais: compensação limitada a 1 remuneração (art. 477, §5º) e ao que sobra para pagar
    const proventos = sum(() => true);
    const jaDescontado = -r2(linhas.filter((l) => l.grupo === 'd').reduce((s, l) => s + l.valor, 0));
    const comp = [
      { cod: '103', desc: 'Aviso prévio não cumprido pelo empregado (art. 487, §2º)', ref: '30 dias', v: descontoAviso, limitado: true },
      { cod: '—', desc: 'Indenização ao empregador art. 480 (limite)', ref: l480 ? l480.ref : '', v: l480 ? -l480.valor : 0, limitado: true },
      { cod: '—', desc: 'Adiantamentos / outros descontos', ref: '', v: num(e.outrosDescontos), limitado: true },
      { cod: '101', desc: 'Adiantamento de 13º salário (1ª parcela)', ref: '', v: num(e.adiantamento13), limitado: false },
    ];
    let tetoComp = rem, disponivel = Math.max(0, r2(proventos - jaDescontado)), naoDescontado = 0, cortouTeto = 0;
    for (const c of comp) {
      let v = c.v;
      if (c.limitado) { const lim = Math.min(v, tetoComp); cortouTeto += v - lim; v = lim; tetoComp -= v; }
      const ok = Math.min(v, disponivel);
      naoDescontado += c.v - ok;
      disponivel -= ok;
      add(c.cod, c.desc, c.ref, -ok, {}, 'd');
    }
    naoDescontado = r2(naoDescontado); cortouTeto = r2(cortouTeto);
    if (cortouTeto > 0) avisos.push(`A compensação na rescisão é limitada a 1 remuneração (${fmtMoeda(rem)} — art. 477, §5º). Ficaram de fora ${fmtMoeda(cortouTeto)}.`);
    if (naoDescontado - cortouTeto > 0.004) avisos.push(`Os descontos passariam do valor a receber. ${fmtMoeda(r2(naoDescontado - cortouTeto))} não foram descontados para o líquido não ficar negativo.`);
    if (naoDescontado > 0) avisos.push('O que não foi descontado só pode ser cobrado do empregado por acordo ou ação própria.');

    const descontos = r2(linhas.filter((l) => l.grupo === 'd').reduce((s, l) => s + l.valor, 0));
    const liquido = r2(proventos + descontos);

    // ---------- FGTS ----------
    const baseFgts = base((l) => l.inc.fgts);
    const fgtsMes = r2(baseFgts * aliqFgts);
    const saldoFgts = num(e.saldoFgts);
    const baseMulta = r2(saldoFgts + fgtsMes);
    let multa = 0, dom32 = 0;
    if (categoria === 'domestico') {
      dom32 = r2(baseFgts * 0.032);
      const destino = tipoEf.multa === 0.40 ? 'fica com a empregada(o)' : tipoEf.multa === 0.20 ? 'é dividido meio a meio' : 'volta para o empregador';
      avisos.push(`Doméstico: não há multa de 40%. Recolha também ${fmtMoeda(dom32)} de indenização compensatória (3,2%) do mês; o saldo acumulado desses 3,2% ${destino} (LC 150/2015, art. 22).`);
    } else multa = r2(baseMulta * tipoEf.multa);
    const fgts = {
      aliquota: aliqFgts, base: baseFgts, mes: fgtsMes, saldoInformado: saldoFgts, baseMulta, percMulta: categoria === 'domestico' ? 0 : tipoEf.multa, multa, domestico32: dom32,
      saque: tipoEf.saque, totalSaque: tipoEf.saque === 'não' ? 0 : r2((saldoFgts + fgtsMes) * (e.tipo === 'acordo' ? 0.8 : 1) + multa),
    };

    // ---------- seguro-desemprego ----------
    let seguro = null;
    if (tipoEf.seguro && categoria === 'domestico') {
      const meses = num(e.mesesSeguro) || mesesCompletos(adm, saida);
      const ok = meses >= 15; // 15 meses nos últimos 24 (LC 150/2015, art. 26; Res. CODEFAT 754/2015)
      seguro = { parcela: tab.salarioMinimo, parcelas: ok ? 3 : 0, total: ok ? r2(tab.salarioMinimo * 3) : 0, carencia: 15, direito: ok, domestico: true };
    } else if (tipoEf.seguro) {
      seguro = calcSeguroDesemprego({ mediaSalarios: num(e.mediaUltimos3) || rem, mesesTrabalhados: num(e.mesesSeguro) || mesesCompletos(adm, saida), solicitacao: e.solicitacaoSeguro }, tab);
    }

    // ---------- custo do empregador ----------
    const custoFgts = r2(fgtsMes + multa);

    const prazo = addDias(saida, 10); // art. 477, §6º (Lei 13.467/2017)
    return {
      tipo: tipoEf.nome, tipoOriginal: tipo.nome, adm: br(adm), saida: br(saida), projecao: br(fimProj),
      tempoServico: tempoTexto(adm, saida),
      aviso: { modo: modoAviso, diasLei, diasDevidos: diasAvisoDevidos, diasIndenizados, diasTrabalhados, valor: avisoInd, desconto: descontoAviso },
      remuneracao: { salario, risco, gratificacao: grat, medias, fixoMensal, rem },
      avos: { decimoTerceiro: avos13Saida, decimoTerceiroProj: avos13Proj, feriasSaida: avosFeriasSaida, feriasProj: avosFeriasProj, diasFeriasAtual: diasAtual },
      ferias: fSaida.itens.map((i) => ({ ...i, ini: br(i.ini), fim: br(i.fim) })),
      linhas, proventos, descontos, liquido,
      inss: { mes: inssMes, decimo: inss13 }, irrf: { mes: irMes, decimo: ir13 },
      fgts, seguro, lei7238: l7238, prazoPagamento: br(prazo), custoFgts, avisos,
    };
  }

  /* ============================== FÉRIAS (GOZO) ============================== */
  function calcFerias(e, tab = TABELAS_2026) {
    const salario = num(e.salario);
    const risco = adicionalRisco(e, salario, tab);
    const rem = r2(salario + risco.valor + num(e.gratificacao) + num(e.mediaVariaveis));
    const direito = e.diasDireito ? num(e.diasDireito) : diasFeriasPorFaltas(e.faltas);
    const diasAbono = e.abono ? Math.floor(direito / 3) : 0;
    const diasGozo = Math.min(direito - diasAbono, e.diasGozo ? num(e.diasGozo) : direito - diasAbono);
    const avisos = [];
    if (direito === 0) avisos.push('Mais de 32 faltas injustificadas no período aquisitivo: sem direito a férias (art. 130, IV).');
    if (diasGozo > 0 && diasGozo < 5) avisos.push('Nenhum período de férias pode ser inferior a 5 dias corridos (art. 134, §1º).');
    const valor = r2(rem / 30 * diasGozo);
    const terco = r2(valor / 3);
    const dobra = e.dobra ? r2(valor + terco) : 0;
    const abono = r2(rem / 30 * diasAbono);
    const tercoAbono = r2(abono / 3);
    const adiant13 = e.adiantar13 ? r2(num(e.base13 || rem) / 2) : 0;

    const outros = num(e.outrosRendimentosMes); // dias trabalhados no mês fora das férias (mesma competência)
    const baseInss = r2(valor + terco);
    const inssTotal = calcINSS(baseInss + outros, tab);
    const inssOutros = calcINSS(outros, tab);
    const inss = r2(outros > 0 ? inssTotal.valor - inssOutros.valor : inssTotal.valor);
    // o abono é isento (AD PGFN 6/2006), mas o 1/3 sobre o abono é tributável (SC COSIT 209/2021)
    const ir = calcIRRF({ rendimentos: valor + terco + dobra + tercoAbono, inss, dependentes: e.dependentesIR, pensao: e.pensao }, tab);
    const linhas = [
      { desc: 'Férias gozadas', ref: `${diasGozo} dias`, valor: valor, grupo: 'p', inc: 'INSS, IRRF, FGTS' },
      { desc: '1/3 constitucional', ref: '', valor: terco, grupo: 'p', inc: 'INSS, IRRF, FGTS' },
      { desc: 'Dobra de férias (art. 137)', ref: '', valor: dobra, grupo: 'p', inc: 'IRRF' },
      { desc: 'Abono pecuniário (art. 143)', ref: `${diasAbono} dias`, valor: abono, grupo: 'p', inc: 'isento' },
      { desc: '1/3 sobre abono pecuniário', ref: '', valor: tercoAbono, grupo: 'p', inc: 'IRRF (SC COSIT 209/2021)' },
      { desc: 'Adiantamento 1ª parcela do 13º', ref: '50%', valor: adiant13, grupo: 'p', inc: 'sem incidência agora' },
      { desc: 'INSS', ref: outros > 0 ? 'parte das férias na competência' : pct(inssTotal.aliqEfetiva), valor: -inss, grupo: 'd' },
      { desc: 'IRRF (tributado em separado)', ref: ir.reducao > 0 ? 'c/ redutor Lei 15.270' : '', valor: -ir.valor, grupo: 'd' },
      { desc: 'Pensão alimentícia', ref: '', valor: -num(e.pensao), grupo: 'd' },
    ].filter((l) => Math.abs(l.valor) >= 0.005);
    const proventos = r2(linhas.filter((l) => l.grupo === 'p').reduce((s, l) => s + l.valor, 0));
    const descontos = r2(linhas.filter((l) => l.grupo === 'd').reduce((s, l) => s + l.valor, 0));
    const fgts = r2(baseInss * (e.categoria === 'aprendiz' ? tab.fgts.aprendiz : tab.fgts.aliquota));
    let pagamento = null, retorno = null;
    const ini = dt(e.inicio);
    if (ini) {
      pagamento = br(addDias(ini, -2)); // art. 145
      retorno = br(addDias(ini, diasGozo));
      const w = ini.getUTCDay();
      if (e.vesperaRepouso) avisos.push('O início das férias não pode ocorrer nos 2 dias que antecedem feriado ou repouso semanal (art. 134, §3º).');
      if (w === 5 || w === 6) avisos.push('Início na sexta ou no sábado costuma cair nos 2 dias que antecedem o repouso semanal (art. 134, §3º). Confira a escala.');
    }
    return { rem, risco, direito, diasGozo, diasAbono, linhas, proventos, descontos, liquido: r2(proventos + descontos), inss: { valor: inss, base: baseInss }, irrf: ir, fgts, pagamento, retorno, avisos };
  }

  /* ============================== 13º SALÁRIO ============================== */
  function calc13(e, tab = TABELAS_2026) {
    const salario = num(e.salario);
    const risco = adicionalRisco(e, salario, tab);
    const rem = r2(salario + risco.valor + num(e.gratificacao) + num(e.mediaVariaveis));
    const ano = Math.floor(num(e.ano, tab.ano));
    const adm = dt(e.admissao) || new Date(Date.UTC(ano, 0, 1));
    let avos = e.avos !== undefined && e.avos !== '' ? Math.floor(num(e.avos)) : avos13(adm, new Date(Date.UTC(ano, 11, 31)), ano);
    avos = Math.max(0, Math.min(12, avos - Math.floor(num(e.mesesPerdidos))));
    const total = r2(rem * avos / 12);
    const primeira = e.primeiraPaga !== undefined && e.primeiraPaga !== '' ? num(e.primeiraPaga) : r2(total / 2);
    const inss = calcINSS(total, tab);
    const ir = calcIRRF({ rendimentos: total, inss: inss.valor, dependentes: e.dependentesIR, pensao: e.pensao13, simplificado: tab.irrf.simplificadoNo13, exclusiva: true }, tab);
    const segunda = r2(total - primeira - inss.valor - ir.valor - num(e.pensao13));
    const aliq = e.categoria === 'aprendiz' ? tab.fgts.aprendiz : tab.fgts.aliquota;
    return {
      rem, risco, avos, total, primeira, segunda, inss, irrf: ir, liquidoTotal: r2(primeira + segunda),
      fgts1: r2(primeira * aliq), fgts2: r2((total - primeira) * aliq), fgts: r2(total * aliq),
      prazos: { primeira: `30/11/${ano}`, segunda: `20/12/${ano}` },
    };
  }

  /* ============================== FOLHA MENSAL / HORAS EXTRAS ============================== */
  function adicionalRisco(e, salario, tab) {
    const t = e.risco || 'nenhum';
    if (t === 'periculosidade') return { tipo: t, desc: 'Adicional de periculosidade 30%', valor: r2(salario * 0.30) };
    const graus = { insal10: 0.10, insal20: 0.20, insal40: 0.40 };
    if (graus[t] !== undefined) {
      const base = e.baseInsalubridade === 'salario' ? salario
        : e.baseInsalubridade === 'outro' && num(e.baseInsalubridadeValor) ? num(e.baseInsalubridadeValor)
        : tab.salarioMinimo; // Súmula Vinculante 4 STF: base é o salário mínimo, salvo norma coletiva
      return { tipo: t, desc: `Adicional de insalubridade ${graus[t] * 100}%`, valor: r2(base * graus[t]), base };
    }
    return { tipo: 'nenhum', desc: '', valor: 0 };
  }

  const ENCARGOS = {
    simples: { nome: 'Simples Nacional — Anexos I, II, III ou V (CPP dentro do DAS)', cpp: 0, rat: false, terceiros: false },
    simples_iv: { nome: 'Simples Nacional — Anexo IV (CPP fora do DAS)', cpp: 0.20, rat: true, terceiros: false },
    normal: { nome: 'Lucro Presumido / Lucro Real', cpp: 0.20, rat: true, terceiros: true },
    mei: { nome: 'MEI com empregado', cpp: 0.03, rat: false, terceiros: false },
    domestico: { nome: 'Empregador doméstico', cpp: 0.08, gilrat: 0.008, indenizacao: 0.032, rat: false, terceiros: false },
  };

  /* ---------- escalas de trabalho ---------- */
  const ESCALAS = {
    '6x1': { nome: '6x1 — seis dias de trabalho e um de folga', horas: 'jornada' },
    '5x2': { nome: '5x2 — cinco dias de trabalho e dois de folga', horas: 'jornada' },
    '12x36': { nome: '12x36 — doze horas de trabalho por trinta e seis de descanso (art. 59-A)', semanal: 42, divisor: 220, feriadosCompensados: true, semProrrogacao: true },
    revezamento: { nome: 'Turno ininterrupto de revezamento — 6 horas (art. 7º, XIV, CF)', semanal: 36, divisor: 180 },
    parcial: { nome: 'Tempo parcial (art. 58-A)', horas: 'parcial' },
    personalizada: { nome: 'Outra escala (horas por dia, dias de trabalho e de folga)', horas: 'personalizada' },
  };

  // limite semanal da Constituição na competência (EC 141/2026)
  function limiteSemanal(competencia) {
    const c = String(competencia || '');
    if (c >= '2027-12') return 40;
    if (c >= '2026-12') return 42;
    return 44;
  }

  function dadosEscala(e) {
    const id = ESCALAS[e.escala] ? e.escala : '6x1';
    const esc = ESCALAS[id];
    let semanal, divisor;
    if (esc.horas === 'personalizada') {
      const hd = num(e.horasDia, 8), dt_ = num(e.diasTrabalho, 6), df = num(e.diasFolga, 1);
      const exato = hd * dt_ / (dt_ + df) * 7;
      semanal = r2(exato);
      divisor = r2(exato * 5); // sem arredondar para inteiro: 4x2 de 8h → 186,67
    } else if (esc.horas === 'parcial') {
      semanal = Math.min(30, num(e.horasParcial, 30));
      divisor = r2(semanal * 5);
    } else if (esc.horas === 'jornada') {
      semanal = num(e.jornadaSemanal, 44);
      divisor = divisorPorJornada(semanal);
    } else { semanal = esc.semanal; divisor = esc.divisor; }
    if (num(e.divisor)) divisor = num(e.divisor);
    return { id, ...esc, semanal, divisor };
  }

  /**
   * Minutos noturnos de um turno (urbano 22h–5h; rural lavoura 21h–5h; pecuária 20h–4h).
   * Prorrogação (Súmula 60, II, TST): turno que cobre todo o período noturno e passa das 5h conta as horas seguintes
   * como noturnas — exceto na 12x36, em que a prorrogação está compensada (art. 59-A, parágrafo único).
   */
  function minutosNoturnos(entrada, saida, opts = {}) {
    const hm = (x) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(x || '')); return m ? +m[1] * 60 + +m[2] : null; };
    let a = hm(entrada), b = hm(saida);
    if (a === null || b === null) return 0;
    if (b <= a) b += 1440;
    const ini = opts.inicio ?? 1320, fim = opts.fim ?? 300; // minutos do dia
    let total = 0, prorrog = 0;
    for (let k = -1; k <= 1; k++) {
      const wi = ini + 1440 * k, wf = fim + 1440 * (k + 1);
      total += Math.max(0, Math.min(b, wf) - Math.max(a, wi));
      if (opts.prorrogacao && a <= wi && b > wf) prorrog += b - wf;
    }
    return Math.max(0, total + prorrog - num(opts.intervalo));
  }

  function calcFolha(e, tab = TABELAS_2026) {
    const salario = num(e.salario);
    const risco = adicionalRisco(e, salario, tab);
    const grat = num(e.gratificacao);
    const esc = dadosEscala(e);
    const divisor = esc.divisor;
    const baseHora = r2(salario + risco.valor + grat); // Súmula 264 e 191 TST; OJ 47 SDI-1
    const hora = baseHora / divisor;
    const rural = e.categoria === 'rural';
    const pctNot = num(e.pctNoturno, rural ? 25 : 20) / 100;
    const avisos = [];
    // horas noturnas: pelo horário do turno ou informadas diretamente
    let horasNotReais = num(e.horasNoturnas), noturnoTurno = null;
    if (e.entrada && e.saida && num(e.turnosNoturnos) > 0) {
      const janela = !rural ? {} : e.ruralAtividade === 'pecuaria' ? { inicio: 1200, fim: 240 } : { inicio: 1260, fim: 300 };
      const min = minutosNoturnos(e.entrada, e.saida, { ...janela, prorrogacao: !esc.semProrrogacao, intervalo: e.intervaloNoturno });
      noturnoTurno = { minutosPorTurno: min, turnos: num(e.turnosNoturnos) };
      horasNotReais = r2(min / 60 * num(e.turnosNoturnos));
    }
    const horasNotFictas = rural ? horasNotReais : horasNotReais * 60 / 52.5; // art. 73, §1º
    const he = [
      { pct: num(e.pctHe1, 50), horas: num(e.horasHe1) },
      { pct: num(e.pctHe2, 100), horas: num(e.horasHe2) },
    ];
    const linhas = [];
    const add = (desc, ref, valor, grupo = 'p', inc = true) => { valor = r2(valor); if (Math.abs(valor) >= 0.005) linhas.push({ desc, ref, valor, grupo, inc }); };
    add('Salário base', `${divisor} h/mês`, salario);
    if (risco.valor) add(risco.desc, risco.base ? `base ${fmtMoeda(risco.base)}` : '', risco.valor);
    add('Gratificação / outros fixos', '', grat);
    let variaveis = 0;
    he.forEach((h, i) => {
      if (!h.horas) return;
      const v = r2(hora * (1 + h.pct / 100) * h.horas);
      variaveis += v;
      add(`Horas extras ${h.pct}%`, `${fmtNum(h.horas)} h × ${fmtMoeda(hora * (1 + h.pct / 100))}`, v);
    });
    const adNot = r2(hora * pctNot * horasNotFictas);
    if (adNot) { variaveis += adNot; add(`Adicional noturno ${Math.round(pctNot * 100)}%`, `${fmtNum(horasNotFictas)} h${rural ? '' : ' (hora reduzida)'}`, adNot); }
    const comissoes = num(e.comissoes);
    if (comissoes) { variaveis += comissoes; add('Comissões', '', comissoes); }
    // DSR sobre variáveis (Lei 605/49; Súmulas 27 e 172 TST)
    let comp = null;
    if (e.competencia) {
      const [y, m] = String(e.competencia).split('-').map(Number);
      comp = diasCompetencia(y, m, e.feriados, e.sabadoUtil !== false);
    }
    const uteis = num(e.diasUteis) || (comp ? comp.uteis : 25);
    const repouso = num(e.diasRepouso) || (comp ? comp.repouso : 5);
    const dsr = variaveis > 0 && e.calcDsr !== false ? r2(variaveis / uteis * repouso) : 0;
    add('DSR sobre variáveis', `${uteis} úteis / ${repouso} repousos`, dsr);
    for (const o of (e.outrosProventos || [])) add(o.desc || 'Outro provento', '', num(o.valor), 'p', o.inc !== false);
    // descontos de faltas
    const diaria = baseHora / 30;
    const faltas = num(e.faltas);
    add('Faltas injustificadas', `${fmtNum(faltas)} dia(s)`, -diaria * faltas, 'd', true);
    add('DSR perdido por faltas', `${num(e.dsrPerdidos)} dia(s)`, -diaria * num(e.dsrPerdidos), 'd', true);
    add('Atrasos', `${fmtNum(num(e.atrasosHoras))} h`, -hora * num(e.atrasosHoras), 'd', true);

    const bruto = r2(linhas.reduce((s, l) => s + (l.inc ? l.valor : 0), 0));
    const sf = calcSalarioFamilia(bruto, e.filhosSalarioFamilia, 1, tab);
    const inss = calcINSS(bruto, tab);
    const pensao = num(e.pensao);
    const ir = calcIRRF({ rendimentos: bruto, inss: inss.valor, dependentes: e.dependentesIR, pensao }, tab);
    const vtCusto = num(e.valeTransporte);
    const vt = vtCusto > 0 ? r2(Math.min(salario * 0.06, vtCusto)) : 0; // Lei 7.418/85: até 6% do salário básico
    add('Salário-família', `${num(e.filhosSalarioFamilia)} filho(s)`, sf, 'p', false);
    add('INSS', pct(inss.aliqEfetiva), -inss.valor, 'd', false);
    add('IRRF', ir.reducao > 0 ? 'c/ redutor Lei 15.270' : '', -ir.valor, 'd', false);
    add('Vale-transporte', '6% do salário base (limitado ao custo)', -vt, 'd', false);
    add('Pensão alimentícia', '', -pensao, 'd', false);
    add('Outros descontos', '', -num(e.outrosDescontos), 'd', false);
    const proventos = r2(linhas.filter((l) => l.valor > 0).reduce((s, l) => s + l.valor, 0));
    const descontos = r2(linhas.filter((l) => l.valor < 0).reduce((s, l) => s + l.valor, 0));
    const liquido = r2(proventos + descontos);
    const aliqFgts = e.categoria === 'aprendiz' ? tab.fgts.aprendiz : tab.fgts.aliquota;
    const fgts = r2(bruto * aliqFgts);

    // custo do empregador
    const reg = ENCARGOS[e.regime || 'simples'] || ENCARGOS.simples;
    const ratAj = reg.rat ? num(e.rat, 2) / 100 * num(e.fap, 1) : 0;
    const terc = reg.terceiros ? num(e.terceiros, 5.8) / 100 : 0;
    const aliqPatronal = reg.cpp + ratAj + terc + (reg.gilrat || 0);
    const encargoMes = r2(bruto * aliqPatronal);
    const indDom = reg.indenizacao ? r2(bruto * reg.indenizacao) : 0;
    const prov13 = r2(bruto / 12);
    const provFerias = r2(bruto / 12 * 4 / 3);
    const encProv = r2((prov13 + provFerias) * (aliqPatronal + aliqFgts + (reg.indenizacao || 0)));
    const custoMes = r2(bruto + encargoMes + fgts + indDom + prov13 + provFerias + encProv);
    // alertas da escala
    const lim = limiteSemanal(e.competencia);
    if (esc.id === '12x36') {
      avisos.push('12x36: o salário mensal já remunera o DSR e os feriados trabalhados, que ficam compensados (art. 59-A, parágrafo único). Só lance horas a 100% em feriado se a convenção mandar.');
      avisos.push('12x36: o TST aplica o divisor 220 (média de 42h, com sobrejornada só acima da 44ª hora semanal). A convenção pode fixar outro: use o campo de divisor próprio.');
      if (e.calcDsr !== false) avisos.push('12x36: o reflexo das horas extras e do adicional noturno no DSR tem decisões nos dois sentidos. Desmarque o DSR se a convenção afastar.');
      if (num(e.horasHe1) + num(e.horasHe2) > 0) avisos.push('Horas extras habituais podem descaracterizar a 12x36, e a questão está em discussão no TST. Confira a convenção e o acordo.');
      if (lim < 42) avisos.push(`Na competência ${String(e.competencia).split('-').reverse().join('/')} o limite constitucional é de ${lim}h semanais (EC 141/2026), abaixo da média de 42h da 12x36. Revise a escala com o sindicato.`);
    } else if (esc.semanal > lim) {
      avisos.push(`A escala soma ${fmtNum(esc.semanal)}h semanais, acima do limite de ${lim}h da competência (EC 141/2026). As horas além do limite são extras.`);
    }
    if (esc.id === 'revezamento') avisos.push('Turno ininterrupto de revezamento: jornada de 6h e divisor 180 (OJ 396 SDI-1). Jornada de 8h só com negociação coletiva (Súmula 423 TST).');
    if (esc.id === 'parcial' && num(e.horasParcial) > 30) avisos.push('Tempo parcial vai até 30h semanais sem extras, ou 26h com até 6 extras (art. 58-A).');
    if (noturnoTurno && esc.semProrrogacao) avisos.push('12x36: as horas depois das 5h não contam como noturnas, porque a prorrogação está compensada (art. 59-A, parágrafo único).');

    return {
      escala: { id: esc.id, nome: esc.nome, semanal: esc.semanal, limite: lim }, noturnoTurno, avisos,
      divisor, hora: r2(hora), baseHora, horasNotFictas: r2(horasNotFictas), dias: { uteis, repouso, comp },
      linhas, bruto, proventos, descontos, liquido, inss, irrf: ir, fgts, salarioFamilia: sf, vt,
      custo: { regime: reg.nome, aliqPatronal, encargoMes, fgts, indenizacaoDomestico: indDom, prov13, provFerias, encProv, total: custoMes, vtObs: vtCusto > 0 ? r2(Math.max(0, vtCusto - vt)) : 0 },
    };
  }

  /* ============================== FORMATAÇÃO ============================== */
  function fmtMoeda(v) { return (v < 0 ? '-' : '') + 'R$ ' + Math.abs(r2(v)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function fmtNum(v) { return r2(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 }); }
  function fmtDias(v) { return Number.isInteger(v) ? String(v) : fmtNum(v); }
  function pct(v) { return (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '% efetiva'; }
  function tempoTexto(a, b) {
    const anos = anosCompletos(a, b);
    const meses = mesesCompletos(addMeses(a, 12 * anos), b);
    const dias = difDias(addMeses(a, 12 * anos + meses), b) + 1;
    const p = [];
    if (anos) p.push(`${anos} ano${anos > 1 ? 's' : ''}`);
    if (meses) p.push(`${meses} ${meses > 1 ? 'meses' : 'mês'}`);
    if (dias && dias < 31) p.push(`${dias} dia${dias > 1 ? 's' : ''}`);
    return p.join(', ') || '0 dia';
  }

  return {
    TABELAS_2026, TIPOS_RESCISAO, ENCARGOS, ESCALAS, limiteSemanal, minutosNoturnos, dadosEscala,
    calcINSS, calcIRRF, calcSalarioFamilia, calcSeguroDesemprego,
    calcRescisao, calcFerias, calc13, calcFolha,
    avos13, avosFerias, diasFeriasPorFaltas, diasAvisoPrevio, divisorPorJornada, diasSaldo, diasCompetencia,
    util: { r2, num, dt, iso, br, addDias, addMeses, difDias, anosCompletos, mesesCompletos, fmtMoeda, fmtNum, tempoTexto },
  };
});
