"use client";

import { useMemo, useState } from "react";
import { useFinanceStore } from "@/store/finance-store";
import { TransactionList } from "../TransactionList";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatMoney, formatDate } from "@/lib/finance/format";
import { Plus, Minus, TrendingDown, TrendingUp, ArrowLeftRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { TransactionType } from "@/lib/finance/types";
import { format, subMonths } from "date-fns";
import { ru } from "date-fns/locale";

interface TransactionsScreenProps {
  onAddTransaction: (type: TransactionType) => void;
  onSelectTransaction: (id: string) => void;
}

type FilterType = "all" | TransactionType;

export function TransactionsScreen({ onAddTransaction, onSelectTransaction }: TransactionsScreenProps) {
  const transactions = useFinanceStore((s) => s.transactions);
  const accounts = useFinanceStore((s) => s.accounts);
  const settings = useFinanceStore((s) => s.settings);
  const [filter, setFilter] = useState<FilterType>("all");
  const [accountId, setAccountId] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [monthOffset, setMonthOffset] = useState(0); // 0 = текущий, -1 = прошлый

  const refDate = useMemo(() => subMonths(new Date(), -monthOffset), [monthOffset]);
  const monthLabel = format(refDate, "LLLL yyyy", { locale: ru });

  const filtered = useMemo(() => {
    return transactions
      .filter((t) => {
        if (filter !== "all" && t.type !== filter) return false;
        if (accountId !== "all" && t.accountId !== accountId && t.toAccountId !== accountId) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          if (!t.note?.toLowerCase().includes(q)) return false;
        }
        // Месячный фильтр
        const tDate = new Date(t.date);
        if (tDate.getFullYear() !== refDate.getFullYear() || tDate.getMonth() !== refDate.getMonth()) return false;
        return true;
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [transactions, filter, accountId, search, refDate]);

  const totals = useMemo(() => {
    const income = filtered.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const expense = filtered.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
    return { income, expense, net: income - expense };
  }, [filtered]);

  const filterOptions: Array<{ value: FilterType; label: string; icon: React.ReactNode }> = [
    { value: "all", label: "Все", icon: null },
    { value: "expense", label: "Расходы", icon: <TrendingDown size={14} /> },
    { value: "income", label: "Доходы", icon: <TrendingUp size={14} /> },
    { value: "transfer", label: "Переводы", icon: <ArrowLeftRight size={14} /> },
  ];

  return (
    <div className="space-y-4 pb-4">
      {/* Заголовок месяца и навигация */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => setMonthOffset((m) => m - 1)}>
          ←
        </Button>
        <div className="text-center">
          <div className="text-sm font-semibold capitalize">{monthLabel}</div>
          {monthOffset === 0 && (
            <div className="text-[10px] text-muted-foreground">текущий месяц</div>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMonthOffset((m) => Math.min(0, m + 1))}
          disabled={monthOffset >= 0}
        >
          →
        </Button>
      </div>

      {/* Итоги по фильтру */}
      <Card className="border-border/40 p-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-xs text-muted-foreground">Доходы</div>
            <div className="text-sm font-bold text-emerald-400">{formatMoney(totals.income, settings.currency)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Расходы</div>
            <div className="text-sm font-bold text-rose-400">{formatMoney(totals.expense, settings.currency)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Итог</div>
            <div className={`text-sm font-bold ${totals.net >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              {totals.net >= 0 ? "+" : "−"}{formatMoney(Math.abs(totals.net), settings.currency)}
            </div>
          </div>
        </div>
      </Card>

      {/* Фильтр по типу */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {filterOptions.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setFilter(opt.value)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
              filter === opt.value
                ? "border-primary bg-primary/15 text-foreground"
                : "border-border/60 text-muted-foreground"
            }`}
          >
            {opt.icon}
            {opt.label}
          </button>
        ))}
      </div>

      {/* Поиск и фильтр по счёту */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по заметке…"
            className="pl-9 bg-background/50 h-10"
          />
        </div>
        <Select value={accountId} onValueChange={setAccountId}>
          <SelectTrigger className="w-[140px] h-10 bg-background/50">
            <SelectValue placeholder="Счёт" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все счета</SelectItem>
            {accounts.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Список */}
      <TransactionList
        transactions={filtered}
        onSelect={(t) => onSelectTransaction(t.id)}
        emptyHint="За этот месяц операций нет"
      />

      {/* Быстрое добавление: доход, расход и перевод */}
      <div className="fixed bottom-24 right-4 z-30 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onAddTransaction("income")}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/25 transition-transform active:scale-95"
          aria-label="Добавить доход"
          title="Доход"
        >
          <Plus size={23} strokeWidth={2.5} />
        </button>
        <button
          type="button"
          onClick={() => onAddTransaction("expense")}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-500 text-white shadow-lg shadow-rose-500/25 transition-transform active:scale-95"
          aria-label="Добавить расход"
          title="Расход"
        >
          <Minus size={23} strokeWidth={2.5} />
        </button>
        <button
          type="button"
          onClick={() => onAddTransaction("transfer")}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-500 text-white shadow-lg shadow-violet-500/25 transition-transform active:scale-95"
          aria-label="Перевод между счетами"
          title="Перевод между счетами"
        >
          <ArrowLeftRight size={22} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}
