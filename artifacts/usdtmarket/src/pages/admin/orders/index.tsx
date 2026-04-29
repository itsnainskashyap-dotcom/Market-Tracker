import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useListAdminOrders,
  useAdminApproveOrder,
  useAdminRejectOrder,
  useAdminMarkProcessing,
  useAdminRecheckOrder,
  getListAdminOrdersQueryKey,
  OrderStatus,
  type AdminOrder,
} from "@workspace/api-client-react";
import { OrderStatusBadge } from "@/components/ui/status-badge";
import { formatCrypto, formatMoney, formatDate } from "@/lib/format";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import {
  Search,
  RefreshCw,
  Loader2,
  CheckCircle2,
  XCircle,
  PlayCircle,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/api-error";

type DialogMode = "approve" | "reject" | "processing";

interface ActionDialogState {
  mode: DialogMode;
  order: AdminOrder;
}

export default function AdminOrdersList() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<OrderStatus | "ALL">("ALL");
  const [dialog, setDialog] = useState<ActionDialogState | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [payoutReference, setPayoutReference] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const { data: orders, isLoading } = useListAdminOrders({
    search: search || undefined,
    status: status === "ALL" ? undefined : status,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListAdminOrdersQueryKey() });
  };

  const recheck = useAdminRecheckOrder({
    mutation: {
      onSuccess: () => {
        toast.success("Re-check requested");
        invalidate();
      },
      onError: (err) => toast.error(getApiErrorMessage(err, "Re-check failed")),
    },
  });

  const markProcessing = useAdminMarkProcessing({
    mutation: {
      onSuccess: () => {
        toast.success("Order marked as processing");
        closeDialog();
        invalidate();
      },
      onError: (err) => toast.error(getApiErrorMessage(err, "Failed to mark processing")),
    },
  });

  const approve = useAdminApproveOrder({
    mutation: {
      onSuccess: () => {
        toast.success("Order approved");
        closeDialog();
        invalidate();
      },
      onError: (err) => toast.error(getApiErrorMessage(err, "Approval failed")),
    },
  });

  const reject = useAdminRejectOrder({
    mutation: {
      onSuccess: () => {
        toast.success("Order rejected");
        closeDialog();
        invalidate();
      },
      onError: (err) => toast.error(getApiErrorMessage(err, "Rejection failed")),
    },
  });

  function openDialog(mode: DialogMode, order: AdminOrder) {
    setAdminNote(order.adminNote || "");
    setPayoutReference(order.payoutReference || "");
    setRejectionReason(order.rejectionReason || "");
    setDialog({ mode, order });
  }

  function closeDialog() {
    setDialog(null);
    setAdminNote("");
    setPayoutReference("");
    setRejectionReason("");
  }

  function submitDialog() {
    if (!dialog) return;
    const orderId = dialog.order.id;
    if (dialog.mode === "approve") {
      approve.mutate({
        orderId,
        data: {
          payoutReference: payoutReference || undefined,
          adminNote: adminNote || undefined,
        },
      });
    } else if (dialog.mode === "reject") {
      if (!rejectionReason.trim()) {
        toast.error("Rejection reason is required");
        return;
      }
      reject.mutate({
        orderId,
        data: {
          rejectionReason: rejectionReason.trim(),
          adminNote: adminNote || undefined,
        },
      });
    } else {
      markProcessing.mutate({
        orderId,
        data: { adminNote: adminNote || undefined },
      });
    }
  }

  const dialogPending =
    approve.isPending || reject.isPending || markProcessing.isPending;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Order Management</h1>
          <p className="text-muted-foreground mt-1">
            Re-check, mark processing, approve, reject, or add notes inline.
          </p>
        </div>

        <Card className="border-muted shadow-sm">
          <CardHeader className="bg-muted/10 border-b pb-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search orders, emails, names..."
                  className="pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  data-testid="input-admin-orders-search"
                />
              </div>
              <Select value={status} onValueChange={(v: string) => setStatus(v as OrderStatus | "ALL")}>
                <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-admin-orders-status">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  {Object.values(OrderStatus).map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="divide-y">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="p-6">
                    <Skeleton className="h-12 w-full" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/20 text-muted-foreground uppercase font-semibold text-xs border-b">
                    <tr>
                      <th className="px-4 py-3">Order ID</th>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Payout</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {orders?.map((order) => {
                      const canRecheck = (
                        [
                          OrderStatus.TX_SUBMITTED,
                          OrderStatus.BLOCKCHAIN_CHECKING,
                        ] as OrderStatus[]
                      ).includes(order.status);
                      const canProcess = (
                        [
                          OrderStatus.BLOCKCHAIN_CONFIRMED,
                          OrderStatus.BLOCKCHAIN_CHECKING,
                        ] as OrderStatus[]
                      ).includes(order.status);
                      const canApprove = (
                        [
                          OrderStatus.BLOCKCHAIN_CONFIRMED,
                          OrderStatus.PAYMENT_PROCESSING,
                        ] as OrderStatus[]
                      ).includes(order.status);
                      const canReject = !(
                        [
                          OrderStatus.PAYMENT_APPROVED,
                          OrderStatus.REJECTED,
                          OrderStatus.CANCELLED,
                          OrderStatus.EXPIRED,
                          OrderStatus.FAILED_VERIFICATION,
                        ] as OrderStatus[]
                      ).includes(order.status);
                      const isRecheckPending =
                        recheck.isPending && recheck.variables?.orderId === order.id;

                      return (
                        <tr
                          key={order.id}
                          className="hover:bg-muted/10 transition-colors"
                          data-testid={`row-admin-order-${order.id}`}
                        >
                          <td className="px-4 py-3 font-bold text-primary whitespace-nowrap">
                            {order.orderNumber}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium">
                              {order.user?.email || `User #${order.userId}`}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-semibold text-destructive whitespace-nowrap">
                            {formatCrypto(order.sellAmountUsdt)}
                          </td>
                          <td className="px-4 py-3 font-bold text-emerald-600 whitespace-nowrap">
                            {formatMoney(order.finalPayoutInr)}
                          </td>
                          <td className="px-4 py-3">
                            <OrderStatusBadge status={order.status} />
                          </td>
                          <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                            {formatDate(order.createdAt)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1 justify-end flex-wrap">
                              <Link href={`/admin/orders/${order.id}`}>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  title="View details"
                                  data-testid={`button-admin-view-${order.id}`}
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                              </Link>
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Re-check blockchain"
                                disabled={!canRecheck || isRecheckPending}
                                onClick={() => recheck.mutate({ orderId: order.id })}
                                data-testid={`button-admin-recheck-${order.id}`}
                              >
                                {isRecheckPending ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <RefreshCw className="w-4 h-4" />
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Mark processing / add note"
                                disabled={!canProcess}
                                onClick={() => openDialog("processing", order)}
                                data-testid={`button-admin-process-${order.id}`}
                              >
                                <PlayCircle className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Approve / add payout reference"
                                disabled={!canApprove}
                                onClick={() => openDialog("approve", order)}
                                className="text-emerald-600 hover:text-emerald-700"
                                data-testid={`button-admin-approve-${order.id}`}
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Reject"
                                disabled={!canReject}
                                onClick={() => openDialog("reject", order)}
                                className="text-destructive hover:text-destructive"
                                data-testid={`button-admin-reject-${order.id}`}
                              >
                                <XCircle className="w-4 h-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {orders?.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                          No orders found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!dialog} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          {dialog && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {dialog.mode === "approve"
                    ? "Approve order"
                    : dialog.mode === "reject"
                    ? "Reject order"
                    : "Mark order as processing"}
                </DialogTitle>
                <DialogDescription>
                  {dialog.order.orderNumber} —{" "}
                  {formatCrypto(dialog.order.sellAmountUsdt)} →{" "}
                  {formatMoney(dialog.order.finalPayoutInr)}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {dialog.mode === "approve" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="payout-ref">Payout reference</Label>
                    <Input
                      id="payout-ref"
                      placeholder="UTR / bank reference"
                      value={payoutReference}
                      onChange={(e) => setPayoutReference(e.target.value)}
                      data-testid="input-dialog-payout-ref"
                    />
                  </div>
                )}
                {dialog.mode === "reject" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="reject-reason">Rejection reason *</Label>
                    <Textarea
                      id="reject-reason"
                      placeholder="Explain why this order is being rejected"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      data-testid="input-dialog-rejection"
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="admin-note">Admin note (internal)</Label>
                  <Textarea
                    id="admin-note"
                    placeholder="Optional internal note"
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    data-testid="input-dialog-admin-note"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={closeDialog} disabled={dialogPending}>
                  Cancel
                </Button>
                <Button
                  onClick={submitDialog}
                  disabled={dialogPending}
                  variant={dialog.mode === "reject" ? "destructive" : "default"}
                  data-testid="button-dialog-submit"
                >
                  {dialogPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {dialog.mode === "approve"
                    ? "Approve"
                    : dialog.mode === "reject"
                    ? "Reject"
                    : "Mark processing"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
