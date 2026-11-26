"""Oráculo independente: recalcula rescisões do zero em Python, sem olhar o calc.js."""
from datetime import date, timedelta
from dateutil.relativedelta import relativedelta as rd
from decimal import Decimal as D, ROUND_HALF_UP
import calendar

def r(x):
    # arredonda a 6 casas antes (remove o ruído binário do float: valores reais têm denominador
    # pequeno, então nunca ficam a menos de 1e-6 de meio centavo sem ser exatamente meio centavo)
    return float(D(repr(round(float(x), 6))).quantize(D('0.01'), ROUND_HALF_UP))
def p(s): y, m, d = map(int, s.split('-')); return date(y, m, d)
SM = 1621.00
INSS = [(1621.00, .075), (2902.84, .09), (4354.27, .12), (8475.55, .14)]
IR = [(2428.80, 0, 0), (2826.65, .075, 182.16), (3751.05, .15, 394.16), (4664.68, .225, 675.49), (1e18, .275, 908.73)]

def inss(b):
    t, a = 0, 0
    for lim, al in INSS:
        if b > a: t += (min(b, lim) - a) * al
        a = lim
    return r(t)

def ir(rend, ded_legal, simpl=True):
    best = None
    for ded in ([ded_legal, 607.20] if simpl else [ded_legal]):
        base = max(0, r(rend - ded))
        lim, al, pd = next(x for x in IR if base <= x[0])
        imp = max(0, r(base * al - pd)) if base > 0 else 0
        red = 0
        if imp > 0:
            if rend <= 5000: red = min(imp, 312.89)
            elif rend <= 7350: red = min(imp, max(0, r(978.62 - 0.133145 * rend)))
        v = max(0, r(imp - red))
        best = v if best is None else min(best, v)
    return best

def anos(a, b): return rd(b + timedelta(1), a).years
def meses_tot(a, b): x = rd(b + timedelta(1), a); return x.years * 12 + x.months

def avos13(adm, fim, ano):
    n = 0
    for m in range(1, 13):
        i, f = date(ano, m, 1), date(ano, m, calendar.monthrange(ano, m)[1])
        a, b = max(adm, i), min(fim, f)
        if b >= a and (b - a).days + 1 >= 15: n += 1
    return n

def avos_fer(ini, fim):
    n = 0
    for k in range(12):
        ps = ini + rd(months=k)
        if fim < ps: break
        pe = ini + rd(months=k + 1) - timedelta(1)
        if fim >= pe: n += 1; continue
        if (fim - ps).days + 1 >= 15: n += 1
        break
    return n

def dias_fer(f):
    return 30 if f <= 5 else 24 if f <= 14 else 18 if f <= 23 else 12 if f <= 32 else 0

def ferias_total(adm, saida, fim, venc, dias_atual, rem, fprop, sem_prop):
    """retorna (total vencidas c/ 1/3 e dobra, total proporcionais c/ 1/3)"""
    comp = 0
    while adm + rd(years=comp + 1) - timedelta(1) <= saida: comp += 1
    goz = max(0, comp - venc)
    tv, tp = 0, 0
    k = goz
    while True:
        ini = adm + rd(years=k)
        if ini > fim: break
        fp = adm + rd(years=k + 1) - timedelta(1)
        dias = dias_atual if k == comp else 30
        if fp <= fim:
            dobra = (adm + rd(years=k + 2) - timedelta(1)) < saida
            v = r(rem * dias / 30); t = r(v / 3)
            tv += (v + t) * (2 if dobra else 1)
        else:
            a = avos_fer(ini, fim)
            if a and not sem_prop:
                v = r(rem * a / 12 * dias / 30 * fprop); tp += v + r(v / 3)
            break
        k += 1
    return r(tv), r(tp)

REG = {  # aviso_emp, fator aviso, fator prop, multa, sem13, sem_prop
    'sem_justa_causa': (True, 1, 1, .4, False, False), 'rescisao_indireta': (True, 1, 1, .4, False, False),
    'acordo': (True, .5, 1, .2, False, False), 'culpa_reciproca': (True, .5, .5, .2, False, False),
    'pedido_demissao': (False, 0, 1, 0, False, False), 'justa_causa': (False, 0, 0, 0, True, True),
    'termino_contrato': (False, 0, 1, 0, False, False), 'antecipada_empregador': (False, 0, 1, .4, False, False),
    'antecipada_empregado': (False, 0, 1, 0, False, False), 'falecimento': (False, 0, 1, 0, False, False),
}

