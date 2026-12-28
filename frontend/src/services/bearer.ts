import { AuthService } from "@/services/auth.service";

export function bearerHeaders(required = true): HeadersInit {
  const token = AuthService.getCurrentUser()?.token;
  if (token) return { Authorization: `Bearer ${token}` };
  if (required) throw new Error("Bu işlem için giriş yapın.");
  return {};
}
