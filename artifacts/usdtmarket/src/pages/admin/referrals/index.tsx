import { AdminLayout } from "@/components/layout/AdminLayout";
import { useGetAdminReferralTree } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCrypto } from "@/lib/format";
import { Users } from "lucide-react";

export default function AdminReferralsTree() {
  const { data: tree, isLoading } = useGetAdminReferralTree();

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Referral Network</h1>
        </div>

        <Card className="border-muted shadow-sm">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="divide-y">{[1, 2, 3].map(i => <div key={i} className="p-6"><Skeleton className="h-12 w-full" /></div>)}</div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/20 text-muted-foreground uppercase font-semibold text-xs border-b">
                  <tr>
                    <th className="px-6 py-4">User</th>
                    <th className="px-6 py-4">Directs (L1)</th>
                    <th className="px-6 py-4">L2</th>
                    <th className="px-6 py-4">L3</th>
                    <th className="px-6 py-4">Commissions Generated</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {tree?.map(row => (
                    <tr key={row.userId} className="hover:bg-muted/10 transition-colors">
                      <td className="px-6 py-4 font-bold text-primary">{row.email}</td>
                      <td className="px-6 py-4">{row.level1Count}</td>
                      <td className="px-6 py-4">{row.level2Count}</td>
                      <td className="px-6 py-4">{row.level3Count}</td>
                      <td className="px-6 py-4 font-bold text-emerald-600">{formatCrypto(row.totalCommissionUsdt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
