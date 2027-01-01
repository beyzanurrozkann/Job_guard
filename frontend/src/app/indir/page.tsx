'use client';

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Download,
  Smartphone,
  Monitor,
  Apple,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Sparkles,
  Share,
  PlusSquare,
  Globe,
  GitBranch,
  X,
} from "lucide-react";
import {
  FALLBACK_VERSION,
  LATEST_RELEASE_API_URL,
  RELEASE_ASSETS,
  RELEASES_PAGE_URL,
  downloadUrl,
  formatBytes,
} from "@/config/releases";

interface GitHubAsset {
  name: string;
  size: number;
  download_count: number;
}

interface GitHubRelease {
  tag_name: string;
  published_at?: string;
  assets: GitHubAsset[];
}

type DetectedPlatform = "android" | "windows" | "ios" | "other";

function detectPlatform(): DetectedPlatform {
  const ua = navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return "android";
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  return /windows/.test(ua) ? "windows" : "other";
}

const subscribe = () => () => {};

export default function DownloadCenterPage() {
  const detectedPlatform = useSyncExternalStore<DetectedPlatform>(subscribe, detectPlatform, () => "other");
  const [release, setRelease] = useState<GitHubRelease | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);

  // Sürüm bilgisi yalnızca gösterim içindir. Alınamazsa indirme bağlantıları yine çalışır.
  useEffect(() => {
    const controller = new AbortController();
    fetch(LATEST_RELEASE_API_URL, {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: GitHubRelease | null) => {
        if (data && Array.isArray(data.assets)) setRelease(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const assetSize = (name: string) => {
    const size = release?.assets.find((asset) => asset.name === name)?.size;
    return size ? formatBytes(size) : "—";
  };
  const versionTag = release?.tag_name || FALLBACK_VERSION;
  const totalDownloads = (release?.assets ?? []).reduce((sum, asset) => sum + (asset.download_count || 0), 0);
  const publishedDate = release?.published_at
    ? new Date(release.published_at).toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" })
    : null;

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-300">
      {/* Üst Navigasyon */}
      <header className="sticky top-0 z-50 w-full border-b border-zinc-900 bg-black/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <ShieldCheck className="w-5 h-5 text-black stroke-[2.5]" />
            </div>
            <span className="font-extrabold text-lg tracking-tight text-white">
              İlanKontrol
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-zinc-400">
            <Link href="/" className="hover:text-white transition-colors">Ana Sayfa</Link>
            <Link href="/indir" className="text-emerald-400">İndir</Link>
            <Link href="/analiz" className="hover:text-white transition-colors">Web Analiz</Link>
            <Link href="/panel" className="hover:text-white transition-colors">Kullanıcı Paneli</Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/giris"
              className="px-3.5 py-1.5 rounded-xl border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white hover:bg-zinc-900 transition-all"
            >
              Giriş Yap
            </Link>
            <Link
              href="/analiz"
              className="px-4 py-1.5 rounded-xl bg-emerald-500 text-black text-xs font-bold hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20 hidden sm:flex items-center gap-1.5"
            >
              <span>Web&apos;de Kullan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden pt-14 md:pt-20 pb-12 px-4 md:px-8">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[640px] h-[280px] bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />

          <div className="max-w-4xl mx-auto text-center space-y-5 relative z-10">
            <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>İndirme Merkezi</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-mono text-[11px]">
                {versionTag}
              </span>
              {totalDownloads > 0 && (
                <span className="text-zinc-400 text-[11px]">
                  • {totalDownloads} indirme
                </span>
              )}
            </div>

            <h1 className="text-3xl md:text-5xl font-black tracking-tight text-white leading-tight">
              İlanKontrol&apos;ü Cihazına İndir. <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400">
                Android, Windows &amp; iOS.
              </span>
            </h1>

            <p className="text-sm md:text-base text-zinc-400 max-w-2xl mx-auto leading-relaxed">
              Kurulum paketleri GitHub Releases üzerinden indirilir. Uygulamalar, web sitesindeki analizi
              cihazınızda ayrı bir pencerede açar.
            </p>

            {publishedDate && <p className="text-xs text-zinc-500">Yayın tarihi: {publishedDate}</p>}
          </div>
        </section>

        {/* 3 Platform Kartı */}
        <section className="pb-16 px-4 md:px-8">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 1. ANDROID */}
            <div
              className={`relative p-6 md:p-7 rounded-2xl bg-zinc-950 border flex flex-col justify-between space-y-6 transition-all ${
                detectedPlatform === "android"
                  ? "border-emerald-500/70 shadow-2xl shadow-emerald-500/15"
                  : "border-zinc-800 hover:border-zinc-700"
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div className="h-12 w-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <Smartphone className="w-6 h-6" />
                  </div>
                  {detectedPlatform === "android" ? (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold">
                      Cihazınız için Önerilen
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-[11px] font-mono">
                      .APK
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-xl font-black text-white">Android</h2>
                  <p className="text-xs text-zinc-400 mt-1">
                    Android telefon ve tabletler için Flutter ile yazılmış uygulama.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                    <span className="text-zinc-500 block">Sürüm</span>
                    <span className="font-mono font-bold text-zinc-200">{versionTag}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                    <span className="text-zinc-500 block">Boyut</span>
                    <span className="font-mono font-bold text-zinc-200">
                      {assetSize(RELEASE_ASSETS.android)}
                    </span>
                  </div>
                </div>

                <ul className="space-y-2 text-xs text-zinc-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span>Android 7.0 ve üzeri</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span>Ekran görüntüsü (galeri) + metin analizi</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span>İnternet bağlantısı gerekir</span>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-zinc-900">
                <a
                  href={downloadUrl(RELEASE_ASSETS.android)}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-500 text-black font-bold text-sm hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Android APK İndir</span>
                </a>
                <p className="text-[11px] text-zinc-500 text-center">
                  Dosya: <span className="font-mono text-zinc-400">{RELEASE_ASSETS.android}</span>
                </p>
              </div>
            </div>

            {/* 2. WINDOWS MASAÜSTÜ */}
            <div
              className={`relative p-6 md:p-7 rounded-2xl bg-zinc-950 border flex flex-col justify-between space-y-6 transition-all ${
                detectedPlatform === "windows"
                  ? "border-cyan-500/70 shadow-2xl shadow-cyan-500/15"
                  : "border-zinc-800 hover:border-zinc-700"
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div className="h-12 w-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                    <Monitor className="w-6 h-6" />
                  </div>
                  {detectedPlatform === "windows" ? (
                    <span className="px-2.5 py-1 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-[11px] font-bold">
                      Cihazınız için Önerilen
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-[11px] font-mono">
                      .ZIP
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-xl font-black text-white">Windows Masaüstü</h2>
                  <p className="text-xs text-zinc-400 mt-1">
                    Windows 10 &amp; 11 (64-bit) için kurulum gerektirmeyen taşınabilir masaüstü uygulaması.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                    <span className="text-zinc-500 block">Sürüm</span>
                    <span className="font-mono font-bold text-zinc-200">{versionTag}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                    <span className="text-zinc-500 block">Boyut</span>
                    <span className="font-mono font-bold text-zinc-200">
                      {assetSize(RELEASE_ASSETS.windows)}
                    </span>
                  </div>
                </div>

                <ul className="space-y-2 text-xs text-zinc-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 flex-shrink-0" />
                    <span>ZIP dosyasını çıkar ve çalıştır</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 flex-shrink-0" />
                    <span>Geniş ekran ilan tarama &amp; geçmiş takibi</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 flex-shrink-0" />
                    <span>İmzasız pakettir, Windows uyarı gösterebilir</span>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-zinc-900">
                <a
                  href={downloadUrl(RELEASE_ASSETS.windows)}
                  className="w-full py-3 px-4 rounded-xl bg-cyan-500 text-black font-bold text-sm hover:bg-cyan-400 transition-all shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Windows Masaüstü İndir</span>
                </a>
                <p className="text-[11px] text-zinc-500 text-center">
                  Dosya: <span className="font-mono text-zinc-400">{RELEASE_ASSETS.windows}</span>
                </p>
              </div>
            </div>

            {/* 3. iOS / iPhone */}
            <div
              className={`relative p-6 md:p-7 rounded-2xl bg-zinc-950 border flex flex-col justify-between space-y-6 transition-all ${
                detectedPlatform === "ios"
                  ? "border-purple-500/70 shadow-2xl shadow-purple-500/15"
                  : "border-zinc-800 hover:border-zinc-700"
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div className="h-12 w-12 rounded-2xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-300">
                    <Apple className="w-6 h-6" />
                  </div>
                  {detectedPlatform === "ios" ? (
                    <span className="px-2.5 py-1 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-200 text-[11px] font-bold">
                      Cihazınız için Önerilen
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-[11px] font-mono">
                      PWA + .IPA
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-xl font-black text-white">iOS (iPhone &amp; iPad)</h2>
                  <p className="text-xs text-zinc-400 mt-1">
                    Safari&apos;den siteyi ana ekrana ekle veya imzasız .IPA paketini indir.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                    <span className="text-zinc-500 block">Sürüm</span>
                    <span className="font-mono font-bold text-zinc-200">{versionTag}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                    <span className="text-zinc-500 block">.IPA Boyutu</span>
                    <span className="font-mono font-bold text-zinc-200">
                      {assetSize(RELEASE_ASSETS.ios)}
                    </span>
                  </div>
                </div>

                <ul className="space-y-2 text-xs text-zinc-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-purple-400 flex-shrink-0" />
                    <span>App Store&apos;da yayımlanmadı</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-purple-400 flex-shrink-0" />
                    <span>AltStore / Sideloadly için .IPA paketi</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-purple-400 flex-shrink-0" />
                    <span>Tam ekran uygulama deneyimi (Safari PWA)</span>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-zinc-900">
                <button
                  type="button"
                  onClick={() => setShowIosGuide(true)}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white font-bold text-sm hover:opacity-95 transition-all shadow-lg shadow-purple-500/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>iPhone&apos;a Ekle (Ana Ekran)</span>
                </button>

                <a
                  href={downloadUrl(RELEASE_ASSETS.ios)}
                  className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 font-semibold text-xs hover:bg-zinc-800 hover:text-white transition-all flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5 text-purple-400" />
                  <span>iOS .IPA İndir (AltStore / Sideload)</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Kurulum Rehberi */}
        <section className="py-14 px-4 md:px-8 border-t border-zinc-900 bg-zinc-950/50">
          <div className="max-w-5xl mx-auto space-y-8">
            <div className="text-center space-y-2">
              <span className="text-xs font-mono text-emerald-400 font-bold uppercase tracking-wider">
                Hızlı Başlangıç
              </span>
              <h2 className="text-2xl font-black text-white">Kurulum Adımları</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
              <div className="p-5 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-2.5">
                <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                  <Smartphone className="w-4 h-4" /> Android Kurulumu
                </h3>
                <ol className="list-decimal list-inside space-y-1.5 text-zinc-400 leading-relaxed">
                  <li><strong>Android APK İndir</strong> butonuna dokun.</li>
                  <li>İnen <code className="text-zinc-200">.apk</code> dosyasını aç.</li>
                  <li><em>Bilinmeyen kaynaklara izin ver</em> uyarısını onaylayıp <strong>Yükle</strong> de.</li>
                </ol>
              </div>

              <div className="p-5 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-2.5">
                <h3 className="text-sm font-bold text-cyan-400 flex items-center gap-2">
                  <Monitor className="w-4 h-4" /> Windows Kurulumu
                </h3>
                <ol className="list-decimal list-inside space-y-1.5 text-zinc-400 leading-relaxed">
                  <li><strong>Windows Masaüstü İndir</strong> ile ZIP arşivini indir.</li>
                  <li>Sağ tık → <strong>Tümünü Ayıkla</strong> ile klasöre çıkar.</li>
                  <li>İçindeki <code className="text-zinc-200">IlanKontrol.exe</code> dosyasına çift tıkla.</li>
                </ol>
              </div>

              <div className="p-5 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-2.5">
                <h3 className="text-sm font-bold text-purple-400 flex items-center gap-2">
                  <Apple className="w-4 h-4" /> iOS Kurulumu
                </h3>
                <ol className="list-decimal list-inside space-y-1.5 text-zinc-400 leading-relaxed">
                  <li><strong>En Kolay (PWA):</strong> iPhone Safari&apos;de siteyi aç → Paylaş → <strong>Ana Ekrana Ekle</strong>.</li>
                  <li><strong>Yerel .IPA:</strong> <code className="text-zinc-200">.ipa</code> dosyasını indirip AltStore veya Sideloadly ile telefonuna yükle.</li>
                </ol>
              </div>
            </div>

            <div className="text-center pt-2">
              <a
                href={RELEASES_PAGE_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors"
              >
                <GitBranch className="w-4 h-4" />
                <span>Tüm Sürümleri GitHub&apos;da Görüntüle</span>
                <ExternalLink className="w-3.5 h-3.5 text-zinc-500" />
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* iPhone PWA Kurulum Modalı */}
      {showIosGuide && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-300">
                  <Apple className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">iPhone&apos;a Uygulama Olarak Ekle</h3>
                  <p className="text-[11px] text-zinc-400">App Store gerekmez</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-zinc-300">
              <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 flex items-start gap-3">
                <Globe className="w-4 h-4 text-purple-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">1. Safari ile İlanKontrol&apos;ü aç</p>
                  <p className="text-zinc-400 mt-0.5">iPhone veya iPad&apos;de bu adresi Safari tarayıcısında açın.</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 flex items-start gap-3">
                <Share className="w-4 h-4 text-purple-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">2. Paylaş (↑) butonuna dokun</p>
                  <p className="text-zinc-400 mt-0.5">Ekranın alt ortasındaki paylaşım simgesine basın.</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 flex items-start gap-3">
                <PlusSquare className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">3. &ldquo;Ana Ekrana Ekle&rdquo; seç</p>
                  <p className="text-zinc-400 mt-0.5">İlanKontrol ikonu ana ekranınıza gelir ve tam ekran mobil uygulama gibi açılır.</p>
                </div>
              </div>
            </div>

            <div className="flex gap-2.5">
              <Link
                href="/analiz"
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-black text-xs font-bold text-center hover:bg-emerald-400 transition-colors"
              >
                Web Uygulamasını Aç
              </Link>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="w-full border-t border-zinc-900 bg-black py-8 px-4 md:px-8 text-center space-y-3">
        <div className="flex items-center justify-center gap-6 text-xs text-zinc-400">
          <Link href="/" className="hover:text-white">Ana Sayfa</Link>
          <Link href="/analiz" className="hover:text-white">İlan Analiz</Link>
          <Link href="/giris" className="hover:text-white">Giriş Yap</Link>
          <Link href="/panel" className="hover:text-white">Kullanıcı Paneli</Link>
        </div>
        <p className="text-xs text-zinc-500">
          İlanKontrol — Software Engineering | Beyza Nur Kurt · Merve Erkan · Beyzanur Özkan · Cihan Karagöz
        </p>
      </footer>
    </div>
  );
}
