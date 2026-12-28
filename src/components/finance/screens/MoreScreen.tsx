"use client";

import { useRef, useState } from "react";
import { useFinanceStore } from "@/store/finance-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CategoryIcon } from "../CategoryIcon";
import { toast } from "sonner";
import {
  Download,
  Upload,
  Trash2,
  Sparkles,
  Wallet,
  Tag,
  Settings as SettingsIcon,
  Info,
  Github,
  Shield,
  Palette,
  Database,
  Store,
} from "lucide-react";
import type { CategoryKind } from "@/lib/finance/types";

export function MoreScreen() {
  const state = useFinanceStore();
  const updateSettings = useFinanceStore((s) => s.updateSettings);
  const exportData = useFinanceStore((s) => s.exportData);
  const importData = useFinanceStore((s) => s.importData);
  const importZenMoneyCSV = useFinanceStore((s) => s.importZenMoneyCSV);
  const resetAll = useFinanceStore((s) => s.resetAll);
  const loadDemo = useFinanceStore((s) => s.loadDemo);
  const addCategory = useFinanceStore((s) => s.addCategory);
  const deleteCategory = useFinanceStore((s) => s.deleteCategory);

  const fileRef = useRef<HTMLInputElement>(null);
  const csvFileRef = useRef<HTMLInputElement>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [catDialog, setCatDialog] = useState(false);
  const [catName, setCatName] = useState("");
  const [catKind, setCatKind] = useState<CategoryKind>("expense");
  const [catColor, setCatColor] = useState("#a855f7");
  const [catIcon, setCatIcon] = useState("Circle");

  const handleExportJSON = () => {
    const data = exportData();
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `finances-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Резервная копия сохранена");
  };

  const handleExportCSV = () => {
    const headers = ["Дата", "Тип", "Сумма_копейки", "Счёт", "Категория", "Заметка"];
    const rows = state.transactions.map((t) => {
      const account = state.accounts.find((a) => a.id === t.accountId)?.name || "";
      const cat = state.categories.find((c) => c.id === t.categoryId)?.name || "";
      const type = t.type === "income" ? "Доход" : t.type === "expense" ? "Расход" : "Перевод";
      return [t.date, type, t.amount, account, cat, (t.note || "").replace(/"/g, '""')];
    });
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${c}"`).join(","))
      .join("\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `finances-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV экспортирован");
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result as string;
      const ok = importData(content);
      if (ok) toast.success("Данные JSON объединены с существующими");
      else toast.error("Не удалось прочитать JSON-файл");
    };
    reader.onerror = () => toast.error("Ошибка чтения файла");
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleCSVImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = importZenMoneyCSV(ev.target?.result as string);
      if (!result) {
        toast.error("Не удалось распознать CSV. Поддерживается экспорт Zenmoney.");
      } else {
        toast.success(`Импортировано: ${result.imported}; пропущено повторов: ${result.skipped}; ошибок: ${result.errors}`);
      }
    };
    reader.onerror = () => toast.error("Ошибка чтения CSV");
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleAddCategory = () => {
    if (!catName.trim()) {
      toast.error("Введите название");
      return;
    }
    addCategory({ name: catName.trim(), kind: catKind, color: catColor, icon: catIcon });
    toast.success("Категория добавлена");
    setCatDialog(false);
    setCatName("");
  };

  const handleDeleteCategory = (id: string, name: string) => {
    deleteCategory(id);
    toast.success(`Категория «${name}» удалена`);
  };

  const stats = {
    accounts: state.accounts.length,
    transactions: state.transactions.length,
    categories: state.categories.length,
    budgets: state.budgets.length,
    recurring: state.recurring.length,
  };

  return (
    <div className="space-y-4 pb-4">
      <div>
        <h2 className="text-lg font-bold">Ещё</h2>
        <p className="text-xs text-muted-foreground">Настройки, данные и информация</p>
      </div>

      {/* Статистика */}
      <Card className="border-border/40 p-4">
        <div className="grid grid-cols-5 gap-2 text-center">
          <div>
            <div className="text-lg font-bold">{stats.accounts}</div>
            <div className="text-[10px] text-muted-foreground">счета</div>
          </div>
          <div>
            <div className="text-lg font-bold">{stats.transactions}</div>
            <div className="text-[10px] text-muted-foreground">операции</div>
          </div>
          <div>
            <div className="text-lg font-bold">{stats.categories}</div>
            <div className="text-[10px] text-muted-foreground">категории</div>
          </div>
          <div>
            <div className="text-lg font-bold">{stats.budgets}</div>
            <div className="text-[10px] text-muted-foreground">бюджеты</div>
          </div>
          <div>
            <div className="text-lg font-bold">{stats.recurring}</div>
            <div className="text-[10px] text-muted-foreground">регулярные</div>
          </div>
        </div>
      </Card>

      {/* Настройки */}
      <div className="space-y-2">
        <h3 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Настройки
        </h3>
        <Card className="border-border/40 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
                <SettingsIcon size={16} className="text-primary" />
              </span>
              <div>
                <div className="text-sm font-medium">Валюта</div>
                <div className="text-xs text-muted-foreground">Символ для отображения</div>
              </div>
            </div>
            <Select
              value={state.settings.currency}
              onValueChange={(v) => updateSettings({ currency: v as "RUB" | "USD" | "EUR" })}
            >
              <SelectTrigger className="w-24 bg-background/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="RUB">₽ Рубль</SelectItem>
                <SelectItem value="USD">$ Доллар</SelectItem>
                <SelectItem value="EUR">€ Евро</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </Card>
      </div>

      {/* Категории */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Категории
          </h3>
          <Button variant="ghost" size="sm" onClick={() => setCatDialog(true)}>
            <Tag size={14} className="mr-1.5" />
            Добавить
          </Button>
        </div>
        <Card className="border-border/40 p-4">
          <div className="mb-2 text-xs font-medium text-muted-foreground">Расходы</div>
          <div className="flex flex-wrap gap-2 mb-4">
            {state.categories.filter((c) => c.kind === "expense").map((c) => (
              <div
                key={c.id}
                className="group flex items-center gap-1.5 rounded-full border px-2.5 py-1"
                style={{ borderColor: `${c.color}55`, backgroundColor: `${c.color}12` }}
              >
                <CategoryIcon name={c.icon} color={c.color} size={12} />
                <span className="text-xs">{c.name}</span>
                <button
                  onClick={() => handleDeleteCategory(c.id, c.name)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 size={11} className="text-rose-400" />
                </button>
              </div>
            ))}
          </div>
          <div className="mb-2 text-xs font-medium text-muted-foreground">Доходы</div>
          <div className="flex flex-wrap gap-2">
            {state.categories.filter((c) => c.kind === "income").map((c) => (
              <div
                key={c.id}
                className="group flex items-center gap-1.5 rounded-full border px-2.5 py-1"
                style={{ borderColor: `${c.color}55`, backgroundColor: `${c.color}12` }}
              >
                <CategoryIcon name={c.icon} color={c.color} size={12} />
                <span className="text-xs">{c.name}</span>
                <button
                  onClick={() => handleDeleteCategory(c.id, c.name)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 size={11} className="text-rose-400" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Магазин */}
      <div className="space-y-2">
        <h3 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Магазин
        </h3>
        <Card className="border-border/40 divide-y divide-border/40">
          <a
            href="/shop.html"
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/30"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/15">
              <Store size={16} className="text-teal-400" />
            </span>
            <div className="flex-1">
              <div className="text-sm font-medium">Магазин — старая версия (shop.html)</div>
              <div className="text-xs text-muted-foreground">
                Появился нативный раздел «Магазин» — перенесите данные: Магазин → Отчёт → Импорт
              </div>
            </div>
          </a>
        </Card>
      </div>

      {/* Данные */}
      <div className="space-y-2">
        <h3 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Данные
        </h3>
        <Card className="border-border/40 divide-y divide-border/40">
          <button
            onClick={handleExportJSON}
            className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/30"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15">
              <Database size={16} className="text-emerald-400" />
            </span>
            <div className="flex-1">
              <div className="text-sm font-medium">Резервная копия (JSON)</div>
              <div className="text-xs text-muted-foreground">Сохранить все данные в файл</div>
            </div>
            <Download size={16} className="text-muted-foreground" />
          </button>
          <button
            onClick={handleExportCSV}
            className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/30"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15">
              <Download size={16} className="text-cyan-400" />
            </span>
            <div className="flex-1">
              <div className="text-sm font-medium">Экспорт в CSV</div>
              <div className="text-xs text-muted-foreground">Только транзакции, для Excel</div>
            </div>
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/30"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15">
              <Upload size={16} className="text-violet-400" />
            </span>
            <div className="flex-1">
              <div className="text-sm font-medium">Импорт данных — JSON</div>
              <div className="text-xs text-muted-foreground">Объединить резервную копию с текущими данными</div>
            </div>
            <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleImport} className="hidden" />
          </button>
          <button
            onClick={() => csvFileRef.current?.click()}
            className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/30"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15">
              <Upload size={16} className="text-cyan-400" />
            </span>
            <div className="flex-1">
              <div className="text-sm font-medium">Импорт данных — CSV</div>
              <div className="text-xs text-muted-foreground">Zenmoney: операции, счета и категории; без дубликатов</div>
            </div>
            <input ref={csvFileRef} type="file" accept=".csv,text/csv" onChange={handleCSVImport} className="hidden" />
          </button>
          <button
            onClick={() => {
              loadDemo();
              toast.success("Демо-данные загружены");
            }}
            className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/30"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15">
              <Sparkles size={16} className="text-amber-400" />
            </span>
            <div className="flex-1">
              <div className="text-sm font-medium">Загрузить демо-данные</div>
              <div className="text-xs text-muted-foreground">Пример счетов, операций и бюджетов</div>
            </div>
          </button>
          <button
            onClick={() => setResetOpen(true)}
            className="flex w-full items-center gap-3 p-4 text-left hover:bg-rose-500/10"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15">
              <Trash2 size={16} className="text-rose-400" />
            </span>
            <div className="flex-1">
              <div className="text-sm font-medium text-rose-400">Сбросить все данные</div>
              <div className="text-xs text-muted-foreground">Безвозвратно удалить всё</div>
            </div>
          </button>
        </Card>
      </div>

      {/* О приложении */}
      <div className="space-y-2">
        <h3 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          О приложении
        </h3>
        <Card className="border-border/40 p-4">
          <div className="flex items-start gap-3 mb-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-emerald-500">
              <Wallet size={20} className="text-white" />
            </span>
            <div>
              <div className="font-semibold">Финансы</div>
              <div className="text-xs text-muted-foreground">Версия 1.0 · PWA</div>
            </div>
          </div>
          <div className="space-y-2 text-xs text-muted-foreground">
            <div className="flex items-start gap-2">
              <Shield size={14} className="mt-0.5 shrink-0 text-emerald-400" />
              <p>Все данные хранятся локально на вашем устройстве. Никаких серверов и облака.</p>
            </div>
            <div className="flex items-start gap-2">
              <Info size={14} className="mt-0.5 shrink-0 text-cyan-400" />
              <p>Установите приложение на главный экран через меню браузера «Добавить на главный экран».</p>
            </div>
            <div className="flex items-start gap-2">
              <Palette size={14} className="mt-0.5 shrink-0 text-violet-400" />
              <p>Сделано на Next.js, Tailwind CSS, shadcn/ui. Работает оффлайн.</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Диалог добавления категории */}
      <Dialog open={catDialog} onOpenChange={setCatDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Новая категория</DialogTitle>
            <DialogDescription className="sr-only">Форма категории</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Название</Label>
              <Input
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Например: Хобби"
                className="bg-background/50"
              />
            </div>
            <div className="space-y-2">
              <Label>Тип</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["expense", "income"] as CategoryKind[]).map((k) => (
                  <button
                    key={k}
                    onClick={() => setCatKind(k)}
                    className={`rounded-xl border py-2 text-xs font-medium transition-all ${
                      catKind === k ? "border-primary bg-primary/10" : "border-border/60"
                    }`}
                  >
                    {k === "expense" ? "Расход" : "Доход"}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Цвет</Label>
              <div className="flex gap-2 flex-wrap">
                {["#a855f7", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899", "#3b82f6", "#64748b"].map((c) => (
                  <button
                    key={c}
                    onClick={() => setCatColor(c)}
                    className={`h-8 w-8 rounded-full border-2 transition-all ${
                      catColor === c ? "border-foreground scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Иконка (имя из lucide-react)</Label>
              <Input
                value={catIcon}
                onChange={(e) => setCatIcon(e.target.value)}
                placeholder="Например: ShoppingCart"
                className="bg-background/50"
              />
              <p className="text-xs text-muted-foreground">
                Названия иконок: lucide.dev/icons. По умолчанию — Circle.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleAddCategory} className="w-full">Добавить</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Подтверждение сброса */}
      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Сбросить все данные?</AlertDialogTitle>
            <AlertDialogDescription>
              Это удалит все счета, транзакции, бюджеты и регулярные платежи без возможности восстановления. Рекомендуем сначала сделать резервную копию.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                resetAll();
                toast.success("Данные сброшены");
              }}
              className="bg-rose-500 hover:bg-rose-600"
            >
              Сбросить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
