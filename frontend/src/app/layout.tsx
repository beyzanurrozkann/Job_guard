import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "İlanKontrol — Sahte İş İlanı Tespit Sistemi",
  description: "Şüpheli iş ve staj ilanlarını kural motoru ve şirket kontrolü ile analiz edin.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-black text-white font-sans">{children}</body>
    </html>
  );
}
