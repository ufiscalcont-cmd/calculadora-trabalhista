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

def ir(rend, ded_legal, simpl=True, exclusiva=False):
    v = _ir(rend, ded_legal, simpl)
    return 0 if (not exclusiva and 0 < v <= 10) else v

def _ir(rend, ded_legal, simpl=True):
    best = None
    for ded in ([ded_legal, 607.20] if simpl else [ded_legal]):
        base = max(0, r(rend - ded))
        lim, al, pd = next(x for x in IR if base <= x[0])
        imp = max(0, r(base * al - pd)) if base > 0 else 0
        red = 0
        if imp > 0:
            if rend <= 5000: red = min(imp, 312.89)
            elif rend <= 7350:  # conta decimal exata: o resultado tem 8 casas
                ex = (D('978.62') - D('0.133145') * D(repr(round(rend, 2)))).quantize(D('0.01'), ROUND_HALF_UP)
                red = min(imp, max(0, float(ex)))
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
    ir13_ = ir(b13, i13 + dep, simpl=False, exclusiva=True)
    disp = max(0, r(prov0 - vfal - im - i13 - ir13_))
    pens = min(e.get('pensao', 0), disp)
    if pens > 0 and pens + ir(bm, im + dep + pens) > disp + 1e-9:
        lo, hi = 0, round(pens * 100)                       # maior pensão, ao centavo, que cabe com o IRRF
        while hi - lo > 1:
            m = (lo + hi) // 2
            if m / 100 + ir(bm, im + dep + m / 100) <= disp + 1e-9: lo = m
            else: hi = m
        pens = lo / 100
    irm = ir(bm, im + dep + pens)
    ir13 = ir(b13, i13 + dep, simpl=False, exclusiva=True)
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


# ======================= férias, 13º e folha (escritos do zero) =======================
def _rem(e):
    sal = e['salario']; rk = e.get('risco'); risco = 0
    if rk == 'periculosidade': risco = r(sal * .3)
    elif rk in ('insal10', 'insal20', 'insal40'):
        b = sal if e.get('baseInsalubridade') == 'salario' else (e.get('baseInsalubridadeValor') if e.get('baseInsalubridade') == 'outro' and e.get('baseInsalubridadeValor') else SM)
        risco = r(b * {'insal10': .1, 'insal20': .2, 'insal40': .4}[rk])
    return sal, risco

def ferias(e):
    sal, risco = _rem(e)
    rem = r(sal + risco + e.get('gratificacao', 0) + e.get('mediaVariaveis', 0))
    direito = dias_fer(e.get('faltas', 0))
    dab = direito // 3 if e.get('abono') else 0
    goz = min(direito - dab, e['diasGozo']) if e.get('diasGozo') else direito - dab
    v = r(rem / 30 * goz); t = r(v / 3)
    dob = r(v + t) if e.get('dobra') else 0
    ab = r(rem / 30 * dab); tab_ = r(ab / 3)
    ad13 = r(rem / 2) if e.get('adiantar13') else 0
    out = e.get('outrosRendimentosMes', 0)
    i = r(inss(v + t + out) - inss(out)) if out > 0 else inss(v + t)
    pens = e.get('pensao', 0)
    irr = ir(v + t + dob + tab_, i + e.get('dependentesIR', 0) * 189.59 + pens)
    prov = r(v + t + dob + ab + tab_ + ad13)
    desc = r(i + irr + pens)
    aliq = .02 if e.get('categoria') == 'aprendiz' else .08
    return dict(proventos=prov, inss=i, irrf=irr, descontos=desc, liquido=r(prov - desc), fgts=r((v + t) * aliq), diasGozo=goz, diasAbono=dab)

def decimo(e):
    sal, risco = _rem(e)
    rem = r(sal + risco + e.get('gratificacao', 0) + e.get('mediaVariaveis', 0))
    ano = e['ano']
    adm = p(e['admissao']) if e.get('admissao') else date(ano, 1, 1)
    av = max(0, min(12, avos13(adm, date(ano, 12, 31), ano) - e.get('mesesPerdidos', 0)))
    tot = r(rem * av / 12)
    pri = e['primeiraPaga'] if e.get('primeiraPaga') not in (None, '') else r(tot / 2)
    i = inss(tot)
    irr = ir(tot, i + e.get('dependentesIR', 0) * 189.59 + e.get('pensao13', 0), simpl=False, exclusiva=True)
    seg = r(tot - pri - i - irr - e.get('pensao13', 0))
    aliq = .02 if e.get('categoria') == 'aprendiz' else .08
    return dict(avos=av, total=tot, primeira=pri, inss=i, irrf=irr, segunda=seg, fgts=r(tot * aliq))

ENC = {'simples': (0, False, False, 0, 0), 'simples_iv': (.2, True, False, 0, 0), 'normal': (.2, True, True, 0, 0),
       'mei': (.03, False, False, 0, 0), 'domestico': (.08, False, False, .008, .032)}

