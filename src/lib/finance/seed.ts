// Категории и счета по умолчанию для нового пользователя

import type { Account, Category } from "./types";
import { uid } from "./format";

export const DEFAULT_EXPENSE_CATEGORIES: Category[] = [
  { id: "cat-food", name: "Продукты", icon: "ShoppingCart", color: "#10b981", kind: "expense" },
  { id: "cat-cafe", name: "Кафе и рестораны", icon: "UtensilsCrossed", color: "#f59e0b", kind: "expense" },
  { id: "cat-transport", name: "Транспорт", icon: "Bus", color: "#3b82f6", kind: "expense" },
  { id: "cat-taxi", name: "Такси", icon: "Car", color: "#8b5cf6", kind: "expense" },
  { id: "cat-home", name: "Дом и аренда", icon: "Home", color: "#ec4899", kind: "expense" },
  { id: "cat-utilities", name: "Коммуналка", icon: "Zap", color: "#06b6d4", kind: "expense" },
  { id: "cat-health", name: "Здоровье", icon: "HeartPulse", color: "#ef4444", kind: "expense" },
  { id: "cat-clothes", name: "Одежда", icon: "Shirt", color: "#a855f7", kind: "expense" },
  { id: "cat-fun", name: "Развлечения", icon: "Gamepad2", color: "#f97316", kind: "expense" },
  { id: "cat-education", name: "Образование", icon: "GraduationCap", color: "#14b8a6", kind: "expense" },
  { id: "cat-gifts", name: "Подарки", icon: "Gift", color: "#d946ef", kind: "expense" },
  { id: "cat-subscriptions", name: "Подписки", icon: "Repeat", color: "#6366f1", kind: "expense" },
  { id: "cat-travel", name: "Путешествия", icon: "Plane", color: "#0ea5e9", kind: "expense" },
  { id: "cat-other-exp", name: "Другое", icon: "CircleEllipsis", color: "#64748b", kind: "expense" },
];

export const DEFAULT_INCOME_CATEGORIES: Category[] = [
  { id: "cat-salary", name: "Зарплата", icon: "Wallet", color: "#10b981", kind: "income" },
  { id: "cat-freelance", name: "Подработка", icon: "Laptop", color: "#22c55e", kind: "income" },
  { id: "cat-investment", name: "Инвестиции", icon: "TrendingUp", color: "#0ea5e9", kind: "income" },
  { id: "cat-gift-in", name: "Подарки", icon: "Gift", color: "#a855f7", kind: "income" },
  { id: "cat-cashback", name: "Кешбэк", icon: "BadgePercent", color: "#f59e0b", kind: "income" },
  { id: "cat-other-inc", name: "Другое", icon: "CircleEllipsis", color: "#64748b", kind: "income" },
];

export const DEFAULT_CATEGORIES: Category[] = [
  ...DEFAULT_EXPENSE_CATEGORIES,
  ...DEFAULT_INCOME_CATEGORIES,
];

export function createDefaultAccounts(): Account[] {
  const now = new Date().toISOString();
  return [
    {
      id: uid(),
      name: "Наличные",
      type: "cash",
      balance: 0,
      color: "#10b981",
      createdAt: now,
    },
    {
      id: uid(),
      name: "Банковская карта",
      type: "card",
      balance: 0,
      color: "#8b5cf6",
      createdAt: now,
    },
  ];
}
