import { AdminLayout } from "@/components/layout/AdminLayout";
import { useListAdminUsers } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { Search } from "lucide-react";
import { formatCrypto } from "@/lib/format";

export default function AdminWalletsList() {
  const [search, setSearch] = useState("");
  const { data: users, isLoading } = useListAdminUsers({ search: search || undefined });

  // Filter only users with balance > 0 for this view
  const usersWithBalance = users?.filter(u => 
    Number(u.availableUsdt) > 0 || Number(u.lockedUsdt) > 0
  ) || [];

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">User Wallets</h1>
          <p className="text-muted-foreground">Overview of all active user balances</p>
        </div>

        <Card className="border-muted shadow-sm">
          <CardHeader className="bg-muted/10 border-b pb-4">
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search users..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="divide-y">{[1, 2, 3].map(i => <div key={i} className="p-6"><Skeleton className="h-12 w-full" /></div>)}</div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/20 text-muted-foreground uppercase font-semibold text-xs border-b">
                  <tr>
                    <th className="px-6 py-4">User</th>
                    <th className="px-6 py-4 text-right">Available</th>
                    <th className="px-6 py-4 text-right">Locked</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {usersWithBalance.map(user => (
                    <tr key={user.id} className="hover:bg-muted/10 transition-colors cursor-pointer" onClick={() => window.location.href = `/admin/users/${user.id}`}>
                      <td className="px-6 py-4">
                        <div className="font-bold text-primary">{user.email}</div>
                      </td>
                      <td className="px-6 py-4 text-right font-extrabold text-emerald-600">{formatCrypto(user.availableUsdt || 0)}</td>
                      <td className="px-6 py-4 text-right font-semibold">{formatCrypto(user.lockedUsdt || 0)}</td>
                    </tr>
                  ))}
                  {usersWithBalance.length === 0 && (
                    <tr><td colSpan={3} className="px-6 py-12 text-center text-muted-foreground">No active wallets found.</td></tr>
                  )}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
