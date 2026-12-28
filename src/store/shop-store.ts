"use client";

// Магазин: товары, продажи, клиенты, приход.
// Все суммы — в копейках (целые). Продажи автоматически проводятся
// в основное финансовое приложение: нал → счёт "нал", перевод → счёт "перевод".

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { indexedDBStorage } from "@/lib/offline-storage";
import { uid } from "@/lib/finance/format";
import { useFinanceStore } from "@/store/finance-store";

export type ShopPayment = "cash" | "transfer" | "debt" | "prepay";
export type ShopMethod = "cash" | "transfer";

export interface ShopProduct {
  id: string;
  name: string;
  buy: number; // закупочная, копейки
  sell: number; // цена продажи, копейки
  stock: number;
  cat: string;
  barcode: string;
  unit: string;
  supplier: string;
}

export interface ShopCartItem {
  productId: string;
  name: string;
  qty: number;
  price: number; // копейки
  buy: number; // копейки
}

export interface ShopReturnItem {
  name: string;
  qty: number;
  amount: number; // копейки
  date: string; // ISO
}

export interface ShopSale {
  id: string;
  date: string; // ISO
  total: number; // копейки
  payment: ShopPayment;
  client: string | null;
  items: ShopCartItem[];
  returned: number; // копейки
  returnItems: ShopReturnItem[];
  txIds: string[]; // id транзакций, проведённых в «Финансах»
}

export interface ShopClient {
  id: string;
  name: string;
  debt: number; // копейки
  prepay: number; // копейки
}

export type ShopOpType = "expense" | "prepay_in" | "debt_pay" | "refund";

export interface ShopOp {
  id: string;
  date: string; // ISO
  type: ShopOpType;
  amount: number; // копейки
  method?: ShopMethod;
  client?: string;
  note?: string;
}

export interface ShopResult {
  ok: boolean;
  error?: string;
  id?: string;
  amount?: number;
}

interface ShopState {
  products: ShopProduct[];
  clients: ShopClient[];
  sales: ShopSale[];
  ops: ShopOp[];
  cart: ShopCartItem[];
  migratedFromShopdb: boolean;
  posting: { cashAccountId?: string; transferAccountId?: string };
  hydrated: boolean;

  hydrate: () => void;
  setPosting: (patch: { cashAccountId?: string; transferAccountId?: string }) => void;

  addProduct: (data: Omit<ShopProduct, "id">) => string;
  updateProduct: (id: string, patch: Partial<ShopProduct>) => void;
  deleteProduct: (id: string) => void;

  addToCart: (productId: string, qty: number) => ShopResult;
  removeFromCart: (index: number) => void;
  clearCart: () => void;
  completeSale: (payment: ShopPayment, clientName?: string) => ShopResult;
  returnFromSale: (saleId: string, itemIndex: number, qty: number) => ShopResult;

  restock: (productId: string, qty: number, cost: number, method: ShopMethod) => ShopResult;

  addClient: (name: string) => ShopResult;
  deleteClient: (id: string) => ShopResult;
  addPrepay: (clientId: string, amount: number, method: ShopMethod) => ShopResult;
  payDebt: (clientId: string, amount: number, method: ShopMethod) => ShopResult;

  importFromShopdb: () => { products: number; clients: number; sales: number } | null;
  clearShopData: () => void;
}

const STORAGE_KEY = "fintrack-shop-v1";
const SHOP_CATEGORY = "Магазин";

// ---------- Проводки в основное приложение ----------

function resolveAccountId(
  posting: { cashAccountId?: string; transferAccountId?: string },
  method: ShopMethod,
): string | null {
  const f = useFinanceStore.getState();
  if (!f.accounts.length) return null;
  const byId = (id?: string) => f.accounts.find((a) => a.id === id);
  const cash = byId(posting.cashAccountId) ?? f.accounts.find((a) => a.type === "cash");
  const transfer = byId(posting.transferAccountId) ?? f.accounts.find((a) => a.type === "card");
  const chosen = method === "cash" ? cash : transfer ?? cash;
  return chosen?.id ?? f.accounts[0].id;
}

