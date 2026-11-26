// Casos reais publicados (Receita Federal, sistemas de folha, imprensa especializada) — conferidos em 26/11/2026.
// Nos exemplos da Receita o INSS informado é o da própria fonte; o teste usa esse valor para isolar o IRRF.
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../calc.js');
const eq = (a, b, msg) => assert.equal(Math.round(a * 100), Math.round(b * 100), `${msg}: esperado ${b}, obtido ${a}`);
const soma = (r, f) => r.linhas.filter(f).reduce((s, l) => s + l.valor, 0);

/* -------- IRRF: exemplos oficiais da Receita Federal (Lei 15.270/2025) -------- */
const RFB = 'Receita Federal, exemplos da Lei 15.270/2025 (reproduzidos por InfoMoney e Ideal Softwares)';
const irrf = [
  // [fonte, rendimentos, inss, base esperada, imposto tabela, redução, IRRF final]
  [`${RFB} — João`, 3036.00, 257.73, 2428.80, 0, 0, 0],
  [`${RFB} — José`, 4000.00, 373.41, 3392.80, 114.76, 114.76, 0],
  [`${RFB} — Maria`, 5000.00, 509.60, 4392.80, 312.89, 312.89, 0],
  [`${RFB} — Rita`, 6000.00, 649.60, 5350.40, 562.63, 179.75, 382.88],
  [`${RFB} — Vera`, 7607.20, 0, 7000.00, 1016.27, 0, 1016.27],
  ['Domínio Sistemas, solução 12263 — exemplo 1 (salário + HE + reflexo + insalubridade)', 3259.43, 0, 2652.23, 16.76, 16.76, 0],
  ['Domínio Sistemas, solução 12263 — exemplo 2', 6800.00, 761.58, 6038.42, 751.84, 73.23, 678.61],
  ['Domínio Sistemas, solução 12263 — exemplo 3', 7900.00, 915.58, 6984.42, 1011.99, 0, 1011.99],
  ['Senior Sistemas, portal de exigências legais — IR 2026', 5900.00, 635.60, 5264.40, 538.98, 193.06, 345.92],
];
for (const [fonte, rend, inss, base, tabela, red, final] of irrf) {
  test(`IRRF real: ${fonte}`, () => {
    const r = C.calcIRRF({ rendimentos: rend, inss });
    eq(r.base, base, 'base');
    eq(r.impostoTabela, tabela, 'imposto pela tabela');
    eq(r.reducao, red, 'redução');
    eq(r.valor, final, 'IRRF');
  });
}
test('IRRF real: Alterdata — 5.892,33 com INSS 634,53 → fonte 537,16; aqui 537,17 — ver nota', () => {
  // 5.257,80 × 27,5% − 908,73 = 537,165. A fonte trunca a fração de centavo; a calculadora arredonda
  // (meio centavo para cima). Não há norma da Receita que fixe um dos dois; a diferença máxima é 1 centavo.
  eq(C.calcIRRF({ rendimentos: 5892.33, inss: 634.53 }).impostoTabela, 537.17, 'tabela');
});
test('IRRF: retenção de até R$ 10 é dispensada no salário, mas não no 13º (Lei 9.430/96, art. 67)', () => {
  // rendimento de 7.400 sem deduções: base 6.792,80 → 959,29 pela tabela (sem redução). Para chegar a ≤ 10 usamos 2.520:
  const m = C.calcIRRF({ rendimentos: 3045, inss: 0 }); // base 2.437,80 × 7,5% − 182,16 = 0,68 → redução zera
  assert.equal(m.valor, 0);
  const x = C.calcIRRF({ rendimentos: 7400, inss: 988.09, dependentes: 9 }); // base 4.705,60 → 385,31 (sem redução)
  assert.ok(x.valor > 10);
  const pequeno = C.calcIRRF({ rendimentos: 7400, inss: 988.09, dependentes: 9, redutor: false, outrasDeducoes: 2280 }); // base 2.425,60 → 0
  assert.equal(pequeno.valor, 0);
  const tab = { ...C.TABELAS_2026, irrf: { ...C.TABELAS_2026.irrf, redutor: null } };
  const d = C.calcIRRF({ rendimentos: 2560, inss: 0, simplificado: false }, tab); // 2.560 × 7,5% − 182,16 = 9,84
  assert.equal(d.valor, 0); assert.equal(d.dispensado, 9.84);
  const e = C.calcIRRF({ rendimentos: 2560, inss: 0, simplificado: false, exclusiva: true }, tab);
  assert.equal(e.valor, 9.84);
});
test('IRRF real: Alterdata — redução para 6.000,00 é 179,75', () => {
  eq(C.calcIRRF({ rendimentos: 6000, inss: 649.60 }).reducao, 179.75, 'redução');
});

