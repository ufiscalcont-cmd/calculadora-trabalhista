// Testes do motor de cálculo. Rodar com: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../calc.js');

const eq = (a, b, msg) => assert.equal(Math.round(a * 100), Math.round(b * 100), `${msg}: esperado ${b}, obtido ${a}`);
const linha = (r, cod, trecho) => r.linhas.find((l) => l.cod === cod && (!trecho || l.desc.includes(trecho)));

test('INSS progressivo 2026', () => {
  eq(C.calcINSS(1621).valor, 121.58, 'até a 1ª faixa');
  eq(C.calcINSS(2000).valor, 155.69, 'salário 2.000 (155,685 arredonda para cima)');
  eq(C.calcINSS(3000).valor, 248.60, 'salário 3.000');
  eq(C.calcINSS(6000).valor, 641.51, 'salário 6.000');
  eq(C.calcINSS(8475.55).valor, 988.09, 'teto');
  eq(C.calcINSS(20000).valor, 988.09, 'acima do teto limita');
});

test('IRRF 2026 — exemplos da Receita Federal (Lei 15.270/2025)', () => {
  // Rendimento de R$ 5.000 com desconto simplificado: 312,89 - redução 312,89 = 0
  eq(C.calcIRRF({ rendimentos: 5000 }).valor, 0, 'até 5 mil isento');
  // Rendimento de R$ 6.000 só com o simplificado: 574,29 - 179,75 = 394,54
  const r = C.calcIRRF({ rendimentos: 6000 });
  eq(r.impostoTabela, 574.29, 'imposto pela tabela');
  eq(r.reducao, 179.75, 'redução');
  eq(r.valor, 394.54, 'IRRF final');
  // Acima de 7.350 não há redução
  assert.equal(C.calcIRRF({ rendimentos: 9000, inss: 988.09 }).reducao, 0);
});

test('IRRF escolhe deduções legais quando são maiores que o simplificado', () => {
  const r = C.calcIRRF({ rendimentos: 6000, inss: 641.51 });
  assert.equal(r.metodo, 'deducoes');
  // base 5.358,49 → 5.358,49 × 27,5% − 908,73 = 564,85; redução 179,75 → 385,10
  eq(r.base, 5358.49, 'base');
  eq(r.valor, 385.10, 'IRRF');
  // dependentes
  const d = C.calcIRRF({ rendimentos: 8000, inss: 921.51, dependentes: 2 });
  eq(d.base, 8000 - 921.51 - 2 * 189.59, 'base com 2 dependentes');
});

test('Avos de 13º e de férias', () => {
  const d = C.util.dt;
  assert.equal(C.avos13(d('2026-03-10'), d('2026-12-31'), 2026), 10);
  assert.equal(C.avos13(d('2026-03-20'), d('2026-12-31'), 2026), 9);
  assert.equal(C.avos13(d('2020-01-01'), d('2026-11-14'), 2026), 10); // 14 dias em novembro não conta
  assert.equal(C.avos13(d('2020-01-01'), d('2026-11-15'), 2026), 11);
  assert.equal(C.avosFerias(d('2026-03-01'), d('2026-11-20')), 9);
  assert.equal(C.avosFerias(d('2026-03-01'), d('2026-11-14')), 8);
  assert.equal(C.avosFerias(d('2026-03-01'), d('2027-02-28')), 12);
});

test('Aviso prévio proporcional (Lei 12.506/2011)', () => {
  const d = C.util.dt;
  assert.equal(C.diasAvisoPrevio(d('2026-01-01'), d('2026-11-30')), 30);
  assert.equal(C.diasAvisoPrevio(d('2020-01-15'), d('2026-01-14')), 48); // 6 anos completos
  assert.equal(C.diasAvisoPrevio(d('2020-01-15'), d('2026-01-13')), 45); // 5 anos completos
  assert.equal(C.diasAvisoPrevio(d('1990-01-01'), d('2026-01-01')), 90); // limite
});