def rescisao(e):
    adm, saida = p(e['admissao']), p(e['saida'])
    tipo = e['tipo']
    if tipo.startswith('antecipada') and e.get('clausulaAssecuratoria'):
        tipo = 'sem_justa_causa' if tipo == 'antecipada_empregador' else 'pedido_demissao'
    av_emp, fav, fprop, multa_p, sem13, sem_prop = REG[tipo]
    sal = e['salario']
    risco = 0
    rk = e.get('risco')
    if rk == 'periculosidade': risco = r(sal * .3)
    elif rk in ('insal10', 'insal20', 'insal40'):
        base = sal if e.get('baseInsalubridade') == 'salario' else e.get('baseInsalubridadeValor') or SM
        risco = r(base * {'insal10': .1, 'insal20': .2, 'insal40': .4}[rk])
    fixo = r(sal + risco + e.get('gratificacao', 0))
    rem = r(fixo + e.get('mediaVariaveis', 0))
    modo = e.get('aviso', 'indenizado')
    if tipo in ('rescisao_indireta', 'culpa_reciproca'): modo = 'indenizado'
    dlei = min(90, 30 + 3 * anos(adm, saida))
    ind = 0; desc_av = 0
    if av_emp:
        ind = (dlei - 30) * fav if modo == 'trabalhado' else dlei * fav
    elif tipo == 'pedido_demissao' and modo in ('nao_cumprido', 'indenizado'):
        desc_av = rem
    proj = saida + timedelta(int(ind))
    # saldo
    i = date(saida.year, saida.month, 1); ini = max(adm, i)
    ds = 30 if (ini == i and saida.day == calendar.monthrange(saida.year, saida.month)[1]) else min(30, (saida - ini).days + 1)
    saldo = r(fixo / 30 * ds)
    var = e.get('variaveisMes', 0)
    fal = min(ds, e.get('faltasMes', 0) + e.get('dsrPerdidosMes', 0))
    vfal = r(fixo / 30 * fal) if fal else 0
    aviso = r(rem / 30 * ind)
    # 13
    a13s = a13p = 0
    if not sem13:
        y = saida.year
        a13s = avos13(adm, saida, y)
        a13p = avos13(adm, min(proj, date(y, 12, 31)), y) + (avos13(adm, proj, y + 1) if proj.year > y else 0)
        perd = e.get('mesesPerdidos13', 0)
        a13s = max(0, a13s - perd); a13p = max(a13s, a13p - perd)
    d13 = r(rem * a13s / 12 * fprop); d13a = r(rem * (a13p - a13s) / 12 * fprop)
    # férias
    da = dias_fer(e.get('faltasPeriodoAtual', 0))
    venc = e.get('feriasVencidas', 0)
    fv_s, fp_s = ferias_total(adm, saida, saida, venc, da, rem, fprop, sem_prop)
    fv_p, fp_p = ferias_total(adm, saida, proj, venc, da, rem, fprop, sem_prop)
    fer_av = 0 if sem_prop else r(fv_p + fp_p - fv_s - fp_s)
    comp = 0
    while adm + rd(years=comp + 1) - timedelta(1) <= saida: comp += 1
    ini_at = adm + rd(years=comp)
    if fer_av and fv_p == fv_s and proj < adm + rd(years=comp + 1) - timedelta(1):
        extra = avos_fer(ini_at, proj) - avos_fer(ini_at, saida)
        v = r(rem * extra / 12 * da / 30 * fprop); fer_av = r(v + r(v / 3))
    # indenizações
    ind479 = 0; ind480 = 0
    if tipo in ('antecipada_empregador', 'antecipada_empregado') and e.get('terminoContrato'):
        rest = (p(e['terminoContrato']) - saida).days
        v = r(rem / 30 * rest / 2)
        if tipo == 'antecipada_empregador': ind479 = v
        elif e.get('descontarArt480'): ind480 = v
    l7238 = 0
    if e.get('mesDataBase') and tipo in ('sem_justa_causa', 'rescisao_indireta'):
        m = e['mesDataBase']; db = date(proj.year, m, 1)
        if db <= proj: db = date(proj.year + 1, m, 1)
        if db - timedelta(30) <= proj < db: l7238 = fixo
    multa477 = sal if e.get('multa477') else 0
    sf = 0
    if e.get('filhosSalarioFamilia') and fixo + var <= 1980.38: sf = r(67.54 * e['filhosSalarioFamilia'] * ds / 30)
    # tributos
    bm = r(saldo + var - vfal); b13 = r(d13 + d13a)
    im, i13 = inss(bm), inss(b13)
    dep = e.get('dependentesIR', 0) * 189.59
    prov0 = r(saldo + var + sf + aviso + d13 + d13a + fv_s + fp_s + fer_av + ind479 + l7238 + multa477)
    pens = min(e.get('pensao', 0), max(0, r(prov0 - vfal - im - i13)))
    irm = ir(bm, im + dep + pens)
    ir13 = ir(b13, i13 + dep, simpl=False)
    prov = r(saldo + var + sf + aviso + d13 + d13a + fv_s + fp_s + fer_av + ind479 + l7238 + multa477)
    legais = r(im + i13 + irm + ir13 + pens + vfal)
    # compensações: teto de 1 remuneração (art. 477, §5º) e o que sobra para pagar, nesta ordem
    teto, disp, ind480_ok, comp_ok = rem, max(0, r(prov - legais)), 0, 0
    for nome, v in (('av', desc_av), ('480', ind480), ('out', e.get('outrosDescontos', 0)), ('13', e.get('adiantamento13', 0))):
        if nome != '13': v = min(v, teto); teto -= v
        v = min(v, disp); disp -= v; comp_ok += v
        if nome == '480': ind480_ok = v
    ind480 = r(ind480_ok)
    desc = r(legais + comp_ok)
    aliq = .02 if e.get('categoria') == 'aprendiz' else .08
    fgm = r((saldo + var - vfal + aviso + d13 + d13a) * aliq)
    multa = 0 if e.get('categoria') == 'domestico' else r((e.get('saldoFgts', 0) + fgm) * multa_p)
    return dict(diasAviso=dlei, projecao=proj.strftime('%d/%m/%Y'), saldo=saldo, aviso=aviso, d13=d13, d13a=d13a,
                ferVenc=fv_s, ferProp=fp_s, ferAviso=fer_av, ind479=ind479, ind480=ind480, l7238=l7238,
                inssMes=im, inss13=i13, irMes=irm, ir13=ir13, proventos=prov, descontos=desc, liquido=r(prov - desc),
                fgtsMes=fgm, multa=multa)
