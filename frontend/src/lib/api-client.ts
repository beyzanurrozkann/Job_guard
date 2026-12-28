import { AuthService } from "@/services/auth.service";
import { CONFIG } from "./config";

export async function apiClient<T>(endpoint: string, options: RequestInit): Promise<T> {
  const headers = new Headers(options.headers);
  if (typeof options.body === "string") headers.set("Content-Type", "application/json");

  try {
    const response = await fetch(`${CONFIG.API_BASE_URL.replace(/\/$/, "")}${endpoint}`, {
      ...options,
      headers,
      signal: options.signal
        ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000),
    });

    if (response.status === 401) {
      // Süresi dolmuş veya iptal edilmiş oturumu kapat; bu arada yeni giriş yapıldıysa dokunma.
      const token = AuthService.getCurrentUser()?.token;
      if (token && headers.get("Authorization") === `Bearer ${token}`) AuthService.logout();
      throw new Error("Oturumunuz geçersiz veya süresi dolmuş. Lütfen yeniden giriş yapın.");
    }
    if (response.status === 403) {
      throw new Error("Bu işlem için yetkiniz yok.");
    }
    if (!response.ok) {
      const error: { detail?: unknown } | null = await response.json().catch(() => null);
      throw new Error(typeof error?.detail === "string"
        ? error.detail
        : `Analiz API isteği başarısız oldu (HTTP ${response.status}).`);
    }
    return await response.json() as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new Error("Analiz sunucusunun yanıt süresi doldu.");
    }
    if (error instanceof TypeError) {
      throw new Error("Analiz API’sine ulaşılamadı. Backend bağlantısını kontrol edin.");
    }
    throw error;
  }
}
