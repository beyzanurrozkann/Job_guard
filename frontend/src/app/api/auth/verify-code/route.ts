import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = (body.email || "").trim().toLowerCase();
    const code = (body.code || "").trim();
    const full_name = (body.full_name || "").trim();

    if (!email || !code) {
      return NextResponse.json(
        { detail: "E-posta adresi ve doğrulama kodu zorunludur." },
        { status: 400 }
      );
    }

    // 1. Önce FastAPI backend'e ilet
    try {
      const fastApiRes = await fetch("http://127.0.0.1:8000/api/v1/auth/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
        signal: AbortSignal.timeout(3000)
      });

      const data = await fastApiRes.json();
      if (fastApiRes.ok) {
        return NextResponse.json(data);
      } else {
        return NextResponse.json(data, { status: fastApiRes.status });
      }
    } catch {
      // FastAPI kapalıysa yerel fallback
    }

    // 2. Yerel simülasyon (FastAPI kapalıysa)
    if (code.length !== 6) {
      return NextResponse.json(
        { detail: "Doğrulama kodu 6 haneli olmalıdır." },
        { status: 400 }
      );
    }

    const userId = `usr-${Date.now()}`;
    const token = `jwt_user_${userId}_${Date.now()}`;

    return NextResponse.json({
      access_token: token,
      token_type: "bearer",
      user: {
        id: userId,
        full_name: full_name || "Kayıtlı Kullanıcı",
        email: email,
        role: "user",
        is_active: true,
        is_verified: true,
        created_at: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error("verify-code route error:", error);
    return NextResponse.json(
      { detail: "Kod doğrulanırken bir hata oluştu." },
      { status: 500 }
    );
  }
}
