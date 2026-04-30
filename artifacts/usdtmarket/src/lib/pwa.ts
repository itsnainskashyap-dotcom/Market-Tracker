import { useEffect, useState, useCallback } from "react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt: () => Promise<void>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let appInstalled = false;
const promptListeners = new Set<() => void>();
let globalListenerInstalled = false;

/**
 * Capture `beforeinstallprompt` and `appinstalled` at module-load time so the
 * event is never lost no matter which page the user lands on first.
 * Must be invoked from main.tsx before React renders.
 */
export function installGlobalPwaListeners(): void {
  if (typeof window === "undefined" || globalListenerInstalled) return;
  globalListenerInstalled = true;

  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    promptListeners.forEach((fn) => fn());
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    appInstalled = true;
    promptListeners.forEach((fn) => fn());
  });
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    // iOS Safari
    (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
    document.referrer.startsWith("android-app://")
  );
}

export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isAndroid(): boolean {
  if (typeof navigator === "undefined") return false;
  return /android/i.test(navigator.userAgent);
}

export function registerServiceWorker(): void {
  if (typeof window === "undefined") return;
  if (!("serviceWorker" in navigator)) return;
  // Only register on http(s) — not file://
  if (!/^https?:/.test(window.location.protocol)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch(() => {
        /* ignore — SW is best-effort */
      });
  });
}

export function useInstallPrompt(): {
  canInstall: boolean;
  installed: boolean;
  promptInstall: () => Promise<"accepted" | "dismissed" | "unavailable">;
} {
  const [canInstall, setCanInstall] = useState<boolean>(!!deferredPrompt);
  const [installed, setInstalled] = useState<boolean>(
    appInstalled || isStandalone(),
  );

  useEffect(() => {
    // Sync with the module-level state captured by installGlobalPwaListeners()
    const onChange = () => {
      setCanInstall(!!deferredPrompt);
      setInstalled(appInstalled || isStandalone());
    };
    promptListeners.add(onChange);
    onChange(); // sync immediately in case event fired before mount
    return () => {
      promptListeners.delete(onChange);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return "unavailable" as const;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      deferredPrompt = null;
      setCanInstall(false);
      if (choice.outcome === "accepted") {
        appInstalled = true;
        setInstalled(true);
      }
      return choice.outcome;
    } catch {
      return "dismissed" as const;
    }
  }, []);

  return { canInstall, installed, promptInstall };
}
