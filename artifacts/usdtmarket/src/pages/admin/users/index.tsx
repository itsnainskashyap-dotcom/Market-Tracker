import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useListAdminUsers } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { Search, UserCheck, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatCrypto } from "@/lib/format";

export default function AdminUsersList() {
  const [search, setSearch] = useState("");

  const { data: users, isLoading } = useListAdminUsers({
    search: search || undefined
  });

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">User Management</h1>
        </div>

        <Card className="border-muted shadow-sm">
          <CardHeader className="bg-muted/10 border-b pb-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  placeholder="Search by email, name, ID..." 
                  className="pl-9"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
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
                      <th className="px-6 py-4">User</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Available Wallet</th>
                      <th className="px-6 py-4">Total Orders</th>
                      <th className="px-6 py-4">Total Sold</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {users?.map(user => (
                      <tr key={user.id} className="hover:bg-muted/10 transition-colors cursor-pointer group" onClick={() => window.location.href = `/admin/users/${user.id}`}>
                        <td className="px-6 py-4">
                          <div className="font-bold text-primary">{user.name || user.email.split('@')[0]}</div>
                          <div className="text-muted-foreground text-xs">{user.email}</div>
                        </td>
                        <td className="px-6 py-4">
                          {user.isSuspended ? (
                            <Badge variant="destructive" className="flex w-fit items-center gap-1"><ShieldAlert className="w-3 h-3"/> Suspended</Badge>
                          ) : (
                            <Badge variant="outline" className="bg-emerald-50 text-emerald-600 border-emerald-200 flex w-fit items-center gap-1"><UserCheck className="w-3 h-3"/> Active</Badge>
                          )}
                          {user.isAdmin && <Badge variant="secondary" className="mt-1 block w-fit">Admin</Badge>}
                        </td>
                        <td className="px-6 py-4 font-semibold">{formatCrypto(user.availableUsdt || 0)}</td>
                        <td className="px-6 py-4">{user.totalOrders || 0}</td>
                        <td className="px-6 py-4 text-emerald-600 font-bold">{formatCrypto(user.totalSoldUsdt || 0)}</td>
                      </tr>
                    ))}
                    {users?.length === 0 && (
                      <tr><td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">No users found.</td></tr>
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
