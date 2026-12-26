"""Оценка размера записей БД приложения «Учёт товара» (структура из upload/deepseek_html_20261226_f0e6b8 (1).html).
Считает, через сколько продаж localStorage (~5 МБ) переполнится."""
import json

sale = {"id": 1766750400000, "date": "2026-12-26T10:15:00.000Z", "total": 1250.0, "payment": "cash",
        "client": None, "returned": 0, "returnItems": [],
        "items": [{"id": 1, "name": "Хлеб бородинский", "qty": 2, "price": 65.0, "buy": 40.0},
                  {"id": 2, "name": "Молоко 2.5% 1л", "qty": 1, "price": 89.9, "buy": 62.5}]}
op = {"date": "2026-12-26T10:15:00.000Z", "type": "sale", "amount": 1250.0, "payment": "cash", "client": None}
product = {"id": 1, "name": "Молоко 2.5% 1л", "buy": 62.5, "sell": 89.9, "stock": 24, "cat": "Молочная продукция",
           "barcode": "4600000000000", "unit": "шт.", "supplier": "ООО Поставщик", "hasPhoto": False}
client = {"id": 1, "name": "Иван Петрович", "debt": 0.0, "prepay": 0.0}

s = len(json.dumps(sale, ensure_ascii=False).encode())
o = len(json.dumps(op, ensure_ascii=False).encode())
p = len(json.dumps(product, ensure_ascii=False).encode())
c = len(json.dumps(client, ensure_ascii=False).encode())
print(f"Средняя запись: продажа {s} Б, операция {o} Б, товар {p} Б, клиент {c} Б")

LIMIT = 5 * 1024 * 1024  # типовой лимит localStorage на источник
for n in (1000, 5000, 10000):
    total = n * (s + o) + 500 * p + 300 * c + 2000
    verdict = "ок" if total < LIMIT else "ПРЕВЫШЕНИЕ лимита"
    print(f"{n:>6} продаж (+операции): ~{total/1024:,.0f} КБ — {verdict}")

# сколько продаж до лимита (товары/клиенты фикс: 500 + 300)
per_sale = s + o
base = 500 * p + 300 * c + 2000
print(f"Одна продажа с операцией: ~{per_sale} Б -> лимит 5 МБ достигается примерно через {int((LIMIT-base)/per_sale):,} продаж".replace(",", " "))
