// Compara o motor com a varredura do oráculo centavo a centavo
const C = require('../../calc.js');
const linhas = require('fs').readFileSync(process.argv[2] || '/tmp/varredura.txt', 'utf8').trim().split('\n');
const campos = ['INSS', 'IRRF sem deduções', 'IRRF com INSS', 'IRRF 13º com 1 dependente'];
const erros = [0, 0, 0, 0], ex = [];
linhas.forEach((ln, c) => {
  const v = c / 100, esp = ln.split(' ').map(Number);
  const i = C.calcINSS(v).valor;
  const got = [i, C.calcIRRF({ rendimentos: v }).valor, C.calcIRRF({ rendimentos: v, inss: i }).valor,
    C.calcIRRF({ rendimentos: v, inss: i, dependentes: 1, simplificado: false, exclusiva: true }).valor];
  got.forEach((g, k) => { if (Math.abs(g - esp[k]) > 0.005) { erros[k]++; if (ex.length < 10) ex.push(`${v.toFixed(2)} ${campos[k]}: motor ${g} × oráculo ${esp[k]}`); } });
});
console.log(`${linhas.length.toLocaleString('pt-BR')} salários × 4 cálculos = ${(linhas.length * 4).toLocaleString('pt-BR')} conferências`);
campos.forEach((c, k) => console.log(`  ${c.padEnd(28)} ${erros[k] ? erros[k] + ' diferenças' : 'idêntico'}`));
if (ex.length) console.log(ex.join('\n'));
process.exitCode = erros.some(Boolean) ? 1 : 0;
