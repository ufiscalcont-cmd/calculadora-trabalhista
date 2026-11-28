"""Gera a massa de 10.000 testes: 7.000 rescisões + 1.000 férias + 1.000 13º + 1.000 folhas.
Uso: python3 gerar_massa.py [semente] [multiplicador] [arquivo]
  multiplicador 1 = 10.000 testes; 10 = 100.000"""
import json, random, sys
import gerar, oraculo

SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 10000
MULT = int(sys.argv[2]) if len(sys.argv) > 2 else 1
SAIDA = sys.argv[3] if len(sys.argv) > 3 else 'massa.json'
rnd = random.Random(SEED)
gerar.rnd = rnd  # o sorteio de rescisões usa o mesmo gerador
din = lambda a, b: round(rnd.uniform(a, b), 2)
CAT = ['normal', 'rural', 'aprendiz', 'domestico']

def remuneracao(e):
    r = rnd.random()
    if r < .15: e['risco'] = 'periculosidade'
    elif r < .35:
        e['risco'] = rnd.choice(['insal10', 'insal20', 'insal40'])
        e['baseInsalubridade'] = rnd.choice(['minimo', 'salario', 'outro'])
        if e['baseInsalubridade'] == 'outro': e['baseInsalubridadeValor'] = din(1621, 3200)
    if rnd.random() < .25: e['gratificacao'] = din(50, 2500)

def salario(): return rnd.choice([1621, 1100, din(1621, 3500), din(3500, 9000), din(9000, 35000)])

def ferias():
    e = dict(salario=salario(), categoria=rnd.choice(CAT))
    remuneracao(e)
    if rnd.random() < .35: e['mediaVariaveis'] = din(30, 3500)
    if rnd.random() < .3: e['faltas'] = rnd.choice([0, 4, 6, 10, 15, 20, 24, 30, 33])
    if rnd.random() < .35: e['abono'] = True
    if rnd.random() < .1: e['dobra'] = True
    if rnd.random() < .25: e['adiantar13'] = True
    if rnd.random() < .2: e['diasGozo'] = rnd.choice([5, 10, 14, 15, 20])
    if rnd.random() < .25: e['outrosRendimentosMes'] = din(100, 6000)
    if rnd.random() < .4: e['dependentesIR'] = rnd.randint(0, 4)
    if rnd.random() < .1: e['pensao'] = round(e['salario'] * rnd.uniform(.05, .25), 2)
    return e

def decimo():
    ano = rnd.choice([2026, 2026, 2026, 2025])
    e = dict(salario=salario(), ano=ano, categoria=rnd.choice(CAT))
    remuneracao(e)
    if rnd.random() < .7: e['admissao'] = f'{rnd.choice([ano - 3, ano - 1, ano, ano])}-{rnd.randint(1, 12):02d}-{rnd.randint(1, 28):02d}'
    if rnd.random() < .35: e['mediaVariaveis'] = din(30, 3500)
    if rnd.random() < .1: e['mesesPerdidos'] = rnd.randint(1, 3)
    if rnd.random() < .15: e['primeiraPaga'] = din(0, e['salario'] / 2)
    if rnd.random() < .4: e['dependentesIR'] = rnd.randint(0, 4)
    if rnd.random() < .1: e['pensao13'] = round(e['salario'] * rnd.uniform(.03, .15), 2)
    return e

