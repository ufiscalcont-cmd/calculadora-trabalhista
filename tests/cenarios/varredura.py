"""Varredura de INSS e IRRF em cada centavo de 0 a R$ 10.000 (oráculo). Saída: um valor por linha."""
import sys, oraculo
ate = int(sys.argv[1]) if len(sys.argv) > 1 else 1000000
with open(sys.argv[2] if len(sys.argv) > 2 else '/tmp/varredura.txt', 'w') as f:
    for c in range(ate + 1):
        v = c / 100
        i = oraculo.inss(v)
        f.write(f"{i} {oraculo.ir(v, 0)} {oraculo.ir(v, i)} {oraculo.ir(v, i + 189.59, simpl=False, exclusiva=True)}\n")
