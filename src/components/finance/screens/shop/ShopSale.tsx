"use client";

// Касса: корзина, способ оплаты, клиент, проведение продажи с автопроводкой в «Финансы».

import { useMemo, useState } from "react";
import { useShopStore } from "@/store/shop-store";
import type { ShopPayment, ShopSale } from "@/store/shop-store";
import { useFinanceStore } from "@/store/finance-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { formatMoney, formatDateTime } from "@/lib/finance/format";
import { ShoppingCart, Trash2, Undo2, Receipt } from "lucide-react";

const PAY_LABEL: Record<ShopPayment, string> = {
  cash: "Нал",
  transfer: "Перевод",
  debt: "Долг",
  prepay: "Предопл.",
};

export function ShopSale() {
  const products = useShopStore((s) => s.products);
  const cart = useShopStore((s) => s.cart);
  const clients = useShopStore((s) => s.clients);
  const sales = useShopStore((s) => s.sales);
  const addToCart = useShopStore((s) => s.addToCart);
  const removeFromCart = useShopStore((s) => s.removeFromCart);
  const completeSale = useShopStore((s) => s.completeSale);
  const returnFromSale = useShopStore((s) => s.returnFromSale);
  const accounts = useFinanceStore((s) => s.accounts);

  const [search, setSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState("1");
  const [pay, setPay] = useState<ShopPayment>("cash");
  const [client, setClient] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [returnQty, setReturnQty] = useState<Record<number, string>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q),
    );
  }, [products, search]);

  const selected = products.find((p) => p.id === productId);
  const total = cart.reduce((sum, c) => sum + c.qty * c.price, 0);
  const detail: ShopSale | undefined = sales.find((s) => s.id === detailId);
  const history = useMemo(() => sales.slice().reverse().slice(0, 20), [sales]);

  const handleAdd = () => {
    if (!productId && filtered.length) setProductId(filtered[0].id);
    const id = productId || filtered[0]?.id;
    if (!id) {
      toast.error("Нет товаров — добавьте их во вкладке «Товары»");
      return;
    }
    const res = addToCart(id, Number(qty) || 0);
    if (!res.ok) toast.error(res.error ?? "Ошибка");
  };

  const handleComplete = () => {
    const res = completeSale(pay, client);
    if (!res.ok) {
      toast.error(res.error ?? "Ошибка");
      return;
    }
    toast.success(`Продажа на ${formatMoney(res.amount ?? 0)} проведена`);
    setClient("");
    setQty("1");
  };

  const handleReturn = (saleId: string, idx: number, itemQty: number, returned: number) => {
    const q = Number(returnQty[idx] || "0");
    if (!(q > 0)) {
      toast.error("Введите количество возврата");
      return;
    }
    const res = returnFromSale(saleId, idx, q);
    if (!res.ok) {
      toast.error(res.error ?? "Ошибка");
      return;
    }
    toast.success(`Возврат на ${formatMoney(res.amount ?? 0)}`);
    setReturnQty((m) => ({ ...m, [idx]: "" }));
    void itemQty;
    void returned;
  };

  const netOf = (sale: ShopSale, idx: number) => {
    const it = sale.items[idx];
    const ret = sale.returnItems.filter((r) => r.name === it.name).reduce((a, r) => a + r.qty, 0);
    return it.qty - ret;
  };

  return (
    <div className="space-y-3">
      {!accounts.length && (
        <Card className="border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">
          Автопроводка в финансы отключена: нет ни одного счёта. Создайте счёт в разделе «Счета».
        </Card>
      )}

      {/* Корзина */}
      <Card className="border-border/40 p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <ShoppingCart size={16} className="text-emerald-400" /> Корзина
        </div>
        <Input placeholder="Поиск товара…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select value={productId} onValueChange={setProductId}>
          <SelectTrigger>
            <SelectValue placeholder={products.length ? "Выберите товар" : "Нет товаров"} />
          </SelectTrigger>
          <SelectContent className="max-h-60">
            {filtered.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} (ост. {p.stock} {p.unit || "шт."}) — {formatMoney(p.sell)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <Input
            type="number"
            min="1"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="w-20"
            aria-label="Количество"
          />
          <Button className="flex-1" onClick={handleAdd} disabled={!products.length}>
            + В корзину
          </Button>
        </div>

        {cart.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {cart.map((c, i) => (
              <div key={`${c.productId}-${i}`} className="flex items-center gap-2 text-sm">
                <span className="flex-1 truncate">{c.name}</span>
                <span className="text-xs text-muted-foreground">
                  {c.qty} × {formatMoney(c.price)}
                </span>
                <span className="w-24 text-right font-medium">{formatMoney(c.qty * c.price)}</span>
                <button
                  onClick={() => removeFromCart(i)}
                  className="text-rose-400 hover:text-rose-300"
                  aria-label="Убрать из корзины"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-border/40 pt-2 text-base font-bold">
              <span>Итого</span>
              <span>{formatMoney(total)}</span>
            </div>
          </div>
        )}
        {selected && cart.length === 0 && (
          <p className="text-xs text-muted-foreground">
            Выбрано: {selected.name}, на складе {selected.stock} {selected.unit || "шт."}
          </p>
        )}
      </Card>

      {/* Оформление */}
      <Card className="border-border/40 p-4 space-y-3">
        <div className="text-sm font-semibold">Оформление</div>
        <div className="grid grid-cols-4 gap-1.5">
          {(Object.keys(PAY_LABEL) as ShopPayment[]).map((p) => (
            <button
              key={p}
              onClick={() => setPay(p)}
              className={`rounded-lg border px-1 py-2 text-xs font-medium transition-all ${
                pay === p
                  ? "border-emerald-500/60 bg-emerald-500/15 text-foreground"
                  : "border-border/40 text-muted-foreground"
              }`}
            >
              {PAY_LABEL[p]}
            </button>
          ))}
        </div>
        <Input
          placeholder={pay === "debt" || pay === "prepay" ? "Клиент (обязательно)" : "Клиент (необязательно)"}
          value={client}
          onChange={(e) => setClient(e.target.value)}
          list="shop-clients-list"
        />
        <datalist id="shop-clients-list">
          {clients.map((c) => (
            <option key={c.id} value={c.name} />
          ))}
        </datalist>
        {(pay === "debt" || pay === "prepay") && !client.trim() && (
          <p className="text-xs text-rose-400">Для долга и предоплаты укажите клиента</p>
        )}
        <Button className="w-full" onClick={handleComplete} disabled={!cart.length}>
          Провести продажу {cart.length ? `· ${formatMoney(total)}` : ""}
        </Button>
        {pay === "debt" && (
          <p className="text-xs text-muted-foreground">Долг не проводится в финансы до погашения</p>
        )}
        {pay === "prepay" && (
          <p className="text-xs text-muted-foreground">Оплата из предоплаты — деньги уже учтены при её получении</p>
        )}
      </Card>

      {/* История */}
      <Card className="border-border/40 p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Receipt size={16} className="text-violet-400" /> Последние продажи
        </div>
        {history.length === 0 && <p className="text-xs text-muted-foreground">Продаж пока нет</p>}
        {history.map((s) => (
          <button
            key={s.id}
            onClick={() => {
              setDetailId(s.id);
              setReturnQty({});
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted/30"
          >
            <span className="flex-1 min-w-0">
              <span className="block truncate">{formatDateTime(s.date)}</span>
              {s.client && <span className="block truncate text-xs text-muted-foreground">{s.client}</span>}
              {s.returned > 0 && (
                <span className="block text-xs text-rose-400">возврат {formatMoney(s.returned)}</span>
              )}
            </span>
            <span className="text-xs text-muted-foreground">{PAY_LABEL[s.payment]}</span>
            <span className="font-medium">{formatMoney(s.total)}</span>
          </button>
        ))}
      </Card>

      {/* Детали продажи и возвраты */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetailId(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Продажа {detail ? formatDateTime(detail.date) : ""}</DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <div className="text-xs text-muted-foreground">
                Оплата: {PAY_LABEL[detail.payment]}
                {detail.client ? ` · клиент: ${detail.client}` : ""}
              </div>
              {detail.items.map((it, idx) => {
                const net = netOf(detail, idx);
                return (
                  <div key={idx} className="rounded-lg border border-border/40 p-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">{it.name}</span>
                      <span className="shrink-0 font-medium">
                        {net > 0 ? `${net} × ${formatMoney(it.price)}` : "— возврат"}
                      </span>
                    </div>
                    {net > 0 && (
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min="1"
                          max={net}
                          placeholder="кол-во"
                          value={returnQty[idx] ?? ""}
                          onChange={(e) => setReturnQty((m) => ({ ...m, [idx]: e.target.value }))}
                          className="h-8 w-24"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8"
                          onClick={() => handleReturn(detail.id, idx, it.qty, detail.returned)}
                        >
                          <Undo2 size={13} className="mr-1" /> Возврат
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
              {detail.returnItems.map((r, i) => (
                <div key={`ret-${i}`} className="text-xs text-rose-400">
                  Возврат: {r.name} × {r.qty} — {formatMoney(r.amount)}
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-border/40 pt-2 font-bold">
                <span>Итого к оплате</span>
                <span>{formatMoney(detail.total - detail.returned)}</span>
              </div>
              {detail.txIds.length > 0 && (
                <p className="text-xs text-emerald-400">
                  Проведено в «Финансы»: {detail.txIds.length} опер.
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
