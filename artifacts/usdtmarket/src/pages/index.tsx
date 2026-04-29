import { useListActiveFunds, useListActiveNetworks } from "@workspace/api-client-react";
import { SafeSvg } from "@/components/safe-svg";
import { Link } from "wouter";
import { formatCrypto, formatMoney } from "@/lib/format";
import { ArrowRight, ShieldCheck, Zap, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function Home() {
  const { data: funds, isLoading: fundsLoading } = useListActiveFunds();
  const { data: networks, isLoading: networksLoading } = useListActiveNetworks();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      <header className="flex items-center justify-between px-6 py-4 border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="font-bold text-primary text-xl tracking-tight">USDTMarket</div>
        <div className="flex gap-4">
          <Link href="/login">
            <Button variant="ghost" className="font-semibold">Log in</Button>
          </Link>
          <Link href="/register">
            <Button className="font-semibold shadow-md">Get Started</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center">
        {/* Hero Section */}
        <section className="w-full max-w-5xl px-6 py-20 md:py-32 flex flex-col items-center text-center space-y-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary font-semibold text-sm mb-4">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </span>
            Live Market Rates
          </div>
          
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight text-foreground max-w-4xl leading-tight">
            Sell your USDT for <span className="text-primary">INR instantly.</span>
          </h1>
          
          <p className="text-xl text-muted-foreground max-w-2xl leading-relaxed">
            The most trusted platform for Indian crypto traders. Get the best rates with zero hidden fees and lightning-fast payouts via UPI or Bank Transfer.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 pt-4 w-full sm:w-auto">
            <Link href="/register" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto text-lg h-14 px-8 font-bold shadow-xl hover:scale-105 transition-transform">
                Start Selling <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </Link>
          </div>
        </section>

        {/* Live Rates */}
        <section className="w-full border-y bg-card py-12 px-6">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-2xl font-bold mb-8 text-center">Current Exchange Rates</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto">
              {fundsLoading ? (
                <>
                  <Skeleton className="h-32 rounded-2xl" />
                  <Skeleton className="h-32 rounded-2xl" />
                </>
              ) : funds?.map(fund => (
                <div key={fund.id} className="bg-background border rounded-2xl p-6 shadow-sm flex flex-col justify-center hover-elevate">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      {fund.fundSvgIcon ? (
                        <SafeSvg svg={fund.fundSvgIcon} className="w-10 h-10" />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                          <Coins className="w-6 h-6" />
                        </div>
                      )}
                      <span className="font-bold text-lg">{fund.displayName}</span>
                    </div>
                    <span className="text-sm font-semibold text-muted-foreground">Fee: {fund.feePercentage}%</span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold">{formatMoney(fund.exchangeRateInrPerUsdt)}</span>
                    <span className="text-muted-foreground font-medium">/ USDT</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="w-full max-w-5xl px-6 py-24 grid grid-cols-1 md:grid-cols-3 gap-12">
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-blue-100 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center mb-2">
              <Zap className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold">Instant Settlement</h3>
            <p className="text-muted-foreground">Receive INR directly in your bank account or UPI within minutes of blockchain confirmation.</p>
          </div>
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center mb-2">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold">Bank-Grade Security</h3>
            <p className="text-muted-foreground">Your funds are protected with enterprise-level security and strict compliance measures.</p>
          </div>
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-purple-100 dark:bg-purple-900/30 text-purple-600 flex items-center justify-center mb-2">
              <NetworkIcon className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold">Multi-Chain Support</h3>
            <p className="text-muted-foreground">
              {networksLoading ? "Loading networks..." : `Sell USDT via ${networks?.map(n => n.chainName).join(', ')}.`}
            </p>
          </div>
        </section>
      </main>

      <footer className="w-full border-t bg-card py-12 px-6">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="font-bold text-xl tracking-tight text-primary">USDTMarket</div>
          <div className="flex gap-6 text-sm font-medium text-muted-foreground">
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/contact" className="hover:text-foreground">Contact</Link>
          </div>
          <div className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} USDTMarket. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}

function NetworkIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="16" y="16" width="6" height="6" rx="1" />
      <rect x="2" y="16" width="6" height="6" rx="1" />
      <rect x="9" y="2" width="6" height="6" rx="1" />
      <path d="M5 16v-3a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v3" />
      <path d="M12 8v4" />
    </svg>
  );
}