test('Faltas e dias de férias (art. 130)', () => {
  assert.deepEqual([0, 5, 6, 14, 15, 23, 24, 32, 33].map(C.diasFeriasPorFaltas), [30, 30, 24, 24, 18, 18, 12, 12, 0]);
});

test('Rescisão sem justa causa — caso completo conferido à mão', () => {
  const r = C.calcRescisao({
    tipo: 'sem_justa_causa', admissao: '2024-03-01', saida: '2026-11-20', salario: 3000,
    aviso: 'indenizado', feriasVencidas: 1, saldoFgts: 7000,
  });
  assert.equal(r.aviso.diasLei, 36);
  assert.equal(r.projecao, '26/12/2026');
  eq(linha(r, '50').valor, 2000, 'saldo 20 dias');
  eq(linha(r, '69').valor, 3600, 'aviso 36 dias');
  eq(linha(r, '63').valor, 2750, '13º 11/12');
  eq(linha(r, '70').valor, 250, '13º sobre aviso 1/12');
  eq(linha(r, '65').valor, 3000, 'férias vencidas simples');
  eq(linha(r, '66').valor, 2250, 'férias proporcionais 9/12');
  eq(r.linhas.filter((l) => l.cod === '71').reduce((a, l) => a + l.valor, 0), 333.33, 'férias + 1/3 sobre aviso (1/12)');
  eq(r.inss.mes.valor, 155.69, 'INSS saldo');
  eq(r.inss.decimo.valor, 248.60, 'INSS 13º');
  eq(r.irrf.mes.valor, 0, 'IR mensal');
  eq(r.irrf.decimo.valor, 0, 'IR 13º (zerado pelo redutor)');
  eq(r.fgts.mes, 688, 'FGTS do mês');
  eq(r.fgts.multa, 3075.20, 'multa 40%');
  eq(r.proventos, 15933.33, 'proventos');
  eq(r.liquido, 15529.04, 'líquido');
  assert.equal(r.seguro.parcelas, 5);
});

test('Férias vencidas em dobro quando passou o período concessivo', () => {
  const r = C.calcRescisao({ tipo: 'sem_justa_causa', admissao: '2022-01-10', saida: '2026-06-30', salario: 2400, feriasVencidas: 2, aviso: 'indenizado' });
  const venc = r.ferias.filter((f) => f.tipo === 'vencidas');
  assert.equal(venc.length, 2);
  // período 10/01/2024–09/01/2025: concessivo até 09/01/2026 → dobra; 10/01/2025–09/01/2026: concessivo até 09/01/2027 → simples
  assert.equal(venc[0].dobra, true);
  assert.equal(venc[1].dobra, false);
});

test('Justa causa: só saldo e férias vencidas (Súmula 171)', () => {
  const r = C.calcRescisao({ tipo: 'justa_causa', admissao: '2024-03-01', saida: '2026-11-20', salario: 3000, feriasVencidas: 1, saldoFgts: 5000 });
  assert.ok(!linha(r, '63'));
  assert.ok(!linha(r, '66'));
  assert.ok(!linha(r, '69'));
  eq(linha(r, '65').valor, 3000, 'vencidas');
  eq(r.fgts.multa, 0, 'sem multa');
  assert.equal(r.seguro, null);
});

test('Pedido de demissão sem cumprir aviso: desconto de 30 dias', () => {
  const r = C.calcRescisao({ tipo: 'pedido_demissao', admissao: '2025-05-01', saida: '2026-11-20', salario: 2000, aviso: 'nao_cumprido' });
  eq(linha(r, '103').valor, -2000, 'desconto');
  assert.equal(r.projecao, '20/11/2026');
  eq(r.fgts.multa, 0, 'sem multa');
});

