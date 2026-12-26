"use client";

import { useEffect, useState } from "react";
import { loadHistory, type HistoryEntry } from "./history.service";

export function useAnalysisHistory() {
  const [state, setState] = useState<{ items: HistoryEntry[]; loading: boolean; error?: string }>({
    items: [], loading: true,
  });

  useEffect(() => {
    let controller: AbortController | undefined;
    function refresh() {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      setState({ items: [], loading: true });
      void loadHistory(request.signal).then(
        (items) => { if (!request.signal.aborted) setState({ items, loading: false }); },
        (error: unknown) => {
          if (!request.signal.aborted) {
            setState({ items: [], loading: false, error: error instanceof Error ? error.message : "Geçmiş alınamadı." });
          }
        },
      );
    }

    queueMicrotask(() => { if (!controller) refresh(); });
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      controller?.abort();
      controller ??= new AbortController();
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);

  return state;
}
