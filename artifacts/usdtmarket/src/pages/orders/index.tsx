import { UserLayout } from "@/components/layout/UserLayout";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useListMyOrders, OrderStatus } from "@workspace/api-client-react";
import { OrderStatusBadge } from "@/components/ui/status-badge";
import { formatCrypto, formatMoney, formatDate } from "@/lib/format";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { ArrowRightLeft, ChevronDown, ChevronRight, ExternalLink, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

type DateFilter = "ALL" | "TODAY" | "7D" | "30D" | "90D";

const DATE_FILTER_LABELS: Record<DateFilter, string> = {
  ALL: "All time",
  TODAY: "Today",
  "7D": "Last 7 days",
  "30D": "Last 30 days",
  "90D": "Last 90 days",
};

function dateFilterCutoff(filter: DateFilter): number | null {
  const now = Date.now();
  switch (filter) {
    case "TODAY": {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      return start.getTime();
    }
    case "7D":
      return now - 7 * 24 * 60 * 60 * 1000;
    case "30D":
      return now - 30 * 24 * 60 * 60 * 1000;
    case "90D":
      return now - 90 * 24 * 60 * 60 * 1000;
    default:
      return null;
  }
}

export default function OrdersList() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<OrderStatus | "ALL">("ALL");
  const [dateFilter, setDateFilter] = useState<DateFilter>("ALL");
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});

  const { data: orders, isLoading } = useListMyOrders({
    search: search || undefined,
    status: status === "ALL" ? undefined : status,
  });

  const cutoff = dateFilterCutoff(dateFilter);
  const filteredOrders = (orders || []).filter((o) => {
    if (cutoff === null) return true;
    const t = new Date(o.createdAt).getTime();
    return Number.isFinite(t) && t >= cutoff;
  });

  const toggle = (id: number) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <UserLayout>
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Your Orders</h1>
            <p className="text-muted-foreground mt-1">Track and manage your USDT sell orders</p>
          </div>
          <Link href="/sell">
            <Button className="shadow-sm" data-testid="button-new-order">
              <ArrowRightLeft className="w-4 h-4 mr-2" /> New Order
            </Button>
          </Link>
        </div>

        <Card className="border-muted shadow-sm">
          <CardHeader className="bg-muted/10 border-b pb-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search by order number..."
                  className="pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  data-testid="input-orders-search"
                />
              </div>
              <Select value={status} onValueChange={(v: string) => setStatus(v as OrderStatus | "ALL")}>
                <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-orders-status">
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
              <Select value={dateFilter} onValueChange={(v: string) => setDateFilter(v as DateFilter)}>
                <SelectTrigger className="w-full sm:w-[170px]" data-testid="select-orders-date">
                  <SelectValue placeholder="Date range" />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(DATE_FILTER_LABELS) as DateFilter[]).map((f) => (
                    <SelectItem key={f} value={f}>
                      {DATE_FILTER_LABELS[f]}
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
            ) : filteredOrders.length === 0 ? (
              <div className="text-center py-16 px-4">
                <ArrowRightLeft className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">No orders found</h3>
                <p className="text-muted-foreground mb-6">
                  {orders && orders.length > 0
                    ? "Try adjusting your filters."
                    : "You haven't placed any sell orders yet."}
                </p>
                <Link href="/sell">
                  <Button>
                    <ArrowRightLeft className="w-4 h-4 mr-2" /> Create Order
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filteredOrders.map((order) => {
                  const isOpen = !!expanded[order.id];
                  return (
                    <Collapsible key={order.id} open={isOpen}>
                      <div className="p-4 sm:p-6 hover:bg-muted/30 transition-colors flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <CollapsibleTrigger asChild>
                            <button
                              type="button"
                              className="mt-1 p-1 rounded hover:bg-muted shrink-0"
                              onClick={() => toggle(order.id)}
                              aria-label={isOpen ? "Collapse details" : "Expand details"}
                              data-testid={`button-toggle-order-${order.id}`}
                            >
                              {isOpen ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>
                          </CollapsibleTrigger>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-3 mb-1">
                              <Link
                                href={`/orders/${order.id}`}
                                className="font-bold text-lg hover:underline"
                                data-testid={`link-order-${order.id}`}
                              >
                                {order.orderNumber}
                              </Link>
                              <OrderStatusBadge status={order.status} />
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {formatDate(order.createdAt)} • {order.fundName || "Fund"}
                              {order.networkChainName ? ` • ${order.networkChainName}` : ""}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-col items-start sm:items-end gap-1 w-full sm:w-auto bg-muted/20 sm:bg-transparent p-3 sm:p-0 rounded-lg">
                          <div className="flex justify-between w-full sm:w-auto gap-4">
                            <span className="text-muted-foreground text-sm sm:hidden">Selling</span>
                            <span className="font-semibold text-destructive">
                              {formatCrypto(order.sellAmountUsdt)}
                            </span>
                          </div>
                          <div className="flex justify-between w-full sm:w-auto gap-4">
                            <span className="text-muted-foreground text-sm sm:hidden">Receiving</span>
                            <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                              {formatMoney(order.finalPayoutInr)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <CollapsibleContent>
                        <div className="px-4 sm:px-12 pb-5 -mt-2">
                          <div className="rounded-lg bg-muted/30 border p-4 grid gap-3 text-sm sm:grid-cols-2">
                            <div>
                              <div className="text-xs uppercase text-muted-foreground font-semibold">
                                Network
                              </div>
                              <div className="font-medium">
                                {order.networkChainName || order.networkChainKey || "—"}
                              </div>
                            </div>
                            <div>
                              <div className="text-xs uppercase text-muted-foreground font-semibold">
                                Confirmations
                              </div>
                              <div className="font-medium">{order.confirmations ?? 0}</div>
                            </div>
                            <div className="sm:col-span-2">
                              <div className="text-xs uppercase text-muted-foreground font-semibold">
                                Transaction hash
                              </div>
                              {order.transactionHash ? (
                                <div className="flex items-center gap-2 mt-1">
                                  <code
                                    className="font-mono text-xs break-all flex-1"
                                    data-testid={`text-tx-hash-${order.id}`}
                                  >
                                    {order.transactionHash}
                                  </code>
                                  {order.explorerTxUrl && (
                                    <a
                                      href={order.explorerTxUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline shrink-0"
                                      data-testid={`link-explorer-${order.id}`}
                                    >
                                      Explorer <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              ) : (
                                <div className="text-muted-foreground italic mt-1">
                                  Not submitted yet.
                                </div>
                              )}
                            </div>
                            {order.payoutReference && (
                              <div className="sm:col-span-2">
                                <div className="text-xs uppercase text-muted-foreground font-semibold">
                                  Payout reference
                                </div>
                                <code className="font-mono text-xs">{order.payoutReference}</code>
                              </div>
                            )}
                            <div className="sm:col-span-2 pt-2">
                              <Link href={`/orders/${order.id}`}>
                                <Button size="sm" variant="outline" data-testid={`button-view-order-${order.id}`}>
                                  View full details
                                </Button>
                              </Link>
                            </div>
                          </div>
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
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
