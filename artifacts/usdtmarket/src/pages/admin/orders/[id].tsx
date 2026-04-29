import { AdminLayout } from "@/components/layout/AdminLayout";
import { getApiErrorMessage } from "@/lib/api-error";
import { useParams, Link } from "wouter";
import { 
  useGetAdminOrder, 
  useAdminRecheckOrder, 
  useAdminMarkProcessing, 
  useAdminApproveOrder, 
  useAdminRejectOrder, 
  useAdminAddOrderNote,
  OrderStatus 
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderStatusBadge } from "@/components/ui/status-badge";
import { formatCrypto, formatMoney, formatDate } from "@/lib/format";
import { ArrowLeft, Copy, ExternalLink, RefreshCw, CheckCircle2, Clock, AlertCircle, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export default function AdminOrderDetail() {
  const params = useParams();
  const id = Number(params.id);

  const { data: order, isLoading, refetch } = useGetAdminOrder(id, { query: { enabled: !!id, queryKey: ['/api/admin/orders', id] } });
  
  const recheckTx = useAdminRecheckOrder();
  const markProcessing = useAdminMarkProcessing();
  const approveOrder = useAdminApproveOrder();
  const rejectOrder = useAdminRejectOrder();
  const addNote = useAdminAddOrderNote();

  // Action states
  const [adminNote, setAdminNote] = useState("");
  const [payoutRef, setPayoutRef] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [isApproveOpen, setIsApproveOpen] = useState(false);
  const [isRejectOpen, setIsRejectOpen] = useState(false);

  const handleRecheck = () => {
    recheckTx.mutate({ orderId: id }, {
      onSuccess: () => {
        toast.success("Order status rechecked");
        refetch();
      },
      onError: (err) => toast.error(getApiErrorMessage(err, "Failed to recheck order"))
    });
  };

  const handleMarkProcessing = () => {
    markProcessing.mutate({ orderId: id, data: {} }, {
      onSuccess: () => {
        toast.success("Order marked as processing");
        refetch();
      },
      onError: (err) => toast.error(getApiErrorMessage(err, "Failed to update status"))
    });
  };

  const handleApprove = () => {
    approveOrder.mutate({ 
      orderId: id, 
      data: { payoutReference: payoutRef, adminNote: adminNote || undefined } 
    }, {
      onSuccess: () => {
        toast.success("Order approved successfully");
        setIsApproveOpen(false);
        setPayoutRef("");
        refetch();
      },
      onError: (err) => toast.error(getApiErrorMessage(err, "Failed to approve order"))
    });
  };

  const handleReject = () => {
    if (!rejectReason) {
      toast.error("Rejection reason is required");
      return;
    }
    rejectOrder.mutate({ 
      orderId: id, 
      data: { rejectionReason: rejectReason, adminNote: adminNote || undefined } 
    }, {
      onSuccess: () => {
        toast.success("Order rejected");
        setIsRejectOpen(false);
        setRejectReason("");
        refetch();
      },
      onError: (err) => toast.error(getApiErrorMessage(err, "Failed to reject order"))
    });
  };

  const handleAddNote = () => {
    addNote.mutate({ 
      orderId: id, 
      data: { adminNote: adminNote } 
    }, {
      onSuccess: () => {
        toast.success("Note added");
        refetch();
      },
      onError: (err) => toast.error(getApiErrorMessage(err, "Failed to add note"))
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  if (isLoading) {
    return <AdminLayout><div className="max-w-4xl mx-auto space-y-6"><Skeleton className="h-10 w-48" /><Skeleton className="h-64 w-full" /></div></AdminLayout>;
  }

  if (!order) {
    return <AdminLayout><div className="text-center py-20">Order Not Found</div></AdminLayout>;
  }

  const rawPayout = (order.payoutDetailsSnapshotRaw ?? null) as { type?: string; upiId?: string; accountNumber?: string; ifsc?: string; bankName?: string; accountHolderName?: string } | null;

  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/admin/orders">
              <Button variant="ghost" size="icon" className="shrink-0"><ArrowLeft className="w-5 h-5" /></Button>
            </Link>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Order {order.orderNumber}</h1>
              <p className="text-muted-foreground">{formatDate(order.createdAt)} • By {order.user?.email}</p>
            </div>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-6">
            <Card className="border-muted shadow-sm">
              <CardHeader>
                <CardTitle>Financial Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <span className="text-sm text-muted-foreground">Sell Amount</span>
                    <div className="font-bold text-lg">{formatCrypto(order.sellAmountUsdt)}</div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-sm text-muted-foreground">Final Payout</span>
                    <div className="font-extrabold text-2xl text-emerald-600">{formatMoney(order.finalPayoutInr)}</div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-sm text-muted-foreground">Rate</span>
                    <div className="font-semibold">{formatMoney(order.exchangeRate)}</div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-sm text-muted-foreground">Fee</span>
                    <div className="font-semibold text-destructive">{formatMoney(order.feeAmountInr)}</div>
                  </div>
                </div>

                <div className="pt-4 border-t space-y-4">
                  <h3 className="font-bold">Payout Details (Unmasked)</h3>
                  {rawPayout ? (
                    <div className="bg-muted/20 p-4 rounded-xl space-y-3">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground text-sm">Type</span>
                        <span className="font-bold">{rawPayout.type}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground text-sm">Account Name</span>
                        <span className="font-bold">{rawPayout.accountHolderName}</span>
                      </div>
                      {rawPayout.type === 'UPI' ? (
                        <div className="flex justify-between items-center">
                          <span className="text-muted-foreground text-sm">UPI ID</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold bg-muted/50 px-2 py-1 rounded">{rawPayout.upiId}</span>
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(rawPayout.upiId ?? "")}>
                              <Copy className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex justify-between items-center">
                            <span className="text-muted-foreground text-sm">Account No.</span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold bg-muted/50 px-2 py-1 rounded">{rawPayout.accountNumber}</span>
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(rawPayout.accountNumber ?? "")}>
                                <Copy className="w-3 h-3" />
                              </Button>
                            </div>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground text-sm">IFSC</span>
                            <span className="font-mono font-bold">{rawPayout.ifsc}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground text-sm">Bank Name</span>
                            <span className="font-bold">{rawPayout.bankName}</span>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground italic">No payout details snapshot available.</div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border-muted shadow-sm">
              <CardHeader>
                <CardTitle>Blockchain Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <span className="text-sm text-muted-foreground">Source</span>
                    <div className="font-semibold">{order.source}</div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-sm text-muted-foreground">Network</span>
                    <div className="font-semibold">{order.networkChainName || order.networkChainKey || 'N/A'}</div>
                  </div>
                </div>
                
                {order.transactionHash && (
                  <div className="space-y-1">
                    <span className="text-sm text-muted-foreground">Transaction Hash</span>
                    <div className="flex gap-2">
                      <code className="flex-1 text-xs bg-muted/30 p-2 rounded-md break-all">
                        {order.transactionHash}
                      </code>
                      <Button variant="ghost" size="icon" onClick={() => copyToClipboard(order.transactionHash!)}>
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="border-primary shadow-sm bg-primary/5">
              <CardHeader>
                <CardTitle>Admin Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {([OrderStatus.TX_SUBMITTED, OrderStatus.BLOCKCHAIN_CHECKING] as OrderStatus[]).includes(order.status) && (
                  <Button className="w-full" variant="outline" onClick={handleRecheck} disabled={recheckTx.isPending}>
                    <RefreshCw className={`w-4 h-4 mr-2 ${recheckTx.isPending ? 'animate-spin' : ''}`} /> Recheck Chain
                  </Button>
                )}

                {order.status === OrderStatus.BLOCKCHAIN_CONFIRMED && (
                  <Button className="w-full" onClick={handleMarkProcessing} disabled={markProcessing.isPending}>
                    <RefreshCw className={`w-4 h-4 mr-2`} /> Mark Processing
                  </Button>
                )}

                {([OrderStatus.BLOCKCHAIN_CONFIRMED, OrderStatus.PAYMENT_PROCESSING] as OrderStatus[]).includes(order.status) && (
                  <Dialog open={isApproveOpen} onOpenChange={setIsApproveOpen}>
                    <DialogTrigger asChild>
                      <Button className="w-full bg-emerald-600 hover:bg-emerald-700 text-white">
                        <CheckCircle2 className="w-4 h-4 mr-2" /> Approve Payout
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Approve Order</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label>Payout Reference / UTR (Optional)</Label>
                          <Input value={payoutRef} onChange={e => setPayoutRef(e.target.value)} placeholder="e.g. UTR12345678" />
                        </div>
                        <Button className="w-full" onClick={handleApprove} disabled={approveOrder.isPending}>Confirm Approval</Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                )}

                {([OrderStatus.PENDING_PAYMENT, OrderStatus.TX_SUBMITTED, OrderStatus.BLOCKCHAIN_CHECKING, OrderStatus.BLOCKCHAIN_CONFIRMED, OrderStatus.PAYMENT_PROCESSING] as OrderStatus[]).includes(order.status) && (
                  <Dialog open={isRejectOpen} onOpenChange={setIsRejectOpen}>
                    <DialogTrigger asChild>
                      <Button className="w-full" variant="destructive">
                        <AlertCircle className="w-4 h-4 mr-2" /> Reject Order
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Reject Order</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label>Rejection Reason (Shown to user) <span className="text-destructive">*</span></Label>
                          <Input value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="e.g. Invalid transaction hash" />
                        </div>
                        <Button variant="destructive" className="w-full" onClick={handleReject} disabled={rejectOrder.isPending}>Confirm Rejection</Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
              </CardContent>
            </Card>

            <Card className="border-muted shadow-sm">
              <CardHeader>
                <CardTitle>Admin Notes</CardTitle>
                <CardDescription>Internal notes (Not visible to user)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea 
                  placeholder="Add internal notes about this order..." 
                  value={adminNote !== "" ? adminNote : (order.adminNote || "")} 
                  onChange={e => setAdminNote(e.target.value)}
                  className="min-h-[100px]"
                />
                <Button className="w-full" variant="secondary" onClick={handleAddNote} disabled={addNote.isPending || !adminNote}>
                  <Save className="w-4 h-4 mr-2" /> Save Note
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
