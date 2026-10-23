"use client";

import { useMemo, useState } from "react";
import { useFinanceStore } from "@/store/finance-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CategoryIcon } from "../CategoryIcon";
import { formatMoney, formatDate, todayISO } from "@/lib/finance/format";
import { toast } from "sonner";
import { Plus, Trash2, Repeat, Calendar, Pencil, Zap, Play } from "lucide-react";
import type { RecurringPeriod, RecurringPayment, TransactionType } from "@/lib/finance/types";

const PERIOD_LABELS: Record<RecurringPeriod, string> = {
  daily: "Ежедневно",
  weekly: "Еженедельно",
  monthly: "Ежемесячно",
  yearly: "Ежегодно",
};

export function RecurringScreen() {
  const recurring = useFinanceStore((s) => s.recurring);
  const accounts = useFinanceStore((s) => s.accounts);
  const categories = useFinanceStore((s) => s.categories);
  const settings = useFinanceStore((s) => s.settings);
  const addRecurring = useFinanceStore((s) => s.addRecurring);
  const updateRecurring = useFinanceStore((s) => s.updateRecurring);
  const deleteRecurring = useFinanceStore((s) => s.deleteRecurring);
  const processDueRecurring = useFinanceStore((s) => s.processDueRecurring);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringPayment | null>(null);
  const [type, setType] = useState<TransactionType>("expense");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [note, setNote] = useState("");
  const [period, setPeriod] = useState<RecurringPeriod>("monthly");
  const [nextDate, setNextDate] = useState(todayISO());

  const sorted = useMemo(
    () => [...recurring].sort((a, b) => (a.nextDate < b.nextDate ? -1 : 1)),
    [recurring],
  );

  const openCreate = () => {
    setEditing(null);
    setType("expense");
    setAmount("");
    setAccountId(accounts[0]?.id || "");
    setCategoryId("");
    setNote("");
    setPeriod("monthly");
    setNextDate(todayISO());
    setDialogOpen(true);
  };

  const openEdit = (r: RecurringPayment) => {
    setEditing(r);
    setType(r.type);
    setAmount((r.amount / 100).toString());
    setAccountId(r.accountId);
    setCategoryId(r.categoryId || "");
    setNote(r.note || "");
    setPeriod(r.period);
    setNextDate(r.nextDate.slice(0, 10));
    setDialogOpen(true);
  };

  const handleSave = () => {
    const amountNum = Math.round(parseFloat(amount.replace(",", ".")) * 100);
    if (!amountNum || amountNum <= 0) {
      toast.error("Введите сумму");
      return;
    }
    if (!accountId) {
      toast.error("Выберите счёт");
      return;
    }
    if (type !== "transfer" && !categoryId) {
      toast.error("Выберите категорию");
      return;
    }
    const data = {
      type,
      amount: amountNum,
      accountId,
      categoryId: type === "transfer" ? undefined : categoryId,
      note: note.trim() || undefined,
      period,
      nextDate: new Date(nextDate).toISOString(),
      active: editing?.active ?? true,
    };
    if (editing) {
      updateRecurring(editing.id, data);
      toast.success("Регулярный платёж обновлён");
    } else {
      addRecurring(data);
      toast.success("Регулярный платёж добавлен");
    }
    setDialogOpen(false);
  };

  const handleDelete = (id: string) => {
    deleteRecurring(id);
    toast.success("Удалено");
  };

  const handleProcessNow = () => {
    const ids = processDueRecurring();
    if (ids.length === 0) {
      toast.info("Нет платежей для обработки");
    } else {
      toast.success(`Создано операций: ${ids.length}`);
    }
  };

  const filteredCategories = categories.filter((c) => c.kind === type);

  return (
    <div className="space-y-4 pb-4">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-lg font-bold">Регулярные платежи</h2>
          <p className="text-xs text-muted-foreground">
            Подписки, аренда, зарплата — автоматические операции
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleProcessNow}>
          <Play size={14} className="mr-1.5" />
          Обработать
        </Button>
      </div>

      {/* Инфо */}
      <Card className="border-border/40 bg-violet-500/5 p-3">
        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <Zap size={14} className="mt-0.5 shrink-0 text-violet-400" />
          <p>
            Регулярные платежи автоматически создают операцию в указанную дату.
            Нажмите «Обработать», чтобы создать просроченные операции.
          </p>
        </div>
      </Card>

      {/* Список */}
      <div className="space-y-2">
        {sorted.map((r) => {
          const cat = categories.find((c) => c.id === r.categoryId);
          const account = accounts.find((a) => a.id === r.accountId);
          const isOverdue = r.nextDate.slice(0, 10) < todayISO();
          return (
            <Card key={r.id} className="border-border/40 p-4">
              <div className="flex items-start gap-3">
                {cat ? (
                  <CategoryIcon name={cat.icon} color={cat.color} size={18} />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-500/15">
                    <Repeat size={16} className="text-violet-400" />
                  </span>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{r.note || cat?.name || "Платёж"}</div>
                      <div className="text-xs text-muted-foreground">
                        {PERIOD_LABELS[r.period]} · {account?.name || "—"}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`font-semibold ${r.type === "income" ? "text-emerald-400" : r.type === "expense" ? "text-rose-400" : "text-violet-400"}`}>
                        {r.type === "income" ? "+" : r.type === "expense" ? "−" : ""}
                        {formatMoney(r.amount, settings.currency)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[10px]">
                      <Calendar size={11} className={isOverdue ? "text-rose-400" : "text-muted-foreground"} />
                      <span className={isOverdue ? "text-rose-400 font-medium" : "text-muted-foreground"}>
                        {isOverdue ? "Просрочен: " : "Следующее: "}
                        {formatDate(r.nextDate, "d MMM yyyy")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={r.active}
                        onCheckedChange={(v) => updateRecurring(r.id, { active: v })}
                      />
                      <button
                        onClick={() => openEdit(r)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => handleDelete(r.id)}
                        className="text-muted-foreground hover:text-rose-400"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {recurring.length === 0 && (
        <Card className="border-dashed border-border/60 p-8 text-center">
          <Repeat size={28} className="mx-auto mb-2 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Нет регулярных платежей. Добавьте подписки, аренду или зарплату.
          </p>
        </Card>
      )}

      <Button onClick={openCreate} variant="outline" className="w-full border-dashed">
        <Plus size={18} className="mr-2" />
        Добавить регулярный платёж
      </Button>

      {/* Диалог */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Редактировать платёж" : "Новый регулярный платёж"}</DialogTitle>
            <DialogDescription className="sr-only">Форма регулярного платежа</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Тип */}
            <div className="grid grid-cols-3 gap-2">
              {(["expense", "income", "transfer"] as TransactionType[]).map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    setType(t);
                    setCategoryId("");
                  }}
                  className={`rounded-xl border py-2 text-xs font-medium transition-all ${
                    type === t ? "border-primary bg-primary/10" : "border-border/60"
                  }`}
                >
                  {t === "expense" ? "Расход" : t === "income" ? "Доход" : "Перевод"}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <Label>Сумма</Label>
              <div className="relative">
                <Input
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  className="text-2xl font-bold h-14 pr-12 bg-background/50"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xl text-muted-foreground">₽</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Счёт</Label>
              <Select value={accountId} onValueChange={setAccountId}>
                <SelectTrigger className="bg-background/50">
                  <SelectValue placeholder="Выберите счёт" />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {type !== "transfer" && (
              <div className="space-y-2">
                <Label>Категория</Label>
                <div className="grid grid-cols-4 gap-2">
                  {filteredCategories.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setCategoryId(c.id)}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition-all ${
                        categoryId === c.id ? "border-primary bg-primary/10" : "border-border/60"
                      }`}
                      style={categoryId === c.id ? { borderColor: c.color, backgroundColor: `${c.color}1a` } : {}}
                    >
                      <CategoryIcon name={c.icon} color={c.color} size={16} />
                      <span className="text-[10px] text-center leading-tight line-clamp-2">{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Период</Label>
                <Select value={period} onValueChange={(v) => setPeriod(v as RecurringPeriod)}>
                  <SelectTrigger className="bg-background/50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Ежедневно</SelectItem>
                    <SelectItem value="weekly">Еженедельно</SelectItem>
                    <SelectItem value="monthly">Ежемесячно</SelectItem>
                    <SelectItem value="yearly">Ежегодно</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Дата следующего</Label>
                <Input
                  type="date"
                  value={nextDate}
                  onChange={(e) => setNextDate(e.target.value)}
                  className="bg-background/50"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Заметка</Label>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Что за платёж"
                rows={2}
                className="bg-background/50 resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleSave} className="w-full">
              {editing ? "Сохранить" : "Добавить"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