/* -------- INSS 2026 -------- */
test('INSS real: salário 3.000 → 248,60 (Contabilizei, Contmatic, Valor Final, iDinheiro)', () => eq(C.calcINSS(3000).valor, 248.60, 'INSS'));
test('INSS real: salário mínimo 1.621 → 121,58 (InvestNews)', () => eq(C.calcINSS(1621).valor, 121.58, 'INSS'));

/* -------- 13º salário -------- */
test('13º real: 3.000 no ano → 2ª parcela 1.251,40 e líquido 2.751,40 (Valor Final, iDinheiro, InvestNews)', () => {
  const r = C.calc13({ salario: 3000, ano: 2026, admissao: '2025-01-01' });
  eq(r.segunda, 1251.40, '2ª parcela');
  eq(r.liquidoTotal, 2751.40, 'líquido');
});
test('13º real: 6.000 no ano → INSS + IRRF = 1.026,61 (Valor Final)', () => {
  const r = C.calc13({ salario: 6000, ano: 2026, admissao: '2025-01-01' });
  eq(r.inss.valor + r.irrf.valor, 1026.61, 'descontos');
});
test('13º real: 10.000 no ano → líquido 7.442,36 (InvestNews)', () => {
  eq(C.calc13({ salario: 10000, ano: 2026, admissao: '2025-01-01' }).liquidoTotal, 7442.36, 'líquido');
});
test('13º real: salário mínimo → 1ª 810,50, 2ª 688,92, líquido 1.499,42 (meutudo, InvestNews)', () => {
  const r = C.calc13({ salario: 1621, ano: 2026, admissao: '2025-01-01' });
  eq(r.primeira, 810.50, '1ª');
  eq(r.segunda, 688.92, '2ª');
  eq(r.liquidoTotal, 1499.42, 'líquido');
});
test('13º real: 2.400 por 7 meses → bruto 1.400, líquido 1.295 (salario.com.br)', () => {
  const r = C.calc13({ salario: 2400, ano: 2026, admissao: '2026-06-01' });
  eq(r.total, 1400, 'bruto');
  eq(r.liquidoTotal, 1295, 'líquido');
});
test('13º real: 3.000 por 8 meses → bruto 2.000 (InvestNews). INSS: fonte 155,68; aqui 155,69 — ver nota', () => {
  // 7,5% × 1.621 + 9% × 379 = 155,685 → 155,69 no arredondamento comercial. A fonte usou o atalho
  // "salário × 9% − 24,32" (parcela a deduzir arredondada), que dá 155,68. A Portaria define o cálculo por faixas.
  const r = C.calc13({ salario: 3000, ano: 2026, admissao: '2026-05-01' });
  eq(r.total, 2000, 'bruto');
  eq(r.inss.valor, 155.69, 'INSS por faixas');
});

