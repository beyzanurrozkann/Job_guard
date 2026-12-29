"use client";

import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { riskLevel } from "@/services/history.service";
import { useAnalysisHistory } from "@/services/use-analysis-history";

export default function HistoryPage() {
  const { items, error, loading } = useAnalysisHistory();
  const [search, setSearch] = useState("");
  const [risk, setRisk] = useState("");
  const query = search.trim().toLocaleLowerCase("tr-TR");
  const visible = items.filter((item) =>
    (!risk || riskLevel(item.final_score) === risk) &&
    [item.job_title, item.company_name, item.text].some((value) =>
      (value ?? "").toLocaleLowerCase("tr-TR").includes(query),
    ),
  );

  return (
    <AppShell pageTitle="Analiz Geçmişim" pageSubtitle="İlan analizlerinizi inceleyin">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-4">
          <label className="space-x-2">İlan ara
            <input className="rounded border border-zinc-700 p-2" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <label className="space-x-2">Risk seviyesi
            <select className="rounded border border-zinc-700 bg-zinc-900 p-2" value={risk} onChange={(event) => setRisk(event.target.value)}>
              <option value="">Tümü</option>
              <option>Düşük</option><option>Orta</option><option>Yüksek</option>
            </select>
          </label>
        </div>
        {loading && <p role="status">Analiz geçmişi yükleniyor…</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && !visible.length && <p>{items.length ? "Aramanıza uygun analiz bulunamadı." : "Henüz analiz kaydınız yok."}</p>}
        {visible.map((item) => (
          <details key={item.id} className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
            <summary className="cursor-pointer">
              {item.job_title || item.company_name || "İlan analizi"} · {riskLevel(item.final_score)} risk ({item.final_score}/100) · {item.created_at}
              {item.is_mock && " · Demo"}
            </summary>
            <p className="mt-3 whitespace-pre-wrap break-words">{item.text}</p>
            <Link className="mt-3 inline-block text-emerald-400" href={`/analiz?id=${encodeURIComponent(item.id)}`}>Analiz detayları</Link>
          </details>
        ))}
      </div>
    </AppShell>
  );
}
