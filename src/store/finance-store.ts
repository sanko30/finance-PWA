"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { indexedDBStorage } from "@/lib/offline-storage";
import type {
  Account,
  Budget,
  Category,
  FinanceState,
  RecurringPayment,
  Settings,
  Transaction,
  TransactionType,
} from "@/lib/finance/types";
import { DEFAULT_CATEGORIES, createDefaultAccounts } from "@/lib/finance/seed";
import { uid } from "@/lib/finance/format";
import { isThisMonth, todayISO } from "@/lib/finance/format";

interface FinanceStore extends FinanceState {
  // Hydration
  hydrate: () => void;

  // Accounts
  addAccount: (data: Omit<Account, "id" | "createdAt" | "balance"> & { balance?: number }) => string;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  deleteAccount: (id: string) => void;

  // Categories
  addCategory: (data: Omit<Category, "id">) => string;
  updateCategory: (id: string, patch: Partial<Category>) => void;
  deleteCategory: (id: string) => void;

  // Transactions
  addTransaction: (data: Omit<Transaction, "id" | "createdAt">) => string;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;

  // Budgets
  setBudget: (categoryId: string, limit: number) => void;
  removeBudget: (id: string) => void;

  // Recurring
  addRecurring: (data: Omit<RecurringPayment, "id" | "createdAt">) => string;
  updateRecurring: (id: string, patch: Partial<RecurringPayment>) => void;
  deleteRecurring: (id: string) => void;
  processDueRecurring: () => string[]; // возвращает ID созданных транзакций

  // Settings
  updateSettings: (patch: Partial<Settings>) => void;

  // Data management
  exportData: () => string;
  importData: (json: string) => boolean;
  importZenMoneyCSV: (csv: string) => { imported: number; skipped: number; errors: number } | null;
  resetAll: () => void;
  loadDemo: () => void;
}

const STORAGE_KEY = "fintrack-v1";

const defaultSettings: Settings = {
  currency: "RUB",
  monthlyBudgetAlert: 80,
};

// Демо-данные для первого знакомства
function buildDemoData() {
  const now = new Date();
  const accounts = createDefaultAccounts();
  accounts[0].balance = 45_000_00; // 45 000 ₽ наличные
  accounts[1].balance = 128_500_00; // 128 500 ₽ карта

  const transactions: Transaction[] = [];

  // Зарплата в этом месяце
  transactions.push({
    id: uid(),
    type: "income",
    amount: 120_000_00,
    accountId: accounts[1].id,
    categoryId: "cat-salary",
    note: "Зарплата за октябрь",
    date: new Date(now.getFullYear(), now.getMonth(), 5).toISOString(),
    createdAt: new Date(now.getFullYear(), now.getMonth(), 5).toISOString(),
  });

  // Расходы в этом месяце
  const expenses: Array<[string, number, string, string?]> = [
    ["cat-food", 8_500_00, "Магнит", undefined],
    ["cat-food", 3_200_00, "Пятёрочка", undefined],
    ["cat-cafe", 1_800_00, "Кофе и обед", undefined],
    ["cat-transport", 2_400_00, "Метро", undefined],
    ["cat-taxi", 980_00, "Яндекс.Такси", undefined],
    ["cat-home", 35_000_00, "Аренда квартиры", undefined],
    ["cat-utilities", 4_500_00, "ЖКХ", undefined],
    ["cat-fun", 2_300_00, "Кино", undefined],
    ["cat-subscriptions", 799_00, "Онлайн-кинотеатр", undefined],
    ["cat-clothes", 5_700_00, "Куртка", undefined],
    ["cat-health", 1_500_00, "Аптека", undefined],
  ];

  expenses.forEach(([catId, amount, note, _], idx) => {
    const day = Math.min(20, 2 + idx * 2);
    const iso = new Date(now.getFullYear(), now.getMonth(), day).toISOString();
    transactions.push({
      id: uid(),
      type: "expense",
      amount,
      accountId: accounts[1].id,
      categoryId: catId,
      note,
      date: iso,
      createdAt: iso,
    });
  });

  // Бюджеты
  const budgets: Budget[] = [
    { id: uid(), categoryId: "cat-food", limit: 15_000_00, period: "monthly" },
    { id: uid(), categoryId: "cat-cafe", limit: 5_000_00, period: "monthly" },
    { id: uid(), categoryId: "cat-transport", limit: 5_000_00, period: "monthly" },
    { id: uid(), categoryId: "cat-fun", limit: 5_000_00, period: "monthly" },
  ];

  // Регулярный платёж (подписка)
  const recurring: RecurringPayment[] = [
    {
      id: uid(),
      type: "expense",
      amount: 799_00,
      accountId: accounts[1].id,
      categoryId: "cat-subscriptions",
      note: "Онлайн-кинотеатр",
      period: "monthly",
      nextDate: new Date(now.getFullYear(), now.getMonth() + 1, 5).toISOString(),
      active: true,
      createdAt: now.toISOString(),
    },
  ];

  return { accounts, transactions, budgets, recurring };
}

