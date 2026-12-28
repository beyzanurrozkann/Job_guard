'use client';

import Image from "next/image";
import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import {
  Sparkles,
  AlertTriangle,
  Building2,
  Globe,
  Send,
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  X,
  Info,
} from "lucide-react";
import { ReportForm } from "@/components/report-form";
import { AnalysisService } from "@/services/analysis.service";
import { AnalysisResultData, MOCK_SCENARIOS } from "@/mocks/demo-data";

function AnalizContent() {
  const searchParams = useSearchParams();
  const existingId = searchParams.get("id");

  const [activeTab, setActiveTab] = useState<"text" | "image">("text");
  const [inputText, setInputText] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const analyzing = React.useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResultData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  useEffect(() => {
    let request: AbortController | undefined;
    function refresh() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      setResult(null);
      setError(null);
      setInputText("");
      setCompanyName("");
      setSourceUrl("");
      setSelectedImage(null);
      setPasteNotice(null);
      setDetailLoading(Boolean(existingId));
      if (!existingId) return;
      void AnalysisService.loadResult(existingId, controller.signal).then((found) => {
        if (controller.signal.aborted) return;
        setResult(found);
        setInputText(found.posting_text);
        setCompanyName(found.company_name ?? "");
        setSourceUrl(found.source_url ?? "");
      }).catch((err: unknown) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Analiz kaydı alınamadı.");
      }).finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    }
    queueMicrotask(() => { if (!request) refresh(); });
    window.addEventListener("storage", refresh);
    return () => {
      request ??= new AbortController();
      request.abort();
      window.removeEventListener("storage", refresh);
    };
  }, [existingId]);

  useEffect(() => {
    const preview = selectedImage ? URL.createObjectURL(selectedImage) : null;
    const syncPreview = () => setImagePreviewUrl(preview);
    syncPreview();
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [selectedImage]);

  const processImageFile = React.useCallback(async (file: File) => {
    if (analyzing.current) return;
    analyzing.current = true;
    setSelectedImage(file);
    setActiveTab("image");
    setError(null);
    setIsAnalyzing(true);
    setResult(null);
    setPasteNotice("Ekran görüntüsü alındı. Analiz isteği gönderiliyor…");

    try {
      const res = await AnalysisService.analyzeJobPostingImage(file);
      setResult(res);
      if (res.posting_text) setInputText(res.posting_text);
      if (res.company_name && res.company_name !== "Görselden Tespit Edildi") {
        setCompanyName(res.company_name);
      }
      setPasteNotice(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Görsel analizi sırasında hata oluştu.");
      setPasteNotice(null);
    } finally {
      analyzing.current = false;
      setIsAnalyzing(false);
    }
  }, []);

  // Pano (Ctrl+V) Ekran Görüntüsü Dinleyicisi
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.startsWith("image/")) {
            const file = items[i].getAsFile();
            if (file) {
              e.preventDefault();
              processImageFile(file);
              break;
            }
          }
        }
      }
    };

    window.addEventListener("paste", handleGlobalPaste);
    return () => window.removeEventListener("paste", handleGlobalPaste);
  }, [processImageFile]);

  const charCount = inputText.length;

  const handleAnalyzeText = async () => {
    if (analyzing.current || detailLoading) return;
    const text = inputText.trim();
    if (!text) {
      setError("Lütfen analiz edilecek bir ilan metni girin veya yukarıdaki hazır örneklerden birini seçin.");
      return;
    }
    analyzing.current = true;
    setError(null);
    setIsAnalyzing(true);
    setResult(null);

    try {
      const res = await AnalysisService.analyzeJobPosting({
        text,
        company_name: companyName.trim() || undefined,
        source_url: sourceUrl.trim() || undefined,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analiz sırasında bir hata oluştu.");
    } finally {
      analyzing.current = false;
      setIsAnalyzing(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      void processImageFile(e.target.files[0]);
      e.target.value = "";
    }
  };

  const handleLoadSample = (sample: { text: string; company: string }) => {
    setActiveTab("text");
    setInputText(sample.text);
    setCompanyName(sample.company);
    setSourceUrl("");
  };

  return (
    <AppShell
      pageTitle="İş İlanı Güvenlik Analizi"
      pageSubtitle="Metin veya ekran görüntüsü üzerinden kural motoru ve makine öğrenmesi destekli risk değerlendirmesi"
    >
      <div className="space-y-8">
        {error && <p role="alert" className="rounded-xl border border-red-800 p-3 text-sm text-red-300">{error}</p>}

        {/* Pano (Ctrl+V) Bildirimi */}
        {pasteNotice && (
          <div className="p-3.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between shadow-lg shadow-emerald-500/10 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
              <span className="font-semibold">{pasteNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setPasteNotice(null)}
              className="text-zinc-400 hover:text-white p-1 rounded-lg"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Giriş Seçenekleri (Tabs: Metin / Ekran Görüntüsü) */}
        <div className="p-6 md:p-8 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-900">
            <div className="flex items-center gap-2 p-1 rounded-xl bg-zinc-900 border border-zinc-800 w-fit">
              <button
                type="button"
                onClick={() => setActiveTab("text")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "text"
                    ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Metin Girişi ile Analiz
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("image")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "image"
                    ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Ekran Görüntüsü (OCR) Yükle / Yapıştır
              </button>
            </div>

            {/* Hızlı örnekler */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleLoadSample(MOCK_SCENARIOS.HIGH_RISK)}
                className="px-2.5 py-1 rounded-lg bg-red-950/40 border border-red-900/50 text-red-300 hover:bg-red-900/40 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Şüpheli İlan Örneği
              </button>
              <button
                type="button"
                onClick={() => handleLoadSample(MOCK_SCENARIOS.LOW_RISK)}
                className="px-2.5 py-1 rounded-lg bg-emerald-950/40 border border-emerald-900/50 text-emerald-300 hover:bg-emerald-900/40 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Güvenli İlan Örneği
              </button>
            </div>
          </div>

          {activeTab === "text" ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  İş İlanı Metni <span className="text-red-400">*</span>
                </label>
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
                            processImageFile(file);
                            break;
                          }
                        }
                      }
                    }
                  }}
                  placeholder="İncelemek istediğiniz iş ilanının metnini buraya yapıştırın (İpucu: Görsel panonuzdaysa doğrudan Ctrl+V ile yapıştırabilirsiniz)..."
                  rows={6}
                  className="w-full p-4 rounded-xl bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-200 outline-none focus:border-emerald-500/50 transition-colors leading-relaxed"
                />
              </div>

              {/* Opsiyonel Alanlar: Şirket Adı & Kaynak URL */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-zinc-400 mb-1">Şirket Adı (İsteğe Bağlı)</label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500" />
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Örn: ABC Lojistik A.Ş."
                      className="w-full p-2.5 pl-9 rounded-xl bg-zinc-900 border border-zinc-800 text-white outline-none focus:border-emerald-500/50"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">İlan Kaynak URL&apos;si (Metadata / İsteğe Bağlı)</label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500" />
                    <input
                      type="url"
                      value={sourceUrl}
                      onChange={(e) => setSourceUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full p-2.5 pl-9 rounded-xl bg-zinc-900 border border-zinc-800 text-white outline-none focus:border-emerald-500/50"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-emerald-400 font-bold">
                    {charCount} karakter
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {inputText && (
                    <button
                      type="button"
                      onClick={() => {
                        setInputText("");
                        setResult(null);
                      }}
                      className="px-3 py-1.5 text-zinc-400 hover:text-white cursor-pointer"
                    >
                      Temizle
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleAnalyzeText}
                    disabled={isAnalyzing || detailLoading}
                    className={`px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all cursor-pointer ${
                      isAnalyzing
                        ? "bg-zinc-800 text-zinc-400 cursor-wait"
                        : "bg-emerald-500 text-black hover:bg-emerald-400 shadow-lg shadow-emerald-500/20 active:scale-95"
                    }`}
                  >
                    {isAnalyzing ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                        <span>İlan Değerlendiriliyor...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Analizi Başlat</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Pano (Ctrl+V) Kısayol Bilgilendirmesi */}
              <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-900/50 flex items-center gap-3 text-xs text-zinc-300">
                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex-shrink-0">
                  <ImageIcon className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-white block">Pano (Ctrl+V) ile Anında Yapıştırma Desteği</span>
                  <span className="text-[11px] text-zinc-400">
                    Ekran görüntüsü aldıktan sonra (<kbd className="px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-300 font-mono text-[10px]">Win + Shift + S</kbd> veya PrintScreen), herhangi bir yere tıklamadan doğrudan <kbd className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-800 text-emerald-300 font-mono text-[10px]">Ctrl + V</kbd> tuşlarına basarak görseli sayfaya anında yapıştırabilirsiniz.
                  </span>
                </div>
              </div>

              <div
                className="p-8 border-2 border-dashed border-zinc-800 rounded-2xl flex flex-col items-center justify-center text-center space-y-3 bg-zinc-900/30"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  const file = event.dataTransfer.files[0];
                  if (file) void processImageFile(file);
                }}
              >
                <div className="p-3 rounded-full bg-emerald-500/10 text-emerald-400">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <span className="font-bold text-white text-xs block">
                    İş İlanı Ekran Görüntüsünü Sürükleyin, Seçin veya Ctrl+V ile Yapıştırın
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    PNG, JPG veya WEBP formatındaki WhatsApp, Telegram veya ilan siteleri görüntüleri
                  </span>
                </div>
                <label className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-zinc-200 hover:text-white hover:bg-zinc-800 cursor-pointer focus-within:ring-2 focus-within:ring-emerald-400">
                  <span>Görsel Dosyası Seç</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageUpload}
                    disabled={isAnalyzing || detailLoading}
                    className="sr-only"
                  />
                </label>
              </div>

              {imagePreviewUrl && (
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Image
                  unoptimized
                  width={640}
                  height={360}
                      src={imagePreviewUrl}
                      alt="Önizleme"
                      className="w-14 h-14 object-cover rounded-lg border border-zinc-800"
                    />
                    <div>
                      <span className="text-xs font-bold text-white block">
                        {selectedImage?.name || "Pano Ekran Görüntüsü"}
                      </span>
                      <span className="text-[10px] text-emerald-400 font-medium">
                        Görsel önizlemesi hazır
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedImage(null);

                      setResult(null);
                    }}
                    className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. Sonuç Alanı (Risk Gauge, Uyarılar & Etik Dil) */}
        {detailLoading && <p role="status">Analiz kaydı yükleniyor…</p>}
        {result && (
          <div className="p-6 md:p-8 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-6">

            {result.is_mock && (
              <p role="status" className="text-sm text-amber-300">
                Demo sonucu. Canlı API veya OCR çalıştırılmadı.
              </p>
            )}
            {/* Risk Skoru Göstergesi (Horizontal Gauge & Score Card) */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-zinc-900">
              <div className="space-y-1">
                <span className="text-xs font-mono text-zinc-400 uppercase tracking-wider">
                  Risk Değerlendirmesi
                </span>
                <div className="flex items-baseline gap-3">
                  <span
                    className={`text-4xl md:text-5xl font-black font-mono ${
                      result.risk_level === "high"
                        ? "text-red-400"
                        : result.risk_level === "medium"
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {result.risk_score}
                    <span className="text-lg text-zinc-600 font-normal"> / 100</span>
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      result.risk_level === "high"
                        ? "bg-red-500/10 border-red-500/30 text-red-400"
                        : result.risk_level === "medium"
                        ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                        : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                    }`}
                  >
                    {result.risk_label_tr}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 max-w-lg mt-1">
                  {result.risk_level === "high"
                    ? "Bu ilan yüksek risk göstergeleri içeriyor. Adımları tamamlamadan önce uyarıları dikkatle inceleyin."
                    : result.risk_level === "medium"
                    ? "İlanda orta derecede şüpheli bazı kalıplar tespit edildi; doğrulama yapılması önerilir."
                    : "İlanda bilinen şüpheli sahtecilik kalıplarına rastlanmadı."}
                </p>
              </div>

              {/* Model Döküm Göstergesi */}
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono bg-zinc-900/60 p-4 rounded-xl border border-zinc-800/80">
                <div>
                  <span className="text-[10px] text-zinc-500 block">Kural Motoru</span>
                  <span className="text-sm font-bold text-white">{result.rule_score ?? "Kayıt yok"}</span>
                </div>
                <div className="w-[1px] h-8 bg-zinc-800" />
                <div>
                  <span className="text-[10px] text-zinc-500 block">EMSCAD ML</span>
                  <span className="text-sm font-bold text-white">{result.ml_score ?? "Kullanılamıyor"}</span>
                </div>
                <div className="w-[1px] h-8 bg-zinc-800" />
                <div>
                  <span className="text-[10px] text-zinc-500 block">BERT</span>
                  <span className="text-xs font-bold text-emerald-400">{result.bert_score ?? "Kullanılamıyor"}</span>
                </div>
              </div>
            </div>

            {result.from_image && <section className="space-y-2 rounded-xl border border-zinc-800 p-4">
              <h3 className="font-semibold">Görselden okunan metin</h3>
              <p className="whitespace-pre-wrap break-words text-sm text-zinc-300">{result.posting_text}</p>
            </section>}
            {!result.is_mock && <ReportForm key={result.id} analysisId={result.id} text={result.posting_text} />}

            {result.company_verification && (
              <section className="p-5 rounded-2xl border border-zinc-800 space-y-3">
                <h3 className="text-sm font-bold text-white">
                  Şirket değerlendirmesi · {result.company_verification.company_name}
                </h3>
                <p className="text-xs text-zinc-300">{result.company_verification.agent_verdict}</p>
                <ul className="list-disc pl-5 space-y-1 text-xs text-zinc-400">
                  {result.company_verification.findings.map((finding, index) => (
                    <li key={index}>{finding}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* Tespit Edilen Uyarılar (Warning Signs List) */}
            <div className="space-y-3">
              {(() => {
                const filteredWarnings = result.warnings.filter((warn) => {
                  if (result.company_verification?.target_site && warn.description?.includes("Web Sitesi Bulunamadı")) {
                    return false;
                  }
                  return true;
                });

                return (
                  <>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      Tespit Edilen Uyarı İşaretleri ({filteredWarnings.length})
                    </h4>

                    {filteredWarnings.length === 0 ? (
                      <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>Bu kayıt için risk uyarısı bulunmuyor.</span>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredWarnings.map((warn, idx) => (
                          <div
                            key={idx}
                            className={`p-4 rounded-xl border space-y-2 ${
                              warn.severity === "high"
                                ? "bg-red-950/20 border-red-900/40"
                                : warn.severity === "medium"
                                ? "bg-amber-950/20 border-amber-900/40"
                                : "bg-blue-950/20 border-blue-900/40"
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-white flex items-center gap-2">
                                <span
                                  className={`w-2 h-2 rounded-full ${
                                    warn.severity === "high"
                                      ? "bg-red-400"
                                      : warn.severity === "medium"
                                      ? "bg-amber-400"
                                      : "bg-blue-400"
                                  }`}
                                />
                                {warn.title}
                              </span>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/40 border border-zinc-800 text-zinc-400">
                                {warn.code}
                              </span>
                            </div>

                            <p className="text-xs text-zinc-300">{warn.description}</p>

                            {warn.evidence && (
                              <div className="p-2 rounded-lg bg-black/50 border border-zinc-800 text-[11px] font-mono text-amber-300">
                                Kanıt İfadesi: &quot;{warn.evidence}&quot;
                              </div>
                            )}

                            <div className="text-[11px] text-zinc-400 flex items-start gap-1.5 pt-1">
                              <span className="font-bold text-emerald-400">Tavsiye:</span>
                              <span>{warn.recommendation}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Önemli Etik Bilgilendirme Kutusu (Mandatory Ethical Requirement) */}
            <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 text-xs text-zinc-400 flex items-start gap-3">
              <Info className="w-4 h-4 text-zinc-400 flex-shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Yasal ve Etik Bilgilendirme:</strong> İlanKontrol hiçbir şirketi veya ilanı tek başına kesin olarak dolandırıcı ilan etmez. Bu sonuç yalnızca makine öğrenmesi ve kural algoritmalarının tespit ettiği bir risk değerlendirmesidir.
              </p>
            </div>

          </div>
        )}

      </div>
    </AppShell>
  );
}

export default function AnalizPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <AnalizContent />
    </Suspense>
  );
}
