"use client";

import { useMemo, useState } from "react";
import { useFinanceStore, categoryExpenseForMonth } from "@/store/finance-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "../CategoryIcon";
import { formatMoney, formatMoneyShort, isThisMonth } from "@/lib/finance/format";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { format, subMonths } from "date-fns";
import { ru } from "date-fns/locale";
import { TrendingDown, TrendingUp, PieChart as PieIcon, BarChart3, Trophy } from "lucide-react";

type Period = "month" | "3months" | "year";

export function AnalyticsScreen() {
  const state = useFinanceStore();
  const settings = state.settings;
  const [period, setPeriod] = useState<Period>("month");
  const [view, setView] = useState<"categories" | "trend">("categories");

  // Определяем диапазон дат для периода
  const periodRange = useMemo(() => {
    const now = new Date();
    if (period === "month") {
      return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: now };
    }
    if (period === "3months") {
      return { start: subMonths(now, 2), end: now };
    }
    return { start: subMonths(now, 11), end: now };
  }, [period]);

  const periodTransactions = useMemo(() => {
    return state.transactions.filter((t) => {
      const d = new Date(t.date);
      return d >= periodRange.start && d <= periodRange.end;
    });
  }, [state.transactions, periodRange]);

  const totalIncome = periodTransactions
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0);
  const totalExpense = periodTransactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0);

  // Расходы по категориям
  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of periodTransactions) {
      if (t.type !== "expense" || !t.categoryId) continue;
      map.set(t.categoryId, (map.get(t.categoryId) || 0) + t.amount);
    }
    return Array.from(map.entries())
      .map(([catId, amount]) => {
        const cat = state.categories.find((c) => c.id === catId);
        return { category: cat, amount, color: cat?.color || "#64748b" };
      })
      .filter((x) => x.category)
      .sort((a, b) => b.amount - a.amount);
  }, [periodTransactions, state.categories]);

  // Доходы по категориям
  const incomeByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of periodTransactions) {
      if (t.type !== "income" || !t.categoryId) continue;
      map.set(t.categoryId, (map.get(t.categoryId) || 0) + t.amount);
    }
    return Array.from(map.entries())
      .map(([catId, amount]) => {
        const cat = state.categories.find((c) => c.id === catId);
        return { category: cat, amount, color: cat?.color || "#10b981" };
      })
      .filter((x) => x.category)
      .sort((a, b) => b.amount - a.amount);
  }, [periodTransactions, state.categories]);

  // Тренд по месяцам
  const trendData = useMemo(() => {
    const monthsCount = period === "month" ? 1 : period === "3months" ? 3 : 12;
    const arr: Array<{ label: string; income: number; expense: number }> = [];
    for (let i = monthsCount - 1; i >= 0; i--) {
      const d = subMonths(new Date(), i);
      const monthTx = state.transactions.filter((t) => isThisMonth(t.date, d));
      const inc = monthTx.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
      const exp = monthTx.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
      arr.push({ label: format(d, "MMM", { locale: ru }), income: inc, expense: exp });
    }
    return arr;
  }, [period, state.transactions]);

  const periodOptions: Array<{ value: Period; label: string }> = [
    { value: "month", label: "Месяц" },
    { value: "3months", label: "Квартал" },
    { value: "year", label: "Год" },
  ];

  // Средний расход в день за период
  const daysInPeriod = Math.max(1, Math.round((periodRange.end.getTime() - periodRange.start.getTime()) / 86400000));
  const avgPerDay = totalExpense / daysInPeriod;

  return (
    <div className="space-y-4 pb-4">
      <div>
        <h2 className="text-lg font-bold">Аналитика</h2>
        <p className="text-xs text-muted-foreground">Структура расходов и тренды</p>
      </div>

      {/* Период */}
      <div className="flex gap-1.5">
        {periodOptions.map((p) => (
          <button
            key={p.value}
            onClick={() => setPeriod(p.value)}
            className={`flex-1 rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
              period === p.value
                ? "border-primary bg-primary/15"
                : "border-border/60 text-muted-foreground"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Сводка */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="border-border/40 p-4">
          <div className="mb-1 flex items-center gap-1.5 text-xs text-emerald-400">
            <TrendingUp size={14} />
            <span>Доходы</span>
          </div>
          <div className="text-xl font-bold text-emerald-400">
            {formatMoney(totalIncome, settings.currency)}
          </div>
        </Card>
        <Card className="border-border/40 p-4">
          <div className="mb-1 flex items-center gap-1.5 text-xs text-rose-400">
            <TrendingDown size={14} />
            <span>Расходы</span>
          </div>
          <div className="text-xl font-bold text-rose-400">
            {formatMoney(totalExpense, settings.currency)}
          </div>
        </Card>
      </div>

      {totalExpense > 0 && (
        <Card className="border-border/40 p-4">
          <div className="text-xs text-muted-foreground">Средний расход в день</div>
          <div className="text-2xl font-bold">{formatMoney(avgPerDay, settings.currency)}</div>
        </Card>
      )}

      {/* Переключатель вида */}
      <div className="flex gap-1.5">
        <button
          onClick={() => setView("categories")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
            view === "categories" ? "border-primary bg-primary/15" : "border-border/60 text-muted-foreground"
          }`}
        >
          <PieIcon size={14} /> По категориям
        </button>
        <button
          onClick={() => setView("trend")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
            view === "trend" ? "border-primary bg-primary/15" : "border-border/60 text-muted-foreground"
          }`}
        >
          <BarChart3 size={14} /> По месяцам
        </button>
      </div>

      {/* Графики */}
      {view === "categories" ? (
        <div className="space-y-4">
          {/* Круговая диаграмма расходов */}
          {expenseByCategory.length > 0 ? (
            <Card className="border-border/40 p-4">
              <h3 className="mb-3 text-sm font-semibold">Структура расходов</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseByCategory}
                      dataKey="amount"
                      nameKey="category.name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                    >
                      {expenseByCategory.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number) => formatMoney(value, settings.currency)}
                      contentStyle={{
                        backgroundColor: "rgba(20, 18, 28, 0.95)",
                        border: "1px solid rgba(255,255,255,0.1)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 text-center text-xs text-muted-foreground">
                Всего: {formatMoney(totalExpense, settings.currency)}
              </div>
            </Card>
          ) : (
            <Card className="border-dashed border-border/60 p-8 text-center">
              <p className="text-sm text-muted-foreground">Нет расходов за период</p>
            </Card>
          )}

          {/* Топ категорий расходов */}
          {expenseByCategory.length > 0 && (
            <Card className="border-border/40 p-4">
              <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
                <Trophy size={14} className="text-amber-400" />
                Топ категорий расходов
              </h3>
              <div className="space-y-2">
                {expenseByCategory.slice(0, 8).map((item, idx) => {
                  const pct = totalExpense > 0 ? (item.amount / totalExpense) * 100 : 0;
                  return (
                    <div key={item.category!.id} className="flex items-center gap-3">
                      <span className="w-4 text-xs font-semibold text-muted-foreground">{idx + 1}</span>
                      <CategoryIcon name={item.category!.icon} color={item.color} size={18} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium truncate">{item.category!.name}</span>
                          <span className="font-semibold ml-2">{formatMoney(item.amount, settings.currency)}</span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <div className="flex-1 h-1 rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, backgroundColor: item.color }}
                            />
                          </div>
                          <span className="text-[10px] text-muted-foreground w-9 text-right">
                            {pct.toFixed(0)}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Доходы по категориям */}
          {incomeByCategory.length > 0 && (
            <Card className="border-border/40 p-4">
              <h3 className="mb-3 text-sm font-semibold">Источники доходов</h3>
              <div className="space-y-2">
                {incomeByCategory.map((item) => (
                  <div key={item.category!.id} className="flex items-center gap-3">
                    <CategoryIcon name={item.category!.icon} color={item.color} size={18} />
                    <span className="flex-1 text-sm font-medium">{item.category!.name}</span>
                    <span className="text-sm font-semibold text-emerald-400">
                      +{formatMoney(item.amount, settings.currency)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      ) : (
        <Card className="border-border/40 p-4">
          <h3 className="mb-3 text-sm font-semibold">Доходы и расходы по месяцам</h3>
          {trendData.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatMoneyShort(v as number, settings.currency)}
                    width={56}
                  />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      formatMoney(value, settings.currency),
                      name === "income" ? "Доходы" : "Расходы",
                    ]}
                    contentStyle={{
                      backgroundColor: "rgba(20, 18, 28, 0.95)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend
                    formatter={(value) => (value === "income" ? "Доходы" : "Расходы")}
                    wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                  />
                  <Bar dataKey="income" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="expense" fill="#ef4444" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">Нет данных</p>
          )}
        </Card>
      )}
    </div>
  );
}
