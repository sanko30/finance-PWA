"use client";

import { useEffect } from "react";

/**
 * Регистрирует service worker для оффлайн-работы PWA.
 * SW кеширует статику приложения и отдаёт её при отсутствии сети.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;

    const register = async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      } catch (err) {
        console.warn("SW registration failed:", err);
      }
    };

    register();
  }, []);

  return null;
}
