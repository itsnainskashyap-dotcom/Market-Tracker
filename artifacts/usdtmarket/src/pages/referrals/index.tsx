import { UserLayout } from "@/components/layout/UserLayout";
import { useGetReferralSummary, useListMyReferredUsers, useListMyReferralCommissions } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCrypto, formatDate } from "@/lib/format";
import { Users, Copy, Share2, TrendingUp, Medal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

export default function Referrals() {
  const { data: summary, isLoading: summaryLoading } = useGetReferralSummary();
  const { data: users, isLoading: usersLoading } = useListMyReferredUsers();
  const { data: commissions, isLoading: commsLoading } = useListMyReferralCommissions();

  const copyLink = () => {
    if (summary?.referralLink) {
      navigator.clipboard.writeText(summary.referralLink);
      toast.success("Referral link copied!");
    }
  };

  return (
    <UserLayout>
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="bg-primary text-primary-foreground rounded-2xl p-8 relative overflow-hidden shadow-lg">
          <div className="absolute -right-10 -bottom-10 opacity-10">
            <Users className="w-64 h-64" />
          </div>
          <div className="relative z-10 max-w-2xl">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-4">Invite Friends, Earn Crypto</h1>
            <p className="text-primary-foreground/80 text-lg mb-8 leading-relaxed">
              Earn lifetime commissions up to 3 levels deep every time your friends sell USDT on the platform.
            </p>
            
            <div className="bg-card/10 backdrop-blur-md p-2 rounded-xl flex gap-2 w-full max-w-md">
              <Input 
                readOnly 
                value={summary?.referralLink || "Loading..."} 
                className="bg-transparent border-none text-primary-foreground placeholder:text-primary-foreground/50 font-medium focus-visible:ring-0" 
              />
              <Button variant="secondary" className="shrink-0 font-bold" onClick={copyLink}>
                <Copy className="w-4 h-4 mr-2" /> Copy
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="border-muted shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg"><TrendingUp className="w-4 h-4" /></div>
                <h3 className="font-semibold text-muted-foreground">Total Earned</h3>
              </div>
              {summaryLoading ? <Skeleton className="h-8 w-24" /> : (
                <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">{formatCrypto(summary?.totalCommissionUsdt || 0)}</div>
              )}
            </CardContent>
          </Card>
          <Card className="border-muted shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><Users className="w-4 h-4" /></div>
                <h3 className="font-semibold text-muted-foreground">Total Referred</h3>
              </div>
              {summaryLoading ? <Skeleton className="h-8 w-16" /> : (
                <div className="text-2xl font-extrabold">{(summary?.level1Count || 0) + (summary?.level2Count || 0) + (summary?.level3Count || 0)}</div>
              )}
            </CardContent>
          </Card>
          <Card className="border-muted shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-purple-100 text-purple-600 rounded-lg"><Medal className="w-4 h-4" /></div>
                <h3 className="font-semibold text-muted-foreground">Level 1 Direct</h3>
              </div>
              {summaryLoading ? <Skeleton className="h-8 w-16" /> : (
                <div className="text-2xl font-extrabold">{summary?.level1Count || 0}</div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-muted shadow-sm">
            <CardHeader className="border-b bg-muted/10 pb-4">
              <CardTitle>Recent Commissions</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {commsLoading ? (
                <div className="p-4 space-y-4"><Skeleton className="h-12 w-full"/><Skeleton className="h-12 w-full"/></div>
              ) : commissions?.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">No commissions yet.</div>
              ) : (
                <div className="divide-y">
                  {commissions?.slice(0, 10).map(comm => (
                    <div key={comm.id} className="p-4 flex justify-between items-center hover:bg-muted/10">
                      <div>
                        <div className="font-semibold flex items-center gap-2">
                          From {comm.sourceUserMaskedEmail}
                          <Badge variant="outline" className="text-[10px]">Lvl {comm.level}</Badge>
                        </div>
                        <div className="text-xs text-muted-foreground">{formatDate(comm.createdAt)}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-extrabold text-emerald-600">+{formatCrypto(comm.commissionUsdt)}</div>
                        <div className="text-xs text-muted-foreground">{comm.status}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-muted shadow-sm">
            <CardHeader className="border-b bg-muted/10 pb-4">
              <CardTitle>Referred Users</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {usersLoading ? (
                <div className="p-4 space-y-4"><Skeleton className="h-12 w-full"/><Skeleton className="h-12 w-full"/></div>
              ) : users?.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">No users referred yet.</div>
              ) : (
                <div className="divide-y">
                  {users?.map(u => (
                    <div key={u.userId} className="p-4 flex justify-between items-center hover:bg-muted/10">
                      <div>
                        <div className="font-semibold">{u.name || u.maskedEmail}</div>
                        <div className="text-xs text-muted-foreground">Joined {formatDate(u.joinedAt).split(',')[0]}</div>
                      </div>
                      <div className="text-right">
                        <Badge variant="secondary" className="mb-1">Level {u.level}</Badge>
                        <div className="text-xs font-semibold text-emerald-600 text-right">
                          {formatCrypto(u.commissionGeneratedUsdt || 0)} earned
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </UserLayout>
  );
}
