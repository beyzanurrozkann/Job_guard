'use client';

import Image from "next/image";
import { useAnalysisHistory } from "@/services/use-analysis-history";
import { riskLevel } from "@/services/history.service";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import {
  Sparkles,
  History,
  Send,
  X,
} from "lucide-react";
import { AuthService } from "@/services/auth.service";
import { AnalysisService } from "@/services/analysis.service";
import { AnalysisResultData, MOCK_SCENARIOS } from "@/mocks/demo-data";

export default function PanelPage() {
  const router = useRouter();
  const [inputText, setInputText] = useState("");
  const [pastedImage, setPastedImage] = useState<File | null>(null);
  const [pastedImagePreview, setPastedImagePreview] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const history = useAnalysisHistory();
  const [recentAnalyses, setRecentAnalyses] = useState<AnalysisResultData[]>([]);
  const [hasSession, setHasSession] = useState(false);
  useEffect(() => {
    const syncResults = () => {
      setHasSession(Boolean(AuthService.getCurrentUser()));
      setRecentAnalyses(AnalysisService.getSessionResults());
    };
    syncResults();
    window.addEventListener("storage", syncResults);
    return () => window.removeEventListener("storage", syncResults);
  }, []);

  const charCount = inputText.length;

  useEffect(() => {
    const preview = pastedImage ? URL.createObjectURL(pastedImage) : null;
    const syncPreview = () => setPastedImagePreview(preview);
    syncPreview();
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [pastedImage]);

  // Pano (Ctrl+V) ile Ekran Görüntüsü Yakalama
  const handleProcessPastedImage = (file: File) => {
    setPastedImage(file);
  };

  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.startsWith("image/")) {
            const file = items[i].getAsFile();
            if (file) {
              e.preventDefault();
              handleProcessPastedImage(file);
              break;
            }
          }
        }
      }
    };

    window.addEventListener("paste", handleGlobalPaste);
    return () => window.removeEventListener("paste", handleGlobalPaste);
  }, []);

  const handleQuickAnalyze = async () => {
    const text = inputText.trim();
    if (!pastedImage && !text) {
      setError("Lütfen analiz edilecek bir ilan metni girin veya ekran görüntüsü seçin.");
      return;
    }

    setError(null);
    setIsAnalyzing(true);
    try {
      const result = pastedImage
        ? await AnalysisService.analyzeJobPostingImage(pastedImage)
        : await AnalysisService.analyzeJobPosting({ text });
      router.push(`/analiz?id=${encodeURIComponent(result.id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analiz sırasında bir hata oluştu.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLoadSample = (sampleText: string) => {
    setInputText(sampleText);
    setPastedImage(null);
  };

  return (
    <AppShell
      pageTitle="Kullanıcı Paneli"
      pageSubtitle="Bu oturumdaki analiz özeti, risk istatistikleri ve hızlı ilan inceleme merkezi"
    >
      <div className="space-y-8">
        {error && <p role="alert" className="rounded-xl border border-red-800 p-3 text-sm text-red-300">{error}</p>}

        {/* 1. Özet Kartları (Summary Cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-col justify-between">
            <span className="text-xs text-zinc-400">Gösterilen Analizler</span>
            <div className="my-2">
              <span className="text-3xl font-extrabold font-mono text-white">
                {history.loading || (hasSession && history.error) ? "—" : hasSession ? history.items.length : recentAnalyses.length}
              </span>
            </div>
            <span className="text-[11px] text-zinc-500">{hasSession ? "Geçmişten alınan son kayıtlar" : "Bu tarayıcı oturumundaki analizler"}</span>
          </div>

          <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-col justify-between">
            <span className="text-xs text-red-400">Yüksek Riskli İlanlar</span>
            <div className="my-2">
              <span className="text-3xl font-extrabold font-mono text-red-400">
                {history.loading || (hasSession && history.error) ? "—" : hasSession ? history.items.filter((item) => riskLevel(item.final_score) === "Yüksek").length : recentAnalyses.filter((item) => item.risk_level === "high").length}
              </span>
            </div>
            <span className="text-[11px] text-zinc-500">Kritik sahtecilik emareleri tespit edilenler</span>
          </div>

          <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-col justify-between">
            <span className="text-xs text-zinc-400">Son Analiz Tarihi</span>
            <div className="my-2">
              <span className="text-sm font-bold font-mono text-emerald-400 line-clamp-1">
                {history.loading || (hasSession && history.error) ? "—" : (history.items[0]?.created_at ?? recentAnalyses[0]?.analyzed_at ?? "Henüz analiz yok")}
              </span>
            </div>
            <span className="text-[11px] text-zinc-500">Son gerçekleştirilen işlem</span>
          </div>
        </div>

        {/* 2. Hızlı İlan Analiz Giriş Alanı */}
        <div className="p-6 md:p-8 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              Hızlı İş İlanı Analizi
            </h3>

            {/* Örnek İlan Butonları */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleLoadSample(MOCK_SCENARIOS.HIGH_RISK.text)}
                className="px-2.5 py-1 rounded-lg bg-red-950/40 border border-red-900/50 text-red-300 hover:bg-red-900/40 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Şüpheli İlan Örneği
              </button>
              <button
                type="button"
                onClick={() => handleLoadSample(MOCK_SCENARIOS.LOW_RISK.text)}
                className="px-2.5 py-1 rounded-lg bg-emerald-950/40 border border-emerald-900/50 text-emerald-300 hover:bg-emerald-900/40 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Güvenli İlan Örneği
              </button>
            </div>
          </div>

          {/* Pano'dan Ekran Görüntüsü Yapıştırıldıysa Önizleme */}
          {pastedImagePreview && (
            <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/40 flex items-center justify-between animate-in fade-in">
              <div className="flex items-center gap-3">
                <Image
                  unoptimized
                  width={640}
                  height={360}
                  src={pastedImagePreview}
                  alt="Pano Ekran Görüntüsü"
                  className="w-14 h-14 object-cover rounded-lg border border-emerald-500/30"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">
                      {pastedImage?.name || "Pano Ekran Görüntüsü"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                      Ctrl+V Algılandı
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400">
                    Ekran görüntüsü hazır. Aşağıdaki butona tıklayarak doğrudan OCR ve risk analizini başlatabilirsiniz.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPastedImage(null);
                }}
                className="p-1.5 text-zinc-400 hover:text-red-400 cursor-pointer"
                title="Görseli Kaldır"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="relative">
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onPaste={(e) => {
                const items = e.clipboardData?.items;
                if (items) {
                  for (let i = 0; i < items.length; i++) {
                    if (items[i].type.startsWith("image/")) {
                      const file = items[i].getAsFile();
                      if (file) {
                        e.preventDefault();
                        handleProcessPastedImage(file);
                        break;
                      }
                    }
                  }
                }
              }}
              placeholder="İncelenmesini istediğiniz iş ilanı metnini buraya yazın veya ekran görüntüsünü doğrudan Ctrl+V ile yapıştırın..."
              rows={5}
              className="w-full p-4 rounded-xl bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-200 outline-none focus:border-emerald-500/50 transition-colors leading-relaxed"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-mono text-emerald-400">
                {charCount} karakter
              </span>
              {pastedImage && (
                <span className="text-emerald-400 text-[11px] font-semibold flex items-center gap-1">
                  ✓ 1 Ekran Görüntüsü Ekli
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {(inputText || pastedImage) && (
                <button
                  type="button"
                  onClick={() => {
                    setInputText("");
                    setPastedImage(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-zinc-400 hover:text-white text-xs cursor-pointer"
                >
                  Temizle
                </button>
              )}

              <button
                type="button"
                onClick={handleQuickAnalyze}
                disabled={isAnalyzing}
                className={`px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  isAnalyzing
                    ? "bg-zinc-800 text-zinc-400 cursor-wait"
                    : "bg-emerald-500 text-black hover:bg-emerald-400 shadow-lg shadow-emerald-500/20 active:scale-95"
                }`}
              >
                {isAnalyzing ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                    <span>Değerlendiriliyor...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>{pastedImage ? "Ekran Görüntüsünü Analiz Et" : "İlanı Analiz Et"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* 3. Son Analizler Listesi */}
        <div className="p-6 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-400" />
              Son İncelediğiniz İlanlar
            </h3>
          </div>

          <Link href="/gecmisim" className="text-sm text-emerald-400">Analiz geçmişini aç</Link>
          {history.loading && <p role="status">Geçmiş yükleniyor…</p>}
          {hasSession && history.error && <p role="alert">{history.error}</p>}
          {history.items.length > 0 && (
            <ul className="space-y-2 text-sm">
              {history.items.slice(0, 5).map((item) => (
                <li key={item.id}><Link className="text-emerald-400 hover:underline" href={`/analiz?id=${encodeURIComponent(item.id)}`}>{item.job_title || item.company_name || "İlan analizi"} · {item.final_score}/100 · {item.created_at}{item.is_mock && " · Demo"}</Link></li>
              ))}
            </ul>
          )}
          {history.loading || history.items.length > 0 || (hasSession && history.error) ? null : recentAnalyses.length === 0 ? (
            <div className="py-8 text-center text-zinc-500 text-xs">
              Henüz bu oturumda tamamlanmış analiziniz bulunmuyor. Yukarıdaki alandan ilk ilanınızı analiz edebilirsiniz.
            </div>
          ) : (
            <div className="divide-y divide-zinc-900">
              {recentAnalyses.slice(0, 5).map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-white text-xs block truncate">
                      {item.job_title || "İş İlanı"}
                    </span>
                    <span className="text-[11px] text-zinc-500 font-mono">
                      {item.company_name} · {item.analyzed_at}{item.is_mock && " · Demo"}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                        item.risk_level === "high"
                          ? "bg-red-500/10 border-red-500/30 text-red-400"
                          : item.risk_level === "medium"
                          ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                          : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                      }`}
                    >
                      {item.risk_score} / 100 ({item.risk_label_tr})
                    </span>

                    <Link
                      href={`/analiz?id=${item.id}`}
                      className="px-3 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800"
                    >
                      Detaylar
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </AppShell>
  );
}