def escala(e):
    """(média semanal, divisor, prorrogação noturna vale?)"""
    es = e.get('escala', '6x1')
    if es == '12x36': sem, div = 42, 220
    elif es == 'revezamento': sem, div = 36, 180
    elif es == 'parcial': sem = min(30, e.get('horasParcial', 30)); div = r(sem * 5)
    elif es == 'personalizada':
        hd, t, f = e.get('horasDia', 8), e.get('diasTrabalho', 6), e.get('diasFolga', 1)
        sem = r(hd * t / (t + f) * 7); div = r(D(repr(hd)) * t * 7 * 5 / (t + f))
    else: sem = e.get('jornadaSemanal', 44); div = r(sem * 5)
    return sem, (e.get('divisor') or div), es != '12x36'

def noturnos(ent, sai, ini, fim, prorroga, intervalo):
    """minutos noturnos de um turno, varrendo minuto a minuto"""
    a = int(ent[:2]) * 60 + int(ent[3:]); b = int(sai[:2]) * 60 + int(sai[3:])
    if b <= a: b += 1440
    noite = lambda m: (m % 1440) >= ini or (m % 1440) < fim
    tot = sum(1 for m in range(a, b) if noite(m))
    # prorrogação: cobriu um período noturno inteiro e seguiu trabalhando depois do fim
    for d in (-1, 0, 1):
        wi = ini + 1440 * d; wf = fim + 1440 * (d + 1)
        if prorroga and a <= wi and b > wf: tot += b - wf
    return max(0, tot - (intervalo or 0))

def folha(e):
    sal, risco = _rem(e)
    grat = e.get('gratificacao', 0)
    _, div, prorroga = escala(e)
    bh = r(sal + risco + grat); h = bh / div
    rural = e.get('categoria') == 'rural'
    pn = (e['pctNoturno'] if e.get('pctNoturno') not in (None, '') else (25 if rural else 20)) / 100
    hreais = e.get('horasNoturnas', 0)
    if e.get('entrada') and e.get('saida') and e.get('turnosNoturnos'):
        ini, fim = (1320, 300) if not rural else ((1200, 240) if e.get('ruralAtividade') == 'pecuaria' else (1260, 300))
        hreais = r(noturnos(e['entrada'], e['saida'], ini, fim, prorroga, e.get('intervaloNoturno', 0)) / 60 * e['turnosNoturnos'])
    fict = hreais * (1 if rural else 60 / 52.5)
    linhas = [sal, risco, grat]
    var = 0
    for hk, pk, pd in (('horasHe1', 'pctHe1', 50), ('horasHe2', 'pctHe2', 100)):
        if e.get(hk):
            pc = e.get(pk) if e.get(pk) not in (None, '') else pd
            x = r(h * (1 + pc / 100) * e[hk]); var += x; linhas.append(x)
    an = r(h * pn * fict)
    if an: var += an; linhas.append(an)
    if e.get('comissoes'): var += e['comissoes']; linhas.append(e['comissoes'])
    y, m = map(int, e['competencia'].split('-'))
    n = calendar.monthrange(y, m)[1]
    dom = sum(1 for d in range(1, n + 1) if date(y, m, d).weekday() == 6)
    sab = sum(1 for d in range(1, n + 1) if date(y, m, d).weekday() == 5)
    rep_ = dom + e.get('feriados', 0) + (0 if e.get('sabadoUtil', True) else sab)
    ut = n - rep_
    if e.get('diasUteis'): ut = e['diasUteis']
    if e.get('diasRepouso'): rep_ = e['diasRepouso']
    dsr = r(var / ut * rep_) if var > 0 and e.get('calcDsr', True) is not False else 0
    linhas.append(dsr)
    d = bh / 30
    for q in (e.get('faltas', 0), e.get('dsrPerdidos', 0)): linhas.append(r(-d * q))
    linhas.append(r(-h * e.get('atrasosHoras', 0)))
    bruto = r(sum(linhas))
    sf = r(67.54 * e.get('filhosSalarioFamilia', 0)) if e.get('filhosSalarioFamilia') and bruto <= 1980.38 else 0
    i = inss(bruto)
    pens = e.get('pensao', 0)
    irr = ir(bruto, i + e.get('dependentesIR', 0) * 189.59 + pens)
    vt = r(min(sal * .06, e['valeTransporte'])) if e.get('valeTransporte') else 0
    neg = [x for x in linhas if x < 0]
    prov = r(sum(x for x in linhas if x > 0) + sf)
    desc = r(-sum(neg) + i + irr + vt + pens + e.get('outrosDescontos', 0))
    aliq = .02 if e.get('categoria') == 'aprendiz' else .08
    fg = r(bruto * aliq)
    cpp, rat, terc, gil, ind = ENC[e.get('regime', 'simples')]
    al = cpp + (e.get('rat', 2) / 100 * e.get('fap', 1) if rat else 0) + (e.get('terceiros', 5.8) / 100 if terc else 0) + gil
    enc = r(bruto * al); idm = r(bruto * ind) if ind else 0
    p13 = r(bruto / 12); pf = r(bruto / 12 * 4 / 3)
    ep = r((p13 + pf) * (al + aliq + ind))
    return dict(bruto=bruto, inss=i, irrf=irr, proventos=prov, descontos=desc, liquido=r(prov - desc), fgts=fg,
                custo=r(bruto + enc + fg + idm + p13 + pf + ep))
