// Compara o motor com o oráculo nos cenários aleatórios e checa invariantes
const C = require('../../calc.js');
const cen = require('./aleatorios.json');
const esp = require('./aleatorios-esperado.json');
const soma = (r, f) => Math.round(r.linhas.filter(f).reduce((s, l) => s + l.valor, 0) * 100) / 100;

function extrair(r) {
  return {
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
}

function invariantes(c, r) {
  const e = c.e, erros = [];
  const nums = JSON.stringify(r, (k, v) => (typeof v === 'number' && !isFinite(v) ? 'NaN!' : v));
  if (nums.includes('NaN!')) erros.push('valor não numérico');
  if (r.liquido < -0.005 && !(e.pensao > 0)) erros.push(`líquido negativo ${r.liquido}`);
  if (r.avos.decimoTerceiro > 12) erros.push('avos de 13º > 12');
  if (r.avos.feriasSaida > 12 || r.avos.feriasProj > 12) erros.push('avos de férias > 12');
  if (r.aviso.diasLei < 30 || r.aviso.diasLei > 90) erros.push('aviso fora de 30..90');
  if (r.inss.mes.valor > 988.09 + 0.001 || r.inss.decimo.valor > 988.09 + 0.001) erros.push('INSS acima do teto');
  if (r.linhas.some((l) => l.grupo === 'p' && l.valor < 0)) erros.push('provento negativo');
  if (r.linhas.some((l) => l.grupo === 'd' && l.valor > 0)) erros.push('desconto positivo');
  const t = e.tipo;
  if (t === 'justa_causa' && r.linhas.some((l) => ['63', '66', '69', '70'].includes(l.cod))) erros.push('justa causa com verba indevida');
  if (r.fgts.multa > 0 && !['sem_justa_causa', 'rescisao_indireta', 'acordo', 'culpa_reciproca', 'antecipada_empregador'].includes(t) && !(t === 'antecipada_empregador')) erros.push('multa FGTS indevida');
  if (e.categoria === 'domestico' && r.fgts.multa > 0) erros.push('doméstico com multa 40%');
  const comp = -soma(r, (l) => l.cod === '103' || l.desc.includes('art. 480') || l.desc.includes('outros descontos'));
  if (comp > r.remuneracao.rem + 0.01) erros.push(`compensação acima de 1 remuneração (${comp})`);
  const tot = Math.round((r.proventos + r.descontos) * 100) / 100;
  if (Math.abs(tot - r.liquido) > 0.005) erros.push('líquido ≠ proventos − descontos');
  return erros;
}

const falhas = [];
const porTipo = {};
let lin = 0;
for (const c of cen) {
  let r, erros = [];
  try { r = C.calcRescisao(c.e); } catch (err) { falhas.push({ id: c.id, e: c.e, erros: ['exceção: ' + err.message] }); continue; }
  lin += r.linhas.length;
  const got = extrair(r), x = esp[String(c.id)];
  for (const k of Object.keys(x)) {
    const ok = typeof x[k] === 'number' ? Math.abs(x[k] - got[k]) <= 0.011 : x[k] === got[k];
    if (!ok) erros.push(`${k}: motor ${got[k]} × oráculo ${x[k]}`);
  }
  erros.push(...invariantes(c, r));
  porTipo[c.e.tipo] = porTipo[c.e.tipo] || { n: 0, ok: 0 };
  porTipo[c.e.tipo].n++;
  if (erros.length) falhas.push({ id: c.id, e: c.e, erros }); else porTipo[c.e.tipo].ok++;
}
require('fs').writeFileSync(__dirname + '/falhas.json', JSON.stringify(falhas, null, 1));
console.log(`${cen.length - falhas.length}/${cen.length} cenários corretos · ${lin} verbas conferidas`);
for (const [t, v] of Object.entries(porTipo)) console.log(`  ${t.padEnd(22)} ${v.ok}/${v.n}`);
const tipos = {};
for (const f of falhas) for (const e of f.erros) { const k = e.split(':')[0]; tipos[k] = (tipos[k] || 0) + 1; }
if (falhas.length) console.log('Falhas por item:', tipos);
process.exitCode = falhas.length ? 1 : 0;
