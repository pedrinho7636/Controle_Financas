"""Gera tests/fixtures/exemplo.xlsx: extrato FALSO no mesmo formato do banco.

Todos os nomes, contas e valores são inventados.
Uso: python3 scripts/gerar-exemplo.py   (precisa de openpyxl)
"""
from datetime import date
from pathlib import Path
from openpyxl import Workbook

# (data, tipo, contraparte, valor) do mais recente para o mais antigo
LANCAMENTOS = [
    (date(2026, 11, 28), "Pix enviado", "Mercado Sol Nascente", -87.35),
    (date(2026, 11, 27), "Pix enviado", "Lanches da Praça", -32.00),
    (date(2026, 11, 26), "Remuneracao aplicacao automatica", "", 0.42),
    (date(2026, 11, 25), "Pix enviado", "Ana Exemplo Souza", -149.00),
    (date(2026, 11, 25), "Pix recebido", "Carla Ficticia Lima", 150.00),
    (date(2026, 11, 20), "Pix enviado", "Farmacia Medicamentos Bem Estar", -45.90),
    (date(2026, 11, 18), "Compra no debito", "Bytedance Pte Ltd", -19.90),
    (date(2026, 11, 12), "Resg poup automatico", "", 200.00),
    (date(2026, 11, 10), "Pix enviado", "Cosmeticos Flor de Lis", -64.50),
    (date(2026, 11, 5), "Liquido de vencimento", "Empresa Exemplo Ltda", 2350.00),
    ("03/11/2026", "Pix enviado", "Padaria Pao Quente", -18.75),
]
SALDO_FINAL = 2834.56

wb = Workbook()
ws = wb.active
ws.title = "Extrato"
ws["A1"] = "Banco Exemplo S.A."
ws["A2"] = "Extrato de conta corrente"
ws["A3"] = "Cliente: Maria Exemplo"
ws["A4"] = "Agencia: 0000  Conta: 00000-0"
ws["A5"] = "Periodo: 01/11/2026 a 30/11/2026"
ws["A7"] = "Lancamentos"
ws.append([])  # garante que a próxima linha seja a 8
ws["A8"], ws["B8"], ws["C8"], ws["D8"] = "Data", "Descrição", "Valor", "Saldo"

saldo = SALDO_FINAL
linha = 9
for data, tipo, contraparte, valor in LANCAMENTOS:
    ws.cell(linha, 1, data)
    if isinstance(data, date):
        ws.cell(linha, 1).number_format = "DD/MM/YYYY"
    ws.cell(linha, 2, tipo)
    ws.cell(linha, 3, valor)
    ws.cell(linha, 4, round(saldo, 2))
    if contraparte:
        ws.cell(linha + 1, 2, contraparte)
    saldo -= valor
    linha += 2

ws.cell(linha, 2, "Saldo anterior")
ws.cell(linha, 4, round(saldo, 2))

saida = Path(__file__).resolve().parent.parent / "tests" / "fixtures" / "exemplo.xlsx"
wb.save(saida)
print(f"Gerado {saida} com {len(LANCAMENTOS)} lançamentos.")
