"use client";

// Склад: добавление/редактирование товаров, приход с закупкой (проводится как расход).

import { useMemo, useState } from "react";
import { useShopStore } from "@/store/shop-store";
import type { ShopMethod } from "@/store/shop-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { formatMoney } from "@/lib/finance/format";
import { Package, PackagePlus, Pencil, Trash2, X } from "lucide-react";

const emptyForm = { name: "", buy: "", sell: "", stock: "", cat: "", barcode: "", unit: "шт.", supplier: "" };

export function ShopProducts() {
  const products = useShopStore((s) => s.products);
  const addProduct = useShopStore((s) => s.addProduct);
  const updateProduct = useShopStore((s) => s.updateProduct);
  const deleteProduct = useShopStore((s) => s.deleteProduct);
  const restock = useShopStore((s) => s.restock);

  const [form, setForm] = useState({ ...emptyForm });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [restockId, setRestockId] = useState("");
  const [restockQty, setRestockQty] = useState("1");
  const [restockCost, setRestockCost] = useState("");
  const [restockMethod, setRestockMethod] = useState<ShopMethod>("cash");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q),
    );
  }, [products, search]);

  const set = (k: keyof typeof emptyForm, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const startEdit = (id: string) => {
    const p = products.find((x) => x.id === id);
    if (!p) return;
    setEditingId(id);
    setForm({
      name: p.name,
      buy: String(p.buy / 100),
      sell: String(p.sell / 100),
      stock: String(p.stock),
      cat: p.cat,
      barcode: p.barcode,
      unit: p.unit || "шт.",
      supplier: p.supplier,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
  };

  const handleSave = () => {
    const name = form.name.trim();
    const sell = Math.round(Number(form.sell.replace(",", ".")) * 100) || 0;
    if (!name || !sell) {
      toast.error("Нужны название и цена продажи");
      return;
    }
    const data = {
      name,
      buy: Math.round(Number(form.buy.replace(",", ".")) * 100) || 0,
      sell,
      stock: Number(form.stock) || 0,
      cat: form.cat.trim(),
      barcode: form.barcode.trim(),
      unit: form.unit.trim() || "шт.",
      supplier: form.supplier.trim(),
    };
    if (editingId) {
      updateProduct(editingId, data);
      toast.success("Товар обновлён");
    } else {
      addProduct(data);
      toast.success("Товар добавлен");
    }
    resetForm();
  };

  const handleDelete = (id: string, name: string) => {
    if (!confirm(`Удалить товар «${name}»?`)) return;
    deleteProduct(id);
    if (editingId === id) resetForm();
  };

  const handleRestock = () => {
    const id = restockId || products[0]?.id;
    if (!id) {
      toast.error("Нет товаров");
      return;
    }
    const res = restock(id, Number(restockQty) || 0, Math.round(Number(restockCost.replace(",", ".")) * 100) || 0, restockMethod);
    if (!res.ok) {
      toast.error(res.error ?? "Ошибка");
      return;
    }
    toast.success("Товар оприходован");
    setRestockQty("1");
    setRestockCost("");
  };

  return (
    <div className="space-y-3">
      {/* Добавить / изменить */}
      <Card className="border-border/40 p-4 space-y-2">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span className="flex items-center gap-2">
            <Package size={16} className="text-emerald-400" />
            {editingId ? "Редактировать товар" : "Добавить товар"}
          </span>
          {editingId && (
            <button onClick={resetForm} className="text-muted-foreground" aria-label="Отмена">
              <X size={16} />
            </button>
          )}
        </div>
        <Input placeholder="Название" value={form.name} onChange={(e) => set("name", e.target.value)} />
        <div className="grid grid-cols-3 gap-2">
          <Input placeholder="Закупка, ₽" inputMode="decimal" value={form.buy} onChange={(e) => set("buy", e.target.value)} />
          <Input placeholder="Цена, ₽" inputMode="decimal" value={form.sell} onChange={(e) => set("sell", e.target.value)} />
          <Input placeholder="Остаток" inputMode="numeric" value={form.stock} onChange={(e) => set("stock", e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="Категория" value={form.cat} onChange={(e) => set("cat", e.target.value)} />
          <Input placeholder="Штрихкод" value={form.barcode} onChange={(e) => set("barcode", e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="Ед. изм." value={form.unit} onChange={(e) => set("unit", e.target.value)} />
          <Input placeholder="Поставщик" value={form.supplier} onChange={(e) => set("supplier", e.target.value)} />
        </div>
        <Button className="w-full" onClick={handleSave}>
          {editingId ? "Сохранить изменения" : "Сохранить товар"}
        </Button>
      </Card>

      {/* Список */}
      <Card className="border-border/40 p-4 space-y-2">
        <div className="text-sm font-semibold">
          Товары <span className="text-muted-foreground">({filtered.length})</span>
        </div>
        <Input placeholder="Поиск по названию или штрихкоду…" value={search} onChange={(e) => setSearch(e.target.value)} />
        {filtered.length === 0 && <p className="text-xs text-muted-foreground">Товаров пока нет</p>}
        {filtered.map((p) => (
          <div key={p.id} className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-muted/30">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{p.name}</div>
              <div className="text-xs text-muted-foreground">
                продажа {formatMoney(p.sell)} · закуп {formatMoney(p.buy)}
                {p.cat ? ` · ${p.cat}` : ""}
              </div>
            </div>
            <span
              className={`shrink-0 text-sm font-semibold ${
                p.stock <= 0 ? "text-rose-400" : p.stock <= 2 ? "text-amber-400" : "text-foreground"
              }`}
            >
              {p.stock} {p.unit || "шт."}
            </span>
            <button onClick={() => startEdit(p.id)} className="text-muted-foreground hover:text-foreground" aria-label="Изменить">
              <Pencil size={14} />
            </button>
            <button onClick={() => handleDelete(p.id, p.name)} className="text-rose-400 hover:text-rose-300" aria-label="Удалить">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </Card>

      {/* Приход */}
      <Card className="border-border/40 p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <PackagePlus size={16} className="text-cyan-400" /> Приход товара
        </div>
        <Select value={restockId} onValueChange={setRestockId}>
          <SelectTrigger>
            <SelectValue placeholder={products.length ? "Выберите товар" : "Нет товаров"} />
          </SelectTrigger>
          <SelectContent className="max-h-60">
            {products.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} (ост. {p.stock})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="Кол-во" inputMode="numeric" value={restockQty} onChange={(e) => setRestockQty(e.target.value)} />
          <Input placeholder="Сумма закупки, ₽" inputMode="decimal" value={restockCost} onChange={(e) => setRestockCost(e.target.value)} />
        </div>
        <Select value={restockMethod} onValueChange={(v) => setRestockMethod(v as ShopMethod)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="cash">Оплата наличными</SelectItem>
            <SelectItem value="transfer">Оплата переводом</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Сумма закупки спишется со счёта как расход «Магазин», закупочная цена пересчитается средневзвешенно
        </p>
        <Button className="w-full" onClick={handleRestock} disabled={!products.length}>
          Оприходовать
        </Button>
      </Card>
    </div>
  );
}
