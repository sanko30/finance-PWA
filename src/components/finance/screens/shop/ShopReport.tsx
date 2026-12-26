"use client";

// Отчёт магазина за период + настройки автопроводки + импорт из старого приложения (shopdb).

import { useMemo, useState } from "react";
import { useShopStore } from "@/store/shop-store";
import { useFinanceStore } from "@/store/finance-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { formatMoney, formatDate } from "@/lib/finance/format";
import { BarChart3, Database, FileDown, Settings2, ShieldAlert, DownloadCloud } from "lucide-react";

const localDay = (iso: string) => {
  try {
    return formatDate(iso, "yyyy-MM-dd");
  } catch {
    return iso.slice(0, 10);
  }
};

export function ShopReport() {
  const sales = useShopStore((s) => s.sales);
  const ops = useShopStore((s) => s.ops);
  const clients = useShopStore((s) => s.clients);
  const products = useShopStore((s) => s.products);
  const posting = useShopStore((s) => s.posting);
  const setPosting = useShopStore((s) => s.setPosting);
  const migrated = useShopStore((s) => s.migratedFromShopdb);
  const importFromShopdb = useShopStore((s) => s.importFromShopdb);
  const clearShopData = useShopStore((s) => s.clearShopData);
  const accounts = useFinanceStore((s) => s.accounts);

  const now = new Date();
  const [from, setFrom] = useState(localDay(new Date(now.getFullYear(), now.getMonth(), 1).toISOString()));
  const [to, setTo] = useState(localDay(new Date().toISOString()));

  const rep = useMemo(() => {
    const inRange = (iso: string) => {
      const d = localDay(iso);
      return (!from || d >= from) && (!to || d <= to);
    };
    let revenue = 0, profit = 0, cashSales = 0, transferSales = 0, prepayUsed = 0, debtGiven = 0;
    let prepayIn = 0, debtPaid = 0, expenses = 0, refunds = 0;
    let cashMove = 0, transferMove = 0;
    const byDay: Record<string, number> = {};
    for (const s of sales) {
      if (!inRange(s.date)) continue;
      const retByName: Record<string, number> = {};
      for (const r of s.returnItems) retByName[r.name] = (retByName[r.name] ?? 0) + r.qty;
      for (const it of s.items) profit += (it.price - it.buy) * (it.qty - (retByName[it.name] ?? 0));
      revenue += s.total - s.returned;
      byDay[localDay(s.date)] = (byDay[localDay(s.date)] ?? 0) + s.total - s.returned;
      if (s.payment === "cash") { cashSales += s.total; cashMove += s.total; }
      if (s.payment === "transfer") { transferSales += s.total; transferMove += s.total; }
      if (s.payment === "prepay") prepayUsed += s.total;
      if (s.payment === "debt") debtGiven += s.total;
    }
    for (const o of ops) {
      if (!inRange(o.date)) continue;
      if (o.type === "prepay_in") { prepayIn += o.amount; o.method === "transfer" ? (transferMove += o.amount) : (cashMove += o.amount); }
      if (o.type === "debt_pay") { debtPaid += o.amount; o.method === "transfer" ? (transferMove += o.amount) : (cashMove += o.amount); }
      if (o.type === "expense") { expenses += o.amount; o.method === "transfer" ? (transferMove -= o.amount) : (cashMove -= o.amount); }
      if (o.type === "refund") { refunds += o.amount; o.method === "transfer" ? (transferMove -= o.amount) : (cashMove -= o.amount); }
    }
    const days = Object.keys(byDay).sort();
    const max = Math.max(1, ...Object.values(byDay));
    return {
      revenue, profit, cashSales, transferSales, prepayUsed, debtGiven,
      prepayIn, debtPaid, expenses, refunds, cashMove, transferMove,
      byDay: days.map((d) => ({ day: d, sum: byDay[d] })), max,
    };
  }, [sales, ops, from, to]);

  const totalDebt = clients.reduce((s, c) => s + c.debt, 0);
  const totalPrepay = clients.reduce((s, c) => s + c.prepay, 0);

  const handleImport = () => {
    if (migrated && !confirm("Данные из старого приложения уже импортировались. Добавить их повторно (появятся дубли)?")) return;
    const res = importFromShopdb();
    if (!res) {
      toast.error("Старые данные не найдены в этом браузере (ключ shopdb)");
      return;
    }
    toast.success(`Импортировано: товаров ${res.products}, клиентов ${res.clients}, продаж ${res.sales}. История операций не переносится.`);
  };

  const handleClear = () => {
    if (!confirm("Удалить ВСЕ данные магазина (товары, продажи, клиенты)?")) return;
    if (!confirm("Точно? Действие необратимо.")) return;
    clearShopData();
    toast.success("Данные магазина удалены");
  };

  const exportSalesCSV = () => {
    const rows: string[][] = [["Дата", "Сумма", "Оплата", "Клиент", "Возврат"]];
    for (const s of sales.slice().reverse()) {
      rows.push([
        new Date(s.date).toLocaleString("ru-RU"),
        (s.total / 100).toFixed(2),
        s.payment,
        s.client ?? "",
        (s.returned / 100).toFixed(2),
      ]);
    }
    const csv = "\ufeff" + rows.map((r) => r.map((x) => `"${x.replace(/"/g, '""')}"`).join(";")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `shop-sales-${from ?? "all"}.csv`;
    a.click();
  };

  const Row = ({ label, value, cls }: { label: string; value: string; cls?: string }) => (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-medium ${cls ?? ""}`}>{value}</span>
    </div>
  );

  return (
    <div className="space-y-3">
      <Card className="border-border/40 p-4 space-y-3">
        <div className="text-sm font-semibold">Отчёт за период</div>
        <div className="grid grid-cols-2 gap-2">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="rounded-xl bg-primary/10 p-3">
          <Row label="Выручка (чистая)" value={formatMoney(rep.revenue)} />
          <Row
            label="Прибыль"
            value={formatMoney(rep.profit)}
            cls={rep.profit >= 0 ? "text-emerald-400" : "text-rose-400"}
          />
        </div>
        <div className="space-y-1.5">
          <Row label="Наличными продано" value={formatMoney(rep.cashSales)} />
          <Row label="Переводами продано" value={formatMoney(rep.transferSales)} />
          <Row label="Из предоплаты" value={formatMoney(rep.prepayUsed)} />
          <Row label="В долг" value={formatMoney(rep.debtGiven)} cls="text-rose-400" />
          <Row label="Принято предоплат" value={formatMoney(rep.prepayIn)} />
          <Row label="Погашено долгов" value={formatMoney(rep.debtPaid)} />
          <Row label="Возвраты" value={formatMoney(rep.refunds)} cls="text-rose-400" />
          <Row label="Закупки" value={formatMoney(rep.expenses)} cls="text-rose-400" />
          <Row label="Движение нала" value={formatMoney(rep.cashMove)} />
          <Row label="Движение переводов" value={formatMoney(rep.transferMove)} />
        </div>
        <div className="border-t border-border/40 pt-2 space-y-1">
          <Row label="Должны вам" value={formatMoney(totalDebt)} />
          <Row label="Предоплаты на балансе" value={formatMoney(totalPrepay)} />
        </div>
        <Button variant="outline" className="w-full" onClick={exportSalesCSV}>
          <FileDown size={14} className="mr-1" /> CSV: продажи
        </Button>
      </Card>

      <Card className="border-border/40 p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <BarChart3 size={16} className="text-cyan-400" /> Выручка по дням
        </div>
        {rep.byDay.length === 0 && <p className="text-xs text-muted-foreground">Нет продаж за период</p>}
        {rep.byDay.map((d) => (
          <div key={d.day} className="flex items-center gap-2 text-xs">
            <span className="w-14 shrink-0 text-muted-foreground">{d.day.slice(5)}</span>
            <div className="h-3.5 flex-1 rounded bg-muted/40">
              <div
                className="h-3.5 rounded bg-gradient-to-r from-violet-500 to-emerald-500"
                style={{ width: `${(d.sum / rep.max) * 100}%` }}
              />
            </div>
            <span className="w-20 shrink-0 text-right">{formatMoney(d.sum)}</span>
          </div>
        ))}
      </Card>

      <Card className="border-border/40 p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Settings2 size={16} className="text-emerald-400" /> Автопроводка в «Финансы»
        </div>
        <p className="text-xs text-muted-foreground">
          Продажи налом и переводом, возвраты, закупки, предоплаты и погашения долгов проводятся
          как обычные операции категории «Магазин» на выбранных счетах.
        </p>
        <div className="text-xs text-muted-foreground">Счёт для наличных</div>
        <Select
          value={posting.cashAccountId ?? "auto"}
          onValueChange={(v) => setPosting({ cashAccountId: v === "auto" ? undefined : v })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Авто: первый счёт «наличные»</SelectItem>
            {accounts.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name} ({formatMoney(a.balance)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="text-xs text-muted-foreground">Счёт для переводов</div>
        <Select
          value={posting.transferAccountId ?? "auto"}
          onValueChange={(v) => setPosting({ transferAccountId: v === "auto" ? undefined : v })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Авто: первый счёт «карта»</SelectItem>
            {accounts.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name} ({formatMoney(a.balance)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!accounts.length && (
          <p className="text-xs text-amber-400">Нет счетов — проводки пропускаются. Создайте счёт в разделе «Счета».</p>
        )}
      </Card>

      <Card className="border-border/40 p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Database size={16} className="text-violet-400" /> Данные
        </div>
        <p className="text-xs text-muted-foreground">
          Однократный импорт из старого приложения (страница shop.html в этом же браузере): товары, клиенты и история
          продаж. Суммы переводятся в копейки. Старые денежные операции в финансы не перепроводятся.
        </p>
        <Button variant="outline" className="w-full" onClick={handleImport}>
          <DownloadCloud size={14} className="mr-1" />
          {migrated ? "Импортировать повторно" : "Импорт из старого приложения"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Товаров: {products.length}, продаж: {sales.length}, операций: {ops.length}
        </p>
        <Button variant="destructive" className="w-full" onClick={handleClear}>
          <ShieldAlert size={14} className="mr-1" /> Удалить все данные магазина
        </Button>
      </Card>
    </div>
  );
}
