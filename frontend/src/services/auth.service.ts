export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: "visitor" | "user" | "moderator" | "admin";
  created_at?: string;
  token?: string;
  is_verified?: boolean;
}

interface AuthResponse {
  access_token?: string;
  user?: {
    id: string;
    email: string;
    full_name?: string | null;
    role: UserProfile["role"];
    is_verified?: boolean;
    created_at?: string;
  };
}

const AUTH_STORAGE_KEY = "ilankontrol_auth";

const DEFAULT_NAMES: Record<UserProfile["role"], string> = {
  admin: "Sistem Yöneticisi",
  moderator: "Moderatör Yetkilisi",
  visitor: "Misafir Ziyaretçi",
  user: "Kullanıcı",
};

async function postAuth<T>(path: string, payload: object, fallbackError: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.");
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    // FastAPI 422 yanıtlarında detail bir dizi olur; yalnızca metin olanı göster.
    const detail = (body as { detail?: unknown } | null)?.detail;
    throw new Error(typeof detail === "string" ? detail : fallbackError);
  }
  return body as T;
}

function toProfile(data: AuthResponse | null): UserProfile | null {
  if (!data?.access_token || !data.user?.id || !data.user.role) return null;
  const { user } = data;
  return {
    id: user.id,
    email: user.email,
    name: user.full_name || DEFAULT_NAMES[user.role] || DEFAULT_NAMES.user,
    role: user.role,
    token: data.access_token,
    is_verified: user.is_verified,
    created_at: user.created_at,
  };
}

export const AuthService = {
  /** Sunucudan alınmış token'ı olmayan kayıtlar oturum sayılmaz. */
  getCurrentUser(): UserProfile | null {
    if (typeof window === "undefined") return null;
    try {
      const stored: UserProfile | null = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? "null");
      return stored?.token ? stored : null;
    } catch {
      return null;
    }
  },

  setCurrentUser(user: UserProfile) {
    if (typeof window === "undefined") return;
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event("storage"));
  },

  logout() {
    if (typeof window === "undefined") return;
    localStorage.removeItem(AUTH_STORAGE_KEY);
    window.dispatchEvent(new Event("storage"));
  },

  async login(email: string, password: string): Promise<UserProfile> {
    const profile = toProfile(await postAuth<AuthResponse>("login", { email, password }, "Giriş başarısız."));
    if (!profile) throw new Error("Sunucu geçerli bir oturum döndürmedi.");
    this.setCurrentUser(profile);
    return profile;
  },

  async sendVerificationCode(data: { email: string; full_name?: string }): Promise<void> {
    await postAuth("send-code", data, "Doğrulama kodu gönderilemedi.");
  },

  /** Hesabı doğrular. Sunucu oturum da açtıysa profili, açmadıysa null döndürür. */
  async verifyCodeAndRegister(data: { email: string; code: string; password: string }): Promise<UserProfile | null> {
    const profile = toProfile(await postAuth<AuthResponse>("verify-code", data, "Kod doğrulanamadı."));
    if (profile) this.setCurrentUser(profile);
    return profile;
  },

  async requestPasswordReset(email: string): Promise<void> {
    await postAuth("reset/request", { email }, "Sıfırlama isteği gönderilemedi.");
  },

  /** Başarılı sıfırlama sunucudaki eski token'ları geçersiz kılar; yerel oturum da kapatılır. */
  async confirmPasswordReset(data: { email: string; code: string; new_password: string }): Promise<void> {
    await postAuth("reset/confirm", data, "Şifre sıfırlanamadı.");
    this.logout();
  },
};
