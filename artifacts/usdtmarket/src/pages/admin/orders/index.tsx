import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useListAdminOrders, OrderStatus } from "@workspace/api-client-react";
import { OrderStatusBadge } from "@/components/ui/status-badge";
import { formatCrypto, formatMoney, formatDate } from "@/lib/format";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { Search } from "lucide-react";

export default function AdminOrdersList() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<OrderStatus | "ALL">("ALL");

  const { data: orders, isLoading } = useListAdminOrders({
    search: search || undefined,
    status: status === "ALL" ? undefined : status
  });

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Order Management</h1>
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
                {[1, 2, 3, 4].map(i => <div key={i} className="p-6"><Skeleton className="h-12 w-full" /></div>)}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/20 text-muted-foreground uppercase font-semibold text-xs border-b">
                    <tr>
                      <th className="px-6 py-4">Order ID</th>
                      <th className="px-6 py-4">User</th>
                      <th className="px-6 py-4">Amount</th>
                      <th className="px-6 py-4">Payout (INR)</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {orders?.map(order => (
                      <tr key={order.id} className="hover:bg-muted/10 transition-colors cursor-pointer group" onClick={() => window.location.href = `/admin/orders/${order.id}`}>
                        <td className="px-6 py-4 font-bold text-primary">{order.orderNumber}</td>
                        <td className="px-6 py-4">
                          <div className="font-medium">{order.user?.email || `User #${order.userId}`}</div>
                        </td>
                        <td className="px-6 py-4 font-semibold text-destructive">{formatCrypto(order.sellAmountUsdt)}</td>
                        <td className="px-6 py-4 font-bold text-emerald-600">{formatMoney(order.finalPayoutInr)}</td>
                        <td className="px-6 py-4"><OrderStatusBadge status={order.status} /></td>
                        <td className="px-6 py-4 text-muted-foreground">{formatDate(order.createdAt)}</td>
                      </tr>
                    ))}
                    {orders?.length === 0 && (
                      <tr><td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">No orders found.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
