"use client";

import { useMemo } from "react";
import * as LucideIcons from "lucide-react";
import type { LucideProps } from "lucide-react";

/**
 * Динамически рендерит иконку по имени из lucide-react.
 * Если иконка не найдена, возвращает запасную.
 */
export function CategoryIcon({
  name,
  color,
  size = 20,
  className,
}: {
  name: string;
  color?: string;
  size?: number;
  className?: string;
}) {
  const Icon = useMemo(() => {
    const lib = LucideIcons as Record<string, React.ComponentType<LucideProps>>;
    return lib[name] || lib.Circle;
  }, [name]);

  return (
    <span
      className="inline-flex items-center justify-center rounded-full shrink-0"
      style={{
        backgroundColor: color ? `${color}22` : "transparent",
        width: size + 16,
        height: size + 16,
      }}
    >
      <Icon size={size} color={color} strokeWidth={2.2} className={className} />
    </span>
  );
}

export const ACCOUNT_ICONS: Record<string, React.ComponentType<LucideProps>> = {
  cash: LucideIcons.Banknote,
  card: LucideIcons.CreditCard,
  savings: LucideIcons.PiggyBank,
  credit: LucideIcons.Landmark,
};
