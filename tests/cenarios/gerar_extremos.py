"""Casos-limite de rescisão: datas difíceis (29/02, dia 31, viradas de ano), salários nos limites das faixas,
faltas nos limites do art. 130 e aviso no teto. Uso: python3 gerar_extremos.py N semente arquivo"""
import json, random, sys, calendar
from datetime import date, timedelta
import oraculo

N = int(sys.argv[1]) if len(sys.argv) > 1 else 10000
rnd = random.Random(int(sys.argv[2]) if len(sys.argv) > 2 else 314)
SAIDA = sys.argv[3] if len(sys.argv) > 3 else 'extremos.json'
TIPOS = list(oraculo.REG)
LIMITES = [1621.00, 1621.01, 2902.84, 2902.85, 4354.27, 4354.28, 8475.55, 8475.56, 1980.38, 1980.39,
           2428.80, 2826.65, 3751.05, 4664.68, 5000.00, 5000.01, 7350.00, 7350.01, 2222.17, 3703.99, 0.01, 99999.99]

def data_dificil():
    y = rnd.randint(1984, 2026)
    op = rnd.random()
    if op < .2 and calendar.isleap(y): return date(y, 2, 29)
    if op < .45: m = rnd.randint(1, 12); return date(y, m, calendar.monthrange(y, m)[1])  # último dia do mês
    if op < .6: return date(y, rnd.choice([1, 12]), rnd.choice([1, 31]))                    # viradas de ano
    if op < .75: m = rnd.choice([1, 3, 5, 7, 8, 10, 12]); return date(y, m, rnd.choice([30, 31]))
    m = rnd.randint(1, 12); return date(y, m, rnd.choice([1, 14, 15, 16]))                  # regra dos 15 dias

def cenario():
    tipo = rnd.choice(TIPOS)
    adm = data_dificil()
    if rnd.random() < .5:
        saida = data_dificil()
    else:
        saida = adm + timedelta(rnd.choice([0, 13, 14, 15, 29, 30, 31, 364, 365, 366, 729, 730, 731, 1095, 7300, 7305, 7670]))
    if saida < adm: adm, saida = saida, adm
    saida = min(saida, date(2026, 12, 31)); adm = min(adm, saida)
    sal = rnd.choice(LIMITES) if rnd.random() < .6 else round(rnd.uniform(0.01, 120000), 2)
    e = dict(tipo=tipo, categoria=rnd.choice(['normal', 'rural', 'aprendiz', 'domestico']), admissao=adm.isoformat(), saida=saida.isoformat(), salario=sal)
    if tipo in ('sem_justa_causa', 'acordo'): e['aviso'] = rnd.choice(['indenizado', 'trabalhado'])
    if tipo == 'pedido_demissao': e['aviso'] = rnd.choice(['trabalhado', 'nao_cumprido', 'dispensado'])
    if tipo in ('antecipada_empregador', 'antecipada_empregado'):
        e['terminoContrato'] = (saida + timedelta(rnd.choice([1, 2, 30, 31, 89, 400]))).isoformat()
        if rnd.random() < .3: e['clausulaAssecuratoria'] = True
        if tipo == 'antecipada_empregado': e['descontarArt480'] = rnd.random() < .7
        if e.get('clausulaAssecuratoria') and tipo == 'antecipada_empregado': e['aviso'] = 'nao_cumprido'
    e['faltasPeriodoAtual'] = rnd.choice([0, 5, 6, 14, 15, 23, 24, 32, 33, 365])
    e['feriasVencidas'] = rnd.choice([0, 1, 2, 3, 10])
    if rnd.random() < .3: e['mesesPerdidos13'] = rnd.choice([1, 12, 20])
    if rnd.random() < .4: e['mediaVariaveis'] = rnd.choice(LIMITES)
    if rnd.random() < .3: e['variaveisMes'] = rnd.choice(LIMITES)
    if rnd.random() < .3: e['dependentesIR'] = rnd.choice([1, 5, 15])
    if rnd.random() < .3: e['filhosSalarioFamilia'] = rnd.choice([1, 4])
    if rnd.random() < .2: e['pensao'] = rnd.choice([0.01, sal * .3, sal * 3])
    if rnd.random() < .3: e['adiantamento13'] = rnd.choice([0.01, sal / 2, sal * 2])
    if rnd.random() < .3: e['outrosDescontos'] = rnd.choice([0.01, sal, sal * 5])
    if rnd.random() < .5: e['saldoFgts'] = rnd.choice([0, 0.01, sal * 3, 500000])
    if rnd.random() < .5: e['mesDataBase'] = rnd.randint(1, 12)
    if rnd.random() < .2: e['multa477'] = True
    if rnd.random() < .3: e['faltasMes'] = rnd.choice([1, 15, 30, 31])
    if rnd.random() < .2: e['dsrPerdidosMes'] = rnd.choice([1, 4, 10])
    r = rnd.random()
    if r < .2: e['risco'] = 'periculosidade'
    elif r < .4: e['risco'] = rnd.choice(['insal10', 'insal20', 'insal40']); e['baseInsalubridade'] = rnd.choice(['minimo', 'salario'])
    return e

massa = []
for i in range(N):
    e = cenario()
    massa.append({'id': i + 1, 'm': 'rescisao', 'e': e, 'x': oraculo.rescisao(e)})
json.dump(massa, open(SAIDA, 'w'))
print(f'{N} casos-limite gerados')
