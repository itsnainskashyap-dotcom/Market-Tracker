import { UserLayout } from "@/components/layout/UserLayout";
import { getApiErrorMessage } from "@/lib/api-error";
import { useParams, Link } from "wouter";
import { useGetOrder, useRecheckOrderTransaction, OrderStatus } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderStatusBadge } from "@/components/ui/status-badge";
import { formatCrypto, formatMoney, formatDate, maskString } from "@/lib/format";
import { ArrowLeft, Copy, ExternalLink, RefreshCw, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { QRCodeSVG } from "qrcode.react";

export default function OrderDetail({ isSellFlow = false }: { isSellFlow?: boolean }) {
  const params = useParams();
  const id = Number(params.id);

  const { data: order, isLoading, refetch } = useGetOrder(id, { query: { enabled: !!id, queryKey: ['/api/orders', id] } });
  const recheckTx = useRecheckOrderTransaction();

  const handleRecheck = () => {
    recheckTx.mutate({ orderId: id }, {
      onSuccess: () => {
        toast.success("Order status rechecked");
        refetch();
      },
      onError: (err) => {
        toast.error(getApiErrorMessage(err, "Failed to recheck order"));
      }
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  if (isLoading) {
    return (
      <UserLayout>
        <div className="max-w-3xl mx-auto space-y-6">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </UserLayout>
    );
  }

  if (!order) {
    return (
      <UserLayout>
        <div className="max-w-3xl mx-auto text-center py-20">
          <h2 className="text-2xl font-bold mb-2">Order Not Found</h2>
          <Link href="/orders"><Button variant="outline">Back to Orders</Button></Link>
        </div>
      </UserLayout>
    );
  }

  return (
    <UserLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Link href={isSellFlow ? "/dashboard" : "/orders"}>
            <Button variant="ghost" size="icon" className="shrink-0"><ArrowLeft className="w-5 h-5" /></Button>
          </Link>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Order {order.orderNumber}</h1>
            <p className="text-muted-foreground">{formatDate(order.createdAt)}</p>
          </div>
          <div className="ml-auto">
            <OrderStatusBadge status={order.status} />
          </div>
        </div>

        {/* Status Timeline */}
        <Card className="border-muted shadow-sm">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row justify-between gap-6 md:gap-4 relative">
              <div className="hidden md:block absolute top-5 left-8 right-8 h-0.5 bg-muted z-0"></div>
              
              <TimelineStep 
                title="Order Placed" 
                active={true} 
                done={true} 
                icon={<CheckCircle2 className="w-5 h-5" />} 
              />
              <TimelineStep 
                title="Deposit Sent" 
                active={order.status !== OrderStatus.DRAFT && order.status !== OrderStatus.PENDING_PAYMENT} 
                done={order.status !== OrderStatus.DRAFT && order.status !== OrderStatus.PENDING_PAYMENT} 
                icon={order.status === OrderStatus.PENDING_PAYMENT ? <Clock className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />} 
              />
              <TimelineStep 
                title="Confirming" 
                active={([OrderStatus.BLOCKCHAIN_CHECKING, OrderStatus.BLOCKCHAIN_CONFIRMED, OrderStatus.PAYMENT_PROCESSING, OrderStatus.PAYMENT_APPROVED] as OrderStatus[]).includes(order.status)} 
                done={([OrderStatus.BLOCKCHAIN_CONFIRMED, OrderStatus.PAYMENT_PROCESSING, OrderStatus.PAYMENT_APPROVED] as OrderStatus[]).includes(order.status)} 
                icon={([OrderStatus.BLOCKCHAIN_CONFIRMED, OrderStatus.PAYMENT_PROCESSING, OrderStatus.PAYMENT_APPROVED] as OrderStatus[]).includes(order.status) ? <CheckCircle2 className="w-5 h-5" /> : <RefreshCw className={`w-5 h-5 ${order.status === OrderStatus.BLOCKCHAIN_CHECKING ? 'animate-spin' : ''}`} />} 
                subtitle={order.status === OrderStatus.BLOCKCHAIN_CHECKING ? `${order.confirmations} confs` : undefined}
              />
              <TimelineStep 
                title="Payout" 
                active={([OrderStatus.PAYMENT_PROCESSING, OrderStatus.PAYMENT_APPROVED] as OrderStatus[]).includes(order.status)} 
                done={order.status === OrderStatus.PAYMENT_APPROVED} 
                icon={order.status === OrderStatus.PAYMENT_APPROVED ? <CheckCircle2 className="w-5 h-5" /> : (order.status === OrderStatus.PAYMENT_PROCESSING ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Clock className="w-5 h-5" />)} 
              />
            </div>

            {order.status === OrderStatus.REJECTED && (
              <div className="mt-6 p-4 bg-destructive/10 text-destructive rounded-xl flex gap-3 items-start">
                <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
                <div>
                  <div className="font-bold">Order Rejected</div>
                  <div>{order.rejectionReason || "Please contact support for more information."}</div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Order Details */}
          <Card className="border-muted shadow-sm">
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between py-2 border-b">
                <span className="text-muted-foreground">Sell Amount</span>
                <span className="font-bold">{formatCrypto(order.sellAmountUsdt)}</span>
              </div>
              <div className="flex justify-between py-2 border-b">
                <span className="text-muted-foreground">Exchange Rate</span>
                <span className="font-semibold">{formatMoney(order.exchangeRate)}</span>
              </div>
              <div className="flex justify-between py-2 border-b">
                <span className="text-muted-foreground">Fee</span>
                <span className="font-semibold text-destructive">-{formatMoney(order.feeAmountInr)}</span>
              </div>
              <div className="flex justify-between py-2 items-center">
                <span className="text-muted-foreground font-medium">Final Payout</span>
                <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">{formatMoney(order.finalPayoutInr)}</span>
              </div>

              {order.payoutDetailsSnapshot && (
                <div className="mt-4 p-4 bg-muted/20 rounded-xl space-y-2">
                  <div className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Payout Destination</div>
                  <div className="font-bold">{order.payoutDetailsSnapshot.label}</div>
                  <div className="text-sm">{order.payoutDetailsSnapshot.accountHolderName}</div>
                  <div className="text-sm text-muted-foreground">
                    {order.payoutDetailsSnapshot.type === 'UPI' 
                      ? `UPI: ${order.payoutDetailsSnapshot.upiIdMasked}` 
                      : `A/C: ${order.payoutDetailsSnapshot.accountNumberLast4} • ${order.payoutDetailsSnapshot.bankName}`}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Blockchain Details */}
          <Card className="border-muted shadow-sm">
            <CardHeader>
              <CardTitle>Blockchain Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <span className="text-sm text-muted-foreground">Network</span>
                <div className="font-semibold">{order.networkChainName || order.networkChainKey || 'Internal Transfer'}</div>
              </div>
              
              {order.transactionHash && (
                <div className="space-y-1">
                  <span className="text-sm text-muted-foreground">Transaction Hash</span>
                  <div className="flex gap-2">
                    <code className="flex-1 text-sm bg-muted/30 p-2 rounded-md break-all">
                      {order.transactionHash}
                    </code>
                    <Button variant="ghost" size="icon" onClick={() => copyToClipboard(order.transactionHash!)}>
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                  {order.explorerTxUrl && (
                    <a href={order.explorerTxUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center mt-1">
                      View on Explorer <ExternalLink className="w-3 h-3 ml-1" />
                    </a>
                  )}
                </div>
              )}

              {/* Deposit instruction if still pending payment and external */}
              {order.status === OrderStatus.PENDING_PAYMENT && order.depositAddress && (
                <div className="mt-6 pt-6 border-t space-y-4 flex flex-col items-center">
                  <div className="bg-white p-3 rounded-xl shadow-sm border inline-block">
                    <QRCodeSVG value={order.depositAddress} size={150} />
                  </div>
                  <div className="w-full space-y-1">
                    <span className="text-sm text-muted-foreground">Deposit Address</span>
                    <div className="flex gap-2">
                      <Input readOnly value={order.depositAddress} className="font-mono text-xs h-9 bg-muted/30" />
                      <Button variant="secondary" size="sm" onClick={() => copyToClipboard(order.depositAddress!)}>
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
            {([OrderStatus.TX_SUBMITTED, OrderStatus.BLOCKCHAIN_CHECKING] as OrderStatus[]).includes(order.status) && (
              <CardFooter className="bg-muted/10 border-t p-4">
                <Button 
                  variant="outline" 
                  className="w-full" 
                  onClick={handleRecheck}
                  disabled={recheckTx.isPending}
                >
                  <RefreshCw className={`w-4 h-4 mr-2 ${recheckTx.isPending ? 'animate-spin' : ''}`} />
                  Re-check Status
                </Button>
              </CardFooter>
            )}
          </Card>
        </div>
      </div>
    </UserLayout>
  );
}

function TimelineStep({ title, active, done, icon, subtitle }: { title: string, active: boolean, done: boolean, icon: React.ReactNode, subtitle?: string }) {
  return (
    <div className="flex flex-row md:flex-col items-center gap-4 md:gap-2 relative z-10 w-full md:w-1/4">
      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors ${
        done ? 'bg-emerald-500 border-emerald-500 text-white' : 
        active ? 'bg-primary border-primary text-white' : 
        'bg-card border-muted text-muted-foreground'
      }`}>
        {icon}
      </div>
      <div className="flex flex-col md:items-center text-left md:text-center">
        <span className={`text-sm font-bold ${active || done ? 'text-foreground' : 'text-muted-foreground'}`}>{title}</span>
        {subtitle && <span className="text-xs text-primary font-medium">{subtitle}</span>}
      </div>
    </div>
  );
}