export const useFinanceStore = create<FinanceStore>()(
  persist(
    (set, get) => ({
      accounts: [],
      categories: DEFAULT_CATEGORIES,
      transactions: [],
      budgets: [],
      recurring: [],
      settings: defaultSettings,
      hydrated: false,

      hydrate: () => set({ hydrated: true }),

      // ---------- ACCOUNTS ----------
      addAccount: (data) => {
        const id = uid();
        const now = new Date().toISOString();
        const account: Account = {
          id,
          name: data.name,
          type: data.type,
          balance: data.balance ?? 0,
          color: data.color,
          createdAt: now,
        };
        set((s) => ({ accounts: [...s.accounts, account] }));
        return id;
      },
      updateAccount: (id, patch) =>
        set((s) => ({
          accounts: s.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        })),
      deleteAccount: (id) =>
        set((s) => ({
          accounts: s.accounts.filter((a) => a.id !== id),
          // Удаляем транзакции этого счёта
          transactions: s.transactions.filter((t) => t.accountId !== id && t.toAccountId !== id),
          // Удаляем регулярные этого счёта
          recurring: s.recurring.filter((r) => r.accountId !== id && r.toAccountId !== id),
        })),

      // ---------- CATEGORIES ----------
      addCategory: (data) => {
        const id = uid();
        const category: Category = { id, ...data };
        set((s) => ({ categories: [...s.categories, category] }));
        return id;
      },
      updateCategory: (id, patch) =>
        set((s) => ({
          categories: s.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      deleteCategory: (id) =>
        set((s) => ({
          categories: s.categories.filter((c) => c.id !== id),
          budgets: s.budgets.filter((b) => b.categoryId !== id),
          transactions: s.transactions.map((t) =>
            t.categoryId === id ? { ...t, categoryId: undefined } : t,
          ),
        })),

      // ---------- TRANSACTIONS ----------
      addTransaction: (data) => {
        const id = uid();
        const now = new Date().toISOString();
        const transaction: Transaction = { id, createdAt: now, ...data };
        set((s) => {
          const accounts = [...s.accounts];
          const fromIdx = accounts.findIndex((a) => a.id === transaction.accountId);
          if (fromIdx >= 0) {
            if (transaction.type === "expense") {
              accounts[fromIdx] = { ...accounts[fromIdx], balance: accounts[fromIdx].balance - transaction.amount };
            } else if (transaction.type === "income") {
              accounts[fromIdx] = { ...accounts[fromIdx], balance: accounts[fromIdx].balance + transaction.amount };
            } else if (transaction.type === "transfer" && transaction.toAccountId) {
              accounts[fromIdx] = { ...accounts[fromIdx], balance: accounts[fromIdx].balance - transaction.amount };
              const toIdx = accounts.findIndex((a) => a.id === transaction.toAccountId);
              if (toIdx >= 0) {
                accounts[toIdx] = { ...accounts[toIdx], balance: accounts[toIdx].balance + transaction.amount };
              }
            }
          }
          return { transactions: [transaction, ...s.transactions], accounts };
        });
        return id;
      },
      updateTransaction: (id, patch) =>
        set((s) => {
          const old = s.transactions.find((t) => t.id === id);
          if (!old) return s;
          // Откатываем старое влияние на счета
          const accounts = [...s.accounts];
          const revertAccount = (accId: string, delta: number) => {
            const idx = accounts.findIndex((a) => a.id === accId);
            if (idx >= 0) accounts[idx] = { ...accounts[idx], balance: accounts[idx].balance + delta };
          };
          if (old.type === "expense") revertAccount(old.accountId, old.amount);
          if (old.type === "income") revertAccount(old.accountId, -old.amount);
          if (old.type === "transfer" && old.toAccountId) {
            revertAccount(old.accountId, old.amount);
            revertAccount(old.toAccountId, -old.amount);
          }
          // Применяем новую транзакцию
          const updated: Transaction = { ...old, ...patch };
          const applyAccount = (accId: string, delta: number) => {
            const idx = accounts.findIndex((a) => a.id === accId);
            if (idx >= 0) accounts[idx] = { ...accounts[idx], balance: accounts[idx].balance + delta };
          };
          if (updated.type === "expense") applyAccount(updated.accountId, -updated.amount);
          if (updated.type === "income") applyAccount(updated.accountId, updated.amount);
          if (updated.type === "transfer" && updated.toAccountId) {
            applyAccount(updated.accountId, -updated.amount);
            applyAccount(updated.toAccountId, updated.amount);
          }
          return {
            transactions: s.transactions.map((t) => (t.id === id ? updated : t)),
            accounts,
          };
        }),
      deleteTransaction: (id) =>
        set((s) => {
          const old = s.transactions.find((t) => t.id === id);
          if (!old) return s;
          const accounts = [...s.accounts];
          const revertAccount = (accId: string, delta: number) => {
            const idx = accounts.findIndex((a) => a.id === accId);
            if (idx >= 0) accounts[idx] = { ...accounts[idx], balance: accounts[idx].balance + delta };
          };
          if (old.type === "expense") revertAccount(old.accountId, old.amount);
          if (old.type === "income") revertAccount(old.accountId, -old.amount);
          if (old.type === "transfer" && old.toAccountId) {
            revertAccount(old.accountId, old.amount);
            revertAccount(old.toAccountId, -old.amount);
          }
          return {
            transactions: s.transactions.filter((t) => t.id !== id),
            accounts,
          };
        }),

      // ---------- BUDGETS ----------
      setBudget: (categoryId, limit) =>
        set((s) => {
          const existing = s.budgets.find((b) => b.categoryId === categoryId);
          if (existing) {
            return {
              budgets: s.budgets.map((b) =>
                b.categoryId === categoryId ? { ...b, limit } : b,
              ),
            };
          }
          return {
            budgets: [...s.budgets, { id: uid(), categoryId, limit, period: "monthly" as const }],
          };
        }),
      removeBudget: (id) =>
        set((s) => ({ budgets: s.budgets.filter((b) => b.id !== id) })),

      // ---------- RECURRING ----------
      addRecurring: (data) => {
        const id = uid();
        const now = new Date().toISOString();
        const recurring: RecurringPayment = { id, createdAt: now, ...data };
        set((s) => ({ recurring: [...s.recurring, recurring] }));
        return id;
      },
      updateRecurring: (id, patch) =>
        set((s) => ({
          recurring: s.recurring.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        })),
      deleteRecurring: (id) =>
        set((s) => ({ recurring: s.recurring.filter((r) => r.id !== id) })),

      processDueRecurring: () => {
        const state = get();
        const today = todayISO();
        const createdIds: string[] = [];
        const updates: RecurringPayment[] = [];
        const newTransactions: Transaction[] = [];

        for (const r of state.recurring) {
          if (!r.active) continue;
          // Если дата следующего списания <= сегодня, создаём транзакцию и сдвигаем дату
          while (r.nextDate.slice(0, 10) <= today) {
            const txId = uid();
            newTransactions.push({
              id: txId,
              type: r.type,
              amount: r.amount,
              accountId: r.accountId,
              toAccountId: r.toAccountId,
              categoryId: r.categoryId,
              note: r.note ? `${r.note} (регулярный платёж)` : "Регулярный платёж",
              date: r.nextDate,
              createdAt: new Date().toISOString(),
            });
            createdIds.push(txId);
            // Сдвигаем дату
            const next = new Date(r.nextDate);
            if (r.period === "daily") next.setDate(next.getDate() + 1);
            if (r.period === "weekly") next.setDate(next.getDate() + 7);
            if (r.period === "monthly") next.setMonth(next.getMonth() + 1);
            if (r.period === "yearly") next.setFullYear(next.getFullYear() + 1);
            r.nextDate = next.toISOString();
          }
          updates.push(r);
        }

        if (createdIds.length === 0) return [];

        // Применяем транзакции через addTransaction для корректного обновления балансов
        // Сначала сохраняем обновлённые регулярные
        set({ recurring: updates });

        // Создаём транзакции (с корректным влиянием на счета)
        for (const tx of newTransactions) {
          get().addTransaction({
            type: tx.type,
            amount: tx.amount,
            accountId: tx.accountId,
            toAccountId: tx.toAccountId,
            categoryId: tx.categoryId,
            note: tx.note,
            date: tx.date,
          });
        }

        return createdIds;
      },

      // ---------- SETTINGS ----------
      updateSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, ...patch } })),

      // ---------- DATA MANAGEMENT ----------
      exportData: () => {
        const s = get();
        return JSON.stringify(
          {
            version: 1,
            exportedAt: new Date().toISOString(),
            accounts: s.accounts,
            categories: s.categories,
            transactions: s.transactions,
            budgets: s.budgets,
            recurring: s.recurring,
            settings: s.settings,
          },
          null,
          2,
        );
      },
      importData: (json) => {
        try {
          const data = JSON.parse(json);
          if (!data || typeof data !== "object") return false;
          set((s) => {
            const accounts = [...s.accounts];
            const categories = [...s.categories];
            const byName = (a: { name: string }, b: { name: string }) => a.name.trim().toLocaleLowerCase() === b.name.trim().toLocaleLowerCase();
            for (const a of (Array.isArray(data.accounts) ? data.accounts : [])) {
              if (a?.name && !accounts.some((x) => byName(x, a))) accounts.push(a);
            }
            for (const cat of (Array.isArray(data.categories) ? data.categories : [])) {
              if (cat?.name && !categories.some((x) => x.kind === cat.kind && byName(x, cat))) categories.push(cat);
            }
            const transactions = [...s.transactions];
            const knownIds = new Set(transactions.map((x) => x.id));
            for (const tx of (Array.isArray(data.transactions) ? data.transactions : [])) {
              if (tx?.id && !knownIds.has(tx.id)) { transactions.push(tx); knownIds.add(tx.id); }
            }
            const budgets = [...s.budgets];
            for (const item of (Array.isArray(data.budgets) ? data.budgets : [])) {
              if (item?.id && !budgets.some((x) => x.id === item.id)) budgets.push(item);
            }
            const recurring = [...s.recurring];
            for (const item of (Array.isArray(data.recurring) ? data.recurring : [])) {
              if (item?.id && !recurring.some((x) => x.id === item.id)) recurring.push(item);
            }
            return { accounts, categories, transactions, budgets, recurring };
          });
          return true;
        } catch {
          return false;
        }
      },
      importZenMoneyCSV: (csv) => {
        try {
          const parse = (line: string, delimiter: string) => {
            const out: string[] = []; let value = ""; let quoted = false;
            for (let i = 0; i < line.length; i++) {
              const ch = line[i];
              if (ch === '"') { if (quoted && line[i + 1] === '"') { value += '"'; i++; } else quoted = !quoted; }
              else if (ch === delimiter && !quoted) { out.push(value); value = ""; }
              else value += ch;
            }
            out.push(value); return out;
          };
          const clean = csv.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
          const lines = clean.split("\n").filter((x) => x.trim().length > 0);
          if (lines.length < 2) return null;
          const delimiter = (lines[0].match(/;/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0) ? ";" : ",";
          const headers = parse(lines[0], delimiter).map((x) => x.trim());
          const required = ["date", "outcomeAccountName", "outcome", "incomeAccountName", "income"];
          if (!required.every((x) => headers.includes(x))) return null;
          const col = (row: string[], name: string) => row[headers.indexOf(name)]?.trim() ?? "";
          const rows = lines.slice(1).map((line) => parse(line, delimiter));
          const current = get();
          const accounts = [...current.accounts];
          const categories = [...current.categories];
          const accountMap = new Map<string, string>();
          const categoryMap = new Map<string, string>();
          const accountFor = (raw: string) => {
            const name = raw.trim() || "Импортированный счёт";
            const key = name.toLocaleLowerCase();
            if (accountMap.has(key)) return accountMap.get(key)!;
            let account = accounts.find((x) => x.name.trim().toLocaleLowerCase() === key);
            if (!account) {
              const id = uid();
              account = { id, name, type: /налич/i.test(name) ? "cash" : "card", balance: 0, color: "#64748b", createdAt: new Date().toISOString() };
              accounts.push(account);
            }
            accountMap.set(key, account.id); return account.id;
          };
          const categoryFor = (raw: string, kind: "income" | "expense") => {
            const name = raw.trim() || (kind === "income" ? "Другие доходы" : "Другие расходы");
            const key = kind + ":" + name.toLocaleLowerCase();
            if (categoryMap.has(key)) return categoryMap.get(key)!;
            let category = categories.find((x) => x.kind === kind && x.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase());
            if (!category) {
              const id = uid();
              category = { id, name, kind, icon: kind === "income" ? "Wallet" : "CircleEllipsis", color: kind === "income" ? "#10b981" : "#64748b" };
              categories.push(category);
            }
            categoryMap.set(key, category.id); return category.id;
          };
          const fingerprint = (tx: Transaction, acc: Account[], cats: Category[]) => [
            tx.date.slice(0, 10), tx.type, tx.amount,
            acc.find((a) => a.id === tx.accountId)?.name.trim().toLowerCase(),
            tx.toAccountId ? acc.find((a) => a.id === tx.toAccountId)?.name.trim().toLowerCase() : "",
            tx.categoryId ? cats.find((x) => x.id === tx.categoryId)?.name.trim().toLowerCase() : "",
            (tx.note ?? "").trim().toLowerCase(),
          ].join("|");
          const seen = new Set(current.transactions.map((tx) => fingerprint(tx, accounts, categories)));
          const additions: Transaction[] = [];
          let skipped = 0; let errors = 0;
          for (const row of rows) {
            const date = col(row, "date");
            const outcome = Number((col(row, "outcome") || "0").replace(",", "."));
            const income = Number((col(row, "income") || "0").replace(",", "."));
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(outcome) || !Number.isFinite(income) || (outcome <= 0 && income <= 0)) { errors++; continue; }
            const outName = col(row, "outcomeAccountName");
            const inName = col(row, "incomeAccountName");
            const isTransfer = outcome > 0 && income > 0;
            const type = isTransfer ? "transfer" : outcome > 0 ? "expense" : "income";
            const accountId = accountFor(type === "income" ? inName : outName);
            const toAccountId = isTransfer ? accountFor(inName) : undefined;
            if (isTransfer && accountId === toAccountId) { errors++; continue; }
            const amount = Math.round((type === "income" ? income : outcome) * 100);
            const categoryId = type === "transfer" ? undefined : categoryFor(col(row, "categoryName"), type);
            const note = [col(row, "payee"), col(row, "comment")].filter(Boolean).join(" — ") || undefined;
            const txDate = new Date(date + "T12:00:00").toISOString();
            const tx: Transaction = { id: uid(), type, amount, accountId, toAccountId, categoryId, note, date: txDate, createdAt: new Date().toISOString() };
            const key = fingerprint(tx, accounts, categories);
            if (seen.has(key)) { skipped++; continue; }
            seen.add(key); additions.push(tx);
          }
          if (additions.length === 0 && errors > 0 && skipped === 0) return { imported: 0, skipped, errors };
          const balances = new Map(accounts.map((a) => [a.id, a.balance]));
          for (const tx of additions) {
            if (tx.type === "expense") balances.set(tx.accountId, (balances.get(tx.accountId) ?? 0) - tx.amount);
            else if (tx.type === "income") balances.set(tx.accountId, (balances.get(tx.accountId) ?? 0) + tx.amount);
            else if (tx.toAccountId) {
              balances.set(tx.accountId, (balances.get(tx.accountId) ?? 0) - tx.amount);
              balances.set(tx.toAccountId, (balances.get(tx.toAccountId) ?? 0) + tx.amount);
            }
          }
          set({ accounts: accounts.map((a) => ({ ...a, balance: balances.get(a.id) ?? a.balance })), categories, transactions: [...additions.reverse(), ...current.transactions] });
          return { imported: additions.length, skipped, errors };
        } catch { return null; }
      },
      resetAll: () =>
        set({
          accounts: [],
          categories: DEFAULT_CATEGORIES,
          transactions: [],
          budgets: [],
          recurring: [],
          settings: defaultSettings,
        }),
      loadDemo: () => {
        const demo = buildDemoData();
        set({
          accounts: demo.accounts,
          categories: DEFAULT_CATEGORIES,
          transactions: demo.transactions,
          budgets: demo.budgets,
          recurring: demo.recurring,
          settings: defaultSettings,
        });
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => indexedDBStorage),
      partialize: (s) => ({
        accounts: s.accounts,
        categories: s.categories,
        transactions: s.transactions,
        budgets: s.budgets,
        recurring: s.recurring,
        settings: s.settings,
      }),
      onRehydrateStorage: () => (state) => {
        state?.hydrate();
      },
    },
  ),
);

