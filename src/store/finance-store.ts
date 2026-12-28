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
          set({
            accounts: data.accounts ?? [],
            categories: data.categories ?? DEFAULT_CATEGORIES,
            transactions: data.transactions ?? [],
            budgets: data.budgets ?? [],
            recurring: data.recurring ?? [],
            settings: { ...defaultSettings, ...(data.settings ?? {}) },
          });
          return true;
        } catch {
          return false;
        }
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
