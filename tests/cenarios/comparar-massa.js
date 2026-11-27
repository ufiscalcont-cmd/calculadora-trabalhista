// Roda os 10.000 testes (massa.json) no motor e compara com o oráculo, verba a verba
const C = require('../../calc.js');
const massa = require(process.argv[2] ? require('path').resolve(process.argv[2]) : './massa.json');
const soma = (r, f) => Math.round(r.linhas.filter(f).reduce((s, l) => s + l.valor, 0) * 100) / 100;

const extrair = {
  rescisao: (r) => ({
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
  }),
  ferias: (r) => ({ proventos: r.proventos, inss: r.inss.valor, irrf: r.irrf.valor, descontos: -r.descontos, liquido: r.liquido, fgts: r.fgts, diasGozo: r.diasGozo, diasAbono: r.diasAbono }),
  decimo: (r) => ({ avos: r.avos, total: r.total, primeira: r.primeira, inss: r.inss.valor, irrf: r.irrf.valor, segunda: r.segunda, fgts: r.fgts }),
  folha: (r) => ({ bruto: r.bruto, inss: r.inss.valor, irrf: r.irrf.valor, proventos: r.proventos, descontos: -r.descontos, liquido: r.liquido, fgts: r.fgts, custo: r.custo.total }),
};
const fn = { rescisao: C.calcRescisao, ferias: C.calcFerias, decimo: C.calc13, folha: C.calcFolha };

function invariantes(m, e, r) {
  const x = [];
  if (JSON.stringify(r, (k, v) => (typeof v === 'number' && !isFinite(v) ? 'NaN!' : v)).includes('NaN!')) x.push('valor não numérico');
  const inssV = m === 'rescisao' ? [r.inss.mes.valor, r.inss.decimo.valor] : [r.inss.valor];
  if (inssV.some((v) => v > 988.09 + 0.001)) x.push('INSS acima do teto');
  if (m === 'rescisao' && r.liquido < -0.005) x.push(`líquido negativo ${r.liquido}`);
  if (m === 'decimo' && (r.avos < 0 || r.avos > 12)) x.push('avos fora de 0..12');
  if (m === 'folha' && r.vt > r.remuneracao?.salario * 0.06 + 0.01) x.push('VT acima de 6%');
  if (m === 'ferias' && r.diasGozo + r.diasAbono > r.direito) x.push('gozo + abono acima do direito');
  if ('linhas' in r) {
    const t = Math.round((r.proventos + r.descontos) * 100) / 100;
    if (Math.abs(t - r.liquido) > 0.005) x.push('líquido ≠ proventos − descontos');
  }
  return x;
}

const res = {}, falhas = [];
let verbas = 0;
for (const c of massa) {
  res[c.m] = res[c.m] || { n: 0, ok: 0 };
  res[c.m].n++;
  let r, erros = [];
  try { r = fn[c.m](c.e); } catch (err) { falhas.push({ id: c.id, m: c.m, e: c.e, erros: ['exceção: ' + err.message] }); continue; }
  const got = extrair[c.m](r);
  for (const [k, v] of Object.entries(c.x)) {
    verbas++;
    const ok = typeof v === 'number' ? Math.abs(v - got[k]) <= 0.011 : v === got[k];
    if (!ok) erros.push(`${k}: motor ${got[k]} × oráculo ${v}`);
  }
  erros.push(...invariantes(c.m, c.e, r));
  if (erros.length) falhas.push({ id: c.id, m: c.m, e: c.e, erros }); else res[c.m].ok++;
}
require('fs').writeFileSync(__dirname + '/falhas-massa.json', JSON.stringify(falhas, null, 1));
const tot = massa.length;
console.log(`${tot - falhas.length}/${tot} testes corretos · ${verbas} valores conferidos`);
for (const [m, v] of Object.entries(res)) console.log(`  ${m.padEnd(10)} ${v.ok}/${v.n}`);
const g = {};
for (const f of falhas) for (const e of f.erros) { const k = `${f.m}:${e.split(':')[0]}`; g[k] = (g[k] || 0) + 1; }
if (falhas.length) console.log('Falhas por item:', g);
process.exitCode = falhas.length ? 1 : 0;
