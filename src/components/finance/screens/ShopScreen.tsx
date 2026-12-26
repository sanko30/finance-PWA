"use client";

import { useState } from "react";
import { ShopSale } from "./shop/ShopSale";
import { ShopProducts } from "./shop/ShopProducts";
import { ShopClients } from "./shop/ShopClients";
import { ShopReport } from "./shop/ShopReport";

type Sub = "sale" | "products" | "clients" | "report";

const SUB_TABS: Array<{ id: Sub; label: string }> = [
  { id: "sale", label: "Продажа" },
  { id: "products", label: "Товары" },
  { id: "clients", label: "Клиенты" },
  { id: "report", label: "Отчёт" },
];

export function ShopScreen() {
  const [sub, setSub] = useState<Sub>("sale");

  return (
    <div className="space-y-3">
      <div className="glass rounded-xl border border-border/40 p-2 flex gap-1">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setSub(t.id)}
            className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-all ${
              sub === t.id ? "bg-primary/15 text-foreground" : "text-muted-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {sub === "sale" && <ShopSale />}
      {sub === "products" && <ShopProducts />}
      {sub === "clients" && <ShopClients />}
      {sub === "report" && <ShopReport />}
    </div>
  );
}
