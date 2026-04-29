import { UserLayout } from "@/components/layout/UserLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useListMyOrders, OrderStatus } from "@workspace/api-client-react";
import { OrderStatusBadge } from "@/components/ui/status-badge";
import { formatCrypto, formatMoney, formatDate } from "@/lib/format";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { ArrowRightLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function OrdersList() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<OrderStatus | "ALL">("ALL");

  const { data: orders, isLoading } = useListMyOrders({
    search: search || undefined,
    status: status === "ALL" ? undefined : status
  });

  return (
    <UserLayout>
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Your Orders</h1>
            <p className="text-muted-foreground mt-1">Track and manage your USDT sell orders</p>
          </div>
          <Link href="/sell">
            <Button className="shadow-sm"><ArrowRightLeft className="w-4 h-4 mr-2" /> New Order</Button>
          </Link>
        </div>

        <Card className="border-muted shadow-sm">
          <CardHeader className="bg-muted/10 border-b pb-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  placeholder="Search by order number..." 
                  className="pl-9"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
              <Select value={status} onValueChange={(v: string) => setStatus(v as OrderStatus | "ALL")}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  {Object.values(OrderStatus).map(s => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="divide-y">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="p-6">
                    <Skeleton className="h-12 w-full" />
                  </div>
                ))}
              </div>
            ) : orders?.length === 0 ? (
              <div className="text-center py-16 px-4">
                <ArrowRightLeft className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">No orders found</h3>
                <p className="text-muted-foreground mb-6">You haven't placed any sell orders yet.</p>
                <Link href="/sell">
                  <Button><ArrowRightLeft className="w-4 h-4 mr-2" /> Create Order</Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {orders?.map(order => (
                  <Link key={order.id} href={`/orders/${order.id}`}>
                    <div className="p-4 sm:p-6 hover:bg-muted/30 transition-colors cursor-pointer flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                      <div>
                        <div className="flex items-center gap-3 mb-1">
                          <span className="font-bold text-lg">{order.orderNumber}</span>
                          <OrderStatusBadge status={order.status} />
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {formatDate(order.createdAt)} • {order.fundName || 'Fund'}
                        </div>
                      </div>
                      <div className="flex flex-col items-start sm:items-end gap-1 w-full sm:w-auto bg-muted/20 sm:bg-transparent p-3 sm:p-0 rounded-lg">
                        <div className="flex justify-between w-full sm:w-auto gap-4">
                          <span className="text-muted-foreground text-sm sm:hidden">Selling</span>
                          <span className="font-semibold text-destructive">{formatCrypto(order.sellAmountUsdt)}</span>
                        </div>
                        <div className="flex justify-between w-full sm:w-auto gap-4">
                          <span className="text-muted-foreground text-sm sm:hidden">Receiving</span>
                          <span className="font-extrabold text-emerald-600 dark:text-emerald-400">{formatMoney(order.finalPayoutInr)}</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </UserLayout>
  );
}