test('Acordo (484-A): metade do aviso e multa de 20%', () => {
  const r = C.calcRescisao({ tipo: 'acordo', admissao: '2024-03-01', saida: '2026-11-20', salario: 3000, saldoFgts: 7000 });
  eq(linha(r, '69').valor, 1800, 'aviso 36 dias × 50%');
  assert.equal(r.fgts.percMulta, 0.2);
  assert.equal(r.seguro, null);
});

test('Lei 7.238/84: dispensa nos 30 dias antes da data-base', () => {
  const r = C.calcRescisao({ tipo: 'sem_justa_causa', admissao: '2024-03-01', saida: '2026-11-20', salario: 3000, mesDataBase: 1 });
  assert.equal(r.lei7238, true); // projeção 26/12/2026, data-base 01/01/2027
  const r2 = C.calcRescisao({ tipo: 'sem_justa_causa', admissao: '2024-03-01', saida: '2026-11-20', salario: 3000, mesDataBase: 5 });
  assert.equal(r2.lei7238, false);
});

test('Rescisão antecipada pelo empregador — art. 479', () => {
  const r = C.calcRescisao({ tipo: 'antecipada_empregador', admissao: '2026-09-01', saida: '2026-10-15', terminoContrato: '2026-11-29', salario: 1800 });
  // 45 dias restantes × 60/dia × 50% = 1.350
  eq(r.linhas.find((l) => l.desc.includes('479')).valor, 1350, 'indenização');
});

test('13º salário', () => {
  const r = C.calc13({ salario: 3000, ano: 2026, admissao: '2025-01-01' });
  assert.equal(r.avos, 12);
  eq(r.primeira, 1500, '1ª parcela');
  eq(r.inss.valor, 248.60, 'INSS');
  eq(r.irrf.valor, 0, 'IR zerado pelo redutor');
  eq(r.segunda, 1251.40, '2ª parcela');
  const alto = C.calc13({ salario: 10000, ano: 2026, admissao: '2020-01-01' });
  eq(alto.inss.valor, 988.09, 'INSS teto');
  // base 9.011,91 × 27,5% − 908,73 = 1.569,55 (sem redutor, acima de 7.350)
  eq(alto.irrf.valor, 1569.55, 'IR 13º');
});

test('Férias de 30 dias', () => {
  const r = C.calcFerias({ salario: 3000 });
  eq(r.proventos, 4000, 'férias + 1/3');
  eq(r.inss.valor, 368.60, 'INSS');
  eq(r.irrf.valor, 0, 'IR (redutor)');
  const ab = C.calcFerias({ salario: 3000, abono: true });
  assert.equal(ab.diasGozo, 20);
  assert.equal(ab.diasAbono, 10);
});

test('Folha: hora extra e DSR', () => {
  const r = C.calcFolha({ salario: 2200, jornadaSemanal: 44, horasHe1: 10, diasUteis: 25, diasRepouso: 5 });
  assert.equal(r.divisor, 220);
  eq(r.bruto, 2200 + 150 + 30, 'bruto');
  const r40 = C.calcFolha({ salario: 2200, jornadaSemanal: 40, horasHe1: 10, diasUteis: 25, diasRepouso: 5 });
  assert.equal(r40.divisor, 200); // EC 141/2026 + Súmula 431 TST
  eq(r40.bruto, 2200 + 165 + 33, 'bruto com divisor 200');
});

test('Adicional noturno com hora reduzida', () => {
  const r = C.calcFolha({ salario: 2200, horasNoturnas: 35, diasUteis: 25, diasRepouso: 5 });
  // 35 h reais = 40 h noturnas × R$ 10 × 20% = 80; DSR 80/25×5 = 16
  eq(r.bruto, 2200 + 80 + 16, 'bruto');
});

