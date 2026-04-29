import { Badge } from "@/components/ui/badge";
import { OrderStatus, WalletTxStatus } from "@workspace/api-client-react";

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const config: Record<OrderStatus, { label: string; className: string }> = {
    [OrderStatus.DRAFT]: { label: "Draft", className: "bg-muted text-muted-foreground hover:bg-muted" },
    [OrderStatus.PENDING_PAYMENT]: { label: "Pending Payment", className: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 hover:bg-amber-100" },
    [OrderStatus.TX_SUBMITTED]: { label: "Tx Submitted", className: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 hover:bg-blue-100" },
    [OrderStatus.BLOCKCHAIN_CHECKING]: { label: "Checking Chain", className: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 hover:bg-blue-100" },
    [OrderStatus.BLOCKCHAIN_CONFIRMED]: { label: "Chain Confirmed", className: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300 hover:bg-indigo-100" },
    [OrderStatus.PAYMENT_PROCESSING]: { label: "Processing Payout", className: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300 hover:bg-purple-100" },
    [OrderStatus.PAYMENT_APPROVED]: { label: "Completed", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 hover:bg-emerald-100" },
    [OrderStatus.REJECTED]: { label: "Rejected", className: "bg-destructive/10 text-destructive hover:bg-destructive/10" },
    [OrderStatus.CANCELLED]: { label: "Cancelled", className: "bg-muted text-muted-foreground hover:bg-muted" },
    [OrderStatus.EXPIRED]: { label: "Expired", className: "bg-muted text-muted-foreground hover:bg-muted" },
    [OrderStatus.FAILED_VERIFICATION]: { label: "Failed", className: "bg-destructive/10 text-destructive hover:bg-destructive/10" },
  };

  const { label, className } = config[status] || { label: status, className: "bg-muted text-muted-foreground" };

  return <Badge className={`whitespace-nowrap font-semibold shadow-none border-none ${className}`}>{label}</Badge>;
}

export function WalletTxStatusBadge({ status }: { status: WalletTxStatus }) {
  const config: Record<WalletTxStatus, { label: string; className: string }> = {
    [WalletTxStatus.PENDING]: { label: "Pending", className: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 hover:bg-amber-100" },
    [WalletTxStatus.CONFIRMED]: { label: "Confirmed", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 hover:bg-emerald-100" },
    [WalletTxStatus.REJECTED]: { label: "Rejected", className: "bg-destructive/10 text-destructive hover:bg-destructive/10" },
    [WalletTxStatus.CANCELLED]: { label: "Cancelled", className: "bg-muted text-muted-foreground hover:bg-muted" },
  };

  const { label, className } = config[status] || { label: status, className: "bg-muted text-muted-foreground" };

  return <Badge className={`whitespace-nowrap font-semibold shadow-none border-none ${className}`}>{label}</Badge>;
}
