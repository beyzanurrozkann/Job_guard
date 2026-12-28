"use client";

import { AppShell } from "@/components/layout/app-shell";
import { loadStatistics } from "@/services/moderation.service";
import { useRoleQuery } from "@/services/use-role-query";

const roles = ["admin"] as const;
const percent = new Intl.NumberFormat("tr-TR", { style: "percent", maximumFractionDigits: 1 });
const metric = (value: number | null) => value == null ? "Ölçüm yok" : percent.format(value);

export default function AdminPage() {
  const { data, loading, error } = useRoleQuery(roles, loadStatistics);
  const metrics = data && [
    ["Toplam analiz", data.total_analyses], ["Yüksek risk", data.high_risk_detected],
    ["Orta risk", data.medium_risk], ["Düşük risk", data.low_risk],
    ["Topluluk bildirimi", data.community_reports_count],
    ["Ortalama yanıt süresi", data.average_response_ms == null ? "Ölçüm yok" : `${data.average_response_ms} ms`],
    ["Model", data.model_version ?? "Kullanılamıyor"], ["Model duyarlılığı", metric(data.model_recall)],
    ["Model F1", metric(data.model_f1)], ["Model PR-AUC", metric(data.model_pr_auc)],
  ];
  return (
    <AppShell pageTitle="Yönetim Paneli" pageSubtitle="Sistem istatistikleri ve model performansı">
      {loading && <p role="status">İstatistikler yükleniyor…</p>}
      {error && <p role="alert" className="text-red-300">{error}</p>}
      {metrics && <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map(([label, value]) => <div key={label} className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
          <dt className="text-sm text-zinc-400">{label}</dt>
          <dd className="mt-2 break-words text-lg font-semibold text-emerald-400">{value}</dd>
        </div>)}
      </dl>}
    </AppShell>
  );
}
