'use client';

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, Mail, Lock, ArrowLeft, CheckCircle2, AlertCircle, RotateCcw } from "lucide-react";
import { AuthService } from "@/services/auth.service";

const RESEND_SECONDS = 60;
const INPUT_CLASS = "w-full p-2.5 pl-9 rounded-xl bg-zinc-900 border border-zinc-800 text-white outline-none focus:border-emerald-500/50";
const BUTTON_CLASS = "w-full py-2.5 rounded-xl bg-emerald-500 text-black font-bold text-xs hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20 cursor-pointer disabled:opacity-50";

const SUBTITLES = {
  email: "Hesabınıza ait e-posta adresini girin",
  confirm: "E-postanıza gelen kodu ve yeni şifrenizi girin",
  done: "Yeni şifreniz kaydedildi",
};

export default function SifremiUnuttumPage() {
  const [step, setStep] = useState<"email" | "confirm" | "done">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const requestCode = async () => {
    if (isLoading || countdown > 0) return;
    setError("");
    setNotice("");
    setIsLoading(true);
    try {
      await AuthService.requestPasswordReset(email.trim());
      setCode("");
      setStep("confirm");
      setCountdown(RESEND_SECONDS);
      // Hesabın var olup olmadığı bilinçli olarak belirtilmez.
      setNotice("Bu adrese ait bir hesap varsa 6 haneli kod gönderildi. Kod 10 dakika geçerlidir.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Sıfırlama isteği gönderilemedi.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequest = (e: React.FormEvent) => {
    e.preventDefault();
    void requestCode();
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setError("");
    setNotice("");
    if (!/^\d{6}$/.test(code)) {
      setError("Lütfen 6 haneli kodu eksiksiz girin.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Yeni şifreniz en az 8 karakter olmalıdır.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Şifreler birbiriyle eşleşmiyor.");
      return;
    }
    setIsLoading(true);
    try {
      await AuthService.confirmPasswordReset({ email: email.trim(), code, new_password: newPassword });
      setNewPassword("");
      setConfirmPassword("");
      setStep("done");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Şifre sıfırlanamadı.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-4 relative">
      <div className="absolute top-6 left-6 z-50">
        <Link
          href="/giris"
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900/80 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white transition-all backdrop-blur-md"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Girişe Dön</span>
        </Link>
      </div>

      <div className="w-full max-w-md p-6 md:p-8 rounded-2xl bg-zinc-950 border border-zinc-800 shadow-2xl">
        <div className="text-center space-y-2 mb-6">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <ShieldCheck className="w-6 h-6 text-black stroke-[2.5]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Şifre Sıfırlama</h1>
          <p className="text-xs text-zinc-400">{SUBTITLES[step]}</p>
        </div>

        {error && (
          <div role="alert" className="p-3 mb-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div role="status" className="p-3 mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2">
            <Mail className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {step === "email" && (
          <form onSubmit={handleRequest} className="space-y-4 text-xs">
            <div>
              <label htmlFor="reset-email" className="block text-zinc-400 mb-1">E-posta Adresi</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 w-4 h-4 text-zinc-500" />
                <input
                  id="reset-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="kayitli@eposta.com"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <button type="submit" disabled={isLoading || countdown > 0} className={BUTTON_CLASS}>
              {isLoading ? "Gönderiliyor..." : countdown > 0 ? `Kod Gönder (${countdown}s)` : "Kod Gönder"}
            </button>
          </form>
        )}

        {step === "confirm" && (
          <form onSubmit={handleConfirm} className="space-y-4 text-xs">
            <div>
              <label htmlFor="reset-code" className="block text-zinc-400 mb-1.5 text-center">6 Haneli Kod</label>
              <input
                id="reset-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="••••••"
                className="w-full p-3.5 text-center text-2xl font-mono tracking-[10px] rounded-xl bg-zinc-900 border border-zinc-800 text-white outline-none focus:border-emerald-500 transition-colors placeholder:tracking-normal placeholder:font-sans"
              />
            </div>
            <div>
              <label htmlFor="reset-password" className="block text-zinc-400 mb-1">Yeni Şifre</label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 w-4 h-4 text-zinc-500" />
                <input
                  id="reset-password"
                  type="password"
                  required
                  maxLength={256}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="En az 8 karakter"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <label htmlFor="reset-password-confirm" className="block text-zinc-400 mb-1">Yeni Şifre Tekrarı</label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 w-4 h-4 text-zinc-500" />
                <input
                  id="reset-password-confirm"
                  type="password"
                  required
                  maxLength={256}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Yeni şifrenizi tekrar girin"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={() => { setStep("email"); setError(""); setNotice(""); }}
                className="text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                E-postayı Değiştir
              </button>
              <button
                type="button"
                disabled={isLoading || countdown > 0}
                onClick={() => void requestCode()}
                className="flex items-center gap-1 font-semibold text-emerald-400 hover:underline cursor-pointer disabled:text-zinc-600 disabled:no-underline disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3 h-3" />
                {countdown > 0 ? `Tekrar Gönder (${countdown}s)` : "Tekrar Gönder"}
              </button>
            </div>
            <button type="submit" disabled={isLoading || code.length !== 6} className={BUTTON_CLASS}>
              {isLoading ? "Kaydediliyor..." : "Şifreyi Güncelle"}
            </button>
          </form>
        )}

        {step === "done" && (
          <div role="status" className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs space-y-2 text-center">
            <CheckCircle2 className="w-8 h-8 mx-auto" />
            <p className="font-semibold">Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz.</p>
            <Link href="/giris" className="inline-block mt-3 px-4 py-1.5 bg-emerald-500 text-black font-bold rounded-lg text-xs">
              Giriş Ekranına Git
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
