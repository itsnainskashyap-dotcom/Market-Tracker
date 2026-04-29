import { UserLayout } from "@/components/layout/UserLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetWallet, useListWalletTransactions, WalletTxStatus } from "@workspace/api-client-react";
import { WalletTxStatusBadge } from "@/components/ui/status-badge";
import { formatCrypto, formatDate } from "@/lib/format";
import { Wallet, ArrowDownCircle, ArrowUpCircle, History, Download, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function WalletDashboard() {
  const { data: wallet, isLoading: walletLoading } = useGetWallet();
  const { data: transactions, isLoading: txLoading } = useListWalletTransactions();

  return (
    <UserLayout>
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Your Wallet</h1>
            <p className="text-muted-foreground mt-1">Manage your USDT balances</p>
          </div>
          <Link href="/wallet/deposit">
            <Button className="shadow-sm"><Download className="w-4 h-4 mr-2" /> Deposit USDT</Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-muted shadow-sm bg-primary text-primary-foreground relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-20"><Wallet className="w-16 h-16" /></div>
            <CardHeader className="pb-2">
              <CardTitle className="text-primary-foreground/80 text-sm font-semibold uppercase tracking-wider">Available Balance</CardTitle>
            </CardHeader>
            <CardContent>
              {walletLoading ? <Skeleton className="h-8 w-24 bg-primary-foreground/20" /> : (
                <div className="text-3xl font-extrabold tracking-tight">{formatCrypto(wallet?.availableUsdt || 0)}</div>
              )}
            </CardContent>
          </Card>

          <Card className="border-muted shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-sm font-semibold uppercase tracking-wider">Locked in Orders</CardTitle>
            </CardHeader>
            <CardContent>
              {walletLoading ? <Skeleton className="h-8 w-24" /> : (
                <div className="text-2xl font-bold tracking-tight">{formatCrypto(wallet?.lockedUsdt || 0)}</div>
              )}
            </CardContent>
          </Card>

          <Card className="border-muted shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-sm font-semibold uppercase tracking-wider">Pending Deposits</CardTitle>
            </CardHeader>
            <CardContent>
              {walletLoading ? <Skeleton className="h-8 w-24" /> : (
                <div className="text-2xl font-bold tracking-tight">{formatCrypto(wallet?.pendingUsdt || 0)}</div>
              )}
            </CardContent>
          </Card>

          <Card className="border-muted shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-sm font-semibold uppercase tracking-wider">Referral Earnings</CardTitle>
            </CardHeader>
            <CardContent>
              {walletLoading ? <Skeleton className="h-8 w-24" /> : (
                <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">{formatCrypto(wallet?.referralEarnedUsdt || 0)}</div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="border-muted shadow-sm">
          <CardHeader className="border-b bg-muted/10">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-primary" />
              <CardTitle>Transaction History</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {txLoading ? (
              <div className="divide-y">
                {[1, 2, 3, 4].map(i => <div key={i} className="p-6"><Skeleton className="h-12 w-full" /></div>)}
              </div>
            ) : transactions?.length === 0 ? (
              <div className="text-center py-16 px-4">
                <History className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">No transactions yet</h3>
                <p className="text-muted-foreground">Deposit USDT to get started.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {transactions?.map(tx => {
                  const isCredit = ['DEPOSIT_CONFIRMED', 'SELL_RELEASE', 'REFERRAL_COMMISSION', 'ADMIN_ADJUSTMENT'].includes(tx.type) && Number(tx.amountUsdt) > 0;
                  
                  return (
                    <div key={tx.id} className="p-4 sm:p-6 hover:bg-muted/10 transition-colors flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                      <div className="flex items-center gap-4">
                        <div className={`p-3 rounded-full shrink-0 ${isCredit ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30' : 'bg-destructive/10 text-destructive'}`}>
                          {isCredit ? <ArrowDownCircle className="w-5 h-5" /> : <ArrowUpCircle className="w-5 h-5" />}
                        </div>
                        <div>
                          <div className="font-bold flex items-center gap-2">
                            {tx.type.replace(/_/g, ' ')}
                            <WalletTxStatusBadge status={tx.status} />
                          </div>
                          <div className="text-sm text-muted-foreground mt-0.5">
                            {formatDate(tx.createdAt)}
                            {tx.relatedOrderNumber && ` • Order #${tx.relatedOrderNumber}`}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-start sm:items-end gap-1 ml-13 sm:ml-0">
                        <div className={`font-extrabold text-lg ${isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'}`}>
                          {isCredit ? '+' : ''}{formatCrypto(tx.amountUsdt)}
                        </div>
                        {tx.txHash && (
                          <div className="text-xs text-muted-foreground flex items-center gap-1">
                            {tx.networkChainKey} Tx
                            {tx.explorerTxUrl && (
                              <a href={tx.explorerTxUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </UserLayout>
  );
}
