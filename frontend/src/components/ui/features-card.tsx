'use client';

import React, { useState } from "react";
import { cn } from "@/lib/utils";
import {
  Zap,
  TrendingUp,
  Users,
  ArrowUpRight,
  Sparkles,
  ShieldCheck,
  Globe,
  GitBranch,
  Terminal,
  MousePointerClick,
  Lightbulb,
  Cpu,
  Layers,
  Lock,
  Rocket,
  BarChart3,
  Search,
  FileCheck2,
} from "lucide-react";

export const Component = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [selectedMetric, setSelectedMetric] = useState(0);

  const features = [
    {
      id: 0,
      title: "Kural Motoru (Regex)",
      desc: "IBAN, ücret talebi, WhatsApp/Telegram ve sahte e-posta tespiti",
      icon: Zap,
      stat: "%58",
    },
    {
      id: 1,
      title: "Şirket Kontrolü",
      desc: "Şirket adını bulur ve ücretsiz e-posta ile marka taklidini arar",
      icon: ShieldCheck,
      stat: "%42",
    },
    {
      id: 2,
      title: "Skor Birleştirici",
      desc: "Kural skorunu ve şirket kontrolünü 0-100 arası tek skorda birleştirir",
      icon: Cpu,
      stat: "0-100",
    },
    {
      id: 3,
      title: "Ekran Görüntüsü (OCR)",
      desc: "Görseldeki ilan metnini okur ve aynı kurallarla analiz eder",
      icon: FileCheck2,
      stat: "5 MiB",
    },
  ];

  const metrics = [
    { label: "Uyarı İşareti", value: "9", unit: "", trend: "Kural motoru" },
    { label: "Kural Skoru Ağırlığı", value: "%58", unit: "", trend: "Yaklaşık" },
    { label: "Şirket Kontrolü Ağırlığı", value: "%42", unit: "", trend: "Yaklaşık" },
    { label: "Yüksek Risk Eşiği", value: "70", unit: "puan", trend: "0-100 ölçeği" },
  ];

  const integrations = [
    { name: "FastAPI", abbr: "⚡" },
    { name: "PostgreSQL", abbr: "🗄️" },
    { name: "Next.js", abbr: "⚛️" },
    { name: "Tailwind", abbr: "🎨" },
    { name: "Docker", abbr: "🐳" },
  ];

  const codeExample = `# backend/main.py
async def _process_analysis_pipeline(text):
    # Dokuz uyarı işaretini ara
    rule_res = rule_engine.evaluate(text)

    # Şirket adını ve e-posta sağlayıcısını kontrol et
    company_res = await company_agent.verify_company_online(text)

    # 0-100 arası nihai skor, etiket ve gerekçeler
    combined = combine_all_scores(rule_res, company_res)`;

  const stats = [
    { label: "Uyarı İşareti", value: "9 kural", icon: Search },
    { label: "Skor Aralığı", value: "0-100", icon: BarChart3 },
    { label: "Yanıt Hızı Hedefi", value: "< 3 Saniye", icon: Zap },
    { label: "Kesin Hüküm", value: "Vermez", icon: Lock },
  ];

  const activeFeature = features[activeTab];

  return (
    <section id="architecture" className="w-full bg-black py-24 px-4 md:px-8 text-white font-sans antialiased overflow-hidden">
      <div className="max-w-7xl mx-auto flex flex-col gap-16">
        
        {/* Hero Header */}
        <div className="flex flex-col gap-6 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-zinc-900 border border-zinc-700 w-fit">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold tracking-wider text-zinc-300">
              İlanKontrol Mimarisi
            </span>
          </div>
          <h2 className="text-5xl md:text-6xl font-bold tracking-tight text-white">
            Çok Katmanlı <span className="text-emerald-400">Tespit Mimarisi</span>
          </h2>
          <p className="text-lg text-zinc-400 max-w-2xl leading-relaxed">
            Kural motoru ve şirket kontrolü, her ilan için gerekçeli bir risk skoru üretir.
          </p>
        </div>

        {/* Main Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 auto-rows-[280px]">
          
          {/* Large Hero Card - Interactive Features */}
          <div className="md:col-span-2 md:row-span-2 group relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 p-8 flex flex-col justify-between transition-all duration-300 hover:border-zinc-700">
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 mb-4 px-3 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-300 text-xs font-semibold">
                <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                Tespit Katmanları
              </div>
              <h3 className="text-3xl font-bold tracking-tight mb-2 text-white">Çekirdek Motorlar</h3>
              <p className="text-sm text-zinc-400">
                Sistemin sahte ilanları nasıl adım adım analiz ettiğini keşfedin
              </p>
            </div>

            {/* Feature Selector Grid */}
            <div className="grid grid-cols-2 gap-3 relative z-10">
              {features.map((feature) => {
                const Icon = feature.icon;
                const isActive = activeTab === feature.id;
                return (
                  <button
                    key={feature.id}
                    onClick={() => setActiveTab(feature.id)}
                    className={cn(
                      "group/card relative overflow-hidden rounded-xl p-4 border transition-all duration-300 flex flex-col",
                      isActive
                        ? "bg-zinc-800 border-zinc-600 shadow-lg"
                        : "bg-zinc-900 border-zinc-800 hover:border-zinc-700"
                    )}
                  >
                    <Icon
                      className={cn(
                        "w-5 h-5 mb-2 transition-colors",
                        isActive ? "text-emerald-400" : "text-zinc-500"
                      )}
                    />
                    <span className="text-xs font-bold text-white text-left">{feature.title}</span>
                    <span className="text-[10px] text-zinc-400 text-left mt-1 line-clamp-1">
                      {feature.stat}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Content Area */}
            <div className="relative z-10 mt-6 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
              <div className="flex-1">
                <p className="text-xs font-mono text-zinc-500 mb-1">Seçili Katman:</p>
                <p className="text-lg font-bold text-white">{activeFeature.title}</p>
                <p className="text-xs text-zinc-400 mt-1">{activeFeature.desc}</p>
              </div>
              <div className="text-3xl font-bold font-mono text-emerald-400 mt-3">
                {activeFeature.stat}
              </div>
            </div>
          </div>

          {/* Metrics Card */}
          <div className="group relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 p-6 flex flex-col justify-between transition-all duration-300 hover:border-zinc-700">
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2 bg-zinc-800 border border-zinc-700 rounded-lg">
                  <BarChart3 className="w-5 h-5 text-white" />
                </div>
                <span className="text-xs px-2 py-1 rounded-lg bg-emerald-950/60 border border-emerald-800 text-emerald-300 font-semibold">
                  0-100
                </span>
              </div>
              <h3 className="text-sm font-bold text-white mb-1">Skor Ayarları</h3>
              <p className="text-xs text-zinc-400 mb-4">Ağırlıklar ve eşikler</p>

              <div className="space-y-2">
                {metrics.map((metric, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedMetric(idx)}
                    className={cn(
                      "w-full text-left p-2 rounded-lg transition-all duration-200 border",
                      selectedMetric === idx
                        ? "bg-zinc-800 border-zinc-600"
                        : "bg-zinc-900 border-zinc-800 hover:border-zinc-700"
                    )}
                  >
                    <p className="text-[10px] text-zinc-400">{metric.label}</p>
                    <div className="flex items-baseline justify-between mt-0.5">
                      <span className="text-sm font-bold text-white">{metric.value}</span>
                      <span className="text-[10px] text-zinc-400 font-mono">
                        {metric.trend}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Integrations Card */}
          <div className="group relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 p-6 flex flex-col justify-between transition-all duration-300 hover:border-zinc-700">
            <div className="relative z-10">
              <div className="p-2 bg-zinc-800 border border-zinc-700 rounded-lg w-fit mb-4">
                <Layers className="w-5 h-5 text-white" />
              </div>
              <h3 className="text-sm font-bold text-white mb-1">Teknoloji Yığını</h3>
              <p className="text-xs text-zinc-400 mb-4">Mimari bileşenler</p>

              <div className="grid grid-cols-3 gap-2">
                {integrations.map((int, idx) => (
                  <div
                    key={idx}
                    className="group/int p-3 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all duration-200 flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <span className="text-xl group-hover/int:scale-125 transition-transform duration-200">
                      {int.abbr}
                    </span>
                    <p className="text-[9px] text-zinc-400 text-center">{int.name}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Terminal Demo Card */}
          <div className="md:col-span-2 group relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 p-6 flex flex-col justify-between transition-all duration-300 hover:border-zinc-700">
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 bg-zinc-800 border border-zinc-700 rounded-lg">
                  <Terminal className="w-5 h-5 text-emerald-400" />
                </div>
                <h3 className="text-sm font-bold text-white">FastAPI Backend Entegrasyonu</h3>
              </div>

              <div className="bg-black border border-zinc-800 rounded-lg p-4 font-mono text-[12px] leading-relaxed overflow-auto max-h-32 scrollbar-hide">
                {codeExample.split("\n").map((line, idx) => (
                  <div key={idx} className="flex gap-2">
                    <span className="text-zinc-600 select-none w-6 text-right">{idx + 1}</span>
                    <span
                      className={cn(
                        line.includes("#")
                          ? "text-zinc-500 italic"
                          : line.includes("def") || line.includes("async") || line.includes("@")
                          ? "text-emerald-400"
                          : line.includes("return") || line.includes("payload")
                          ? "text-zinc-200"
                          : "text-zinc-300"
                      )}
                    >
                      {line}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

        </div>

        {/* Bottom Stats */}
        <div id="metrics" className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map((stat, idx) => {
            const Icon = stat.icon;
            return (
              <div
                key={idx}
                className="group relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 p-4 transition-all duration-300 hover:border-zinc-700"
              >
                <Icon className="w-4 h-4 text-emerald-400 mb-3 relative z-10" />
                <p className="text-xs text-zinc-400 relative z-10">{stat.label}</p>
                <p className="text-xl font-bold text-white mt-1 relative z-10">
                  {stat.value}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
