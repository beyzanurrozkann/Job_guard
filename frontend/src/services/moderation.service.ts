import { apiClient } from "@/lib/api-client";
import { bearerHeaders } from "@/services/bearer";

export const reportStatuses = { Pending: "Beklemede", Approved: "Onaylandı", Rejected: "Reddedildi" } as const;
export type ReportStatus = keyof typeof reportStatuses;

interface Report {
  id: string;
  snippet: string;
  reason: string;
  status: ReportStatus;
  reported_by: string;
  timestamp: string;
}

export function loadReports(status: ReportStatus | "", signal: AbortSignal) {
  const query = status ? `?status_filter=${encodeURIComponent(status)}` : "";
  return apiClient<{ total: number; reports: Report[] }>(`/reports${query}`, {
    cache: "no-store", headers: bearerHeaders(), signal,
  });
}

export function updateReport(id: string, status: ReportStatus) {
  return apiClient(`/reports/${encodeURIComponent(id)}`, {
    method: "PATCH", headers: bearerHeaders(), body: JSON.stringify({ status }),
  });
}

export function loadStatistics(signal: AbortSignal) {
  return apiClient<{
    total_analyses: number; high_risk_detected: number; medium_risk: number; low_risk: number;
    community_reports_count: number; model_version: string | null; model_recall: number | null;
    model_f1: number | null; model_pr_auc: number | null; average_response_ms: number | null;
  }>("/stats", { cache: "no-store", headers: bearerHeaders(), signal });
}
