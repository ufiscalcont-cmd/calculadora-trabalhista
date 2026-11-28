# Calculadora Trabalhista — uFiscal

Ferramenta web gratuita para cálculos trabalhistas com as tabelas de **2026**. Roda no navegador, sem cadastro e sem servidor: os dados digitados ficam só no aparelho de quem usa.

**Acesse:** https://ufiscalcont-cmd.github.io/calculadora-trabalhista/

## O que calcula

**Rescisão** — todos os motivos de desligamento:
dispensa sem justa causa, pedido de demissão, justa causa, acordo (art. 484-A), rescisão indireta, culpa recíproca, término de contrato a prazo/experiência, rescisão antecipada pelo empregador (art. 479) ou pelo empregado (art. 480, com ou sem cláusula assecuratória) e falecimento.

- Saldo de salário, aviso prévio proporcional (Lei 12.506/2011) indenizado, trabalhado ou descontado, com projeção no tempo de serviço
- 13º proporcional e 13º sobre o aviso, férias vencidas (com dobra automática quando passou o período concessivo), proporcionais e sobre o aviso, sempre com 1/3
- Faltas que reduzem férias (art. 130) e meses perdidos de 13º
- Insalubridade (10/20/40% sobre salário mínimo, salário base ou piso) ou periculosidade, gratificações e média de variáveis
- Indenização adicional da Lei 7.238/84 (dispensa nos 30 dias antes da data-base), multa do art. 477, indenizações dos arts. 479/480
- INSS e IRRF separados para salário e 13º, salário-família proporcional, pensão, adiantamentos
- FGTS do mês, multa de 40% ou 20%, saque, regras de aprendiz (2%) e doméstico (3,2%)
- Estimativa de seguro-desemprego (valor e número de parcelas)
- Prazo de pagamento (10 dias), memória de cálculo, demonstrativo para imprimir/PDF e resumo para WhatsApp

**Férias** — gozo, abono pecuniário, dobra, adiantamento do 13º, INSS na competência, IRRF em separado, data de pagamento e de retorno.

**13º salário** — avos automáticos pela admissão, 1ª e 2ª parcelas, INSS, IRRF com redutor, FGTS de cada parcela.

**Folha e horas extras** — divisor pela jornada (44h, 42h, 40h — EC 141/2026), horas extras com dois percentuais, adicional noturno com hora reduzida (urbano 20%, rural 25%), DSR sobre variáveis com contagem automática de dias, faltas, atrasos, vale-transporte, salário-família, e **custo para a empresa** por regime (Simples, Anexo IV, Presumido/Real com RAT×FAP e terceiros, MEI, doméstico) com provisões de 13º e férias.

**Escalas de trabalho** — 6x1, 5x2, 12x36, turno ininterrupto de revezamento (6h), tempo parcial e escala personalizada (ex.: 4x2, 6x2). Cada escala define o divisor (12x36 → 220 pela jurisprudência do TST; revezamento → 180, OJ 396 SDI-1; personalizada → média semanal × 5, sem arredondar), as regras de DSR e feriados (compensados na 12x36, art. 59-A) e a prorrogação noturna. As horas noturnas podem ser calculadas pelo horário do turno (entrada, saída, intervalo e número de turnos), com a prorrogação da Súmula 60, II, TST — exceto na 12x36 — e as janelas rurais (lavoura 21h–5h, pecuária 20h–4h). Há alerta quando a escala passa do limite da EC 141/2026 na competência.

**Tabelas 2026** — somente para consulta na própria tela (INSS, IRRF e redutor, salário mínimo, salário-família, seguro-desemprego, FGTS e jornada). Os valores ficam em `TABELAS_2026` no `calc.js` e são atualizados no código quando sair portaria nova.

**PDF em papel timbrado** — cada resultado pode ser salvo em PDF com cabeçalho e rodapé da uFiscal, dados do cálculo, tabela de verbas com incidências, memória de FGTS/IRRF, observações, linhas de assinatura e o aviso de responsabilidade.