test('Seguro-desemprego 2026', () => {
  const s = C.calcSeguroDesemprego({ mediaSalarios: 3000, mesesTrabalhados: 30, solicitacao: 1 });
  eq(s.calculada, 2166.66, 'parcela calculada');
  eq(s.parcela, 2167, 'parcela paga arredondada para cima (Lei 7.998, art. 4º, §4º)');
  assert.equal(s.parcelas, 5);
  eq(C.calcSeguroDesemprego({ mediaSalarios: 1700, mesesTrabalhados: 12 }).parcela, 1621, 'piso');
  eq(C.calcSeguroDesemprego({ mediaSalarios: 9000, mesesTrabalhados: 12 }).parcela, 2519, 'teto pago');
  assert.equal(C.calcSeguroDesemprego({ mediaSalarios: 2000, mesesTrabalhados: 10, solicitacao: 1 }).parcelas, 0);
  assert.equal(C.calcSeguroDesemprego({ mediaSalarios: 2000, mesesTrabalhados: 10, solicitacao: 2 }).parcelas, 3);
});

test('Salário-família 2026', () => {
  eq(C.calcSalarioFamilia(1900, 2), 135.08, '2 filhos');
  eq(C.calcSalarioFamilia(2000, 2), 0, 'acima do limite');
});

test('Férias sobre aviso em avos, sem diferença de centavo', () => {
  const r = C.calcRescisao({ tipo: 'sem_justa_causa', admissao: '2025-03-02', saida: '2026-03-31', salario: 1621, feriasVencidas: 1 });
  const l = r.linhas.filter((x) => x.cod === '71');
  eq(l[0].valor, 135.08, 'férias 1/12');
  eq(l[1].valor, 45.03, '1/3');
});

test('Art. 477, §5º: compensação limitada e líquido nunca negativo', () => {
  const r = C.calcRescisao({ tipo: 'pedido_demissao', aviso: 'nao_cumprido', admissao: '2024-07-01', saida: '2026-07-10', salario: 3000, outrosDescontos: 500 });
  assert.ok(r.liquido >= 0);
  eq(r.liquido, 0, 'líquido zerado');
  assert.ok(r.avisos.some((a) => a.includes('§5º')));
  const r2 = C.calcRescisao({ tipo: 'sem_justa_causa', admissao: '2024-07-01', saida: '2026-07-10', salario: 3000, outrosDescontos: 4000 });
  eq(-linha(r2, '—', 'outros descontos').valor, 3000, 'outros descontos limitados a 1 remuneração');
});

test('Faltas no mês da saída reduzem saldo, INSS e FGTS', () => {
  const r = C.calcRescisao({ tipo: 'sem_justa_causa', admissao: '2024-03-01', saida: '2026-11-20', salario: 3000, faltasMes: 2, dsrPerdidosMes: 1 });
  eq(linha(r, '—', 'Faltas').valor, -300, '3 dias');
  eq(r.inss.mes.base, 1700, 'base INSS');
  eq(r.fgts.base, 1700 + 3600 + 3000, 'base FGTS');
});

test('Súmula 314: projeção que alcança a data-base gera alerta', () => {
  const r = C.calcRescisao({ tipo: 'sem_justa_causa', admissao: '2014-02-03', saida: '2026-12-09', salario: 3800, mesDataBase: 1 });
  assert.equal(r.lei7238, false);
  assert.ok(r.avisos.some((a) => a.includes('Súmula 314')));
});

test('Doméstico: 3,2% do mês e seguro-desemprego de 3 salários mínimos', () => {
  const r = C.calcRescisao({ tipo: 'sem_justa_causa', categoria: 'domestico', admissao: '2023-01-09', saida: '2026-11-13', salario: 1621 });
  eq(r.fgts.multa, 0, 'sem multa');
  eq(r.fgts.domestico32, C.util.r2(r.fgts.base * 0.032), '3,2%');
  assert.equal(r.seguro.parcelas, 3);
  eq(r.seguro.parcela, 1621, 'parcela = salário mínimo');
});