function ensureCategoryId(kind: "income" | "expense"): string | null {
  const f = useFinanceStore.getState();
  const existing = f.categories.find((c) => c.name === SHOP_CATEGORY && c.kind === kind);
  if (existing) return existing.id;
  try {
    return f.addCategory({
      name: SHOP_CATEGORY,
      icon: "Store",
      color: kind === "income" ? "#14b8a6" : "#f97316",
      kind,
    });
  } catch {
    return null;
  }
}

/** Доход в «Финансы». Возвращает id транзакции или null, если проводки нет. */
function postIncome(
  posting: { cashAccountId?: string; transferAccountId?: string },
  amount: number,
  method: ShopMethod,
  note: string,
  date: string,
  txIds?: string[],
): string | null {
  if (!(amount > 0)) return null;
  const accountId = resolveAccountId(posting, method);
  if (!accountId) return null;
  const categoryId = ensureCategoryId("income");
  if (!categoryId) return null;
  const txId = useFinanceStore.getState().addTransaction({
    type: "income",
    amount,
    accountId,
    categoryId,
    note,
    date,
  });
  txIds?.push(txId);
  return txId;
}

/** Расход в «Финансы». Возвращает id транзакции или null. */
function postExpense(
  posting: { cashAccountId?: string; transferAccountId?: string },
  amount: number,
  method: ShopMethod,
  note: string,
  date: string,
  txIds?: string[],
): string | null {
  if (!(amount > 0)) return null;
  const accountId = resolveAccountId(posting, method);
  if (!accountId) return null;
  const categoryId = ensureCategoryId("expense");
  if (!categoryId) return null;
  const txId = useFinanceStore.getState().addTransaction({
    type: "expense",
    amount,
    accountId,
    categoryId,
    note,
    date,
  });
  txIds?.push(txId);
  return txId;
}

const to2 = (rub: number) => Math.round(rub * 100); // рубли из старого приложения → копейки

