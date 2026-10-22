"use client";

import { useMemo } from "react";
import { useFinanceStore, totalBalance, monthIncome, monthExpense, categoryExpenseForMonth } from "@/store/finance-store";
import { formatMoney, formatMoneyShort, formatDate, isThisMonth } from "@/lib/finance/format";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { TransactionList } from "../TransactionList";
import { CategoryIcon } from "../CategoryIcon";
import { TrendingUp, TrendingDown, Wallet, Plus, ArrowUpRight, ArrowDownLeft, Sparkles } from "lucide-react";
import { format, subMonths } from "date-fns";
import { ru } from "date-fns/locale";

interface DashboardProps {
  onAddTransaction: (type: "income" | "expense" | "transfer") => void;
  onSelectTransaction: (id: string) => void;
  onNavigate: (tab: string) => void;
}

export function Dashboard({ onAddTransaction, onSelectTransaction, onNavigate }: DashboardProps) {
  const state = useFinanceStore();
  const settings = state.settings;

  const balance = totalBalance(state);
  const income = monthIncome(state);
  const expense = monthExpense(state);
  const net = income - expense;

  const recentTransactions = useMemo(
    () =>
      [...state.transactions]
        .sort((a, b) => (a.date < b.date ? 1 : -1))
        .slice(0, 8),
    [state.transactions],
  );

  // Топ бюджетов, которые близки к превышению
  const budgetAlerts = useMemo(() => {
    return state.budgets
      .map((b) => {
        const cat = state.categories.find((c) => c.id === b.categoryId);
        const spent = categoryExpenseForMonth(state, b.categoryId);
        const pct = b.limit > 0 ? (spent / b.limit) * 100 : 0;
        return { budget: b, category: cat, spent, pct };
      })
      .filter((x) => x.category)
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 3);
  }, [state]);

  // Тренд за 6 месяцев — для мини-графика
  const trend = useMemo(() => {
    const months: Array<{ label: string; income: number; expense: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(new Date(), i);
      const monthTx = state.transactions.filter((t) => isThisMonth(t.date, d));
      const inc = monthTx.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
      const exp = monthTx.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
      months.push({ label: format(d, "MMM", { locale: ru }), income: inc, expense: exp });
    }
    return months;
  }, [state.transactions]);

  const maxTrend = Math.max(1, ...trend.flatMap((m) => [m.income, m.expense]));

  // Регулярные ближайшие
  const upcomingRecurring = useMemo(() => {
    return state.recurring
      .filter((r) => r.active)
      .map((r) => ({
        ...r,
        category: state.categories.find((c) => c.id === r.categoryId),
      }))
      .sort((a, b) => (a.nextDate < b.nextDate ? -1 : 1))
      .slice(0, 2);
  }, [state.recurring, state.categories]);

  return (
    <div className="space-y-5 pb-4">
      {/* Hero — общий баланс */}
      <Card className="relative overflow-hidden border-border/40 bg-gradient-to-br from-violet-500/15 via-card to-emerald-500/10 p-5">
        <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="absolute -bottom-12 -left-8 h-40 w-40 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative">
          <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
            <Wallet size={14} />
            <span>Общий баланс</span>
          </div>
          <div className="mb-4 text-4xl font-bold tracking-tight">
            {formatMoney(balance, settings.currency)}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-emerald-500/10 p-3">
              <div className="mb-1 flex items-center gap-1 text-xs text-emerald-400">
                <ArrowUpRight size={14} />
                <span>Доходы за {format(new Date(), "MMMM", { locale: ru })}</span>
              </div>
              <div className="text-lg font-bold text-emerald-400">
                {formatMoneyShort(income, settings.currency)}
              </div>
            </div>
            <div className="rounded-xl bg-rose-500/10 p-3">
              <div className="mb-1 flex items-center gap-1 text-xs text-rose-400">
                <ArrowDownLeft size={14} />
                <span>Расходы за {format(new Date(), "MMMM", { locale: ru })}</span>
              </div>
              <div className="text-lg font-bold text-rose-400">
                {formatMoneyShort(expense, settings.currency)}
              </div>
            </div>
          </div>

          {net !== 0 && (
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Чистый поток:</span>
              <span className={net > 0 ? "font-semibold text-emerald-400" : "font-semibold text-rose-400"}>
                {net > 0 ? "+" : "−"}{formatMoney(Math.abs(net), settings.currency)}
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* Быстрые действия */}
      <div className="grid grid-cols-3 gap-2">
        <Button
          variant="outline"
          className="h-auto flex-col gap-1.5 border-border/60 bg-card py-3"
          onClick={() => onAddTransaction("expense")}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-500/15">
            <ArrowDownLeft size={18} className="text-rose-400" />
          </span>
          <span className="text-xs">Расход</span>
        </Button>
        <Button
          variant="outline"
          className="h-auto flex-col gap-1.5 border-border/60 bg-card py-3"
          onClick={() => onAddTransaction("income")}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15">
            <ArrowUpRight size={18} className="text-emerald-400" />
          </span>
          <span className="text-xs">Доход</span>
        </Button>
        <Button
          variant="outline"
          className="h-auto flex-col gap-1.5 border-border/60 bg-card py-3"
          onClick={() => onAddTransaction("transfer")}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-500/15">
            <Sparkles size={18} className="text-violet-400" />
          </span>
          <span className="text-xs">Перевод</span>
        </Button>
      </div>

      {/* Тренд за 6 месяцев */}
      <Card className="border-border/40 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Динамика за 6 месяцев</h3>
          <button
            onClick={() => onNavigate("analytics")}
            className="text-xs text-primary hover:underline"
          >
            Подробнее →
          </button>
        </div>
        <div className="flex h-32 items-end justify-between gap-2">
          {trend.map((m, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex h-24 w-full items-end justify-center gap-0.5">
                <div
                  className="w-1/2 rounded-t bg-emerald-500/70 transition-all"
                  style={{ height: `${(m.income / maxTrend) * 100}%` }}
                  title={`Доход: ${formatMoney(m.income)}`}
                />
                <div
                  className="w-1/2 rounded-t bg-rose-500/70 transition-all"
                  style={{ height: `${(m.expense / maxTrend) * 100}%` }}
                  title={`Расход: ${formatMoney(m.expense)}`}
                />
              </div>
              <span className="text-[10px] text-muted-foreground">{m.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-center gap-4 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500/70" /> Доходы
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-500/70" /> Расходы
          </span>
        </div>
      </Card>

      {/* Бюджеты — близкие к превышению */}
      {budgetAlerts.length > 0 && (
        <Card className="border-border/40 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Бюджеты</h3>
            <button
              onClick={() => onNavigate("budgets")}
              className="text-xs text-primary hover:underline"
            >
              Все →
            </button>
          </div>
          <div className="space-y-3">
            {budgetAlerts.map(({ budget, category, spent, pct }) => (
              <div key={budget.id}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <CategoryIcon name={category!.icon} color={category!.color} size={14} />
                    <span className="font-medium">{category!.name}</span>
                  </div>
                  <span className={pct >= 100 ? "text-rose-400 font-semibold" : pct >= 80 ? "text-amber-400" : "text-muted-foreground"}>
                    {formatMoneyShort(spent)} / {formatMoneyShort(budget.limit)}
                  </span>
                </div>
                <Progress
                  value={Math.min(100, pct)}
                  className="h-1.5"
                  style={
                    pct >= 100
                      ? { background: "rgba(244, 63, 94, 0.15)" }
                      : pct >= 80
                        ? { background: "rgba(245, 158, 11, 0.15)" }
                        : {}
                  }
                />
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Ближайшие регулярные платежи */}
      {upcomingRecurring.length > 0 && (
        <Card className="border-border/40 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Ближайшие регулярные</h3>
            <button
              onClick={() => onNavigate("recurring")}
              className="text-xs text-primary hover:underline"
            >
              Все →
            </button>
          </div>
          <div className="space-y-2">
            {upcomingRecurring.map((r) => (
              <div key={r.id} className="flex items-center gap-3">
                {r.category ? (
                  <CategoryIcon name={r.category.icon} color={r.category.color} size={16} />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted" />
                )}
                <div className="flex-1">
                  <div className="text-sm font-medium">{r.note || r.category?.name || "Платёж"}</div>
                  <div className="text-xs text-muted-foreground">
                    Следующее списание: {formatDate(r.nextDate, "d MMMM")}
                  </div>
                </div>
                <div className="text-sm font-semibold text-rose-400">
                  −{formatMoney(r.amount)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Последние операции */}
      <div>
        <div className="mb-3 flex items-center justify-between px-1">
          <h3 className="text-sm font-semibold">Последние операции</h3>
          <button
            onClick={() => onNavigate("transactions")}
            className="text-xs text-primary hover:underline"
          >
            Все →
          </button>
        </div>
        <TransactionList
          transactions={recentTransactions}
          onSelect={(t) => onSelectTransaction(t.id)}
          emptyHint="Добавьте первую операцию"
        />
      </div>

      {/* Большая кнопка добавления */}
      <Button
        onClick={() => onAddTransaction("expense")}
        className="w-full h-12 text-base glow-violet"
        size="lg"
      >
        <Plus size={20} className="mr-2" />
        Добавить операцию
      </Button>
    </div>
  );
}