/* -------- Férias -------- */
test('Férias reais: 3.000, 30 dias → bruto 4.000, líquido 3.631,40 (Valor Final, Hacecuentas, salario.com.br)', () => {
  const r = C.calcFerias({ salario: 3000 });
  eq(r.proventos, 4000, 'bruto');
  eq(r.liquido, 3631.40, 'líquido');
});
test('Férias reais: 2.000, 30 dias → bruto 2.666,67, líquido 2.450,98 (salario.com.br)', () => {
  const r = C.calcFerias({ salario: 2000 });
  eq(r.proventos, 2666.67, 'bruto');
  eq(r.liquido, 2450.98, 'líquido');
});
test('Férias reais: 3.000 vendendo 10 dias → fonte 3.784,32; aqui 3.784,31 — ver nota', () => {
  // Diferença de 1 centavo no INSS dos 20 dias (215,685): mesma questão do atalho da parcela a deduzir.
  const r = C.calcFerias({ salario: 3000, abono: true });
  eq(r.liquido, 3784.31, 'líquido');
  eq(r.irrf.rendimentos, 2666.67 + 333.33, '1/3 do abono entra no IRRF (SC COSIT 209/2021)');
});

/* -------- Seguro-desemprego -------- */
test('Seguro real: média 3.000 → 2.166,66 calculada (Barbieri Advogados) e 2.167 paga (Lei 7.998/90, art. 4º, §4º)', () => {
  const s = C.calcSeguroDesemprego({ mediaSalarios: 3000, mesesTrabalhados: 24 });
  eq(s.calculada, 2166.66, 'calculada');
  eq(s.parcela, 2167, 'paga');
});
test('Seguro real: média 2.000 → piso de 1.621 (Barbieri Advogados)', () => {
  eq(C.calcSeguroDesemprego({ mediaSalarios: 2000, mesesTrabalhados: 24 }).parcela, 1621, 'piso');
});
test('Seguro real: teto 2.518,65 é pago como 2.519 (Caltrab, Lei 7.998/90)', () => {
  eq(C.calcSeguroDesemprego({ mediaSalarios: 5000, mesesTrabalhados: 24 }).parcela, 2519, 'teto pago');
});

/* -------- Rescisão -------- */
test('Rescisão real: Razonet — 3.000, admissão 01/03/2024, saída 15/08/2026, 1 período vencido', () => {
  const r = C.calcRescisao({ tipo: 'sem_justa_causa', admissao: '2024-03-01', saida: '2026-08-15', salario: 3000, feriasVencidas: 1, saldoFgts: 7200 });
  eq(r.aviso.diasLei, 36, 'aviso 36 dias');
  eq(soma(r, (l) => l.cod === '69'), 3600, 'aviso indenizado');
  eq(soma(r, (l) => l.cod === '65' || (l.cod === '68' && l.desc.includes('vencidas'))), 4000, 'férias vencidas + 1/3');
  eq(soma(r, (l) => ['66', '71'].includes(l.cod) || (l.cod === '68' && l.desc.includes('proporcionais'))), 2333.33, 'férias proporcionais 7/12 + 1/3 (com o aviso)');
  eq(soma(r, (l) => ['63', '70'].includes(l.cod)), 2250, '13º 9/12 (com o aviso)');
  // Divergências explicadas:
  // saldo — fonte 1.451,61 (3.000 ÷ 31 × 15); aqui 1.500 (mês comercial de 30 dias do mensalista).
  eq(soma(r, (l) => l.cod === '50'), 1500, 'saldo pelo mês comercial');
  // multa — fonte 2.880 (40% só do saldo informado); aqui inclui o depósito do mês rescisório (Lei 8.036/90, art. 18, §1º).
  assert.ok(r.fgts.multa > 2880);
});
test('Rescisão real: saldo de 20 dias de 3.000 → 2.000 (Razonet)', () => {
  const r = C.calcRescisao({ tipo: 'sem_justa_causa', admissao: '2025-01-10', saida: '2026-04-20', salario: 3000 });
  eq(soma(r, (l) => l.cod === '50'), 2000, 'saldo');
});
test('Rescisão real: saldo de 12 dias de 3.000 → 1.200 (Serasa)', () => {
  const r = C.calcRescisao({ tipo: 'pedido_demissao', aviso: 'trabalhado', admissao: '2025-01-10', saida: '2026-06-12', salario: 3000 });
  eq(soma(r, (l) => l.cod === '50'), 1200, 'saldo');
});
