'use client';

import React, { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import {
  User,
  Lock,
  AlertTriangle,
} from "lucide-react";
import { AuthService, UserProfile } from "@/services/auth.service";

const AUTH_STORAGE_KEY = "ilankontrol_auth";

const subscribeToAuth = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};
const getAuthSnapshot = () => localStorage.getItem(AUTH_STORAGE_KEY);
const getServerAuthSnapshot = () => null;

export default function AyarlarPage() {
  const router = useRouter();
  const storedAuth = useSyncExternalStore(subscribeToAuth, getAuthSnapshot, getServerAuthSnapshot);
  const user = useMemo<UserProfile | null>(
    () => (storedAuth ? AuthService.getCurrentUser() : null),
    [storedAuth]
  );

  const handleLogout = () => {
    AuthService.logout();
    router.push("/");
  };

  return (
    <AppShell
      pageTitle="Hesap Ayarları"
      pageSubtitle="Profil bilgileri, şifre değişikliği, gizlilik ve hesap yönetimi"
    >
      <div className="max-w-2xl space-y-6">
        
        {/* Profil Bilgisi */}
        <div className="p-6 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <User className="w-4 h-4 text-emerald-400" />
            Profil Bilgileri
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-zinc-500 block">Kullanıcı Adı</span>
              <span className="text-white font-semibold mt-0.5 block">{user?.name || "Misafir Kullanıcı"}</span>
            </div>
            <div>
              <span className="text-zinc-500 block">E-posta Adresi</span>
              <span className="text-white font-semibold mt-0.5 block">{user?.email || "—"}</span>
            </div>
            <div>
              <span className="text-zinc-500 block">Mevcut Rol</span>
              <span className="text-emerald-400 font-semibold mt-0.5 block capitalize">{user?.role || "Ziyaretçi"}</span>
            </div>
          </div>
        </div>

        {/* Şifre Değiştirme */}
        <div className="p-6 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-400" />
            Şifre Değiştir
          </h3>

          <p className="text-xs text-zinc-400 leading-relaxed">
            Şifrenizi, hesabınızın e-posta adresine gönderilen kodla değiştirebilirsiniz. Değişiklikten sonra tüm oturumlarınız kapanır ve yeniden giriş yaparsınız.
          </p>
          <Link
            href="/sifremi-unuttum"
            className="inline-block px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-xs font-bold hover:bg-zinc-800 transition-colors"
          >
            E-posta Koduyla Değiştir
          </Link>
        </div>

        {/* Gizlilik ve Hesap Silme (NFR-07) */}
        <div className="p-6 rounded-2xl bg-zinc-950 border border-red-900/30 space-y-4">
          <h3 className="text-sm font-bold text-red-400 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Hesap ve Veri Güvenliği (NFR-07)
          </h3>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Hesap silme henüz sunucu tarafında desteklenmiyor. Bu ekrandan hesabınız veya verileriniz silinmez.
          </p>
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              disabled
              className="px-4 py-2 rounded-xl bg-red-950/40 border border-red-800/60 text-red-300 font-bold text-xs opacity-50 cursor-not-allowed"
            >
              Hesabımı ve Tüm Verilerimi Sil
            </button>
            {user ? (
              <button
                onClick={handleLogout}
                className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs transition-colors cursor-pointer"
              >
                Oturumu Kapat
              </button>
            ) : (
              <Link
                href="/giris"
                className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs transition-colors"
              >
                Giriş Yap
              </Link>
            )}
          </div>
        </div>

      </div>
    </AppShell>
  );
}
