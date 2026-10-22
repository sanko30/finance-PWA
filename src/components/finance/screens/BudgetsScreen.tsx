"use client";

import { useMemo, useState } from "react";
import { useFinanceStore, categoryExpenseForMonth } from "@/store/finance-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CategoryIcon } from "../CategoryIcon";
import { formatMoney, formatMoneyShort } from "@/lib/finance/format";
import { toast } from "sonner";
import { Plus, Trash2, AlertTriangle, Check, TrendingUp } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

export function BudgetsScreen() {
  const state = useFinanceStore();
  const settings = state.settings;
  const setBudget = useFinanceStore((s) => s.setBudget);
  const removeBudget = useFinanceStore((s) => s.removeBudget);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [limitInput, setLimitInput] = useState("");

  // Только расходные категории могут иметь бюджеты
  const expenseCategories = state.categories.filter((c) => c.kind === "expense");

  // Состояние бюджетов по категориям
  const budgetData = useMemo(() => {
    return expenseCategories
      .map((cat) => {
        const budget = state.budgets.find((b) => b.categoryId === cat.id);
        const spent = categoryExpenseForMonth(state, cat.id);
        const limit = budget?.limit ?? 0;
        const pct = limit > 0 ? (spent / limit) * 100 : 0;
        return { category: cat, budget, spent, limit, pct };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [state, expenseCategories]);

  const withBudget = budgetData.filter((b) => b.budget);
  const withoutBudget = budgetData.filter((b) => !b.budget);

  // Общие итоги
  const totalLimit = withBudget.reduce((s, b) => s + b.limit, 0);
  const totalSpent = withBudget.reduce((s, b) => s + b.spent, 0);
  const totalPct = totalLimit > 0 ? (totalSpent / totalLimit) * 100 : 0;

  const openCreate = (categoryId?: string) => {
    setSelectedCategoryId(categoryId || "");
    setLimitInput("");
    setDialogOpen(true);
  };

  const openEdit = (categoryId: string, currentLimit: number) => {
    setSelectedCategoryId(categoryId);
    setLimitInput((currentLimit / 100).toString());
    setDialogOpen(true);
  };

  const handleSave = () => {
    const limit = Math.round(parseFloat(limitInput.replace(",", ".")) * 100);
    if (!limit || limit <= 0) {
      toast.error("Введите лимит больше нуля");
      return;
    }
    if (!selectedCategoryId) {
      toast.error("Выберите категорию");
      return;
    }
    setBudget(selectedCategoryId, limit);
    toast.success("Бюджет сохранён");
    setDialogOpen(false);
  };

  const handleRemove = (id: string, name: string) => {
    removeBudget(id);
    toast.success(`Бюджет «${name}» удалён`);
  };

  return (
    <div className="space-y-4 pb-4">
      <div>
        <h2 className="text-lg font-bold">Бюджеты на {format(new Date(), "MMMM", { locale: ru })}</h2>
        <p className="text-xs text-muted-foreground">
          Установите месячные лимиты по категориям расходов
        </p>
      </div>

      {/* Общий прогресс */}
      {withBudget.length > 0 && (
        <Card className="border-border/40 p-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Общий бюджет</span>
            <span className={totalPct >= 100 ? "font-bold text-rose-400" : "font-bold"}>
              {formatMoneyShort(totalSpent)} / {formatMoneyShort(totalLimit)}
            </span>
          </div>
          <Progress
            value={Math.min(100, totalPct)}
            className="h-2.5"
            style={
              totalPct >= 100
                ? { background: "rgba(244, 63, 94, 0.15)" }
                : totalPct >= 80
                  ? { background: "rgba(245, 158, 11, 0.15)" }
                  : {}
            }
          />
          <div className="mt-2 text-xs text-muted-foreground">
            {totalPct >= 100
              ? `Превышение на ${formatMoney(totalSpent - totalLimit, settings.currency)}`
              : `Осталось ${formatMoney(totalLimit - totalSpent, settings.currency)}`}
          </div>
        </Card>
      )}

      {/* Бюджеты */}
      {withBudget.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground px-1">
            Активные бюджеты
          </h3>
          {withBudget.map(({ category, budget, spent, limit, pct }) => {
            const isOver = pct >= 100;
            const isWarn = pct >= 80 && pct < 100;
            const isOk = pct < 80;
            return (
              <Card key={category.id} className="border-border/40 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <CategoryIcon name={category.icon} color={category.color} size={18} />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{category.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {formatMoney(spent, settings.currency)} из {formatMoney(limit, settings.currency)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isOver && <AlertTriangle size={14} className="text-rose-400" />}
                    {isOk && <Check size={14} className="text-emerald-400" />}
                    <button
                      onClick={() => budget && openEdit(category.id, limit)}
                      className="text-xs text-primary hover:underline"
                    >
                      Изменить
                    </button>
                  </div>
                </div>
                <div className="mt-3">
                  <Progress
                    value={Math.min(100, pct)}
                    className="h-2"
                    style={
                      isOver
                        ? { background: "rgba(244, 63, 94, 0.15)" }
                        : isWarn
                          ? { background: "rgba(245, 158, 11, 0.15)" }
                          : {}
                    }
                  />
                  <div className="mt-1.5 flex items-center justify-between text-[10px]">
                    <span className={isOver ? "text-rose-400 font-semibold" : isWarn ? "text-amber-400" : "text-muted-foreground"}>
                      {pct.toFixed(0)}% использовано
                    </span>
                    <span className="text-muted-foreground">
                      {isOver
                        ? `Превышение: ${formatMoney(spent - limit, settings.currency)}`
                        : `Осталось: ${formatMoney(limit - spent, settings.currency)}`}
                    </span>
                  </div>
                </div>
                {budget && (
                  <button
                    onClick={() => handleRemove(budget.id, category.name)}
                    className="mt-2 flex items-center gap-1 text-[10px] text-muted-foreground hover:text-rose-400"
                  >
                    <Trash2 size={10} /> Удалить бюджет
                  </button>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Без бюджетов */}
      {withoutBudget.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground px-1">
            Категории без бюджета
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {withoutBudget.map(({ category, spent }) => (
              <button
                key={category.id}
                onClick={() => openCreate(category.id)}
                className="flex items-center gap-2 rounded-xl border border-dashed border-border/60 p-3 text-left transition-all hover:border-primary/60"
              >
                <CategoryIcon name={category.icon} color={category.color} size={16} />
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">{category.name}</div>
                  {spent > 0 && (
                    <div className="text-[10px] text-muted-foreground">
                      Потрачено: {formatMoneyShort(spent, settings.currency)}
                    </div>
                  )}
                </div>
                <Plus size={14} className="ml-auto text-muted-foreground shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Диалог установки лимита */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Установить бюджет</DialogTitle>
            <DialogDescription className="sr-only">Форма бюджета</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Категория</Label>
              <div className="grid grid-cols-4 gap-2">
                {expenseCategories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCategoryId(c.id)}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition-all ${
                      selectedCategoryId === c.id ? "border-primary bg-primary/10" : "border-border/60"
                    }`}
                    style={selectedCategoryId === c.id ? { borderColor: c.color, backgroundColor: `${c.color}1a` } : {}}
                  >
                    <CategoryIcon name={c.icon} color={c.color} size={16} />
                    <span className="text-[10px] text-center leading-tight line-clamp-2">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Месячный лимит</Label>
              <div className="relative">
                <Input
                  inputMode="decimal"
                  value={limitInput}
                  onChange={(e) => setLimitInput(e.target.value)}
                  placeholder="0"
                  className="text-2xl font-bold h-14 pr-12 bg-background/50"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xl text-muted-foreground">₽</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleSave} className="w-full">Сохранить</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
