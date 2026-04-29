import { AdminLayout } from "@/components/layout/AdminLayout";
import { getApiErrorMessage } from "@/lib/api-error";
import { useParams, Link } from "wouter";
import { useGetAdminUser, useAdminSuspendUser, useAdminAdjustWallet } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCrypto, formatDate, formatMoney } from "@/lib/format";
import { ArrowLeft, ShieldAlert, UserCheck, Wallet, ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { OrderStatusBadge } from "@/components/ui/status-badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";

export default function AdminUserDetail() {
  const params = useParams();
  const id = Number(params.id);

  const { data, isLoading, refetch } = useGetAdminUser(id, { query: { enabled: !!id, queryKey: ['/api/admin/users', id] } });
  const suspendUser = useAdminSuspendUser();
  const adjustWallet = useAdminAdjustWallet();

  const [suspendReason, setSuspendReason] = useState("");
  const [isSuspendOpen, setIsSuspendOpen] = useState(false);

  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);

  const handleToggleSuspend = (suspend: boolean) => {
    suspendUser.mutate({
      userId: id,
      data: { suspended: suspend, adminNote: suspendReason }
    }, {
      onSuccess: () => {
        toast.success(suspend ? "User suspended" : "User reactivated");
        setIsSuspendOpen(false);
        setSuspendReason("");
        refetch();
      },
      onError: (err) => toast.error(getApiErrorMessage(err, "Failed to update status"))
    });
  };

  const handleAdjustWallet = () => {
    if (!adjustAmount || isNaN(Number(adjustAmount))) {
      toast.error("Invalid amount");
      return;
    }
    adjustWallet.mutate({
      userId: id,
      data: { amountUsdt: Number(adjustAmount), reason: adjustReason || "Admin adjustment" }
    }, {
      onSuccess: () => {
        toast.success("Wallet adjusted successfully");
        setIsAdjustOpen(false);
        setAdjustAmount("");
        setAdjustReason("");
        refetch();
      },
      onError: (err) => toast.error(getApiErrorMessage(err, "Failed to adjust wallet"))
    });
  };

  if (isLoading) return <AdminLayout><div className="space-y-6"><Skeleton className="h-10 w-48" /><Skeleton className="h-64 w-full" /></div></AdminLayout>;
  if (!data) return <AdminLayout><div className="text-center py-20">User Not Found</div></AdminLayout>;

  const { user, wallet, orders, walletTransactions } = data;

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/admin/users">
              <Button variant="ghost" size="icon" className="shrink-0"><ArrowLeft className="w-5 h-5" /></Button>
            </Link>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{user.name || user.email.split('@')[0]}</h1>
              <p className="text-muted-foreground">{user.email}</p>
            </div>
          </div>
          <div>
            {user.isSuspended ? (
              <Badge variant="destructive" className="text-sm px-3 py-1"><ShieldAlert className="w-4 h-4 mr-2"/> Suspended</Badge>
            ) : (
              <Badge variant="outline" className="bg-emerald-50 text-emerald-600 border-emerald-200 text-sm px-3 py-1"><UserCheck className="w-4 h-4 mr-2"/> Active</Badge>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="border-muted shadow-sm md:col-span-2">
            <CardHeader className="bg-primary text-primary-foreground">
              <CardTitle>Wallet Balances</CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <div className="text-sm text-muted-foreground mb-1">Available</div>
                  <div className="text-2xl font-bold text-primary">{formatCrypto(wallet.availableUsdt)}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground mb-1">Locked</div>
                  <div className="text-xl font-semibold">{formatCrypto(wallet.lockedUsdt)}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground mb-1">Pending</div>
                  <div className="text-xl font-semibold">{formatCrypto(wallet.pendingUsdt)}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground mb-1">Ref Earned</div>
                  <div className="text-xl font-semibold text-emerald-600">{formatCrypto(wallet.referralEarnedUsdt)}</div>
                </div>
              </div>
              <div className="mt-6 flex justify-end">
                <Dialog open={isAdjustOpen} onOpenChange={setIsAdjustOpen}>
                  <DialogTrigger asChild>
                    <Button variant="secondary"><Wallet className="w-4 h-4 mr-2"/> Adjust Balance</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Adjust Wallet Balance</DialogTitle>
                      <DialogDescription>Credit or debit USDT from the user's available balance.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label>Amount USDT (Use negative for debit)</Label>
                        <Input type="number" placeholder="e.g. 50 or -50" value={adjustAmount} onChange={e => setAdjustAmount(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label>Reason</Label>
                        <Input placeholder="Reason for adjustment" value={adjustReason} onChange={e => setAdjustReason(e.target.value)} />
                      </div>
                      <Button className="w-full" onClick={handleAdjustWallet} disabled={adjustWallet.isPending}>Apply Adjustment</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardContent>
          </Card>

          <Card className="border-muted shadow-sm">
            <CardHeader>
              <CardTitle>Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {user.isSuspended ? (
                <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={() => handleToggleSuspend(false)} disabled={suspendUser.isPending}>
                  Reactivate User
                </Button>
              ) : (
                <Dialog open={isSuspendOpen} onOpenChange={setIsSuspendOpen}>
                  <DialogTrigger asChild>
                    <Button className="w-full" variant="destructive">Suspend User</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Suspend User</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label>Reason for suspension (Internal)</Label>
                        <Input value={suspendReason} onChange={e => setSuspendReason(e.target.value)} />
                      </div>
                      <Button variant="destructive" className="w-full" onClick={() => handleToggleSuspend(true)} disabled={suspendUser.isPending}>Confirm Suspension</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="border-muted shadow-sm">
          <CardHeader>
            <CardTitle>Recent Orders</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {orders.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">No orders found.</div>
            ) : (
              <div className="divide-y">
                {orders.map(order => (
                  <Link key={order.id} href={`/admin/orders/${order.id}`}>
                    <div className="p-4 hover:bg-muted/10 transition-colors cursor-pointer flex justify-between items-center">
                      <div>
                        <div className="font-bold text-primary">{order.orderNumber}</div>
                        <div className="text-sm text-muted-foreground">{formatDate(order.createdAt)}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold">{formatCrypto(order.sellAmountUsdt)}</div>
                        <OrderStatusBadge status={order.status} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-muted shadow-sm">
          <CardHeader>
            <CardTitle>Wallet History</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {walletTransactions.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">No transactions found.</div>
            ) : (
              <div className="divide-y">
                {walletTransactions.map(tx => {
                  const isCredit = ['DEPOSIT_CONFIRMED', 'SELL_RELEASE', 'REFERRAL_COMMISSION', 'ADMIN_ADJUSTMENT'].includes(tx.type) && Number(tx.amountUsdt) > 0;
                  return (
                    <div key={tx.id} className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-full ${isCredit ? 'bg-emerald-100 text-emerald-600' : 'bg-destructive/10 text-destructive'}`}>
                          {isCredit ? <ArrowDownCircle className="w-4 h-4" /> : <ArrowUpCircle className="w-4 h-4" />}
                        </div>
                        <div>
                          <div className="font-bold text-sm">{tx.type.replace(/_/g, ' ')}</div>
                          <div className="text-xs text-muted-foreground">{formatDate(tx.createdAt)}</div>
                        </div>
                      </div>
                      <div className={`font-bold ${isCredit ? 'text-emerald-600' : ''}`}>
                        {isCredit ? '+' : ''}{formatCrypto(tx.amountUsdt)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
