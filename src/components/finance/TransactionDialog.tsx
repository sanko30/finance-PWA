"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useFinanceStore } from "@/store/finance-store";
import { CategoryIcon } from "./CategoryIcon";
import { todayISO, formatMoney } from "@/lib/finance/format";
import type { Transaction, TransactionType } from "@/lib/finance/types";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Check, X } from "lucide-react";

interface TransactionDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initialType?: TransactionType;
  editing?: Transaction | null;
  onSaved?: () => void;
}

export function TransactionDialog({
  open,
  onOpenChange,
  initialType = "expense",
  editing = null,
  onSaved,
}: TransactionDialogProps) {
  // Контент рендерится только когда диалог открыт — поэтому начальные значения
  // можно вычислять напрямую без useEffect.
  if (!open) {
    return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent /></Dialog>;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[92vh] overflow-y-auto bg-card border-border/50">
        <TransactionForm
          initialType={initialType}
          editing={editing}
          onSaved={() => {
            onOpenChange(false);
            onSaved?.();
          }}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function TransactionForm({
  initialType,
  editing,
  onSaved,
  onCancel,
}: {
  initialType: TransactionType;
  editing: Transaction | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const accounts = useFinanceStore((s) => s.accounts);
  const categories = useFinanceStore((s) => s.categories);
  const addTransaction = useFinanceStore((s) => s.addTransaction);
  const updateTransaction = useFinanceStore((s) => s.updateTransaction);

  const [type, setType] = useState<TransactionType>(editing?.type ?? initialType);
  const [amount, setAmount] = useState(editing ? (editing.amount / 100).toString() : "");
  const [accountId, setAccountId] = useState(editing?.accountId ?? accounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(editing?.toAccountId ?? "");
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? "");
  const [note, setNote] = useState(editing?.note ?? "");
  const [date, setDate] = useState(editing ? editing.date.slice(0, 10) : todayISO());

  const filteredCategories = categories.filter((c) =>
    type === "transfer" ? false : c.kind === type,
  );

  const handleSubmit = () => {
    const amountNum = Math.round(parseFloat(amount.replace(",", ".")) * 100);
    if (!amountNum || amountNum <= 0) {
      toast.error("Введите сумму больше нуля");
      return;
    }
    if (!accountId) {
      toast.error("Выберите счёт");
      return;
    }
    if (type === "transfer") {
      if (!toAccountId) {
        toast.error("Выберите счёт зачисления");
        return;
      }
      if (toAccountId === accountId) {
        toast.error("Счета должны различаться");
        return;
      }
    } else if (!categoryId) {
      toast.error("Выберите категорию");
      return;
    }

    const data = {
      type,
      amount: amountNum,
      accountId,
      toAccountId: type === "transfer" ? toAccountId : undefined,
      categoryId: type === "transfer" ? undefined : categoryId,
      note: note.trim() || undefined,
      date: new Date(date).toISOString(),
    };

    if (editing) {
      updateTransaction(editing.id, data);
      toast.success("Транзакция обновлена");
    } else {
      addTransaction(data);
      toast.success(type === "income" ? "Доход добавлен" : type === "expense" ? "Расход добавлен" : "Перевод выполнен");
    }
    onSaved();
  };

  const handleDelete = () => {
    if (!editing) return;
    useFinanceStore.getState().deleteTransaction(editing.id);
    toast.success("Транзакция удалена");
    onSaved();
  };

  const typeOptions: Array<{ value: TransactionType; label: string; icon: React.ReactNode; color: string }> = [
    { value: "expense", label: "Расход", icon: <ArrowDownLeft size={16} />, color: "#ef4444" },
    { value: "income", label: "Доход", icon: <ArrowUpRight size={16} />, color: "#10b981" },
    { value: "transfer", label: "Перевод", icon: <ArrowLeftRight size={16} />, color: "#a855f7" },
  ];

  return (
    <>
      <DialogHeader>
        <DialogTitle>{editing ? "Редактировать операцию" : "Новая операция"}</DialogTitle>
        <DialogDescription className="sr-only">
          Форма добавления финансовой операции
        </DialogDescription>
      </DialogHeader>

      {/* Тип операции */}
      <div className="grid grid-cols-3 gap-2">
        {typeOptions.map((opt) => (
          <button
            key={opt.value}
            onClick={() => {
              setType(opt.value);
              setCategoryId("");
            }}
            className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-xs font-medium transition-all ${
              type === opt.value
                ? "border-primary bg-primary/10 text-foreground"
                : "border-border/60 text-muted-foreground hover:border-border"
            }`}
            style={type === opt.value ? { borderColor: opt.color, backgroundColor: `${opt.color}1a` } : {}}
          >
            <span style={{ color: opt.color }}>{opt.icon}</span>
            {opt.label}
          </button>
        ))}
      </div>

      {/* Сумма */}
      <div className="space-y-2">
        <Label htmlFor="amount">Сумма</Label>
        <div className="relative">
          <Input
            id="amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className="text-2xl font-bold h-14 pr-12 bg-background/50"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xl text-muted-foreground">₽</span>
        </div>
      </div>

      {/* Счёт списания */}
      <div className="space-y-2">
        <Label>{type === "transfer" ? "Со счёта" : "Счёт"}</Label>
        <ScrollArea className="h-auto">
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {accounts.map((a) => (
              <button
                key={a.id}
                onClick={() => setAccountId(a.id)}
                className={`flex shrink-0 flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left transition-all ${
                  accountId === a.id ? "border-primary bg-primary/10" : "border-border/60"
                }`}
                style={accountId === a.id ? { borderColor: a.color, backgroundColor: `${a.color}1a` } : {}}
              >
                <span className="text-xs text-muted-foreground">{a.name}</span>
                <span className="text-sm font-semibold">{formatMoney(a.balance)}</span>
              </button>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Счёт зачисления (для перевода) */}
      {type === "transfer" && (
        <div className="space-y-2">
          <Label>На счёт</Label>
          <ScrollArea className="h-auto">
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {accounts
                .filter((a) => a.id !== accountId)
                .map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setToAccountId(a.id)}
                    className={`flex shrink-0 flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left transition-all ${
                      toAccountId === a.id ? "border-primary bg-primary/10" : "border-border/60"
                    }`}
                    style={toAccountId === a.id ? { borderColor: a.color, backgroundColor: `${a.color}1a` } : {}}
                  >
                    <span className="text-xs text-muted-foreground">{a.name}</span>
                    <span className="text-sm font-semibold">{formatMoney(a.balance)}</span>
                  </button>
                ))}
            </div>
          </ScrollArea>
        </div>
      )}

      {/* Категория (для дохода/расхода) */}
      {type !== "transfer" && (
        <div className="space-y-2">
          <Label>Категория</Label>
          <div className="grid grid-cols-4 gap-2">
            {filteredCategories.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategoryId(c.id)}
                className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition-all ${
                  categoryId === c.id ? "border-primary bg-primary/10" : "border-border/60"
                }`}
                style={categoryId === c.id ? { borderColor: c.color, backgroundColor: `${c.color}1a` } : {}}
              >
                <CategoryIcon name={c.icon} color={c.color} size={18} />
                <span className="text-[10px] leading-tight line-clamp-2 text-muted-foreground">
                  {c.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Заметка */}
      <div className="space-y-2">
        <Label htmlFor="note">Заметка (необязательно)</Label>
        <Textarea
          id="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Например: продукты на неделю"
          rows={2}
          className="bg-background/50 resize-none"
        />
      </div>

      {/* Дата */}
      <div className="space-y-2">
        <Label htmlFor="date">Дата</Label>
        <Input
          id="date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="bg-background/50"
        />
      </div>

      {/* Кнопки */}
      <div className="flex gap-2 pt-2">
        {editing && (
          <Button variant="destructive" size="icon" onClick={handleDelete}>
            <X size={18} />
          </Button>
        )}
        <Button onClick={handleSubmit} className="flex-1 h-12 text-base" size="lg">
          <Check size={18} className="mr-2" />
          {editing ? "Сохранить" : "Добавить"}
        </Button>
        <Button variant="outline" size="icon" onClick={onCancel}>
          <X size={18} />
        </Button>
      </div>
    </>
  );
}
