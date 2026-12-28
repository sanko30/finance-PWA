"use client";

import { useEffect, useState } from "react";
import { useFinanceStore } from "@/store/finance-store";
import { Dashboard } from "@/components/finance/screens/Dashboard";
import { TransactionsScreen } from "@/components/finance/screens/TransactionsScreen";
import { AccountsScreen } from "@/components/finance/screens/AccountsScreen";
import { BudgetsScreen } from "@/components/finance/screens/BudgetsScreen";
import { AnalyticsScreen } from "@/components/finance/screens/AnalyticsScreen";
import { RecurringScreen } from "@/components/finance/screens/RecurringScreen";
import { MoreScreen } from "@/components/finance/screens/MoreScreen";
import { ShopScreen } from "@/components/finance/screens/ShopScreen";
import { TransactionDialog } from "@/components/finance/TransactionDialog";
import { OfflineStatus } from "@/components/finance/OfflineStatus";
import { Button } from "@/components/ui/button";
import { Home, ListOrdered, Wallet, PiggyBank, BarChart3, MoreHorizontal, Plus, Repeat, RefreshCw, Store } from "lucide-react";
import type { Transaction, TransactionType } from "@/lib/finance/types";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

type Tab = "home" | "transactions" | "accounts" | "shop" | "budgets" | "analytics" | "recurring" | "more";

