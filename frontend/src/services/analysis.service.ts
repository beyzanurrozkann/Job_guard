import { apiClient } from "@/lib/api-client";
import { AuthService } from "@/services/auth.service";
import { bearerHeaders } from "@/services/bearer";
import { CONFIG } from "@/lib/config";
import { MOCK_SCENARIOS } from "@/mocks/demo-data";
import type { AnalysisResultData, CompanyVerificationData } from "@/mocks/demo-data";

interface AnalyzePayload {
  text: string;
  company_name?: string;
  source_url?: string;
}

interface AnalysisResponse {
  id: string;
  final_score: number;
  extracted_text?: string;
  evaluated_at?: string;
  breakdown?: { rule_score: number; ml_score: number; bert_score?: number; ml_available?: boolean; transformer_available?: boolean };
  company_verification?: CompanyVerificationData;
  reasons: { id: string; type: string; title: string; description: string }[];
}

function resultKey() {
  if (CONFIG.USE_MOCK_DATA) return "ilankontrol_results:demo";
  const user = AuthService.getCurrentUser();
  return user?.token && user.id ? `ilankontrol_results:user:${user.id}` : "ilankontrol_results:guest";
}

function getSessionResults(): AnalysisResultData[] {
  if (AuthService.getCurrentUser() && !CONFIG.USE_MOCK_DATA) return [];
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(resultKey()) ?? "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function saveResult(result: AnalysisResultData, key = resultKey(), token = AuthService.getCurrentUser()?.token): AnalysisResultData {
  if (key !== resultKey() || token !== AuthService.getCurrentUser()?.token) throw new Error("Oturum değişti. Analizi yeniden başlatın.");
  if (AuthService.getCurrentUser() && !CONFIG.USE_MOCK_DATA) return result;
  try {
    const results = getSessionResults();
    sessionStorage.setItem(key, JSON.stringify([result, ...results].slice(0, 20)));
  } catch {
    // Sonuç, depolama kullanılamadığında da analiz ekranında gösterilebilir.
  }
  return result;
}

function adaptResult(data: AnalysisResponse, payload?: AnalyzePayload): AnalysisResultData {
  if (!data.id || !Number.isFinite(data.final_score) || !Array.isArray(data.reasons)) {
    throw new Error("Analiz API’si beklenen sonuç biçimini döndürmedi.");
  }
  const score = Math.max(0, Math.min(100, data.final_score));
  const riskLevel = score >= CONFIG.RISK_THRESHOLDS.HIGH_MIN
    ? "high" : score > CONFIG.RISK_THRESHOLDS.LOW_MAX ? "medium" : "low";
  return {
    id: data.id,
    company_name: payload?.company_name || data.company_verification?.company_name,
    source_url: payload?.source_url,
    risk_score: score,
    risk_level: riskLevel,
    risk_label_tr: riskLevel === "high" ? "Yüksek Risk" : riskLevel === "medium" ? "Orta Risk" : "Düşük Risk",
    warnings: data.reasons.map((reason) => ({
      code: reason.id,
      severity: riskLevel,
      title: reason.title,
      description: reason.description,
      recommendation: "İlanı ve iletişim kanalını bağımsız olarak doğrulayın.",
    })),
    company_verification: data.company_verification,
    rule_score: data.breakdown?.rule_score,
    ml_score: data.breakdown?.ml_available === true ? data.breakdown.ml_score : undefined,
    bert_score: data.breakdown?.transformer_available === true ? data.breakdown.bert_score : undefined,
    analyzed_at: data.evaluated_at ?? new Date().toLocaleString("tr-TR"),
    posting_text: data.extracted_text ?? payload?.text ?? "",
    from_image: Boolean(data.extracted_text),
  };
}

export const AnalysisService = {
  getSessionResults,

  async loadResult(id: string, signal: AbortSignal): Promise<AnalysisResultData> {
    if (CONFIG.USE_MOCK_DATA || !AuthService.getCurrentUser()) {
      const local = getSessionResults().find((entry) => entry.id === id);
      if (!local) throw new Error("Analiz kaydı bulunamadı. Kayıtlı geçmiş için giriş yapın.");
      return local;
    }
    const detail = await apiClient<{
      id: string; final_score: number; text: string; created_at: string;
      company_name?: string; source_url?: string;
      company_verification?: CompanyVerificationData;
      explanation?: Pick<AnalysisResponse, "breakdown" | "reasons">;
    }>(`/history/${encodeURIComponent(id)}`, {
      headers: bearerHeaders(), signal, cache: "no-store",
    });
    return adaptResult({
      ...detail, evaluated_at: detail.created_at,
      breakdown: detail.explanation?.breakdown, reasons: detail.explanation?.reasons ?? [],
    }, { text: detail.text, company_name: detail.company_name, source_url: detail.source_url });
  },

  async analyzeJobPosting(payload: AnalyzePayload): Promise<AnalysisResultData> {
    const text = payload.text.trim();
    if (!text) throw new Error("Lütfen analiz edilecek bir ilan metni girin.");

    if (CONFIG.USE_MOCK_DATA) {
      const scenario = /iban|whatsapp|ücret/i.test(text) ? MOCK_SCENARIOS.HIGH_RISK : MOCK_SCENARIOS.LOW_RISK;
      return saveResult({
        ...scenario.result,
        id: crypto.randomUUID(),
        posting_text: text,
        company_name: payload.company_name || scenario.company,
        source_url: payload.source_url,
        analyzed_at: new Date().toLocaleString("tr-TR"),
        is_mock: true,
      });
    }

    const key = resultKey();
    const token = AuthService.getCurrentUser()?.token;
    const data = await apiClient<AnalysisResponse>("/analyze", {
      method: "POST",
      headers: bearerHeaders(false),
      body: JSON.stringify({ text }),
    });
    return saveResult(adaptResult(data, { ...payload, text }), key, token);
  },

  async analyzeJobPostingImage(file: File): Promise<AnalysisResultData> {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
      throw new Error("En fazla 5 MiB boyutunda bir PNG, JPEG veya WebP görseli seçin.");
    }

    if (CONFIG.USE_MOCK_DATA) {
      throw new Error("Demo modunda OCR çalıştırılmaz. Metin analizi örneklerini kullanabilirsiniz.");
    }

    const key = resultKey();
    const token = AuthService.getCurrentUser()?.token;
    const formData = new FormData();
    formData.append("file", file);
    const data = await apiClient<AnalysisResponse>("/analyze-image", { method: "POST", body: formData, headers: bearerHeaders(false) });
    if (!data.extracted_text?.trim() || data.extracted_text.startsWith("Ekran Görüntüsü Analizi (Vision OCR).")) {
      throw new Error("OCR hizmeti görselden okunmuş bir ilan metni döndürmedi.");
    }
    return saveResult(adaptResult(data), key, token);
  },
};
