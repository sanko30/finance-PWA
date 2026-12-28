"use client";

import { useEffect, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";

export function OfflineStatus() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return (
    <div
      className={`flex items-center gap-1 text-[11px] ${online ? "text-emerald-400" : "text-amber-400"}`}
      role="status"
      aria-live="polite"
      title={online ? "Подключение к интернету есть" : "Нет интернета — данные сохраняются на устройстве"}
    >
      {online ? <Wifi size={14} /> : <WifiOff size={14} />}
      <span className="hidden sm:inline">{online ? "Онлайн" : "Офлайн"}</span>
    </div>
  );
}
