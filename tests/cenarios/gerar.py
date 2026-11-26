"""Gera N cenários aleatórios de rescisão (semente fixa) e o resultado esperado pelo oráculo.
Uso: python3 gerar.py 1000 [semente]"""
import json, random, sys
from datetime import date, timedelta
import oraculo

N = int(sys.argv[1]) if len(sys.argv) > 1 and __name__ == '__main__' else 1000
SEED = int(sys.argv[2]) if len(sys.argv) > 2 and __name__ == '__main__' else 2026
rnd = random.Random(SEED)
TIPOS = list(oraculo.REG)
iso = lambda d: d.isoformat()

def dinheiro(a, b): return round(rnd.uniform(a, b), 2)

def cenario(i):
    tipo = rnd.choice(TIPOS)
    cat = rnd.choices(['normal', 'rural', 'aprendiz', 'domestico'], [70, 10, 8, 12])[0]
    aprazo = tipo in ('termino_contrato', 'antecipada_empregador', 'antecipada_empregado')
    # datas: contratos a prazo curtos; os demais de dias a 35 anos
    if aprazo:
        adm = date(2024, 1, 1) + timedelta(rnd.randint(0, 1050))
        dur = rnd.choice([rnd.randint(10, 90), rnd.randint(91, 730)])
    else:
        adm = date(1991, 1, 1) + timedelta(rnd.randint(0, 13100))
        dur = rnd.choice([rnd.randint(1, 60), rnd.randint(60, 800), rnd.randint(800, 13000)])
    saida = min(adm + timedelta(dur), date(2026, 12, 31))
    if rnd.random() < .15:  # forçar fim de mês, fevereiro e dezembro
        y, m = saida.year, rnd.choice([2, 12, saida.month])
        import calendar
        saida = max(adm, date(y, m, calendar.monthrange(y, m)[1]))
    sal = rnd.choice([1621, 1621, 1100, dinheiro(1621, 3500), dinheiro(3500, 9000), dinheiro(9000, 40000)])
    e = dict(tipo=tipo, categoria=cat, admissao=iso(adm), saida=iso(saida), salario=sal)
    if tipo in ('sem_justa_causa', 'acordo') or (aprazo and rnd.random() < .3):
        e['aviso'] = rnd.choice(['indenizado', 'indenizado', 'trabalhado'])
    if tipo == 'pedido_demissao': e['aviso'] = rnd.choice(['trabalhado', 'nao_cumprido', 'dispensado'])
    if aprazo:
        if tipo == 'termino_contrato': pass
        else:
            e['terminoContrato'] = iso(saida + timedelta(rnd.randint(1, 400)))
            if rnd.random() < .3: e['clausulaAssecuratoria'] = True
            if tipo == 'antecipada_empregado' and rnd.random() < .6: e['descontarArt480'] = True
            if e.get('clausulaAssecuratoria') and tipo == 'antecipada_empregado': e['aviso'] = rnd.choice(['trabalhado', 'nao_cumprido', 'dispensado'])
    r = rnd.random()
    if r < .15: e['risco'] = 'periculosidade'
    elif r < .35:
        e['risco'] = rnd.choice(['insal10', 'insal20', 'insal40'])
        e['baseInsalubridade'] = rnd.choice(['minimo', 'minimo', 'salario', 'outro'])
        if e['baseInsalubridade'] == 'outro': e['baseInsalubridadeValor'] = dinheiro(1621, 3000)
    if rnd.random() < .25: e['gratificacao'] = dinheiro(50, 3000)
    if rnd.random() < .35: e['mediaVariaveis'] = dinheiro(30, 4000)
    if rnd.random() < .3: e['variaveisMes'] = dinheiro(20, 3000)
    if rnd.random() < .5: e['feriasVencidas'] = rnd.choice([0, 1, 1, 2, 3])
    if rnd.random() < .3: e['faltasPeriodoAtual'] = rnd.choice([0, 3, 6, 12, 15, 20, 24, 30, 33, 40])
    if rnd.random() < .1: e['mesesPerdidos13'] = rnd.randint(1, 3)
    if rnd.random() < .25: e['adiantamento13'] = round(sal / 2 * rnd.random(), 2)
    if rnd.random() < .4: e['dependentesIR'] = rnd.randint(0, 4)
    if rnd.random() < .2: e['filhosSalarioFamilia'] = rnd.randint(1, 3)
    if rnd.random() < .1: e['pensao'] = round(sal * rnd.uniform(.05, .3), 2)
    if rnd.random() < .2: e['outrosDescontos'] = dinheiro(10, sal * 1.5)
    if rnd.random() < .6: e['saldoFgts'] = dinheiro(0, sal * 0.09 * max(1, (saida - adm).days / 30))
    if rnd.random() < .3: e['mesDataBase'] = rnd.randint(1, 12)
    if rnd.random() < .1: e['multa477'] = True
    if rnd.random() < .15: e['faltasMes'] = rnd.randint(1, 6)
    if rnd.random() < .1: e['dsrPerdidosMes'] = rnd.randint(1, 2)
    return e

def main():
    cen, esp = [], {}
    for i in range(1, N + 1):
        e = cenario(i)
        cen.append({'id': i, 'e': e})
        esp[str(i)] = oraculo.rescisao(e)
    json.dump(cen, open('aleatorios.json', 'w'))
    json.dump(esp, open('aleatorios-esperado.json', 'w'))
    print(f'{N} cenários gerados (semente {SEED})')

if __name__ == '__main__':
    main()
