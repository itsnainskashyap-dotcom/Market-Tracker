import { useGetDashboardSummary, useGetCurrentUser } from "@workspace/api-client-react";
import { UserLayout } from "@/components/layout/UserLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCrypto, formatMoney, formatDate } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRightLeft, Wallet, Download, Activity, Clock, Plus, ListOrdered, TrendingUp, Users } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { USDT_LOGO, INR_LOGO, UPI_LOGO, IMPS_LOGO } from "@/lib/icons";

export default function Dashboard() {
  const { data: userResp } = useGetCurrentUser();
  const { data: summary, isLoading } = useGetDashboardSummary();

  const user = userResp?.user;

  return (
    <UserLayout>
      <div className="space-y-8 max-w-5xl mx-auto">
        <div className="flex items-end justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              Hello, {user?.name || user?.email.split('@')[0]} 👋
            </h1>
            <p className="text-muted-foreground mt-1 text-sm md:text-base">Aapka account overview neeche hai.</p>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-xs text-muted-foreground bg-muted/40 px-3 py-2 rounded-full border">
            <span className="font-semibold uppercase tracking-wider">Payouts</span>
            <img src={UPI_LOGO} alt="UPI" className="h-4 w-auto" />
            <img src={IMPS_LOGO} alt="IMPS" className="h-4 w-auto" />
          </div>
        </div>

        {/* Hero balance card — single full-width, native banking-app style */}
        <Card className="relative overflow-hidden border-none shadow-2xl shadow-emerald-900/20 bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 text-white">
          <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(circle at 20% 20%, white 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
          <img src={USDT_LOGO} alt="" className="absolute -right-8 -bottom-8 w-48 h-48 opacity-10 rotate-12" />
          <CardContent className="relative p-6 md:p-8">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2 text-white/80 text-xs font-semibold uppercase tracking-wider">
                <img src={USDT_LOGO} alt="USDT" className="w-5 h-5 rounded-full bg-white/20 p-0.5" />
                Available Balance
              </div>
              <Badge className="bg-white/15 hover:bg-white/15 text-white border-white/20 font-semibold">USDT • TRC20/ERC20</Badge>
            </div>
            {isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-48 bg-white/20" />
                <Skeleton className="h-5 w-32 bg-white/15" />
              </div>
            ) : (
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-5xl md:text-6xl font-extrabold tracking-tight tabular-nums">
                    {Number(summary?.walletAvailableUsdt || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-xl font-bold text-white/70">USDT</span>
                </div>
                <div className="flex items-center gap-2 mt-3 text-white/90">
                  <img src={INR_LOGO} alt="INR" className="w-6 h-6 drop-shadow" />
                  <span className="font-semibold text-lg tabular-nums">≈ {formatMoney(summary?.estimatedInr || "0")}</span>
                  <span className="text-xs text-white/60">at today's rate</span>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 mt-7">
              <Link href="/sell">
                <Button size="lg" className="w-full h-12 bg-white text-emerald-700 hover:bg-white/90 font-bold shadow-lg">
                  <ArrowRightLeft className="mr-2 w-4 h-4" /> Sell Now
                </Button>
              </Link>
              <Link href="/wallet/deposit">
                <Button size="lg" variant="outline" className="w-full h-12 bg-white/10 hover:bg-white/20 border-white/30 text-white font-bold backdrop-blur-sm">
                  <Download className="mr-2 w-4 h-4" /> Deposit
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Stat row */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <Card className="hover-elevate transition-all border-muted relative overflow-hidden">
            <CardContent className="p-5">
              <div className="flex items-start justify-between mb-2">
                <span className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">Pending Orders</span>
                <div className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 p-2 rounded-xl">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              {isLoading ? <Skeleton className="h-9 w-16" /> : (
                <div className="text-3xl font-extrabold tracking-tight tabular-nums">{summary?.pendingOrderCount || 0}</div>
              )}
              <div className="text-xs text-muted-foreground mt-1">Awaiting payment</div>
            </CardContent>
          </Card>

          <Card className="hover-elevate transition-all border-muted relative overflow-hidden">
            <CardContent className="p-5">
              <div className="flex items-start justify-between mb-2">
                <span className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">Referral Earnings</span>
                <div className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 p-2 rounded-xl">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              {isLoading ? <Skeleton className="h-9 w-24" /> : (
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatCrypto(summary?.referralEarningUsdt || "0")}
                  </span>
                </div>
              )}
              <div className="text-xs text-muted-foreground mt-1">Lifetime payouts</div>
            </CardContent>
          </Card>

          <Card className="hover-elevate transition-all border-muted relative overflow-hidden col-span-2 md:col-span-1">
            <CardContent className="p-5">
              <div className="flex items-start justify-between mb-2">
                <span className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">INR Equivalent</span>
                <div className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 p-2 rounded-xl">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              {isLoading ? <Skeleton className="h-9 w-32" /> : (
                <div className="flex items-center gap-2">
                  <img src={INR_LOGO} alt="" className="w-7 h-7" />
                  <span className="text-3xl font-extrabold tracking-tight tabular-nums">
                    {formatMoney(summary?.estimatedInr || "0")}
                  </span>
                </div>
              )}
              <div className="text-xs text-muted-foreground mt-1">Wallet value today</div>
            </CardContent>
          </Card>
        </div>

        {/* Quick actions */}
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {[
            { href: "/sell", icon: <ArrowRightLeft className="w-5 h-5" />, label: "Sell", color: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300" },
            { href: "/wallet/deposit", icon: <Download className="w-5 h-5" />, label: "Deposit", color: "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300" },
            { href: "/orders", icon: <ListOrdered className="w-5 h-5" />, label: "Orders", color: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300" },
            { href: "/referrals", icon: <Plus className="w-5 h-5" />, label: "Refer", color: "bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300" },
          ].map(a => (
            <Link key={a.href} href={a.href}>
              <button className="group w-full flex flex-col items-center gap-2 p-3 rounded-2xl border bg-card hover:border-primary/40 hover:shadow-md transition-all">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${a.color} group-hover:scale-110 transition-transform`}>
                  {a.icon}
                </div>
                <span className="text-xs font-bold">{a.label}</span>
              </button>
            </Link>
          ))}
        </div>

        <Card className="border-muted shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xl font-bold">Recent Activity</CardTitle>
              <Link href="/wallet" className="text-sm font-semibold text-primary hover:underline">View All</Link>
            </div>
            <CardDescription>Your latest transactions and orders</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
              </div>
            ) : summary?.recentTransactions && summary.recentTransactions.length > 0 ? (
              <div className="space-y-3">
                {summary.recentTransactions.map((tx) => (
                  <div key={`${tx.kind}-${tx.id}`} className="flex items-center justify-between p-4 rounded-xl border bg-card hover-elevate transition-all">
                    <div className="flex items-center gap-4">
                      <div className={`p-3 rounded-full ${
                        tx.kind === 'order' ? 'bg-primary/10 text-primary' : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30'
                      }`}>
                        {tx.kind === 'order' ? <ArrowRightLeft className="w-5 h-5" /> : <Wallet className="w-5 h-5" />}
                      </div>
                      <div>
                        <div className="font-semibold">{tx.label}</div>
                        <div className="text-xs text-muted-foreground">{formatDate(tx.createdAt)}</div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <div className="font-bold whitespace-nowrap">
                        {tx.currency === "INR" ? formatMoney(tx.amount) : formatCrypto(tx.amount, tx.currency)}
                      </div>
                      <Badge variant="outline" className="text-[10px] uppercase font-bold tracking-wider rounded-md">
                        {tx.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 px-4 rounded-xl border border-dashed bg-muted/20">
                <Activity className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="text-lg font-bold mb-1">No recent activity</h3>
                <p className="text-muted-foreground text-sm mb-4">Start by depositing USDT or creating a sell order.</p>
                <div className="flex gap-4 justify-center">
                  <Link href="/wallet/deposit">
                    <Button size="sm"><Download className="w-4 h-4 mr-2"/> Deposit</Button>
                  </Link>
                  <Link href="/sell">
                    <Button size="sm" variant="outline"><ArrowRightLeft className="w-4 h-4 mr-2"/> Sell USDT</Button>
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </UserLayout>
  );
}