// ---------- Селекторы и хелперы ----------
export function useAccountById(id?: string) {
  return useFinanceStore((s) => s.accounts.find((a) => a.id === id));
}

export function useCategoryById(id?: string) {
  return useFinanceStore((s) => s.categories.find((c) => c.id === id));
}

export function totalBalance(state: FinanceState): number {
  return state.accounts.reduce((sum, a) => sum + a.balance, 0);
}

export function monthIncome(state: FinanceState, refDate: Date = new Date()): number {
  return state.transactions
    .filter((t) => t.type === "income" && isThisMonth(t.date, refDate))
    .reduce((sum, t) => sum + t.amount, 0);
}

export function monthExpense(state: FinanceState, refDate: Date = new Date()): number {
  return state.transactions
    .filter((t) => t.type === "expense" && isThisMonth(t.date, refDate))
    .reduce((sum, t) => sum + t.amount, 0);
}

export function categoryExpenseForMonth(
  state: FinanceState,
  categoryId: string,
  refDate: Date = new Date(),
): number {
  return state.transactions
    .filter(
      (t) =>
        t.type === "expense" &&
        t.categoryId === categoryId &&
        isThisMonth(t.date, refDate),
    )
    .reduce((sum, t) => sum + t.amount, 0);
}

export { isThisMonth };
