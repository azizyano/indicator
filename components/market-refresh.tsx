"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "./ui/button";

export function MarketRefresh() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  async function refresh() {
    setPending(true);
    try {
      const result = await fetch("/api/markets/refresh", {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
      });
      if (!result.ok) {
        setMessage(
          result.status === 429
            ? "Try again in a minute."
            : "Refresh could not complete.",
        );
        return;
      }
      const { publishedAt } = await result.json();
      router.refresh();
      setMessage(
        publishedAt
          ? "Checked for new published data."
          : "Checking providers on the server.",
      );
    } catch {
      setMessage("Refresh could not complete.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="market-refresh">
      <Button variant="outline" onClick={refresh} disabled={pending}>
        <RefreshCw aria-hidden="true" />{" "}
        {pending ? "Checking…" : "Refresh data"}
      </Button>
      {message && (
        <span role="status" className="muted">
          {message}
        </span>
      )}
    </div>
  );
}
