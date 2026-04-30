import {
  useListActiveFunds,
  useListActiveNetworks,
  useGetCurrentUser,
  useGetAppInstallStats,
} from "@workspace/api-client-react";
import { SafeSvg } from "@/components/safe-svg";
import { Link, useLocation } from "wouter";
import {
  ArrowRight,
  ArrowRightLeft,
  Download,
  Users,
  ShieldCheck,
  Zap,
  TrendingUp,
  Bell,
  ChevronRight,
  Coins,
  CheckCircle2,
  Smartphone,
  Globe,
  Wallet,
  Clock,
  HelpCircle,
  Building2,
  Star,
  Lock,
} from "lucide-react";
import { isStandalone, isAndroid } from "@/lib/pwa";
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
import { useEffect, useMemo, useState } from "react";

export default function Home() {
  const [, setLocation] = useLocation();
  const { data: userResp } = useGetCurrentUser();
  const { data: funds, isLoading: fundsLoading } = useListActiveFunds();
  const { data: networks, isLoading: networksLoading } = useListActiveNetworks();
  const { data: installStats } = useGetAppInstallStats();
  const [now, setNow] = useState(new Date());
  const [isAndroidUA, setIsAndroidUA] = useState(false);

  // Auto-redirect: logged-in users → dashboard. When app is launched as
  // installed PWA (standalone) and user is NOT logged in, send them to login.
  useEffect(() => {
    if (userResp === undefined) return;
    if (userResp.authenticated) {
      setLocation("/dashboard");
    } else if (isStandalone()) {
      setLocation("/login");
    }
  }, [userResp, setLocation]);

  useEffect(() => {
    setIsAndroidUA(isAndroid());
  }, []);

  // Live ticking clock for the "live market" feel
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Defensive: APIs always return arrays, but a transient cached failure
  // (e.g. pre-bootstrap empty body) used to crash render with `.map is not a function`.
  const fundsList = Array.isArray(funds) ? funds : [];
  const networksList = Array.isArray(networks) ? networks : [];

  // Sort funds by rate descending (best on top)
  const sortedFunds = useMemo(
    () =>
      [...fundsList].sort(
        (a, b) =>
          Number(b.exchangeRateInrPerUsdt) - Number(a.exchangeRateInrPerUsdt),
      ),
    [fundsList],
  );
  const bestFund = sortedFunds[0];

  return (
    <div className="min-h-[100dvh] bg-background">
      {/* ========== TOP NAV ========== */}
      <header className="sticky top-0 z-50 bg-background/90 backdrop-blur-md border-b">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 sm:px-6 h-16">
          <Brand logoSize={32} textClassName="text-base sm:text-lg" />
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-muted-foreground">
            <a href="#rates" className="hover:text-foreground transition-colors">
              Live Rates
            </a>
            <a href="#how" className="hover:text-foreground transition-colors">
              How It Works
            </a>
            <a href="#networks" className="hover:text-foreground transition-colors">
              Networks
            </a>
            <a href="#faq" className="hover:text-foreground transition-colors">
              FAQ
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button size="sm" variant="ghost" className="font-semibold h-9 px-3">
                Log in
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="font-semibold h-9 px-4 hidden sm:inline-flex">
                Sign up
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ========== HERO ========== */}
      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 text-white">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, white 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <img
          src={USDT_LOGO}
          alt=""
          className="absolute -right-24 -bottom-24 w-[420px] h-[420px] opacity-[0.08] rotate-12 pointer-events-none hidden md:block"
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 md:pt-20 md:pb-24">
          <div className="grid md:grid-cols-2 gap-10 lg:gap-14 items-center">
            {/* LEFT: copy + CTAs */}
            <div>
              <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-sm border border-white/20 rounded-full px-3 py-1.5 text-xs font-bold mb-5">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white"></span>
                </span>
                Live Market • {now.toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })}
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.05]">
                Sell USDT.
                <br />
                Get INR instantly.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-white/85 leading-relaxed max-w-xl">
                India ka trusted USDT → INR conversion platform. Multiple
                liquidity pools compete for your trade so you always get the
                best rate. UPI / IMPS payout in minutes, 24×7.
              </p>

              {/* Best rate hero */}
              <div className="mt-7 inline-flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-2xl border border-white/20 px-5 py-4">
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-white/70">
                    Today's Best Rate
                  </div>
                  {fundsLoading || !bestFund ? (
                    <Skeleton className="h-9 w-36 bg-white/20 mt-1" />
                  ) : (
                    <div className="flex items-end gap-1.5">
                      <img src={INR_LOGO} alt="" className="w-7 h-7 mb-0.5" />
                      <span className="text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums leading-none">
                        {Number(bestFund.exchangeRateInrPerUsdt).toLocaleString(
                          "en-IN",
                          { maximumFractionDigits: 2 },
                        )}
                      </span>
                      <span className="pb-0.5 text-sm font-semibold text-white/80">
                        / USDT
                      </span>
                    </div>
                  )}
                </div>
                {bestFund && (
                  <div className="hidden sm:block border-l border-white/20 pl-4 ml-1">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-white/70">
                      Pool
                    </div>
                    <div className="font-bold text-sm">{bestFund.displayName}</div>
                  </div>
                )}
              </div>

              {/* DUAL CTAs */}
              <div className="mt-7 grid sm:grid-cols-2 gap-3 max-w-xl">
                {isAndroidUA ? (
                  <a
                    href="/api/app/apk"
                    download="USDTMarket.apk"
                    className="group flex items-center justify-center gap-2 h-14 rounded-xl bg-white text-emerald-700 font-bold text-base shadow-xl shadow-emerald-900/30 hover:bg-white/95 transition-all hover:-translate-y-0.5"
                    data-testid="cta-download-app"
                  >
                    <Download className="w-5 h-5" />
                    Download App
                    <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">
                      .APK
                    </span>
                  </a>
                ) : (
                  <Link
                    href="/download"
                    className="group flex items-center justify-center gap-2 h-14 rounded-xl bg-white text-emerald-700 font-bold text-base shadow-xl shadow-emerald-900/30 hover:bg-white/95 transition-all hover:-translate-y-0.5"
                    data-testid="cta-download-app"
                  >
                    <Download className="w-5 h-5" />
                    Download App
                    <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">
                      .APK
                    </span>
                  </Link>
                )}
                <Link
                  href="/register"
                  className="group flex items-center justify-center gap-2 h-14 rounded-xl bg-white/10 backdrop-blur-sm border-2 border-white/40 text-white font-bold text-base hover:bg-white/15 hover:border-white/60 transition-all"
                  data-testid="cta-continue-browser"
                >
                  <Globe className="w-5 h-5" />
                  Continue on Browser
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>

              {/* trust strip */}
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-white/85 font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Instant payout
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> Bank-grade security
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" /> 0 KYC for small trades*
                </span>
                {installStats && installStats.total > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5" />{" "}
                    {installStats.total.toLocaleString("en-IN")}+ installs
                  </span>
                )}
              </div>
            </div>

            {/* RIGHT: phone mockup with live rates */}
            <div className="relative hidden md:block">
              <div className="absolute -inset-8 bg-white/10 rounded-[3rem] blur-2xl" />
              <div className="relative mx-auto w-[300px] rounded-[2.5rem] border-[10px] border-slate-900/80 bg-background shadow-2xl shadow-emerald-900/40 overflow-hidden">
                {/* phone notch */}
                <div className="h-6 bg-slate-900/80 flex items-center justify-center">
                  <div className="w-20 h-3 bg-slate-900 rounded-b-2xl" />
                </div>
                <div className="p-4 bg-gradient-to-b from-emerald-50 to-background dark:from-emerald-950/20 dark:to-background">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
                    Live USDT → INR Rates
                  </div>
                  <div className="mt-3 space-y-2">
                    {fundsLoading ? (
                      <>
                        <Skeleton className="h-12 rounded-xl" />
                        <Skeleton className="h-12 rounded-xl" />
                        <Skeleton className="h-12 rounded-xl" />
                      </>
                    ) : (
                      sortedFunds.slice(0, 5).map((f, i) => (
                        <div
                          key={f.id}
                          className="flex items-center gap-2 p-2.5 rounded-xl border bg-card"
                        >
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
                            {f.fundSvgIcon ? (
                              <SafeSvg svg={f.fundSvgIcon} className="w-5 h-5" />
                            ) : (
                              <Coins className="w-4 h-4" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-xs truncate">
                              {f.displayName}
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              Fee {f.feePercentage}%
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-base font-extrabold tabular-nums leading-none">
                              ₹{Number(f.exchangeRateInrPerUsdt).toFixed(2)}
                            </div>
                            {i === 0 && (
                              <Badge className="mt-0.5 h-3.5 px-1 text-[8px] font-bold bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-0">
                                BEST
                              </Badge>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========== STATS BAR ========== */}
      <section className="border-y bg-muted/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <Stat label="Active Pools" value={`${fundsList.length}`} />
          <Stat label="Networks" value={`${networksList.length}`} />
          <Stat label="Avg payout" value="< 5 min" />
          <Stat label="Uptime" value="99.9%" />
        </div>
      </section>

      {/* ========== LIVE RATES ========== */}
      <section id="rates" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 md:py-20">
        <div className="flex items-end justify-between mb-8 gap-4">
          <div>
            <div className="text-xs uppercase tracking-wider font-bold text-primary mb-2">
              Live Pricing
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">
              Multiple pools. One best rate.
            </h2>
            <p className="mt-2 text-muted-foreground text-sm md:text-base max-w-2xl">
              Each pool has its own rate, fee, and payout speed. Pick the one
              that fits your trade — or just take the best one we surface for
              you.
            </p>
          </div>
          <Link href="/register">
            <Button size="lg" className="font-bold hidden md:inline-flex shrink-0">
              Sell now <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {fundsLoading ? (
            <>
              <Skeleton className="h-32 rounded-2xl" />
              <Skeleton className="h-32 rounded-2xl" />
              <Skeleton className="h-32 rounded-2xl" />
            </>
          ) : (
            sortedFunds.map((fund, idx) => (
              <Link
                key={fund.id}
                href="/register"
                className="group block p-5 rounded-2xl border bg-card hover:border-primary/50 hover:shadow-lg hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-start gap-3">
                  {fund.fundSvgIcon ? (
                    <SafeSvg svg={fund.fundSvgIcon} className="w-11 h-11 shrink-0" />
                  ) : (
                    <div className="w-11 h-11 shrink-0 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                      <Coins className="w-6 h-6" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-base truncate">
                        {fund.displayName}
                      </span>
                      {idx === 0 && (
                        <Badge className="h-4 px-1.5 text-[9px] font-bold bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-0">
                          BEST
                        </Badge>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      Min {Number(fund.minSellUsdt).toLocaleString("en-US", {
                        maximumFractionDigits: 0,
                      })}{" "}
                      USDT • Fee {fund.feePercentage}%
                    </div>
                  </div>
                </div>
                {fund.description && (
                  <p className="mt-3 text-[12px] text-muted-foreground leading-snug line-clamp-2">
                    {fund.description}
                  </p>
                )}
                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
                      Rate
                    </div>
                    <div className="flex items-baseline gap-0.5">
                      <img src={INR_LOGO} alt="" className="w-4 h-4 self-center" />
                      <span className="text-2xl font-extrabold tabular-nums">
                        {Number(fund.exchangeRateInrPerUsdt).toLocaleString(
                          "en-IN",
                          { maximumFractionDigits: 2 },
                        )}
                      </span>
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        /USDT
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-primary group-hover:translate-x-1 transition-transform inline-flex items-center">
                    Sell <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))
          )}
        </div>
      </section>

      {/* ========== HOW IT WORKS ========== */}
      <section id="how" className="bg-muted/30 border-y">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 md:py-20">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <div className="text-xs uppercase tracking-wider font-bold text-primary mb-2">
              How It Works
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">
              Three steps to your INR
            </h2>
            <p className="mt-3 text-muted-foreground">
              No paperwork, no waiting. Pick a pool, send USDT, get paid.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            <Step
              n={1}
              icon={<Wallet className="w-5 h-5" />}
              title="Pick your pool"
              body="Compare live rates, fees & limits across all 5 pools. Lock in the best one for your trade size."
            />
            <Step
              n={2}
              icon={<ArrowRightLeft className="w-5 h-5" />}
              title="Send USDT"
              body="Transfer USDT on TRC-20, ERC-20, BEP-20 or Polygon to the address we generate for your order."
            />
            <Step
              n={3}
              icon={<Building2 className="w-5 h-5" />}
              title="Receive INR"
              body="Once the blockchain confirms, INR lands in your UPI / bank account. Usually under 5 minutes."
            />
          </div>
        </div>
      </section>

      {/* ========== NETWORKS + PAYOUT ========== */}
      <section id="networks" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 md:py-20">
        <div className="grid md:grid-cols-2 gap-10 items-start">
          <div>
            <div className="text-xs uppercase tracking-wider font-bold text-primary mb-2">
              Supported Networks
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">
              Send USDT from any major chain
            </h2>
            <p className="mt-3 text-muted-foreground">
              We accept USDT on the most-used networks. Pick whatever's
              cheapest for you to transfer.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {networksLoading ? (
                <>
                  <Skeleton className="h-12 w-32 rounded-xl" />
                  <Skeleton className="h-12 w-32 rounded-xl" />
                  <Skeleton className="h-12 w-32 rounded-xl" />
                </>
              ) : (
                networksList.map((net) => {
                  const logo = getNetworkLogo(net.chainKey);
                  return (
                    <div
                      key={net.id}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border bg-card"
                    >
                      {logo ? (
                        <img src={logo} alt={net.chainName} className="w-7 h-7" />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-[9px]">
                          {net.chainKey}
                        </div>
                      )}
                      <div className="leading-tight">
                        <div className="font-bold text-sm">{net.chainName}</div>
                        <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                          {net.chainKey}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="rounded-3xl border bg-gradient-to-br from-emerald-50 via-card to-card dark:from-emerald-950/30 p-6 md:p-8">
            <div className="text-xs uppercase tracking-wider font-bold text-primary mb-2">
              Get Paid
            </div>
            <h3 className="text-2xl font-extrabold tracking-tight">
              UPI ya Bank IMPS — direct to your account
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Add your UPI ID or bank details once. Every payout lands
              instantly to the same account, no extra confirmation needed.
            </p>
            <div className="mt-5 flex items-center gap-4">
              <img src={UPI_LOGO} alt="UPI" className="h-10 w-auto" />
              <img src={IMPS_LOGO} alt="IMPS" className="h-10 w-auto" />
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 text-xs">
              <Mini icon={<Clock className="w-3.5 h-3.5" />} label="Avg payout" value="< 5 min" />
              <Mini icon={<Lock className="w-3.5 h-3.5" />} label="Encrypted" value="AES-256" />
            </div>
          </div>
        </div>
      </section>

      {/* ========== WHY US ========== */}
      <section className="bg-muted/30 border-y">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 md:py-20">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <div className="text-xs uppercase tracking-wider font-bold text-primary mb-2">
              Why USDTMarket
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">
              Built for Indian USDT sellers
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Why
              icon={<Zap className="w-5 h-5" />}
              title="Instant payouts"
              body="Blockchain confirmation ke turant baad INR sent."
              color="amber"
            />
            <Why
              icon={<TrendingUp className="w-5 h-5" />}
              title="Best rates"
              body="5 liquidity pools compete on rate live, 24×7."
              color="emerald"
            />
            <Why
              icon={<ShieldCheck className="w-5 h-5" />}
              title="Bank-grade security"
              body="Encrypted accounts, full on-chain audit trail."
              color="blue"
            />
            <Why
              icon={<Users className="w-5 h-5" />}
              title="Refer & earn"
              body="Earn lifetime commission on every trade your friends make."
              color="purple"
            />
          </div>
        </div>
      </section>

      {/* ========== FAQ ========== */}
      <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 py-14 md:py-20">
        <div className="text-center mb-10">
          <div className="text-xs uppercase tracking-wider font-bold text-primary mb-2">
            FAQ
          </div>
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">
            Frequently asked
          </h2>
        </div>
        <div className="space-y-3">
          <Faq
            q="USDTMarket kya hai?"
            a="USDTMarket India ka USDT → INR conversion platform hai. Aap apna USDT hume sell karte ho aur INR turant UPI/Bank account me receive karte ho."
          />
          <Faq
            q="Kitne minimum aur maximum sell kar sakte hain?"
            a="Pool ke hisab se. Sabse chhota minimum 5 USDT (Game Fund) aur sabse bada limit 10 lakh USDT (Rat Fund) ka hai. Detail har pool card pe dikhta hai."
          />
          <Faq
            q="KYC chahiye?"
            a="Chhote trades ke liye KYC mandatory nahi hai. High-volume trades ke liye additional verification maang sakte hain (regulatory compliance ke liye)."
          />
          <Faq
            q="Payout kab milega?"
            a="Blockchain confirmation milte hi (usually 1-3 minutes) INR aapke account me transfer ho jata hai. Total time avg 5 minutes."
          />
          <Faq
            q="Konse network supported hain?"
            a="TRC-20 (Tron), ERC-20 (Ethereum), BEP-20 (BSC), aur Polygon — sabhi major USDT networks supported hain."
          />
          <Faq
            q="App download karna safe hai?"
            a="Haan. APK signed hai aur certificate hash humare /.well-known/assetlinks.json me publish hai — aap verify kar sakte ho. Browser pe bhi full functionality milti hai."
          />
        </div>
      </section>

      {/* ========== FINAL CTA ========== */}
      <section className="border-t bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 md:py-20 text-center">
          <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight">
            Ready to sell your USDT?
          </h2>
          <p className="mt-4 text-white/85 text-base md:text-lg max-w-2xl mx-auto">
            Sign up free, no upfront fees. Sell your first USDT in under 2 minutes.
          </p>
          <div className="mt-8 grid sm:grid-cols-2 gap-3 max-w-xl mx-auto">
            <a
              href="/api/app/apk"
              download="USDTMarket.apk"
              className="flex items-center justify-center gap-2 h-14 rounded-xl bg-white text-emerald-700 font-bold text-base shadow-xl shadow-emerald-900/30 hover:bg-white/95 transition-all"
              data-testid="cta-final-app"
            >
              <Download className="w-5 h-5" />
              Download App
            </a>
            <Link
              href="/register"
              className="flex items-center justify-center gap-2 h-14 rounded-xl bg-white/10 backdrop-blur-sm border-2 border-white/40 text-white font-bold text-base hover:bg-white/15 transition-all"
              data-testid="cta-final-browser"
            >
              <Globe className="w-5 h-5" />
              Continue on Browser
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ========== FOOTER ========== */}
      <footer className="border-t bg-muted/40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <Brand logoSize={28} textClassName="text-base" />
            <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-muted-foreground">
              <Link href="/terms" className="hover:text-foreground">Terms</Link>
              <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
              <Link href="/contact" className="hover:text-foreground">Contact</Link>
              <Link href="/download" className="hover:text-foreground">Download App</Link>
              <Link href="/login" className="hover:text-foreground">Log in</Link>
            </nav>
          </div>
          <div className="mt-6 pt-6 border-t text-center text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} USDTMarket • Made for India •{" "}
            *KYC requirements may apply per RBI / regulatory rules.
          </div>
        </div>
      </footer>

      {/* Mobile sticky bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-md border-t md:hidden">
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
      <div className="h-20 md:hidden" aria-hidden />
    </div>
  );
}

/* ========== Small presentational helpers ========== */

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-2xl md:text-3xl font-extrabold tabular-nums">
        {value}
      </div>
      <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground mt-1">
        {label}
      </div>
    </div>
  );
}

function Step({
  n,
  icon,
  title,
  body,
}: {
  n: number;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-6 relative">
      <div className="absolute -top-4 left-6 w-9 h-9 rounded-full bg-primary text-primary-foreground font-extrabold text-sm flex items-center justify-center shadow-lg">
        {n}
      </div>
      <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center mt-2">
        {icon}
      </div>
      <h3 className="font-bold text-lg mt-4">{title}</h3>
      <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
        {body}
      </p>
    </div>
  );
}

function Why({
  icon,
  title,
  body,
  color,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  color: "amber" | "emerald" | "blue" | "purple";
}) {
  const colors: Record<typeof color, string> = {
    amber: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    emerald:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
    purple:
      "bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
  };
  return (
    <div className="p-5 rounded-2xl border bg-card">
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center ${colors[color]}`}
      >
        {icon}
      </div>
      <h3 className="font-bold mt-3">{title}</h3>
      <p className="text-[12.5px] text-muted-foreground mt-1 leading-snug">
        {body}
      </p>
    </div>
  );
}

function Mini({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="bg-background/70 backdrop-blur-sm rounded-xl border px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-muted-foreground text-[10px] uppercase tracking-wider font-bold">
        {icon} {label}
      </div>
      <div className="font-bold text-sm mt-0.5">{value}</div>
    </div>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border bg-card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-3 p-5 text-left hover:bg-muted/40 transition-colors"
        aria-expanded={open}
      >
        <span className="font-bold text-sm md:text-base">{q}</span>
        <ChevronRight
          className={`w-4 h-4 shrink-0 text-muted-foreground transition-transform ${
            open ? "rotate-90" : ""
          }`}
        />
      </button>
      {open && (
        <div className="px-5 pb-5 text-sm text-muted-foreground leading-relaxed border-t">
          <div className="pt-4">{a}</div>
        </div>
      )}
    </div>
  );
}
