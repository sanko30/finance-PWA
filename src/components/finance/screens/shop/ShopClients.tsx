"use client";

// Клиенты магазина: долги, предоплаты, погашение и внесение предоплаты.

import { useState } from "react";
import { useShopStore } from "@/store/shop-store";
import type { ShopMethod } from "@/store/shop-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { formatMoney } from "@/lib/finance/format";
import { Users, HandCoins, PiggyBank, UserPlus, Trash2 } from "lucide-react";

export function ShopClients() {
  const clients = useShopStore((s) => s.clients);
  const addClient = useShopStore((s) => s.addClient);
  const deleteClient = useShopStore((s) => s.deleteClient);
  const addPrepay = useShopStore((s) => s.addPrepay);
  const payDebt = useShopStore((s) => s.payDebt);

  const [name, setName] = useState("");
  const [preClient, setPreClient] = useState("");
  const [preAmount, setPreAmount] = useState("");
  const [preMethod, setPreMethod] = useState<ShopMethod>("cash");
  const [debtClient, setDebtClient] = useState("");
  const [debtAmount, setDebtAmount] = useState("");
  const [debtMethod, setDebtMethod] = useState<ShopMethod>("cash");

  const totalDebt = clients.reduce((s, c) => s + c.debt, 0);
  const totalPrepay = clients.reduce((s, c) => s + c.prepay, 0);

  const handleAdd = () => {
    const res = addClient(name);
    if (!res.ok) {
      toast.error(res.error ?? "Ошибка");
      return;
    }
    toast.success("Клиент добавлен");
    setName("");
  };

  const handleDelete = (id: string, cname: string) => {
    if (!confirm(`Удалить клиента «${cname}»?`)) return;
    const res = deleteClient(id);
    if (!res.ok) toast.error(res.error ?? "Ошибка");
  };

  const handlePrepay = () => {
    const res = addPrepay(preClient, Number(preAmount.replace(",", ".")) * 100 || 0, preMethod);
    if (!res.ok) {
      toast.error(res.error ?? "Ошибка");
      return;
    }
    toast.success("Предоплата внесена и проведена в финансы");
    setPreAmount("");
  };

  const handlePayDebt = () => {
    const res = payDebt(debtClient, Number(debtAmount.replace(",", ".")) * 100 || 0, debtMethod);
    if (!res.ok) {
      toast.error(res.error ?? "Ошибка");
      return;
    }
    toast.success(`Долг погашен на ${formatMoney(res.amount ?? 0)}`);
    setDebtAmount("");
  };

  return (
    <div className="space-y-3">
      <Card className="border-border/40 p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Users size={16} className="text-violet-400" /> Клиенты{" "}
          <span className="text-xs font-normal text-muted-foreground">
            ({clients.length}, долгов {formatMoney(totalDebt)}, предоплат {formatMoney(totalPrepay)})
          </span>
        </div>
        <div className="flex gap-2">
          <Input
            placeholder="Имя / телефон нового клиента"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button onClick={handleAdd} className="shrink-0" size="icon" aria-label="Добавить клиента">
            <UserPlus size={16} />
          </Button>
        </div>
        {clients.length === 0 && <p className="text-xs text-muted-foreground">Клиентов пока нет</p>}
        {clients.map((c) => (
          <div key={c.id} className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-muted/30">
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
            {c.debt > 0 && (
              <span className="shrink-0 rounded-full bg-rose-500/15 px-2 py-0.5 text-xs text-rose-400">
                долг {formatMoney(c.debt)}
              </span>
            )}
            {c.prepay > 0 && (
              <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-400">
                предопл. {formatMoney(c.prepay)}
              </span>
            )}
            <button onClick={() => handleDelete(c.id, c.name)} className="text-rose-400 hover:text-rose-300" aria-label="Удалить клиента">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </Card>

      <Card className="border-border/40 p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <HandCoins size={16} className="text-amber-400" /> Внести предоплату
        </div>
        <Select value={preClient} onValueChange={setPreClient}>
          <SelectTrigger>
            <SelectValue placeholder="Выберите клиента" />
          </SelectTrigger>
          <SelectContent>
            {clients.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="Сумма, ₽" inputMode="decimal" value={preAmount} onChange={(e) => setPreAmount(e.target.value)} />
          <Select value={preMethod} onValueChange={(v) => setPreMethod(v as ShopMethod)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cash">Наличные</SelectItem>
              <SelectItem value="transfer">Перевод</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p className="text-xs text-muted-foreground">Деньги зачислятся на счёт как доход «Магазин»</p>
        <Button className="w-full" onClick={handlePrepay} disabled={!clients.length}>
          <PiggyBank size={14} className="mr-1" /> Внести
        </Button>
      </Card>

      <Card className="border-border/40 p-4 space-y-2">
        <div className="text-sm font-semibold">Погасить долг</div>
        <Select value={debtClient} onValueChange={setDebtClient}>
          <SelectTrigger>
            <SelectValue placeholder="Выберите клиента" />
          </SelectTrigger>
          <SelectContent>
            {clients.filter((c) => c.debt > 0).map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name} — долг {formatMoney(c.debt)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="Сумма, ₽" inputMode="decimal" value={debtAmount} onChange={(e) => setDebtAmount(e.target.value)} />
          <Select value={debtMethod} onValueChange={(v) => setDebtMethod(v as ShopMethod)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cash">Наличные</SelectItem>
              <SelectItem value="transfer">Перевод</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p className="text-xs text-muted-foreground">
          Если сумма больше долга, спишется только долг. Деньги зачислятся как доход «Магазин»
        </p>
        <Button className="w-full" onClick={handlePayDebt} disabled={!clients.some((c) => c.debt > 0)}>
          Погасить
        </Button>
      </Card>
    </div>
  );
}
