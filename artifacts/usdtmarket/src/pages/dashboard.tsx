import { useGetDashboardSummary, useGetCurrentUser } from "@workspace/api-client-react";
import { UserLayout } from "@/components/layout/UserLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCrypto, formatMoney, formatDate } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRightLeft, Wallet, Download, Activity, Clock, Plus, ListOrdered } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { USDT_LOGO } from "@/lib/icons";

export default function Dashboard() {
  const { data: userResp } = useGetCurrentUser();
  const { data: summary, isLoading } = useGetDashboardSummary();

  const user = userResp?.user;

  return (
    <UserLayout>
      <div className="space-y-8 max-w-5xl mx-auto">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">
            Welcome back, {user?.name || user?.email.split('@')[0]}
          </h1>
          <p className="text-muted-foreground mt-2 text-lg">Here's your account overview.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="bg-gradient-to-br from-primary via-primary to-primary/80 text-primary-foreground border-none shadow-xl shadow-primary/20 relative overflow-hidden">
            <div className="absolute -top-4 -right-4 opacity-10">
              <img src={USDT_LOGO} alt="" className="w-32 h-32" />
            </div>
            <CardHeader className="pb-2">
              <CardTitle className="text-primary-foreground/80 font-semibold text-sm uppercase tracking-wider flex items-center gap-2">
                <img src={USDT_LOGO} alt="USDT" className="w-5 h-5" />
                USDT Balance
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-10 w-32 bg-primary-foreground/20" />
              ) : (
                <div className="flex flex-col">
                  <span className="text-4xl font-extrabold tracking-tight">
                    {formatCrypto(summary?.walletAvailableUsdt || "0")}
                  </span>
                  <span className="text-primary-foreground/80 font-medium mt-1 text-sm">
                    ≈ {formatMoney(summary?.estimatedInr || "0")}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate transition-all border-muted">
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-sm font-semibold uppercase tracking-wider">Pending Orders</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-10 w-16" />
              ) : (
                <div className="flex items-end justify-between">
                  <span className="text-4xl font-extrabold tracking-tight">{summary?.pendingOrderCount || 0}</span>
                  <div className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 p-2 rounded-full">
                    <Clock className="w-5 h-5" />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate transition-all border-muted">
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-sm font-semibold uppercase tracking-wider">Referral Earnings</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-10 w-24" />
              ) : (
                <div className="flex items-end justify-between">
                  <div className="flex flex-col">
                    <span className="text-4xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400">
                      {formatCrypto(summary?.referralEarningUsdt || "0")}
                    </span>
                  </div>
                  <div className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 p-2 rounded-full">
                    <Activity className="w-5 h-5" />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Link href="/sell">
            <Button size="lg" className="w-full h-16 text-base font-bold shadow-md hover:scale-[1.02] transition-transform">
              <ArrowRightLeft className="mr-2 w-5 h-5" /> Sell USDT
            </Button>
          </Link>
          <Link href="/wallet/deposit">
            <Button variant="secondary" size="lg" className="w-full h-16 text-base font-bold shadow-sm hover:scale-[1.02] transition-transform">
              <Download className="mr-2 w-5 h-5" /> Deposit
            </Button>
          </Link>
          <Link href="/orders">
            <Button variant="outline" size="lg" className="w-full h-16 text-base font-bold shadow-sm hover:scale-[1.02] transition-transform">
              <ListOrdered className="mr-2 w-5 h-5" /> Orders
            </Button>
          </Link>
          <Link href="/referrals">
            <Button variant="outline" size="lg" className="w-full h-16 text-base font-bold shadow-sm hover:scale-[1.02] transition-transform">
              <Plus className="mr-2 w-5 h-5" /> Invite Friends
            </Button>
          </Link>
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

