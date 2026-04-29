import { AdminLayout } from "@/components/layout/AdminLayout";
import { useListAdminAuditLogs } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export default function AdminAuditLogs() {
  const { data: logs, isLoading } = useListAdminAuditLogs();

  return (
    <AdminLayout>
      <div className="space-y-6">
        <h1 className="text-3xl font-extrabold tracking-tight">Audit Logs</h1>

        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-4"><Skeleton className="h-12 w-full" /></div>
            ) : (
              <div className="divide-y">
                {logs?.map(log => (
                  <div key={log.id} className="p-4 flex flex-col gap-1">
                    <div className="flex justify-between items-start">
                      <span className="font-semibold text-primary">{log.adminEmail}</span>
                      <span className="text-muted-foreground text-xs">{formatDate(log.createdAt)}</span>
                    </div>
                    <div>
                      <Badge variant="outline" className="mr-2 text-[10px] uppercase">{log.action}</Badge>
                      <span className="text-muted-foreground text-sm">{log.targetType} {log.targetId && `#${log.targetId}`}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
