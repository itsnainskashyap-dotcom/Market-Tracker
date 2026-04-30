import { useListActiveFunds, useListActiveNetworks, useGetCurrentUser } from "@workspace/api-client-react";
import { SafeSvg } from "@/components/safe-svg";
import { Link, useLocation } from "wouter";
import { formatMoney } from "@/lib/format";
import {
  ArrowRight,
  ArrowRightLeft,
  Download,
  Search,
  Users,
  ShieldCheck,
  Zap,
  TrendingUp,
  Bell,
  ChevronRight,
  Coins,
  CheckCircle2,
  Smartphone,
} from "lucide-react";
import { isStandalone } from "@/lib/pwa";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  USDT_LOGO,
  UPI_LOGO,
  IMPS_LOGO,
  INR_LOGO,
  getNetworkLogo,
} from "@/lib/icons";
import { Brand } from "@/components/brand";
import { useEffect, useState } from "react";

export default function Home() {
  const [, setLocation] = useLocation();
  const { data: userResp } = useGetCurrentUser();
  const { data: funds, isLoading: fundsLoading } = useListActiveFunds();
  const { data: networks, isLoading: networksLoading } = useListActiveNetworks();
  const [now, setNow] = useState(new Date());

  // Auto-redirect: logged-in users → dashboard.
  // When app is launched as installed PWA (standalone) and user is NOT logged in,
  // send them straight to the login screen — exactly like opening a real app.
  useEffect(() => {
    if (userResp === undefined) return;
    if (userResp.authenticated) {
      setLocation("/dashboard");
    } else if (isStandalone()) {
      setLocation("/login");
    }
  }, [userResp, setLocation]);

  // Live ticking clock for the app feel
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Sort funds by rate descending (best on top) for the highlight card
  const sortedFunds = [...(funds ?? [])].sort(
    (a, b) => Number(b.exchangeRateInrPerUsdt) - Number(a.exchangeRateInrPerUsdt),
  );
  const bestFund = sortedFunds[0];

  return (
    <div className="min-h-[100dvh] bg-muted/40 dark:bg-background">
      {/* App-style sticky top bar */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-md border-b">
        <div className="max-w-md mx-auto flex items-center justify-between px-4 h-14">
          <Brand logoSize={30} textClassName="text-base" />
          <div className="flex items-center gap-2">
            <Link href="/login">
              <button
                aria-label="Notifications"
                className="w-9 h-9 rounded-full hover:bg-muted flex items-center justify-center text-muted-foreground"
              >
                <Bell className="w-5 h-5" />
              </button>
            </Link>
            <Link href="/login">
              <Button size="sm" variant="ghost" className="font-semibold h-9 px-3">
                Log in
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* App canvas — phone-frame width on desktop, edge-to-edge on mobile */}
      <main className="max-w-md mx-auto md:my-6 md:rounded-3xl md:overflow-hidden md:shadow-2xl md:shadow-emerald-900/10 md:border bg-background">
        {/* Hero balance/rate card — looks like a wallet hero */}
        <section className="relative overflow-hidden bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 text-white px-5 pt-6 pb-8">
          <div
            className="absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 20% 20%, white 1px, transparent 1px)",
              backgroundSize: "22px 22px",
            }}
          />
          <img
            src={USDT_LOGO}
            alt=""
            className="absolute -right-10 -bottom-12 w-52 h-52 opacity-10 rotate-12 pointer-events-none"
          />

          <div className="relative">
            {/* Live status pill */}
            <div className="flex items-center justify-between mb-4">
              <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-sm border border-white/20 rounded-full px-2.5 py-1 text-[11px] font-semibold">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white"></span>
                </span>
                Live Market
              </div>
              <div className="text-[11px] text-white/70 tabular-nums font-medium">
                {now.toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                  hour12: true,
                })}
              </div>
            </div>

            {/* Best-rate hero */}
            <div className="text-white/80 text-[11px] uppercase tracking-wider font-bold mb-1">
              Today's Best Rate
            </div>
            {fundsLoading || !bestFund ? (
              <Skeleton className="h-12 w-40 bg-white/20" />
            ) : (
              <div className="flex items-end gap-2">
                <img
                  src={INR_LOGO}
                  alt=""
                  className="w-9 h-9 mb-1 drop-shadow"
                />
                <span className="text-5xl font-extrabold tracking-tight tabular-nums leading-none">
                  {Number(bestFund.exchangeRateInrPerUsdt).toLocaleString(
                    "en-IN",
                    { maximumFractionDigits: 2 },
                  )}
                </span>
                <span className="pb-1 text-base font-semibold text-white/80">
                  / USDT
                </span>
              </div>
            )}
            <div className="flex items-center gap-1.5 mt-2 text-white/85 text-xs font-medium">
              <TrendingUp className="w-3.5 h-3.5" />
              {bestFund?.displayName ?? "Top fund"} • Updated live
            </div>

            {/* Hero CTA */}
            <Link href="/register">
              <Button
                size="lg"
                className="w-full mt-5 h-12 bg-white hover:bg-white/95 text-emerald-700 font-bold shadow-xl shadow-emerald-900/20 text-base"
              >
                <ArrowRightLeft className="w-4 h-4 mr-2" />
                Sell USDT Now
              </Button>
            </Link>

            {/* Trust mini-strip */}
            <div className="flex items-center justify-center gap-3 mt-4 text-[11px] text-white/80">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Instant payout
              </span>
              <span className="opacity-40">•</span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Verified safe
              </span>
              <span className="opacity-40">•</span>
              <span className="inline-flex items-center gap-1">
                <Zap className="w-3 h-3" /> 0 KYC*
              </span>
            </div>
          </div>
        </section>

        {/* Quick action tiles */}
        <section className="px-5 -mt-4 relative z-10">
          <div className="grid grid-cols-4 gap-2 bg-card border rounded-2xl p-3 shadow-lg shadow-black/5">
            {[
              {
                icon: <ArrowRightLeft className="w-5 h-5" />,
                label: "Sell",
                href: "/register",
                color: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
              },
              {
                icon: <Download className="w-5 h-5" />,
                label: "Deposit",
                href: "/register",
                color: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
              },
              {
                icon: <Search className="w-5 h-5" />,
                label: "Track",
                href: "/login",
                color: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
              },
              {
                icon: <Users className="w-5 h-5" />,
                label: "Refer",
                href: "/register",
                color: "bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
              },
            ].map((a) => (
              <Link key={a.label} href={a.href}>
                <button className="group w-full flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-muted/50 transition-all">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center ${a.color} group-hover:scale-110 transition-transform`}
                  >
                    {a.icon}
                  </div>
                  <span className="text-[11px] font-bold">{a.label}</span>
                </button>
              </Link>
            ))}
          </div>
        </section>

        {/* Download-app banner — installable PWA */}
        <section className="px-5 mt-6">
          <Link href="/download">
            <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-r from-emerald-500 to-teal-600 text-white p-4 flex items-center gap-3 shadow-lg shadow-emerald-900/15 hover:shadow-xl transition-shadow cursor-pointer">
              <div
                className="absolute inset-0 opacity-[0.08]"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 80% 30%, white 1px, transparent 1px)",
                  backgroundSize: "16px 16px",
                }}
              />
              <div className="w-12 h-12 rounded-2xl bg-white shadow-lg shrink-0 flex items-center justify-center p-1.5 relative">
                <img
                  src="/icons/icon-512.png"
                  alt=""
                  className="w-full h-full object-contain rounded-xl"
                />
              </div>
              <div className="flex-1 min-w-0 relative">
                <div className="flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5" />
                  <span className="text-[10px] uppercase font-bold tracking-wider opacity-90">
                    Mobile App
                  </span>
                </div>
                <div className="font-extrabold text-sm leading-tight mt-0.5">
                  Download USDTMarket app
                </div>
                <div className="text-[11px] opacity-90 leading-tight">
                  1-tap install • Login direct app me
                </div>
              </div>
              <div className="relative flex items-center gap-1 bg-white text-emerald-700 rounded-full px-3 py-1.5 font-bold text-xs shrink-0">
                <Download className="w-3.5 h-3.5" /> Get
              </div>
            </div>
          </Link>
        </section>

        {/* Live Rates list (compact app-style rows) */}
        <section className="px-5 mt-7">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold tracking-tight">Live Rates</h2>
            <Link
              href="/register"
              className="text-xs font-semibold text-primary hover:underline inline-flex items-center"
            >
              See all <ChevronRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="space-y-2">
            {fundsLoading ? (
              <>
                <Skeleton className="h-16 rounded-2xl" />
                <Skeleton className="h-16 rounded-2xl" />
                <Skeleton className="h-16 rounded-2xl" />
              </>
            ) : (
              sortedFunds.map((fund, idx) => (
                <Link key={fund.id} href="/register">
                  <div className="flex items-center gap-3 p-3 rounded-2xl border bg-card hover:border-primary/40 hover:shadow-sm transition-all cursor-pointer">
                    {fund.fundSvgIcon ? (
                      <SafeSvg svg={fund.fundSvgIcon} className="w-10 h-10 shrink-0" />
                    ) : (
                      <div className="w-10 h-10 shrink-0 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                        <Coins className="w-5 h-5" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm truncate">
                          {fund.displayName}
                        </span>
                        {idx === 0 && (
                          <Badge className="h-4 px-1.5 text-[9px] font-bold bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-0">
                            BEST
                          </Badge>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Fee {fund.feePercentage}% • Min{" "}
                        {Number(fund.minSellUsdt).toLocaleString("en-US", {
                          maximumFractionDigits: 0,
                        })}{" "}
                        USDT
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-baseline gap-0.5 justify-end">
                        <img src={INR_LOGO} alt="" className="w-3.5 h-3.5 self-center" />
                        <span className="text-lg font-extrabold tracking-tight tabular-nums">
                          {Number(fund.exchangeRateInrPerUsdt).toLocaleString(
                            "en-IN",
                            { maximumFractionDigits: 2 },
                          )}
                        </span>
                      </div>
                      <div className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                        per USDT
                      </div>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* Networks chip row */}
        <section className="px-5 mt-7">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold tracking-tight">Supported Networks</h2>
            <span className="text-[11px] text-muted-foreground font-semibold">
              {networks?.length ?? 0} chains
            </span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin -mx-1 px-1">
            {networksLoading ? (
              <>
                <Skeleton className="h-12 w-28 rounded-xl shrink-0" />
                <Skeleton className="h-12 w-28 rounded-xl shrink-0" />
                <Skeleton className="h-12 w-28 rounded-xl shrink-0" />
              </>
            ) : (
              networks?.map((net) => {
                const logo = getNetworkLogo(net.chainKey);
                return (
                  <div
                    key={net.id}
                    className="shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl border bg-card"
                  >
                    {logo ? (
                      <img src={logo} alt={net.chainName} className="w-7 h-7" />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-[9px]">
                        {net.chainKey}
                      </div>
                    )}
                    <div className="leading-tight">
                      <div className="font-bold text-xs">{net.chainName}</div>
                      <div className="text-[9px] text-muted-foreground uppercase tracking-wider">
                        {net.chainKey}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Payouts strip */}
        <section className="px-5 mt-7">
          <div className="rounded-2xl border bg-gradient-to-br from-card to-muted/30 p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
                Get paid via
              </div>
              <div className="font-bold text-sm mt-0.5">UPI ya Bank IMPS</div>
              <div className="text-[11px] text-muted-foreground">
                Direct to your account in minutes
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <img src={UPI_LOGO} alt="UPI" className="h-7 w-auto" />
              <img src={IMPS_LOGO} alt="IMPS" className="h-7 w-auto" />
            </div>
          </div>
        </section>

        {/* Why us — compact */}
        <section className="px-5 mt-7">
          <h2 className="text-base font-bold tracking-tight mb-3">
            Why USDTMarket?
          </h2>
          <div className="space-y-2">
            {[
              {
                icon: <Zap className="w-4 h-4" />,
                title: "Instant Payouts",
                body: "Blockchain confirmation ke turant baad INR your account me.",
                color: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
              },
              {
                icon: <ShieldCheck className="w-4 h-4" />,
                title: "Bank-Grade Security",
                body: "Encrypted accounts, full audit trail on every transaction.",
                color: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
              },
              {
                icon: <TrendingUp className="w-4 h-4" />,
                title: "Best Rates",
                body: "Multiple liquidity funds compete for your trade.",
                color: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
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

        {/* Footer mini */}
        <div className="px-5 mt-7 pb-28 md:pb-6">
          <div className="flex items-center justify-center gap-4 text-[11px] font-medium text-muted-foreground">
            <Link href="/terms" className="hover:text-foreground">
              Terms
            </Link>
            <span className="opacity-40">•</span>
            <Link href="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <span className="opacity-40">•</span>
            <Link href="/contact" className="hover:text-foreground">
              Contact
            </Link>
          </div>
          <div className="text-center text-[10px] text-muted-foreground mt-2">
            &copy; {new Date().getFullYear()} USDTMarket • Made for India
          </div>
        </div>
      </main>

      {/* Sticky bottom CTA bar — app-style */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-md border-t md:hidden safe-area-bottom">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-2">
          <Link href="/login" className="flex-1">
            <Button variant="outline" className="w-full h-11 font-bold">
              Log in
            </Button>
          </Link>
          <Link href="/register" className="flex-1">
            <Button className="w-full h-11 font-bold shadow-md shadow-primary/20">
              Get Started <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
