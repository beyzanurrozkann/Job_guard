"use client";

import { useState } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/api-client";
import { AuthService } from "@/services/auth.service";
import { bearerHeaders } from "@/services/bearer";

export function ReportForm({ analysisId, text }: { analysisId: string; text: string }) {
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const user = AuthService.getCurrentUser();

  if (!user) return <Link href="/giris" className="text-sm text-emerald-400">İlan bildirmek için giriş yapın</Link>;

  return (
    <form className="space-y-3 border-t border-zinc-800 pt-4" onSubmit={async (event) => {
      event.preventDefault();
      if (!reason.trim() || status !== "idle") return;
      setStatus("sending");
      setError("");
      try {
        await apiClient("/report", {
          method: "POST", headers: bearerHeaders(),
          body: JSON.stringify({ analysis_id: analysisId, posting_snippet: text.slice(0, 200), reason: reason.trim() }),
        });
        setStatus("sent");
      } catch (error) {
        setError(error instanceof Error ? error.message : "Bildirim gönderilemedi.");
        setStatus("idle");
      }
    }}>
      <label className="block text-sm" htmlFor="report-reason">Şüpheli ilan bildirim nedeni</label>
      <textarea id="report-reason" className="w-full rounded-lg border border-zinc-700 bg-zinc-900 p-2" maxLength={500}
        value={reason} onChange={(event) => setReason(event.target.value)} disabled={status !== "idle"} required />
      <button className="rounded-lg bg-zinc-800 px-4 py-2 text-sm disabled:opacity-50"
        disabled={!reason.trim() || status !== "idle"}>{status === "sending" ? "Gönderiliyor…" : "Şüpheli ilanı bildir"}</button>
      {status === "sent" && <p role="status" className="text-emerald-400">Bildirim moderasyon kuyruğuna alındı.</p>}
      {error && <p role="alert" className="text-red-300">{error}</p>}
    </form>
  );
}
