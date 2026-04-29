import { UserLayout } from "@/components/layout/UserLayout";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetAdminOverview, useListAdminAuditLogs } from "@workspace/api-client-react";
import { formatCrypto, formatMoney, formatDate } from "@/lib/format";
import { Users, ArrowRightLeft, Wallet, Activity } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function AdminOverviewPage() {
  const { data: stats, isLoading } = useGetAdminOverview();
  const { data: logs, isLoading: logsLoading } = useListAdminAuditLogs();

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Platform Overview</h1>
          <p className="text-muted-foreground mt-1">Key metrics and recent administrative actions</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Total Users" 
            value={stats?.totalUsers || 0} 
            icon={<Users className="w-5 h-5" />} 
            loading={isLoading} 
          />
          <StatCard 
            title="Today's Orders" 
            value={stats?.todaysOrderCount || 0} 
            icon={<ArrowRightLeft className="w-5 h-5" />} 
            loading={isLoading} 
          />
          <StatCard 
            title="Total USDT Sold" 
            value={formatCrypto(stats?.totalUsdtSold || 0)} 
            icon={<Activity className="w-5 h-5" />} 
            loading={isLoading} 
          />
          <StatCard 
            title="Pending Payouts" 
            value={formatMoney(stats?.pendingPayoutAmountInr || 0)} 
            icon={<Wallet className="w-5 h-5" />} 
            loading={isLoading} 
            valueClassName="text-amber-600 dark:text-amber-400"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-muted shadow-sm">
            <CardHeader>
              <CardTitle>System Health</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center p-3 bg-muted/20 rounded-lg">
                  <span className="font-medium">Total INR Paid</span>
                  <span className="font-bold text-emerald-600">{formatMoney(stats?.totalInrPaid || 0)}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-muted/20 rounded-lg">
                  <span className="font-medium">Pending Confirmations</span>
                  <Badge variant="secondary">{stats?.pendingBlockchainConfirmations || 0}</Badge>
                </div>
                <div className="flex justify-between items-center p-3 bg-muted/20 rounded-lg">
                  <span className="font-medium">Commissions Credited</span>
                  <span className="font-bold">{formatCrypto(stats?.referralCommissionsCreditedUsdt || 0)}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-muted/20 rounded-lg">
                  <span className="font-medium">Most Used Network</span>
                  <Badge>{stats?.mostUsedNetworkChainKey || 'N/A'}</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-muted shadow-sm">
            <CardHeader>
              <CardTitle>Recent Audit Logs</CardTitle>
              <CardDescription>Latest administrative actions taken</CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <div className="divide-y">
                {logsLoading ? (
                  <div className="p-4 space-y-4">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                  </div>
                ) : logs?.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">No recent logs</div>
                ) : (
                  logs?.slice(0, 5).map(log => (
                    <div key={log.id} className="p-4 text-sm flex flex-col gap-1 hover:bg-muted/20 transition-colors">
                      <div className="flex justify-between items-start">
                        <span className="font-semibold text-primary">{log.adminEmail || 'Admin'}</span>
                        <span className="text-muted-foreground text-xs">{formatDate(log.createdAt)}</span>
                      </div>
                      <div>
                        <Badge variant="outline" className="mr-2 text-[10px] uppercase">{log.action}</Badge>
                        <span className="text-muted-foreground">{log.targetType} {log.targetId && `#${log.targetId}`}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}

function StatCard({ title, value, icon, loading, valueClassName = "" }: { title: string, value: string | number, icon: React.ReactNode, loading: boolean, valueClassName?: string }) {
  return (
    <Card className="border-muted shadow-sm">
      <CardContent className="p-6">
        <div className="flex items-center justify-between space-y-0 pb-2">
          <p className="text-sm font-semibold text-muted-foreground tracking-tight">{title}</p>
          <div className="p-2 bg-primary/10 text-primary rounded-full">
            {icon}
          </div>
        </div>
        {loading ? (
          <Skeleton className="h-8 w-24 mt-2" />
        ) : (
          <div className={`text-2xl font-extrabold tracking-tight mt-2 ${valueClassName}`}>
            {value}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
