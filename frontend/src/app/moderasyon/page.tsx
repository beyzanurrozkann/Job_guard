"use client";

import { useCallback, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { loadReports, reportStatuses, updateReport, type ReportStatus } from "@/services/moderation.service";
import { useRoleQuery } from "@/services/use-role-query";

const roles = ["admin", "moderator"] as const;
const statuses = Object.entries(reportStatuses) as [ReportStatus, string][];

export default function ModerationPage() {
  const [filter, setFilter] = useState<ReportStatus | "">("");
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [updateError, setUpdateError] = useState("");
  const load = useCallback((signal: AbortSignal) => {
    return loadReports(filter, signal);
  }, [filter]);
  const { data, loading, error } = useRoleQuery(roles, load, revision);

  async function update(id: string, status: ReportStatus) {
    setSaving(true);
    setStatusMessage("");
    setUpdateError("");
    try {
      await updateReport(id, status);
      setRevision((value) => value + 1);
      setStatusMessage("Rapor durumu güncellendi.");
    } catch (error) {
      setUpdateError(error instanceof Error ? error.message : "Rapor güncellenemedi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell pageTitle="Moderasyon Merkezi" pageSubtitle="Şüpheli ilan bildirimlerini inceleyin">
      <section className="space-y-4">
        {(loading || data) && <label className="block text-sm">Rapor durumu
          <select className="ml-2 rounded-lg border border-zinc-700 bg-zinc-900 p-2" value={filter}
            onChange={(event) => setFilter(event.target.value as ReportStatus | "")}>
            <option value="">Tümü</option>
            {statuses.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>}
        {loading && <p role="status">Kuyruk yükleniyor…</p>}
        {error && <p role="alert" className="text-red-300">{error}</p>}
        {updateError && <p role="alert" className="text-red-300">{updateError}</p>}
        {statusMessage && <p role="status" className="text-emerald-400">{statusMessage}</p>}
        {data?.reports.length === 0 && <p>Bu filtreye uygun rapor yok.</p>}
        {data?.reports.map((report) => (
          <article key={report.id} className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
            <h2 className="font-semibold break-words">{report.reason}</h2>
            <p className="whitespace-pre-wrap break-words text-sm text-zinc-300">{report.snippet}</p>
            <p className="break-all text-xs text-zinc-400">{report.reported_by} · {report.timestamp}</p>
            <label className="block text-sm">Raporu güncelle
              <select value={report.status} disabled={saving} className="ml-2 rounded-lg border border-zinc-700 bg-zinc-900 p-2"
                onChange={(event) => void update(report.id, event.target.value as ReportStatus)}>
                {statuses.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
          </article>
        ))}
      </section>
    </AppShell>
  );
}