export const useShopStore = create<ShopState>()(
  persist(
    (set, get) => ({
      products: [],
      clients: [],
      sales: [],
      ops: [],
      cart: [],
      migratedFromShopdb: false,
      posting: {},
      hydrated: false,

      hydrate: () => set({ hydrated: true }),
      setPosting: (patch) => set((s) => ({ posting: { ...s.posting, ...patch } })),

      // ---------- ТОВАРЫ ----------
      addProduct: (data) => {
        const id = uid();
        set((s) => ({ products: [...s.products, { ...data, id }] }));
        return id;
      },
      updateProduct: (id, patch) =>
        set((s) => ({ products: s.products.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      deleteProduct: (id) =>
        set((s) => ({
          products: s.products.filter((p) => p.id !== id),
          cart: s.cart.filter((c) => c.productId !== id),
        })),

      // ---------- КОРЗИНА И ПРОДАЖИ ----------
      addToCart: (productId, qty) => {
        if (!(qty > 0)) return { ok: false, error: "Количество должно быть больше нуля" };
        const p = get().products.find((x) => x.id === productId);
        if (!p) return { ok: false, error: "Товар не найден" };
        const inCart = get().cart.find((c) => c.productId === productId)?.qty ?? 0;
        if (p.stock < inCart + qty)
          return { ok: false, error: `На складе только ${p.stock} ${p.unit || "шт."}` };
        set((s) => {
          const ex = s.cart.find((c) => c.productId === productId);
          if (ex) return { cart: s.cart.map((c) => (c.productId === productId ? { ...c, qty: c.qty + qty } : c)) };
          return {
            cart: [...s.cart, { productId, name: p.name, qty, price: p.sell, buy: p.buy }],
          };
        });
        return { ok: true };
      },
      removeFromCart: (index) =>
        set((s) => ({ cart: s.cart.filter((_, i) => i !== index) })),
      clearCart: () => set({ cart: [] }),

      completeSale: (payment, clientName) => {
        const cart = get().cart;
        if (!cart.length) return { ok: false, error: "Корзина пуста" };
        let client: ShopClient | null = null;
        const name = clientName?.trim();
        if (payment === "debt" || payment === "prepay") {
          if (!name) return { ok: false, error: "Укажите клиента" };
          client = get().clients.find((c) => c.name.toLowerCase() === name.toLowerCase()) ?? null;
          if (!client) {
            const id = uid();
            client = { id, name, debt: 0, prepay: 0 };
            set((s) => ({ clients: [...s.clients, client as ShopClient] }));
          }
        } else if (name) {
          client = get().clients.find((c) => c.name.toLowerCase() === name.toLowerCase()) ?? null;
          if (!client) {
            const id = uid();
            client = { id, name, debt: 0, prepay: 0 };
            set((s) => ({ clients: [...s.clients, client as ShopClient] }));
          }
        }
        const total = cart.reduce((sum, c) => sum + c.qty * c.price, 0);
        if (payment === "prepay" && client && client.prepay < total)
          return { ok: false, error: "Предоплаты недостаточно" };

        const now = new Date().toISOString();
        const txIds: string[] = [];
        const method: ShopMethod = payment === "transfer" ? "transfer" : "cash";
        if (payment === "cash" || payment === "transfer") {
          postIncome(get().posting, total, method, `Продажа: ${cart.map((c) => `${c.name} ×${c.qty}`).join(", ")}`.slice(0, 120), now, txIds);
        }
        // долг и оплата из предоплаты — наличных денег сейчас нет, проводки не будет

        set((s) => {
          const products = s.products.map((p) => {
            const sold = cart.find((c) => c.productId === p.id);
            return sold ? { ...p, stock: p.stock - sold.qty } : p;
          });
          const clients = client
            ? s.clients.map((c) => {
                if (c.id !== client!.id) return c;
                if (payment === "debt") return { ...c, debt: c.debt + total };
                if (payment === "prepay") return { ...c, prepay: c.prepay - total };
                return c;
              })
            : s.clients;
          const sale: ShopSale = {
            id: uid(),
            date: now,
            total,
            payment,
            client: client?.name ?? null,
            items: cart.map((c) => ({ ...c })),
            returned: 0,
            returnItems: [],
            txIds,
          };
          return { products, clients, sales: [...s.sales, sale], cart: [] };
        });
        return { ok: true, amount: total };
      },

      returnFromSale: (saleId, itemIndex, qty) => {
        const sale = get().sales.find((x) => x.id === saleId);
        if (!sale) return { ok: false, error: "Продажа не найдена" };
        const item = sale.items[itemIndex];
        if (!item) return { ok: false, error: "Нет такой позиции" };
        if (!(qty > 0)) return { ok: false, error: "Количество должно быть больше нуля" };
        const returned = sale.returnItems.filter((r) => r.name === item.name).reduce((a, r) => a + r.qty, 0);
        if (qty > item.qty - returned) return { ok: false, error: "Больше, чем доступно к возврату" };

        const amount = item.price * qty;
        const now = new Date().toISOString();
        const txIds: string[] = [];

        // товар возвращается на склад
        set((s) => ({
          products: s.products.map((p) => (p.id === item.productId ? { ...p, stock: p.stock + qty } : p)),
        }));

        let opType: ShopOpType | null = null;
        if (sale.payment === "cash" || sale.payment === "transfer") {
          // деньги возвращаем покупателю — расход из того же счёта
          postExpense(get().posting, amount, sale.payment === "transfer" ? "transfer" : "cash", `Возврат: ${item.name} ×${qty}`, now, txIds);
          opType = "refund";
        } else if (sale.payment === "debt") {
          set((s) => ({
            clients: s.clients.map((c) =>
              c.name === sale.client ? { ...c, debt: Math.max(0, c.debt - amount) } : c,
            ),
          }));
        } else if (sale.payment === "prepay") {
          set((s) => ({
            clients: s.clients.map((c) =>
              c.name === sale.client ? { ...c, prepay: c.prepay + amount } : c,
            ),
          }));
        }

        set((s) => ({
          sales: s.sales.map((x) =>
            x.id !== saleId
              ? x
              : {
                  ...x,
                  returned: x.returned + amount,
                  returnItems: [...x.returnItems, { name: item.name, qty, amount, date: now }],
                  txIds: [...x.txIds, ...txIds],
                },
          ),
          ops:
            opType === "refund"
              ? [...s.ops, { id: uid(), date: now, type: "refund", amount, method: sale.payment === "transfer" ? "transfer" : "cash", note: `Возврат: ${item.name}` }]
              : s.ops,
        }));
        return { ok: true, amount };
      },

      // ---------- ПРИХОД ----------
      restock: (productId, qty, cost, method) => {
        const p = get().products.find((x) => x.id === productId);
        if (!p) return { ok: false, error: "Товар не найден" };
        if (!(qty > 0)) return { ok: false, error: "Количество должно быть больше нуля" };
        const now = new Date().toISOString();
        const txIds: string[] = [];
        if (cost > 0) {
          postExpense(get().posting, cost, method, `Закуп: ${p.name} ×${qty}`.slice(0, 120), now, txIds);
        }
        set((s) => ({
          products: s.products.map((x) => {
            if (x.id !== productId) return x;
            const newStock = x.stock + qty;
            // средневзвешенная закупочная цена
            const newBuy = cost > 0 ? Math.round((x.buy * x.stock + cost) / newStock) : x.buy;
            return { ...x, stock: newStock, buy: newBuy };
          }),
          ops:
            cost > 0
              ? [...s.ops, { id: uid(), date: now, type: "expense", amount: cost, method, note: `Закуп: ${p.name}` }]
              : s.ops,
        }));
        return { ok: true };
      },

      // ---------- КЛИЕНТЫ ----------
      addClient: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return { ok: false, error: "Введите имя" };
        if (get().clients.some((c) => c.name.toLowerCase() === trimmed.toLowerCase()))
          return { ok: false, error: "Такой клиент уже есть" };
        const id = uid();
        set((s) => ({ clients: [...s.clients, { id, name: trimmed, debt: 0, prepay: 0 }] }));
        return { ok: true, id };
      },
      deleteClient: (id) => {
        const c = get().clients.find((x) => x.id === id);
        if (!c) return { ok: false, error: "Клиент не найден" };
        if (c.debt || c.prepay) return { ok: false, error: "Есть долг или предоплата" };
        set((s) => ({ clients: s.clients.filter((x) => x.id !== id) }));
        return { ok: true };
      },
      addPrepay: (clientId, amount, method) => {
        const c = get().clients.find((x) => x.id === clientId);
        if (!c) return { ok: false, error: "Выберите клиента" };
        if (!(amount > 0)) return { ok: false, error: "Сумма должна быть больше нуля" };
        const now = new Date().toISOString();
        const txIds: string[] = [];
        postIncome(get().posting, amount, method, `Предоплата: ${c.name}`.slice(0, 120), now, txIds);
        set((s) => ({
          clients: s.clients.map((x) => (x.id === clientId ? { ...x, prepay: x.prepay + amount } : x)),
          ops: [...s.ops, { id: uid(), date: now, type: "prepay_in", amount, method, client: c.name }],
        }));
        return { ok: true };
      },
      payDebt: (clientId, amount, method) => {
        const c = get().clients.find((x) => x.id === clientId);
        if (!c) return { ok: false, error: "Выберите клиента" };
        if (!(amount > 0)) return { ok: false, error: "Сумма должна быть больше нуля" };
        if (c.debt <= 0) return { ok: false, error: "Долга нет" };
        const paid = Math.min(amount, c.debt);
        const now = new Date().toISOString();
        const txIds: string[] = [];
        postIncome(get().posting, paid, method, `Погашение долга: ${c.name}`.slice(0, 120), now, txIds);
        set((s) => ({
          clients: s.clients.map((x) => (x.id === clientId ? { ...x, debt: x.debt - paid } : x)),
          ops: [...s.ops, { id: uid(), date: now, type: "debt_pay", amount: paid, method, client: c.name }],
        }));
        return { ok: true, amount: paid };
      },

      // ---------- МИГРАЦИЯ ИЗ СТАРОГО ПРИЛОЖЕНИЯ (shopdb) ----------
      importFromShopdb: () => {
        try {
          const raw = localStorage.getItem("shopdb");
          if (!raw) return null;
          const old = JSON.parse(raw);
          if (!old || !Array.isArray(old.products)) return null;
          const products: ShopProduct[] = old.products.map((p: Record<string, unknown>) => ({
            id: String(p.id ?? uid()),
            name: String(p.name ?? "Без названия"),
            buy: to2(Number(p.buy) || 0),
            sell: to2(Number(p.sell) || 0),
            stock: Number(p.stock) || 0,
            cat: String(p.cat ?? p.fullCat ?? ""),
            barcode: String(p.barcode ?? ""),
            unit: String(p.unit ?? "шт."),
            supplier: String(p.supplier ?? ""),
          }));
          const clients: ShopClient[] = (Array.isArray(old.clients) ? old.clients : []).map(
            (c: Record<string, unknown>) => ({
              id: String(c.id ?? uid()),
              name: String(c.name ?? "Без имени"),
              debt: to2(Number(c.debt) || 0),
              prepay: to2(Number(c.prepay) || 0),
            }),
          );
          const sales: ShopSale[] = (Array.isArray(old.sales) ? old.sales : []).map((s: Record<string, unknown>) => ({
            id: String(s.id ?? uid()),
            date: String(s.date ?? new Date().toISOString()),
            total: to2(Number(s.total) || 0),
            payment: (["cash", "transfer", "debt", "prepay"].includes(String(s.payment)) ? s.payment : "cash") as ShopPayment,
            client: s.client ? String(s.client) : null,
            items: (Array.isArray(s.items) ? s.items : []).map((it: Record<string, unknown>) => ({
              productId: String(it.id ?? ""),
              name: String(it.name ?? ""),
              qty: Number(it.qty) || 0,
              price: to2(Number(it.price) || 0),
              buy: to2(Number(it.buy) || 0),
            })),
            returned: to2(Number(s.returned) || 0),
            returnItems: (Array.isArray(s.returnItems) ? s.returnItems : []).map((r: Record<string, unknown>) => ({
              name: String(r.name ?? ""),
              qty: Number(r.qty) || 0,
              amount: to2(Number(r.amount) || 0),
              date: String(r.date ?? new Date().toISOString()),
            })),
            txIds: [], // старые продажи не перепроводим в финансы — только текущие операции
          }));
          set((s) => ({
            products: [...s.products, ...products],
            clients: [...s.clients, ...clients],
            sales: [...s.sales, ...sales],
            migratedFromShopdb: true,
          }));
          return { products: products.length, clients: clients.length, sales: sales.length };
        } catch {
          return null;
        }
      },

      clearShopData: () =>
        set({ products: [], clients: [], sales: [], ops: [], cart: [], migratedFromShopdb: false }),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => indexedDBStorage),
      partialize: (s) => ({
        products: s.products,
        clients: s.clients,
        sales: s.sales,
        ops: s.ops,
        cart: s.cart,
        migratedFromShopdb: s.migratedFromShopdb,
        posting: s.posting,
      }),
      onRehydrateStorage: () => (state) => {
        state?.hydrate();
      },
    },
  ),
);
