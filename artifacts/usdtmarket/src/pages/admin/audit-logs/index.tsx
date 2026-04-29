import { AdminLayout } from "@/components/layout/AdminLayout";
import { useListAdminAuditLogs } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

export default function AdminAuditLogs() {
  const { data: logs, isLoading } = useListAdminAuditLogs();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(25);

  const total = logs?.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);

  const pageLogs = useMemo(() => {
    if (!logs) return [];
    const start = (safePage - 1) * pageSize;
    return logs.slice(start, start + pageSize);
  }, [logs, safePage, pageSize]);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Audit Logs</h1>
          <p className="text-muted-foreground mt-1">
            Every admin action recorded for accountability.
          </p>
        </div>

        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : total === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                No audit log entries yet.
              </div>
            ) : (
              <>
                <div className="divide-y">
                  {pageLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-4 flex flex-col gap-1"
                      data-testid={`row-audit-log-${log.id}`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="font-semibold text-primary">{log.adminEmail}</span>
                        <span className="text-muted-foreground text-xs">
                          {formatDate(log.createdAt)}
                        </span>
                      </div>
                      <div>
                        <Badge variant="outline" className="mr-2 text-[10px] uppercase">
                          {log.action}
                        </Badge>
                        <span className="text-muted-foreground text-sm">
                          {log.targetType} {log.targetId && `#${log.targetId}`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border-t bg-muted/10">
                  <div className="text-xs text-muted-foreground">
                    Showing{" "}
                    <span className="font-semibold text-foreground">
                      {(safePage - 1) * pageSize + 1}–
                      {Math.min(safePage * pageSize, total)}
                    </span>{" "}
                    of <span className="font-semibold text-foreground">{total}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={String(pageSize)}
                      onValueChange={(v) => {
                        setPageSize(Number(v));
                        setPage(1);
                      }}
                    >
                      <SelectTrigger className="h-8 w-[110px]" data-testid="select-audit-page-size">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PAGE_SIZE_OPTIONS.map((size) => (
                          <SelectItem key={size} value={String(size)}>
                            {size} / page
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      data-testid="button-audit-prev"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <span className="text-xs text-muted-foreground tabular-nums px-1">
                      Page {safePage} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      data-testid="button-audit-next"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
