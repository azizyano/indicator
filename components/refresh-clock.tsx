"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Refresh the server data without resetting chart ranges or scenario controls.
// Timers can pause in sleeping tabs, so also check when the tab becomes visible.
export function RefreshClock({
  hourly = false,
  published = false,
}: {
  hourly?: boolean;
  published?: boolean;
}) {
  const router = useRouter();
  useEffect(() => {
    const interval = published ? 300_000 : hourly ? 3_600_000 : 86_400_000;
    let period = Math.floor(Date.now() / interval);
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const now = Date.now();
      const current = Math.floor(now / interval);
      if (current !== period) {
        period = current;
        router.refresh();
      }
      timer = window.setTimeout(schedule, (period + 1) * interval - now + 1000);
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    window.addEventListener("pageshow", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("pageshow", schedule);
    };
  }, [hourly, published, router]);
  return null;
}
