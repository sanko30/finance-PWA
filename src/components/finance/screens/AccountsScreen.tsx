"use client";

import { useState } from "react";
import { useFinanceStore } from "@/store/finance-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatMoney, todayISO } from "@/lib/finance/format";
import { AccountIcons } from "../AccountIcons";
import { toast } from "sonner";
import { Plus, Banknote, CreditCard, PiggyBank, Landmark, Trash2, ArrowLeftRight, Pencil } from "lucide-react";
import type { Account } from "@/lib/finance/types";

const ACCOUNT_TYPES = [
  { value: "cash", label: "Наличные", icon: Banknote, color: "#10b981" },
  { value: "card", label: "Карта", icon: CreditCard, color: "#8b5cf6" },
  { value: "savings", label: "Накопления", icon: PiggyBank, color: "#f59e0b" },
  { value: "credit", label: "Кредит", icon: Landmark, color: "#ef4444" },
] as const;

const COLOR_OPTIONS = ["#10b981", "#8b5cf6", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899", "#a855f7", "#64748b"];

export function AccountsScreen() {
  const accounts = useFinanceStore((s) => s.accounts);
  const transactions = useFinanceStore((s) => s.transactions);
  const settings = useFinanceStore((s) => s.settings);
  const addAccount = useFinanceStore((s) => s.addAccount);
  const updateAccount = useFinanceStore((s) => s.updateAccount);
  const deleteAccount = useFinanceStore((s) => s.deleteAccount);
  const addTransaction = useFinanceStore((s) => s.addTransaction);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<Account["type"]>("cash");
  const [balance, setBalance] = useState("");
  const [color, setColor] = useState("#10b981");

  // Перевод
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [transferAmount, setTransferAmount] = useState("");

  const openCreate = () => {
    setEditing(null);
    setName("");
    setType("cash");
    setBalance("");
    setColor("#10b981");
    setDialogOpen(true);
  };

  const openEdit = (acc: Account) => {
    setEditing(acc);
    setName(acc.name);
    setType(acc.type);
    setBalance((acc.balance / 100).toString());
    setColor(acc.color);
    setDialogOpen(true);
  };

  const handleSave = () => {
    if (!name.trim()) {
      toast.error("Введите название счёта");
      return;
    }
    const balanceNum = Math.round(parseFloat(balance.replace(",", ".")) * 100) || 0;
    if (editing) {
      // Сохраняем разницу в балансе как корректировку
      const diff = balanceNum - editing.balance;
      updateAccount(editing.id, { name: name.trim(), type, color });
      if (diff !== 0) {
        // Создаём корректирующую транзакцию
        addTransaction({
          type: diff > 0 ? "income" : "expense",
          amount: Math.abs(diff),
          accountId: editing.id,
          note: "Корректировка баланса",
          date: new Date().toISOString(),
        });
      }
      toast.success("Счёт обновлён");
    } else {
      addAccount({ name: name.trim(), type, color, balance: balanceNum });
      toast.success("Счёт создан");
    }
    setDialogOpen(false);
  };

  const handleDelete = (acc: Account) => {
    if (transactions.some((t) => t.accountId === acc.id || t.toAccountId === acc.id)) {
      toast.error("Невозможно удалить счёт с операциями. Сначала удалите операции.");
      return;
    }
    deleteAccount(acc.id);
    toast.success("Счёт удалён");
    setDialogOpen(false);
  };

  const handleTransfer = () => {
    const amountNum = Math.round(parseFloat(transferAmount.replace(",", ".")) * 100);
    if (!amountNum || amountNum <= 0) {
      toast.error("Введите сумму");
      return;
    }
    if (!fromId || !toId) {
      toast.error("Выберите счета");
      return;
    }
    if (fromId === toId) {
      toast.error("Выберите разные счета");
      return;
    }
    addTransaction({
      type: "transfer",
      amount: amountNum,
      accountId: fromId,
      toAccountId: toId,
      note: "Перевод между счетами",
      date: new Date().toISOString(),
    });
    toast.success("Перевод выполнен");
    setTransferOpen(false);
    setTransferAmount("");
  };

  const openTransfer = () => {
    if (accounts.length < 2) {
      toast.error("Нужно минимум два счёта");
      return;
    }
    setFromId(accounts[0].id);
    setToId(accounts[1].id);
    setTransferAmount("");
    setTransferOpen(true);
  };

  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);

  return (
    <div className="space-y-4 pb-4">
      {/* Заголовок */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">Счета и кошельки</h2>
          <p className="text-xs text-muted-foreground">
            Всего: {formatMoney(totalBalance, settings.currency)}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={openTransfer}>
          <ArrowLeftRight size={16} className="mr-1.5" />
          Перевод
        </Button>
      </div>

      {/* Список счетов */}
      <div className="space-y-3">
        {accounts.map((acc) => {
          const typeInfo = ACCOUNT_TYPES.find((t) => t.value === acc.type)!;
          const Icon = typeInfo.icon;
          const monthTx = transactions.filter((t) => {
            const tDate = new Date(t.date);
            const now = new Date();
            return (
              tDate.getMonth() === now.getMonth() &&
              tDate.getFullYear() === now.getFullYear() &&
              (t.accountId === acc.id || t.toAccountId === acc.id)
            );
          });
          const monthIncome = monthTx
            .filter((t) => t.type === "income" && t.accountId === acc.id)
            .reduce((s, t) => s + t.amount, 0);
          const monthExpense = monthTx
            .filter((t) => t.type === "expense" && t.accountId === acc.id)
            .reduce((s, t) => s + t.amount, 0);

          return (
            <Card key={acc.id} className="border-border/40 p-4">
              <button
                onClick={() => openEdit(acc)}
                className="flex w-full items-center gap-3 text-left"
              >
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-2xl shrink-0"
                  style={{ backgroundColor: `${acc.color}22` }}
                >
                  <Icon size={22} style={{ color: acc.color }} />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold truncate">{acc.name}</span>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wide">
                      {typeInfo.label}
                    </span>
                  </div>
                  <div className="text-xl font-bold mt-0.5">
                    {formatMoney(acc.balance, settings.currency)}
                  </div>
                </div>
                <Pencil size={14} className="text-muted-foreground shrink-0" />
              </button>

              {(monthIncome > 0 || monthExpense > 0) && (
                <div className="mt-3 flex items-center justify-between border-t border-border/40 pt-3 text-xs">
                  <div>
                    <span className="text-muted-foreground">В этом месяце:</span>
                  </div>
                  <div className="flex items-center gap-3">
                    {monthIncome > 0 && (
                      <span className="text-emerald-400">+{formatMoney(monthIncome, settings.currency)}</span>
                    )}
                    {monthExpense > 0 && (
                      <span className="text-rose-400">−{formatMoney(monthExpense, settings.currency)}</span>
                    )}
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {accounts.length === 0 && (
        <Card className="border-dashed border-border/60 p-8 text-center">
          <p className="text-sm text-muted-foreground">
            Счетов пока нет. Добавьте первый, чтобы начать учёт.
          </p>
        </Card>
      )}

      {/* Кнопка добавления */}
      <Button onClick={openCreate} variant="outline" className="w-full border-dashed">
        <Plus size={18} className="mr-2" />
        Добавить счёт
      </Button>

      {/* Диалог создания/редактирования */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Редактировать счёт" : "Новый счёт"}</DialogTitle>
            <DialogDescription className="sr-only">Форма счёта</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Тип счёта</Label>
              <div className="grid grid-cols-4 gap-2">
                {ACCOUNT_TYPES.map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.value}
                      onClick={() => {
                        setType(t.value);
                        setColor(t.color);
                      }}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 transition-all ${
                        type === t.value ? "border-primary bg-primary/10" : "border-border/60"
                      }`}
                      style={type === t.value ? { borderColor: t.color, backgroundColor: `${t.color}1a` } : {}}
                    >
                      <Icon size={18} style={{ color: t.color }} />
                      <span className="text-[10px] text-muted-foreground">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="acc-name">Название</Label>
              <Input
                id="acc-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Например: Карта Тинькофф"
                className="bg-background/50"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="acc-balance">{editing ? "Текущий баланс" : "Начальный баланс"}</Label>
              <div className="relative">
                <Input
                  id="acc-balance"
                  inputMode="decimal"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  placeholder="0"
                  className="pr-10 bg-background/50"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">₽</span>
              </div>
              {editing && (
                <p className="text-xs text-muted-foreground">
                  Изменение баланса создаст корректирующую операцию
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Цвет</Label>
              <div className="flex gap-2 flex-wrap">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={`h-8 w-8 rounded-full border-2 transition-all ${
                      color === c ? "border-foreground scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="flex gap-2">
            {editing && (
              <Button variant="destructive" size="icon" onClick={() => handleDelete(editing)}>
                <Trash2 size={18} />
              </Button>
            )}
            <Button onClick={handleSave} className="flex-1">
              {editing ? "Сохранить" : "Создать счёт"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Диалог перевода */}
      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Перевод между счетами</DialogTitle>
            <DialogDescription className="sr-only">Форма перевода</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Со счёта</Label>
              <Select value={fromId} onValueChange={setFromId}>
                <SelectTrigger className="bg-background/50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name} ({formatMoney(a.balance, settings.currency)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>На счёт</Label>
              <Select value={toId} onValueChange={setToId}>
                <SelectTrigger className="bg-background/50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accounts
                    .filter((a) => a.id !== fromId)
                    .map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name} ({formatMoney(a.balance, settings.currency)})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Сумма</Label>
              <div className="relative">
                <Input
                  inputMode="decimal"
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  placeholder="0"
                  className="text-2xl font-bold h-14 pr-12 bg-background/50"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xl text-muted-foreground">₽</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleTransfer} className="w-full">Перевести</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