def folha():
    e = dict(salario=salario(), categoria=rnd.choice(CAT), competencia=f'{rnd.choice([2025, 2026])}-{rnd.randint(1, 12):02d}',
             jornadaSemanal=rnd.choice([44, 44, 42, 40, 36, 30]), feriados=rnd.choice([0, 0, 1, 2]), sabadoUtil=rnd.random() < .7,
             regime=rnd.choice(['simples', 'simples_iv', 'normal', 'mei', 'domestico']))
    remuneracao(e)
    e['escala'] = rnd.choice(['6x1', '6x1', '5x2', '12x36', '12x36', 'revezamento', 'parcial', 'personalizada'])
    if e['escala'] == 'parcial': e['horasParcial'] = rnd.choice([20, 25, 26, 30, 36])
    if e['escala'] == 'personalizada': e['horasDia'] = rnd.choice([6, 7.33, 8, 10, 12]); e['diasTrabalho'] = rnd.randint(1, 6); e['diasFolga'] = rnd.randint(1, 3)
    if rnd.random() < .4:
        e['entrada'] = f'{rnd.choice([0, 1, 2, 13, 17, 18, 19, 20, 21, 22, 23]):02d}:{rnd.choice([0, 15, 30, 45]):02d}'
        e['saida'] = f'{rnd.choice([2, 4, 5, 6, 7, 8, 22, 23]):02d}:{rnd.choice([0, 30]):02d}'
        e['turnosNoturnos'] = rnd.randint(1, 26)
        if rnd.random() < .3: e['intervaloNoturno'] = rnd.choice([15, 30, 60])
        if e['categoria'] == 'rural' and rnd.random() < .5: e['ruralAtividade'] = 'pecuaria'
    if rnd.random() < .1: e['divisor'] = rnd.choice([180, 200, 210, 220])
    if rnd.random() < .15: e['calcDsr'] = False
    if rnd.random() < .5: e['horasHe1'] = round(rnd.uniform(1, 44), 1)
    if rnd.random() < .2: e['pctHe1'] = rnd.choice([50, 60, 70, 75])
    if rnd.random() < .25: e['horasHe2'] = round(rnd.uniform(1, 20), 1)
    if rnd.random() < .3: e['horasNoturnas'] = round(rnd.uniform(5, 150), 1)
    if rnd.random() < .1: e['pctNoturno'] = rnd.choice([20, 25, 30, 40])
    if rnd.random() < .2: e['comissoes'] = din(50, 8000)
    if rnd.random() < .1: e['diasUteis'] = rnd.randint(20, 27); e['diasRepouso'] = rnd.randint(4, 8)
    if rnd.random() < .15: e['faltas'] = rnd.randint(1, 5)
    if rnd.random() < .1: e['dsrPerdidos'] = rnd.randint(1, 2)
    if rnd.random() < .1: e['atrasosHoras'] = round(rnd.uniform(.5, 8), 1)
    if rnd.random() < .3: e['valeTransporte'] = din(80, 600)
    if rnd.random() < .2: e['filhosSalarioFamilia'] = rnd.randint(1, 3)
    if rnd.random() < .4: e['dependentesIR'] = rnd.randint(0, 4)
    if rnd.random() < .1: e['pensao'] = round(e['salario'] * rnd.uniform(.05, .2), 2)
    if rnd.random() < .15: e['outrosDescontos'] = din(10, 500)
    if e['regime'] in ('normal', 'simples_iv'): e['rat'] = rnd.choice([1, 2, 3]); e['fap'] = round(rnd.uniform(.5, 2), 4)
    if e['regime'] == 'normal' and rnd.random() < .3: e['terceiros'] = rnd.choice([4.5, 5.8, 5.2])
    return e

massa = []
for i in range(7000 * MULT): e = gerar.cenario(i); massa.append({'m': 'rescisao', 'e': e, 'x': oraculo.rescisao(e)})
for i in range(1000 * MULT): e = ferias(); massa.append({'m': 'ferias', 'e': e, 'x': oraculo.ferias(e)})
for i in range(1000 * MULT): e = decimo(); massa.append({'m': 'decimo', 'e': e, 'x': oraculo.decimo(e)})
for i in range(1000 * MULT): e = folha(); massa.append({'m': 'folha', 'e': e, 'x': oraculo.folha(e)})
for i, c in enumerate(massa, 1): c['id'] = i
json.dump(massa, open(SAIDA, 'w'))
print(f'{len(massa)} testes gerados (semente {SEED})')
