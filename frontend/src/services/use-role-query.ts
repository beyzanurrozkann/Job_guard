"use client";

import { useEffect, useState } from "react";
import { AuthService, type UserProfile } from "@/services/auth.service";

export function useRoleQuery<T>(
  roles: readonly UserProfile["role"][],
  load: (signal: AbortSignal) => Promise<T>,
  revision = 0,
) {
  const [state, setState] = useState<{ loading: boolean; data?: T; error?: string }>({ loading: true });
  useEffect(() => {
    let request: AbortController | undefined;
    function refresh() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const user = AuthService.getCurrentUser();
      if (!user || !roles.includes(user.role)) {
        setState({ loading: false, error: user ? "Bu ekran için yetkiniz yok." : "Bu ekran için giriş yapın." });
        return;
      }
      setState({ loading: true });
      void load(controller.signal).then((data) => {
        if (!controller.signal.aborted) setState({ loading: false, data });
      }).catch((error: unknown) => {
        if (!controller.signal.aborted) setState({ loading: false, error: error instanceof Error ? error.message : "Veri alınamadı." });
      });
    }
    queueMicrotask(() => { if (!request) refresh(); });
    window.addEventListener("storage", refresh);
    return () => {
      request ??= new AbortController();
      request.abort();
      window.removeEventListener("storage", refresh);
    };
  }, [roles, load, revision]);
  return state;
}
