// 20 cenários de rescisão conferidos com um cálculo independente (tests/cenarios/oraculo.py)
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../calc.js');
const cen = require('./cenarios/cenarios.json');
const esp = require('./cenarios/esperado.json');
const soma = (r, f) => Math.round(r.linhas.filter(f).reduce((s, l) => s + l.valor, 0) * 100) / 100;

for (const c of cen) {
  test(`Cenário ${c.id}: ${c.nome}`, () => {
    const r = C.calcRescisao(c.e);
    const got = {
      diasAviso: r.aviso.diasLei, projecao: r.projecao,
      saldo: soma(r, (l) => l.cod === '50'), aviso: soma(r, (l) => l.cod === '69'),
      d13: soma(r, (l) => l.cod === '63'), d13a: soma(r, (l) => l.cod === '70'),
      ferVenc: soma(r, (l) => l.cod === '65' || (l.cod === '68' && l.desc.includes('vencidas'))),
      ferProp: soma(r, (l) => l.cod === '66' || (l.cod === '68' && l.desc.includes('proporcionais'))),
      ferAviso: soma(r, (l) => l.cod === '71'),
      ind479: soma(r, (l) => l.desc.includes('art. 479')), ind480: -soma(r, (l) => l.desc.includes('art. 480')),
      l7238: soma(r, (l) => l.desc.includes('7.238')),
      inssMes: r.inss.mes.valor, inss13: r.inss.decimo.valor, irMes: r.irrf.mes.valor, ir13: r.irrf.decimo.valor,
      proventos: r.proventos, descontos: -r.descontos, liquido: r.liquido, fgtsMes: r.fgts.mes, multa: r.fgts.multa,
    };
    for (const [k, v] of Object.entries(esp[String(c.id)])) {
      if (typeof v === 'number') assert.ok(Math.abs(v - got[k]) < 0.011, `${k}: motor ${got[k]} × esperado ${v}`);
      else assert.equal(got[k], v, k);
    }
  });
}
