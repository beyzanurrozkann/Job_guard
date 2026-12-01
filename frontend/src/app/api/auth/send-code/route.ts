import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = (body.email || "").trim().toLowerCase();
    const full_name = (body.full_name || "").trim();
    const password = body.password || "";

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { detail: "Geçerli bir e-posta adresi giriniz." },
        { status: 400 }
      );
    }

    // 1. Önce FastAPI backend'e ilet (PostgreSQL / SQLite veritabanı)
    try {
      const fastApiRes = await fetch("http://127.0.0.1:8000/api/v1/auth/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, full_name, password }),
        signal: AbortSignal.timeout(3000)
      });

      const data = await fastApiRes.json();
      if (fastApiRes.ok) {
        return NextResponse.json(data);
      } else {
        return NextResponse.json(data, { status: fastApiRes.status });
      }
    } catch {
      // FastAPI kapalıysa yerel simülasyon kodu üret
    }

    // 2. Yerel simülasyon (FastAPI çalışmadığında geliştirme ortamı için)
    const devCode = Math.floor(100000 + Math.random() * 900000).toString();
    console.log(`[DEV SIMULASYON] ${email} için doğrulama kodu: ${devCode}`);

    return NextResponse.json({
      status: "success",
      message: "Doğrulama kodu e-posta adresinize gönderildi.",
      dev_code: devCode
    });
  } catch (error) {
    console.error("send-code route error:", error);
    return NextResponse.json(
      { detail: "Doğrulama kodu gönderilirken bir hata oluştu." },
      { status: 500 }
    );
  }
}
