"use client";

import { useMemo } from "react";
import { useFinanceStore } from "@/store/finance-store";
import { CategoryIcon } from "./CategoryIcon";
import { formatMoney, formatDate } from "@/lib/finance/format";
import type { Transaction } from "@/lib/finance/types";
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight } from "lucide-react";

interface TransactionListProps {
  transactions: Transaction[];
  onSelect?: (tx: Transaction) => void;
  emptyHint?: string;
}

export function TransactionList({ transactions, onSelect, emptyHint }: TransactionListProps) {
  const accounts = useFinanceStore((s) => s.accounts);
  const categories = useFinanceStore((s) => s.categories);

  // Группируем по дате
  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of transactions) {
      const dayKey = t.date.slice(0, 10);
      if (!map.has(dayKey)) map.set(dayKey, []);
      map.get(dayKey)!.push(t);
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [transactions]);

  if (transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="mb-3 rounded-full bg-muted/50 p-4">
          <ArrowLeftRight className="text-muted-foreground" size={28} />
        </div>
        <p className="text-sm text-muted-foreground">
          {emptyHint || "Пока нет операций. Нажмите + чтобы добавить."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {grouped.map(([dayKey, items]) => {
        const dayTotal = items.reduce((sum, t) => {
          if (t.type === "expense") return sum - t.amount;
          if (t.type === "income") return sum + t.amount;
          return sum;
        }, 0);
        return (
          <div key={dayKey}>
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {formatDate(dayKey, "d MMMM, EEEEEE")}
              </span>
              {dayTotal !== 0 && (
                <span
                  className={`text-xs font-semibold ${dayTotal > 0 ? "text-emerald-400" : "text-rose-400"}`}
                >
                  {formatMoney(dayTotal)}
                </span>
              )}
            </div>
            <div className="space-y-1">
              {items.map((t) => {
                const account = accounts.find((a) => a.id === t.accountId);
                const toAccount = t.toAccountId ? accounts.find((a) => a.id === t.toAccountId) : null;
                const cat = t.categoryId ? categories.find((c) => c.id === t.categoryId) : null;

                const isIncome = t.type === "income";
                const isExpense = t.type === "expense";
                const isTransfer = t.type === "transfer";

                return (
                  <button
                    key={t.id}
                    onClick={() => onSelect?.(t)}
                    className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-muted/40"
                  >
                    {isTransfer ? (
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-500/15 shrink-0">
                        <ArrowLeftRight size={16} className="text-violet-400" />
                      </span>
                    ) : cat ? (
                      <CategoryIcon name={cat.icon} color={cat.color} size={18} />
                    ) : (
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-muted shrink-0">
                        {isIncome ? <ArrowUpRight size={16} className="text-emerald-400" /> : <ArrowDownLeft size={16} className="text-rose-400" />}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium">
                          {isTransfer
                            ? `${account?.name || "—"} → ${toAccount?.name || "—"}`
                            : cat?.name || (isIncome ? "Доход" : "Расход")}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="truncate">
                          {t.note || account?.name || ""}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-sm font-semibold ${
                          isIncome ? "text-emerald-400" : isExpense ? "text-foreground" : "text-violet-400"
                        }`}
                      >
                        {isIncome ? "+" : isExpense ? "−" : ""}
                        {formatMoney(t.amount)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