**Contador de cálculos** — o topo da página mostra quantos cálculos já foram feitos, usando o contador público e gratuito [Abacus](https://abacus.jasoncameron.dev) (chave `ufiscal-calculadora-trabalhista/calculos`). Repetir o mesmo cálculo não soma de novo. Se o serviço estiver fora do ar, o contador some e a calculadora segue normal.

## Aviso de responsabilidade

Simulação sem valor oficial. A uFiscal não se responsabiliza por nenhum resultado obtido com esta ferramenta. O resultado final depende das informações inseridas por quem fez o cálculo, e o valor real pode ter diferenças, para mais ou para menos. O valor oficial é o do TRCT, do holerite ou da folha processada no eSocial. O aviso aparece na página, em cada resultado e em todo PDF gerado.

## Tabelas e fontes

| Item | Valor 2026 | Fonte |
|---|---|---|
| Salário mínimo | R$ 1.621,00 | Decreto 12.797/2025 |
| INSS | 7,5% até 1.621,00 · 9% até 2.902,84 · 12% até 4.354,27 · 14% até 8.475,55 (teto) | Portaria Interministerial MPS/MF 13/2026 |
| IRRF | Isento até 2.428,80 · 7,5% (182,16) · 15% (394,16) · 22,5% (675,49) · 27,5% (908,73) | Tabela vigente desde maio/2025 (MP 1.294/2025) |
| Redução do IRRF | Zera até R$ 5.000; entre 5.000,01 e 7.350: 978,62 − 0,133145 × rendimentos; vale também para o 13º | Lei 15.270/2025 |
| Dependente / simplificado | R$ 189,59 / R$ 607,20 | RFB |
| Salário-família | R$ 67,54 por filho, remuneração até R$ 1.980,38 | Portaria Interministerial MPS/MF 13/2026 |
| Seguro-desemprego | até 2.222,17 × 0,8; até 3.703,99: excedente × 0,5 + 1.777,74; teto 2.518,65; piso 1.621,00; centavos arredondados para cima | MTE, vigência 11/01/2026; Lei 7.998/90, art. 4º, §4º |
| Jornada | 42h a partir de dez/2026 e 40h a partir de dez/2027 | EC 141/2026 |

## Critérios adotados

- Arredondamento comercial em centavos em cada verba.
- Aviso indenizado: incide FGTS (Súmula 305 TST); não incide INSS nem IRRF.
- Férias indenizadas + 1/3: sem INSS, IRRF e FGTS (Súmula 386 STJ; OJ 195 SDI-1).
- 13º sobre o aviso indenizado: INSS, IRRF (tributação exclusiva) e FGTS.
- No acordo e na culpa recíproca, a projeção do aviso usa os dias efetivamente indenizados (metade, arredondada para baixo).
- No aviso trabalhado dado pelo empregador, 30 dias são cumpridos e os dias proporcionais são indenizados.
- O desconto simplificado não é usado no IRRF do 13º (tributação exclusiva); a opção fica em `TABELAS_2026.irrf.simplificadoNo13`.
- A dobra de férias não sofre INSS nem FGTS (Lei 8.212/91, art. 28, §9º, "d").
- Compensação na rescisão (aviso não cumprido, art. 480, outros descontos) limitada a 1 remuneração (art. 477, §5º); o líquido nunca fica negativo.
- Projeção do aviso que alcança a data-base: alerta para usar o salário reajustado (Súmula 314 TST).
- Doméstico: 3,2% de indenização compensatória do mês e seguro-desemprego de 3 salários mínimos (LC 150/2015).
- Alertas para experiência acima de 90 dias e contrato a prazo acima de 2 anos (art. 445).
- Ordem dos descontos: INSS e IRRF, faltas, pensão alimentícia (limitada ao que sobra), e só depois as compensações (aviso não cumprido, art. 480, outros descontos, adiantamento do 13º).
- Faltas mais DSR perdidos no mês da saída nunca passam dos dias de saldo.
- Férias: o abono pecuniário é isento de IRRF (AD PGFN 6/2006), mas o 1/3 sobre o abono é tributável (Solução de Consulta COSIT 209/2021).
- IRRF de até R$ 10 no salário, nas férias e na rescisão não é retido (Lei 9.430/96, art. 67); no 13º, que é tributação exclusiva, é.
- Seguro-desemprego: parcela com centavos é paga arredondada para o real inteiro de cima (Lei 7.998/90, art. 4º, §4º).

Fora do escopo: correção e juros de ações trabalhistas, estabilidades, cláusulas específicas de convenções, PLR e médias calculadas mês a mês.

## Estrutura

```
index.html        interface
app.js            formulários, resultados, contador
pdf.js            PDF em papel timbrado
assets/vendor/    jsPDF 4.2.1 e jsPDF-AutoTable 5.0.8 (licença MIT)
calc.js           motor de cálculo (funções puras, usável no Node)
tests/            testes automatizados e 20 cenários de rescisão
assets/           logo e ícone
```

Testes: `npm test` — mais de 11 mil verificações:
- **74 testes unitários e de casos reais**, incluindo os 5 exemplos oficiais da Receita Federal para o IRRF 2026 (João, José, Maria, Rita, Vera), exemplos de Domínio, Senior e Alterdata, e casos publicados de 13º, férias, seguro-desemprego e rescisão (`tests/casos-reais.test.js`, com a fonte de cada um);
- **20 cenários de rescisão comentados** (`tests/cenarios.test.js`);
- **1.000 rescisões aleatórias** e **10.000 testes em massa** (7.000 rescisões, 1.000 férias, 1.000 13º e 1.000 folhas) conferidos valor a valor com um cálculo independente em Python (`tests/cenarios/oraculo.py`) e com regras que precisam valer sempre (líquido nunca negativo, avos até 12, INSS até o teto, compensação até 1 remuneração).

- **2.000 casos-limite** fixos (29 de fevereiro, dia 31, viradas de ano, salários nos limites das faixas, 32/33 faltas, aviso de 90 dias, pensão e descontos maiores que o valor a receber).

Rodada ampliada (`npm run testar-100k`, leva cerca de 2 minutos): **100.000 testes** sorteados (70.000 rescisões e 10.000 de cada módulo), **20.000 casos-limite** e **varredura de INSS e IRRF em cada centavo de R$ 0,00 a R$ 10.000,00** (1.000.001 salários, 4 milhões de conferências). Última rodada: tudo idêntico ao oráculo.

A bateria foi validada com testes de mutação: 8 erros plantados de propósito no motor (alíquota do INSS, regra dos 15 dias, aviso proporcional, IRRF do abono, DSR, hora noturna, redutor do IR, base da multa do FGTS) foram todos detectados.

Para gerar outros lotes: `npm run gerar` (ou `python3 gerar_massa.py <semente>` dentro de `tests/cenarios`).

### Diferenças conhecidas em relação a outras calculadoras
- **INSS por faixas × "parcela a deduzir":** a calculadora soma as faixas e arredonda no fim, como manda a Portaria. Sites que usam o atalho "salário × alíquota − parcela a deduzir" (com a parcela já arredondada) podem dar 1 centavo a menos (ex.: R$ 155,68 × R$ 155,69 para R$ 2.000).
- **Meio centavo no IRRF:** a calculadora arredonda; alguns sistemas truncam (ex.: R$ 537,17 × R$ 537,16). Não há norma da Receita que fixe um dos dois.
- **Saldo de salário:** mês comercial de 30 dias para o mensalista. Há quem divida pelos dias do mês (31, 28…).
- **Multa do FGTS:** inclui o depósito do mês rescisório, do aviso indenizado e do 13º (Lei 8.036/90, art. 18, §1º). Exemplos que aplicam 40% só sobre o saldo do extrato dão valor menor.

> Ferramenta de apoio. Confira com o seu contador antes de pagar ou homologar.
> **uFiscal** · Contabilidade · Assessoria Tributária · Consultoria Contábil · Paripiranga/BA · (75) 99942-8001 · ufiscal.cont@gmail.com · [www.ufiscal.com.br](https://www.ufiscal.com.br)
