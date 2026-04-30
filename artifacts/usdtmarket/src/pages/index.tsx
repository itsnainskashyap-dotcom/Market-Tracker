import { useListActiveFunds, useListActiveNetworks } from "@workspace/api-client-react";
import { SafeSvg } from "@/components/safe-svg";
import { Link } from "wouter";
import { formatMoney } from "@/lib/format";
import { ArrowRight, ShieldCheck, Zap, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { USDT_LOGO, UPI_LOGO, IMPS_LOGO, getNetworkLogo } from "@/lib/icons";

export default function Home() {
  const { data: funds, isLoading: fundsLoading } = useListActiveFunds();
  const { data: networks, isLoading: networksLoading } = useListActiveNetworks();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      <header className="flex items-center justify-between px-4 sm:px-6 py-3 border-b bg-card/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <img src={USDT_LOGO} alt="USDT" className="w-8 h-8" />
          <div className="font-bold text-foreground text-lg sm:text-xl tracking-tight">
            USDT<span className="text-primary">Market</span>
          </div>
        </div>
        <div className="flex gap-2 sm:gap-3">
          <Link href="/login">
            <Button variant="ghost" size="sm" className="font-semibold">Log in</Button>
          </Link>
          <Link href="/register">
            <Button size="sm" className="font-semibold shadow-sm">Get Started</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center">
        {/* Hero Section */}
        <section className="w-full max-w-5xl px-6 py-16 md:py-28 flex flex-col items-center text-center space-y-7">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-semibold text-xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            Live INR Market • Open Now
          </div>

          <div className="flex items-center justify-center gap-3 mb-2">
            <img src={USDT_LOGO} alt="USDT" className="w-14 h-14 md:w-16 md:h-16" />
            <ArrowRight className="w-6 h-6 md:w-8 md:h-8 text-muted-foreground" />
            <div className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center font-extrabold text-2xl md:text-3xl shadow-lg shadow-emerald-500/30">₹</div>
          </div>

          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-foreground max-w-4xl leading-[1.1]">
            Sell USDT for INR.{" "}
            <span className="text-primary">Paid in minutes.</span>
          </h1>

          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl leading-relaxed">
            India ka trusted USDT-to-INR market. Best rates, no hidden fees,
            instant payout via UPI ya direct bank transfer (IMPS).
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-2 w-full sm:w-auto">
            <Link href="/register" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto text-base h-12 px-7 font-bold shadow-lg shadow-primary/20">
                Start Selling <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
            <Link href="/login" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full sm:w-auto text-base h-12 px-7 font-bold">
                I already have an account
              </Button>
            </Link>
          </div>

          {/* Payout method strip */}
          <div className="flex items-center gap-4 sm:gap-6 pt-4 opacity-90">
            <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Payouts via</span>
            <img src={UPI_LOGO} alt="UPI" className="h-7 sm:h-8 w-auto" />
            <img src={IMPS_LOGO} alt="IMPS" className="h-7 sm:h-8 w-auto" />
          </div>
        </section>

        {/* Live Rates */}
        <section className="w-full border-y bg-card py-12 px-6">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-2xl md:text-3xl font-bold mb-2 text-center">Today's Rates</h2>
            <p className="text-center text-muted-foreground text-sm mb-8">Live exchange rates updated in real time</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto">
              {fundsLoading ? (
                <>
                  <Skeleton className="h-28 rounded-2xl" />
                  <Skeleton className="h-28 rounded-2xl" />
                </>
              ) : funds?.map(fund => (
                <div key={fund.id} className="bg-background border rounded-2xl p-5 shadow-sm flex flex-col justify-center hover:border-primary/40 hover:shadow-md transition-all">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      {fund.fundSvgIcon ? (
                        <SafeSvg svg={fund.fundSvgIcon} className="w-9 h-9" />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                          <Coins className="w-5 h-5" />
                        </div>
                      )}
                      <span className="font-bold text-base">{fund.displayName}</span>
                    </div>
                    <span className="text-xs font-semibold text-muted-foreground bg-muted/50 px-2 py-1 rounded-md">Fee {fund.feePercentage}%</span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <img src={USDT_LOGO} alt="" className="w-5 h-5" />
                    <span className="text-3xl font-extrabold tracking-tight">{formatMoney(fund.exchangeRateInrPerUsdt)}</span>
                    <span className="text-muted-foreground font-medium text-sm">/ USDT</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Supported networks */}
        <section className="w-full max-w-5xl px-6 py-14">
          <h2 className="text-xl md:text-2xl font-bold text-center mb-2">Supported Networks</h2>
          <p className="text-center text-muted-foreground text-sm mb-8">Send USDT from any of these blockchain networks</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {networksLoading ? (
              <>
                <Skeleton className="h-24 rounded-2xl" />
                <Skeleton className="h-24 rounded-2xl" />
                <Skeleton className="h-24 rounded-2xl" />
                <Skeleton className="h-24 rounded-2xl" />
              </>
            ) : networks?.map(net => {
              const logo = getNetworkLogo(net.chainKey);
              return (
                <div key={net.id} className="bg-card border rounded-2xl p-4 flex flex-col items-center text-center gap-2">
                  {logo ? (
                    <img src={logo} alt={net.chainName} className="w-12 h-12" />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">{net.chainKey}</div>
                  )}
                  <div className="font-bold text-sm">{net.chainName}</div>
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wider">{net.chainKey}</div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Features */}
        <section className="w-full bg-muted/20 border-y">
          <div className="max-w-5xl mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-3 gap-10">
            <div className="flex flex-col items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <Zap className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold">Instant Payouts</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">INR aapke UPI ya bank account me minutes me — blockchain confirmation ke turant baad.</p>
            </div>
            <div className="flex flex-col items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/30 text-emerald-600 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold">Bank-Grade Security</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">Encrypted accounts, strict compliance and full audit trails on every transaction.</p>
            </div>
            <div className="flex flex-col items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/30 text-amber-600 flex items-center justify-center">
                <Coins className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold">Best Rates</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">Multiple liquidity funds compete for your trade — you always get the top rate.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full border-t bg-card py-8 px-6">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src={USDT_LOGO} alt="USDT" className="w-6 h-6" />
            <div className="font-bold text-base tracking-tight">USDT<span className="text-primary">Market</span></div>
          </div>
          <div className="flex gap-5 text-sm font-medium text-muted-foreground">
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/contact" className="hover:text-foreground">Contact</Link>
          </div>
          <div className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} USDTMarket
          </div>
        </div>
      </footer>
    </div>
  );
}
