import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/brand";
import {
  ArrowLeft,
  Smartphone,
  Share,
  PlusSquare,
  Download,
  CheckCircle2,
  Sparkles,
  Zap,
  ShieldCheck,
  Bell,
  FileDown,
  Package,
} from "lucide-react";
import {
  isAndroid,
  isIOS,
  isStandalone,
  useInstallPrompt,
} from "@/lib/pwa";
import {
  useTrackAppInstall,
  useGetAppInstallStats,
} from "@workspace/api-client-react";

type Platform = "android" | "ios" | "desktop" | "unknown";

function detectPlatform(): Platform {
  if (typeof window === "undefined") return "unknown";
  if (isAndroid()) return "android";
  if (isIOS()) return "ios";
  if (/win|mac|linux/i.test(navigator.userAgent)) return "desktop";
  return "unknown";
}

export default function DownloadPage() {
  const platform = useMemo(detectPlatform, []);
  const { canInstall, installed, promptInstall } = useInstallPrompt();
  const [tracking, setTracking] = useState(false);
  const [showIosSheet, setShowIosSheet] = useState(false);
  const trackInstall = useTrackAppInstall();
  const { data: stats } = useGetAppInstallStats();

  // Build a QR code URL pointing back to this page so desktop users can scan with their phone.
  const qrTarget =
    typeof window !== "undefined"
      ? `${window.location.origin}/download?source=qr`
      : "";
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(
    qrTarget,
  )}`;

  useEffect(() => {
    document.title = "Download USDTMarket App";
  }, []);

  const recordEvent = async (
    outcome:
      | "prompted"
      | "accepted"
      | "dismissed"
      | "ios_instructions"
      | "manual_link"
      | "hero_apk",
  ) => {
    try {
      await trackInstall.mutateAsync({
        data: { platform, outcome, source: "download_page" },
      });
    } catch {
      /* non-blocking */
    }
  };

  const handleInstallClick = async () => {
    setTracking(true);
    try {
      if (platform === "ios") {
        setShowIosSheet(true);
        await recordEvent("ios_instructions");
        return;
      }
      if (canInstall) {
        await recordEvent("prompted");
        const outcome = await promptInstall();
        if (outcome === "accepted" || outcome === "dismissed") {
          await recordEvent(outcome);
        }
        return;
      }
      // Fallback: mark as visited & guide them
      await recordEvent("manual_link");
      alert(
        "Apke browser me direct install option nahi mil raha. Chrome / Edge / Samsung Internet kholo, fir is page pe wapas aao — install button apne aap aa jayega.",
      );
    } finally {
      setTracking(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-muted/40">
      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b">
        <div className="max-w-md mx-auto h-14 px-4 flex items-center justify-between">
          <Link href="/">
            <button className="w-9 h-9 rounded-full hover:bg-muted flex items-center justify-center text-muted-foreground">
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <Brand logoSize={26} textClassName="text-sm" />
          <div className="w-9" />
        </div>
      </header>

      <main className="max-w-md mx-auto md:my-6 md:rounded-3xl md:overflow-hidden md:shadow-2xl md:shadow-emerald-900/10 md:border bg-background pb-16">
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 text-white px-6 pt-8 pb-10 text-center">
          <div
            className="absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 20% 20%, white 1px, transparent 1px)",
              backgroundSize: "22px 22px",
            }}
          />
          <div className="relative">
            <div className="inline-flex items-center gap-2 bg-white/15 border border-white/20 backdrop-blur rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider mb-5">
              <Sparkles className="w-3 h-3" />
              New • Mobile App
            </div>

            {/* Big phone-mockup with the app icon */}
            <div className="mx-auto w-32 h-32 rounded-[28px] bg-white shadow-2xl shadow-emerald-900/40 flex items-center justify-center p-3 mb-5">
              <img
                src="/icons/icon-512.png"
                alt="USDTMarket app icon"
                className="w-full h-full object-contain rounded-[20px]"
              />
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight">
              USDTMarket — Mobile App
            </h1>
            <p className="text-white/85 text-sm mt-2 max-w-xs mx-auto leading-relaxed">
              Phone pe install karo. Login / register seedha app me hi khulta
              hai — koi extra setup nahi.
            </p>

            {installed ? (
              <div className="mt-6 inline-flex items-center gap-2 bg-white/20 border border-white/30 rounded-full px-4 py-2 text-sm font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                App already installed
              </div>
            ) : platform === "android" ? (
              <a
                href="/usdtmarket.apk"
                download="USDTMarket.apk"
                onClick={() => recordEvent("hero_apk")}
                className="mt-6 inline-flex items-center justify-center gap-2 w-full max-w-xs h-14 bg-white hover:bg-white/95 text-emerald-700 text-base font-bold shadow-xl shadow-emerald-900/30 rounded-md transition-colors"
                data-testid="link-download-apk-hero"
              >
                <Download className="w-5 h-5" />
                Download .APK (2.4 MB)
              </a>
            ) : (
              <Button
                size="lg"
                disabled={tracking}
                onClick={handleInstallClick}
                className="mt-6 w-full max-w-xs h-14 bg-white hover:bg-white/95 text-emerald-700 text-base font-bold shadow-xl shadow-emerald-900/30"
              >
                <Download className="w-5 h-5 mr-2" />
                {platform === "ios"
                  ? "Add to Home Screen"
                  : canInstall
                    ? "Install App Now"
                    : "Install on this device"}
              </Button>
            )}

            {stats && stats.total > 0 && (
              <div className="mt-4 text-[12px] text-white/85">
                <span className="font-bold tabular-nums">
                  {stats.total.toLocaleString("en-IN")}
                </span>{" "}
                installs •{" "}
                <span className="font-bold tabular-nums">
                  {stats.last24h.toLocaleString("en-IN")}
                </span>{" "}
                in last 24h
              </div>
            )}
          </div>
        </section>

        {/* Platform-specific instructions */}
        <section className="px-5 mt-6">
          {platform === "ios" && (
            <div className="rounded-2xl border bg-card p-4">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Smartphone className="w-4 h-4" /> iPhone / iPad install
              </div>
              <ol className="mt-3 space-y-3 text-sm">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Niche Safari me <Share className="w-3.5 h-3.5 inline mx-1" />{" "}
                    <strong>Share</strong> button dabao
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    <PlusSquare className="w-3.5 h-3.5 inline mx-1" />{" "}
                    <strong>Add to Home Screen</strong> select karo
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    Top-right me <strong>Add</strong> tap karo. Bas, ho gaya.
                  </span>
                </li>
              </ol>
            </div>
          )}

          {platform === "android" && (
            <div className="rounded-2xl border bg-card p-4">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Smartphone className="w-4 h-4" /> Android install
              </div>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                Upar wala install button dabao — Chrome ka native install dialog
                khulega. App apke home screen pe ek alag icon ke saath aa
                jayega, browser jaisa nahi lagega.
              </p>
            </div>
          )}

          {/* Direct APK download — works on any Android device */}
          {(platform === "android" || platform === "desktop") && (
            <div className="rounded-2xl border bg-card p-4 mt-3">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Package className="w-4 h-4" /> Direct .APK download
              </div>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                Real Android app file (2.4 MB). Install karne ke liye:
              </p>
              <ol className="text-[12px] text-muted-foreground mt-2 space-y-1 pl-4 list-decimal">
                <li>Niche button se <strong>USDTMarket.apk</strong> download karo</li>
                <li>Phone me file kholo (Files / Downloads me)</li>
                <li>Pehli baar "Unknown sources se install allow karo" prompt aaye to <strong>Allow</strong> tap karo</li>
                <li><strong>Install</strong> dabao — bas, app ready</li>
              </ol>
              <a
                href="/usdtmarket.apk"
                download="USDTMarket.apk"
                onClick={() => recordEvent("manual_link")}
                className="mt-4 inline-flex items-center justify-center gap-2 w-full h-11 rounded-md bg-foreground text-background text-sm font-bold hover:opacity-90 active:opacity-80 transition-opacity"
                data-testid="link-download-apk"
              >
                <FileDown className="w-4 h-4" />
                Download .APK file
              </a>
              <p className="text-[10px] text-muted-foreground mt-2 text-center">
                Package: <code className="font-mono">app.usdtmarket.twa</code> · v1.0.0
              </p>
            </div>
          )}

          {platform === "desktop" && (
            <div className="rounded-2xl border bg-card p-4">
              <div className="flex items-center gap-2 font-bold text-sm mb-3">
                <Smartphone className="w-4 h-4" /> Apne phone pe install karo
              </div>
              <div className="flex items-start gap-4">
                <div className="bg-white p-2 rounded-xl border shrink-0">
                  {/* QR rendered by free public service; no extra dep needed */}
                  <img
                    src={qrSrc}
                    alt="Scan to install on phone"
                    width={120}
                    height={120}
                    className="block"
                  />
                </div>
                <div className="text-sm text-muted-foreground leading-relaxed">
                  QR code apne phone se scan karo aur is page ko mobile pe
                  kholo, fir <strong>"Install App"</strong> dabao.
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Why install */}
        <section className="px-5 mt-6">
          <h2 className="text-base font-bold tracking-tight mb-3">
            App install karne ke fayde
          </h2>
          <div className="space-y-2">
            {[
              {
                icon: <Zap className="w-4 h-4" />,
                title: "1-tap launch",
                body: "Browser kholne ki zarurat nahi — home screen se direct app khulega.",
                color: "bg-amber-50 text-amber-700",
              },
              {
                icon: <Bell className="w-4 h-4" />,
                title: "Order updates",
                body: "Payment confirm hote hi notification milega.",
                color: "bg-blue-50 text-blue-700",
              },
              {
                icon: <ShieldCheck className="w-4 h-4" />,
                title: "Secure session",
                body: "App standalone mode me chalti hai — phishing risk kam.",
                color: "bg-emerald-50 text-emerald-700",
              },
            ].map((f) => (
              <div
                key={f.title}
                className="flex items-start gap-3 p-3 rounded-2xl border bg-card"
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${f.color}`}
                >
                  {f.icon}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm">{f.title}</div>
                  <div className="text-[12px] text-muted-foreground leading-snug mt-0.5">
                    {f.body}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Direct login/register CTAs (in case they don't want to install yet) */}
        <section className="px-5 mt-6">
          <div className="rounded-2xl border bg-gradient-to-br from-card to-muted/40 p-4">
            <div className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
              Don't want to install?
            </div>
            <div className="font-bold text-sm mt-0.5">
              Browser me hi continue karo
            </div>
            <div className="flex items-center gap-2 mt-3">
              <Link href="/login" className="flex-1">
                <Button variant="outline" className="w-full h-10 font-semibold">
                  Log in
                </Button>
              </Link>
              <Link href="/register" className="flex-1">
                <Button className="w-full h-10 font-semibold">Register</Button>
              </Link>
            </div>
          </div>
        </section>

        {/* iOS bottom-sheet helper */}
        {showIosSheet && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-end"
            onClick={() => setShowIosSheet(false)}
          >
            <div
              className="bg-background w-full max-w-md mx-auto rounded-t-3xl p-6 pb-8 animate-in slide-in-from-bottom duration-300"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-muted mx-auto mb-4" />
              <h3 className="font-bold text-lg">Add to Home Screen</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Niche Safari ke share menu se "Add to Home Screen" choose karo.
              </p>
              <div className="flex justify-center gap-6 my-5 text-emerald-600">
                <Share className="w-7 h-7" />
                <span className="text-2xl">→</span>
                <PlusSquare className="w-7 h-7" />
              </div>
              <Button
                onClick={() => setShowIosSheet(false)}
                className="w-full h-11 font-semibold"
              >
                Got it
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// Helper hook export — used by App-level redirect
export function useStandaloneRedirect(): boolean {
  const [standalone, setStandalone] = useState<boolean>(isStandalone());
  useEffect(() => {
    const mql = window.matchMedia?.("(display-mode: standalone)");
    if (!mql) return;
    const handler = () => setStandalone(isStandalone());
    mql.addEventListener?.("change", handler);
    return () => mql.removeEventListener?.("change", handler);
  }, []);
  return standalone;
}
