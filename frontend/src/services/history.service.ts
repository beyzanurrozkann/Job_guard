import { apiClient } from "@/lib/api-client";
import { CONFIG } from "@/lib/config";
import { AnalysisService } from "@/services/analysis.service";
import { AuthService } from "@/services/auth.service";

export interface HistoryEntry {
  id: string;
  job_title?: string;
  company_name?: string;
  text: string;
  final_score: number;
  created_at: string;
  is_mock?: boolean;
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

  const user = AuthService.getCurrentUser();
  if (!user?.id || !user.token) throw new Error("Analiz geçmişi için doğrulanmış bir oturum gerekiyor.");

  // Enable only once FastAPI checks every returned record against the authenticated principal.
  if (process.env.NEXT_PUBLIC_AUTHORIZED_HISTORY !== "true") {
    throw new Error("Analiz geçmişi, sunucu tarafında erişim doğrulaması hazır olduğunda açılacak.");
  }

  const query = new URLSearchParams({ user_id: user.id });
  const response = await apiClient<{ items: HistoryEntry[] }>(`/history?${query}`, {
    headers: { Authorization: `Bearer ${user.token}` },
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
