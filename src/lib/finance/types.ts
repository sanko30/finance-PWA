// Типы данных финансового приложения

export type TransactionType = "income" | "expense" | "transfer";

export type CategoryKind = "income" | "expense";

export interface Category {
  id: string;
  name: string;
  icon: string; // имя иконки из lucide-react
  color: string; // hex-цвет
  kind: CategoryKind;
}

export interface Account {
  id: string;
  name: string;
  type: "cash" | "card" | "savings" | "credit";
  balance: number; // текущий баланс в копейках (целое)
  color: string;
  createdAt: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number; // в копейках (целое)
  accountId: string; // счёт списания/зачисления
  toAccountId?: string; // для переводов
  categoryId?: string; // для дохода/расхода
  note?: string;
  date: string; // ISO
  createdAt: string;
}

export interface Budget {
  id: string;
  categoryId: string;
  limit: number; // в копейках
  period: "monthly";
}

export type RecurringPeriod = "daily" | "weekly" | "monthly" | "yearly";

export interface RecurringPayment {
  id: string;
  type: TransactionType;
  amount: number; // в копейках
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  note?: string;
  period: RecurringPeriod;
  nextDate: string; // ISO дата следующего списания
  active: boolean;
  createdAt: string;
}

export interface Settings {
  currency: "RUB" | "USD" | "EUR";
  monthlyBudgetAlert: number; // порог в % для предупреждения
}

export interface FinanceState {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: RecurringPayment[];
  settings: Settings;
  hydrated: boolean;
}
