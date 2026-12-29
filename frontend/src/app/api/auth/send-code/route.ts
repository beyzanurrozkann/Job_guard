import { NextRequest } from "next/server";
import { EMAIL_TIMEOUT_MS, proxyAuthRequest } from "@/lib/auth-proxy";

export async function POST(req: NextRequest) {
  return proxyAuthRequest(req, "send-code", EMAIL_TIMEOUT_MS);
}