test('Contrato a prazo acima dos limites gera alerta', () => {
  const r = C.calcRescisao({ tipo: 'termino_contrato', admissao: '2026-06-01', saida: '2026-09-30', salario: 2000 });
  assert.ok(r.avisos.some((a) => a.includes('90 dias')));
});

test('Pensão alta não deixa o líquido negativo mesmo com IRRF do 13º', () => {
  const r = C.calcRescisao({ tipo: 'pedido_demissao', aviso: 'nao_cumprido', admissao: '2015-08-31', saida: '2016-08-29', salario: 7350, variaveisMes: 2902.84, feriasVencidas: 3, faltasPeriodoAtual: 15, pensao: 22050 });
  assert.ok(r.liquido >= 0, `líquido ${r.liquido}`);
  assert.ok(r.liquido < 0.02, 'pensão usa todo o disponível');
  assert.ok(r.avisos.some((a) => a.includes('pensão informada')));
});

test('Escalas: divisor por escala', () => {
  const d = (e) => C.calcFolha({ salario: 2200, competencia: '2026-11', ...e }).divisor;
  assert.equal(d({ escala: '6x1', jornadaSemanal: 44 }), 220);
  assert.equal(d({ escala: '5x2', jornadaSemanal: 40 }), 200);
  assert.equal(d({ escala: '12x36' }), 220); // TST
  assert.equal(d({ escala: 'revezamento' }), 180); // OJ 396 SDI-1
  assert.equal(d({ escala: 'parcial', horasParcial: 26 }), 130);
  assert.equal(d({ escala: 'personalizada', horasDia: 8, diasTrabalho: 4, diasFolga: 2 }), 186.67); // 37,33h × 5, sem arredondar
  assert.equal(d({ escala: 'personalizada', horasDia: 10, diasTrabalho: 6, diasFolga: 2 }), 262.5);
  assert.equal(d({ escala: '12x36', divisor: 210 }), 210); // convenção
});

test('Horas noturnas pelo horário do turno', () => {
  assert.equal(C.minutosNoturnos('22:00', '05:00'), 420);
  assert.equal(C.minutosNoturnos('19:00', '07:00', { prorrogacao: true }), 540); // Súmula 60, II
  assert.equal(C.minutosNoturnos('23:00', '07:00', { prorrogacao: true }), 360); // não cobriu todo o período
  assert.equal(C.minutosNoturnos('19:00', '07:00', { inicio: 1260, fim: 300 }), 480); // rural lavoura
  // 12x36 das 19h às 7h, 15 plantões: 7h × 15 = 105h reais = 120h noturnas reduzidas; sem prorrogação (art. 59-A)
  const f = C.calcFolha({ salario: 2200, escala: '12x36', competencia: '2026-11', entrada: '19:00', saida: '07:00', turnosNoturnos: 15 });
  assert.equal(f.horasNotFictas, 120);
  eq(f.linhas.find((l) => l.desc.startsWith('Adicional noturno')).valor, 240, 'adicional = 2.200/220 × 20% × 120');
  const g = C.calcFolha({ salario: 2200, escala: '6x1', competencia: '2026-11', entrada: '19:00', saida: '07:00', turnosNoturnos: 15 });
  assert.ok(g.horasNotFictas > f.horasNotFictas, 'fora da 12x36 a prorrogação conta');
});

test('Escala acima do limite da EC 141 gera alerta', () => {
  assert.ok(C.calcFolha({ salario: 2200, escala: '6x1', jornadaSemanal: 44, competencia: '2027-12' }).avisos.some((a) => a.includes('EC 141')));
  assert.ok(!C.calcFolha({ salario: 2200, escala: '6x1', jornadaSemanal: 44, competencia: '2026-11' }).avisos.some((a) => a.includes('EC 141')));
  assert.ok(C.calcFolha({ salario: 2200, escala: '12x36', competencia: '2027-12' }).avisos.some((a) => a.includes('EC 141')));
});
