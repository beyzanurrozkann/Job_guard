import { NextRequest, NextResponse } from "next/server";

/** Auth isteğini FastAPI'ye iletir; backend'in durum kodunu ve yanıtını aynen döndürür. */
export async function proxyAuthRequest(req: NextRequest, path: string, timeoutMs = 55000) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ detail: "Geçersiz JSON." }, { status: 400 });
  }
  const base = (process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "https://ilankontrol-api.onrender.com/api/v1").replace(/\/+$/, "");
  try {
    const response = await fetch(`${base}/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ detail: "Kimlik doğrulama servisine şu anda ulaşılamıyor." }, { status: 503 });
  }
}

/** Backend e-postayı istek içinde gönderdiği için bu uç noktalar daha uzun sürebilir. */
export const EMAIL_TIMEOUT_MS = 55000;
