import { apiClient } from "@/lib/api-client";
import { CONFIG } from "@/lib/config";
import { AnalysisService } from "@/services/analysis.service";
import { bearerHeaders } from "@/services/bearer";

export interface HistoryEntry {
  id: string;
  job_title?: string;
  company_name?: string;
  text: string;
  final_score: number;
  created_at: string;
  is_mock?: boolean;
  risk_label?: string;
  source_url?: string;
}

export function riskLevel(score: number) {
  if (score >= CONFIG.RISK_THRESHOLDS.HIGH_MIN) return "Yüksek";
  if (score > CONFIG.RISK_THRESHOLDS.LOW_MAX) return "Orta";
  return "Düşük";
}

export async function loadHistory(signal: AbortSignal): Promise<HistoryEntry[]> {
  if (CONFIG.USE_MOCK_DATA) {
    return AnalysisService.getSessionResults().map((entry) => ({
      id: entry.id,
      job_title: entry.job_title,
      company_name: entry.company_name,
      text: entry.posting_text,
      final_score: entry.risk_score,
      created_at: entry.analyzed_at,
      is_mock: true,
    }));
  }

  const response = await apiClient<{ items: HistoryEntry[] }>("/history", {
    headers: bearerHeaders(),
    cache: "no-store",
    signal,
  });
  if (!Array.isArray(response?.items) || response.items.some((item) =>
    !item || typeof item.id !== "string" || typeof item.text !== "string" ||
    !Number.isFinite(item.final_score) || item.final_score < 0 || item.final_score > 100 ||
    typeof item.created_at !== "string"
  )) throw new Error("Analiz geçmişi beklenen biçimde dönmedi.");

  return response.items;
}
