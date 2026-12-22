"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { RepairLoader } from "@/components/RepairLoader";

// Background calls the user didn't ask for, so they stay silent.
const SILENT = [/\/api\/devices\/\d+\/view$/, /\/api\/notifications\//];

function messageFor(url: string, method: string): string {
  if (url.includes("/api/auth/login")) return "Logging you in…";
  if (url.includes("/api/auth/logout")) return "Signing you out…";
  if (method === "DELETE") return "Deleting…";
  if (url.includes("/register")) return "Registering device…";
  if (url.includes("/images") || url.includes("/photo")) return "Uploading…";
  if (url.includes("/reveal")) return "Loading…";
  return "Saving…";
}

/** Shows the repair loader while any save, delete, login or logout request is running. */
export function ActivityOverlay() {
  const [message, setMessage] = useState<string | null>(null);
  const pathname = usePathname();
  // Login and logout stay covered until the next page is on screen.
  const waitingForPage = useRef(false);

  useEffect(() => {
    const original = window.fetch;
    let pending = 0;
    let showTimer: ReturnType<typeof setTimeout> | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;

    const patched: typeof window.fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
      if (method === "GET" || method === "HEAD" || !url.includes("/api/") || SILENT.some((r) => r.test(url))) {
        return original(input, init);
      }

      pending++;
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
      // Short delay so very fast requests don't flash the screen.
      showTimer = setTimeout(() => setMessage(messageFor(url, method)), 150);

      let response: Response | undefined;
      try {
        response = await original(input, init);
        return response;
      } finally {
        pending--;
        const changesPage = /\/api\/auth\/(login|logout)/.test(url) && !!response?.ok;
        if (changesPage) {
          waitingForPage.current = true;
          clearTimeout(showTimer);
          setMessage(messageFor(url, method));
          hideTimer = setTimeout(() => setMessage(null), 15000); // safety net
        } else if (pending === 0) {
          clearTimeout(showTimer);
          hideTimer = setTimeout(() => setMessage(null), 250);
        }
      }
    };

    window.fetch = patched;
    return () => {
      window.fetch = original;
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  useEffect(() => {
    if (waitingForPage.current) {
      waitingForPage.current = false;
      setMessage(null);
    }
  }, [pathname]);

  if (!message) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 backdrop-blur-sm print:hidden">
      <div className="rounded-3xl bg-slate-900 px-10 py-7 text-white shadow-2xl">
        <RepairLoader message={message} />
      </div>
    </div>
  );
}