interface NavItem {
  id: Tab;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const PRIMARY_NAV: NavItem[] = [
  { id: "home", label: "Главная", icon: Home },
  { id: "transactions", label: "Операции", icon: ListOrdered },
  { id: "accounts", label: "Счета", icon: Wallet },
  { id: "shop", label: "Магазин", icon: Store },
  { id: "analytics", label: "Аналитика", icon: BarChart3 },
  { id: "more", label: "Ещё", icon: MoreHorizontal },
];

const SECONDARY_TABS: Array<{ id: Tab; label: string }> = [
  { id: "budgets", label: "Бюджеты" },
  { id: "recurring", label: "Регулярные" },
];

export default function FinanceApp() {
  const [tab, setTab] = useState<Tab>("home");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [initialType, setInitialType] = useState<TransactionType>("expense");
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const hydrated = useFinanceStore((s) => s.hydrated);
  const accounts = useFinanceStore((s) => s.accounts);
  const addAccount = useFinanceStore((s) => s.addAccount);
  const loadDemo = useFinanceStore((s) => s.loadDemo);
  const processDueRecurring = useFinanceStore((s) => s.processDueRecurring);

  // Автоматически обработать просроченные регулярные платежи после загрузки
  useEffect(() => {
    if (!hydrated) return;
    if (accounts.length === 0) return;
    // Запускаем через таймер, чтобы стор успел загрузиться
    const t = setTimeout(() => {
      try {
        processDueRecurring();
      } catch (e) {
        // Игнорируем — это фоновый процесс
      }
    }, 500);
    return () => clearTimeout(t);
  }, [hydrated]);

  const openAdd = (type: TransactionType) => {
    setEditingTx(null);
    setInitialType(type);
    setDialogOpen(true);
  };

  const openEdit = (id: string) => {
    const tx = useFinanceStore.getState().transactions.find((t) => t.id === id);
    if (tx) {
      setEditingTx(tx);
      setInitialType(tx.type);
      setDialogOpen(true);
    }
  };

  const handleNavigate = (t: string) => {
    setTab(t as Tab);
  };

  // Экран онбординга (если нет счетов)
  if (hydrated && accounts.length === 0) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        <div className="flex-1 flex flex-col items-center justify-center p-6 max-w-md mx-auto w-full">
          <div className="relative mb-8">
            <div className="absolute inset-0 bg-gradient-to-br from-violet-500 to-emerald-500 blur-2xl opacity-30 rounded-full" />
            <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-500 to-emerald-500">
              <Wallet size={48} className="text-white" />
            </div>
          </div>
          <h1 className="mb-3 text-3xl font-bold text-center">Финансы</h1>
          <p className="mb-2 text-center text-muted-foreground">
            Личный учёт доходов и расходов. Без регистрации, без облака — все данные хранятся только на вашем устройстве.
          </p>
          <div className="mb-8 flex flex-wrap gap-2 justify-center">
            {["Доходы и расходы", "Бюджеты", "Аналитика", "Регулярные платежи", "Экспорт CSV/JSON", "Оффлайн PWA"].map((f) => (
              <span key={f} className="rounded-full border border-border/60 px-3 py-1 text-xs text-muted-foreground">
                {f}
              </span>
            ))}
          </div>

          <div className="w-full space-y-3">
            <Button
              onClick={() => {
                addAccount({ name: "Наличные", type: "cash", color: "#10b981", balance: 0 });
                addAccount({ name: "Банковская карта", type: "card", color: "#8b5cf6", balance: 0 });
                toast_success("Созданы счета «Наличные» и «Карта»");
              }}
              className="w-full h-12 glow-violet"
              size="lg"
            >
              Начать с нуля
            </Button>
            <Button
              onClick={() => {
                loadDemo();
                toast_success("Демо-данные загружены — изучите приложение!");
              }}
              variant="outline"
              className="w-full h-12"
              size="lg"
            >
              Загрузить демо-данные
            </Button>
          </div>

          <p className="mt-8 text-xs text-muted-foreground text-center max-w-xs">
            Совет: добавьте приложение на главный экран через меню браузера, чтобы открывать как нативное.
          </p>
        </div>
      </div>
    );
  }

  // Не рендерим до гидратации — избегаем мигания
  if (!hydrated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw size={24} className="animate-spin text-muted-foreground" />
          <p className="text-xs text-muted-foreground">Загрузка…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <div className="flex-1 mx-auto w-full max-w-2xl flex flex-col">
        {/* Шапка */}
        <header className="glass safe-top sticky top-0 z-20 border-b border-border/40">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-emerald-500">
                <Wallet size={14} className="text-white" />
              </div>
              <span className="font-bold">Финансы</span>
              {tab !== "home" && (
                <span className="text-xs text-muted-foreground">· {tabLabel(tab)}</span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <OfflineStatus />
              <div className="text-xs text-muted-foreground capitalize">
                {format(new Date(), "d MMM", { locale: ru })}
              </div>
            </div>
          </div>
        </header>

        {/* Контент */}
        <main className="flex-1 px-4 pt-4 pb-32 animate-fade-up" key={tab}>
          {tab === "home" && (
            <Dashboard
              onAddTransaction={openAdd}
              onSelectTransaction={openEdit}
              onNavigate={handleNavigate}
            />
          )}
          {tab === "transactions" && (
            <TransactionsScreen
              onAddTransaction={openAdd}
              onSelectTransaction={openEdit}
            />
          )}
          {tab === "accounts" && <AccountsScreen />}
          {tab === "shop" && <ShopScreen />}
          {tab === "budgets" && <BudgetsScreen />}
          {tab === "analytics" && <AnalyticsScreen />}
          {tab === "recurring" && <RecurringScreen />}
          {tab === "more" && <MoreScreen />}
        </main>
      </div>

      {/* Дополнительные вкладки (Бюджеты, Регулярные) — горизонтальный скролл под шапкой */}
      {["budgets", "recurring"].includes(tab) && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-10 w-full max-w-2xl px-4">
          <div className="glass rounded-b-xl border border-t-0 border-border/40 p-2 flex gap-1">
            {SECONDARY_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                  tab === t.id ? "bg-primary/15 text-foreground" : "text-muted-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Нижняя навигация */}
      <nav className="fixed bottom-0 left-0 right-0 z-30">
        <div className="mx-auto max-w-2xl glass safe-bottom border-t border-border/40">
          <div className="grid grid-cols-6 gap-1 px-2 py-2">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex flex-col items-center gap-1 rounded-xl py-1.5 transition-all ${
                    isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon size={20} className={isActive ? "scale-110 transition-transform" : ""} />
                  <span className="text-[10px] font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* FAB на главной. На вкладке «Операции» отдельные кнопки дохода, расхода и перевода. */}
      {tab === "home" && (
        <Button
          onClick={() => openAdd("expense")}
          className="fixed bottom-20 right-4 h-14 w-14 rounded-full glow-violet z-30 shadow-xl"
          size="icon"
          aria-label="Добавить операцию"
        >
          <Plus size={24} />
        </Button>
      )}

      {/* Диалог транзакции */}
      <TransactionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialType={initialType}
        editing={editingTx}
      />
    </div>
  );
}

function tabLabel(tab: Tab): string {
  const map: Record<Tab, string> = {
    home: "Главная",
    transactions: "Операции",
    accounts: "Счета",
    shop: "Магазин",
    budgets: "Бюджеты",
    analytics: "Аналитика",
    recurring: "Регулярные",
    more: "Ещё",
  };
  return map[tab];
}

// Inline helper (sonner уже подключён глобально через Toaster)
function toast_success(msg: string) {
  // Динамический импорт, чтобы не тащить зависимость в SSR
  import("sonner").then((s) => s.toast.success(msg));
}
