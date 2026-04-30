import { UserLayout } from "@/components/layout/UserLayout";
import { getApiErrorMessage } from "@/lib/api-error";
import { useGetProfile, useUpdateProfile, useListPayoutMethods, useCreatePayoutMethod, useDeletePayoutMethod, useSetDefaultPayoutMethod, useLogout, useGetPublicSettings, PayoutMethodType } from "@workspace/api-client-react";
import { UPI_LOGO, IMPS_LOGO } from "@/lib/icons";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { LogOut, Bell, CreditCard, Trash2, Star, Plus } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";

export default function Profile() {
  const [, setLocation] = useLocation();
  const { data: profile, isLoading: profileLoading, refetch: refetchProfile } = useGetProfile();
  const { data: payoutMethods, isLoading: payoutLoading, refetch: refetchPayouts } = useListPayoutMethods();
  const { data: publicSettings } = useGetPublicSettings();

  const upiEnabled = publicSettings?.payoutMethodUpiEnabled ?? true;
  const impsEnabled = publicSettings?.payoutMethodImpsEnabled ?? true;
  const allowedTypes = useMemo(() => {
    const list: PayoutMethodType[] = [];
    if (upiEnabled) list.push(PayoutMethodType.UPI);
    if (impsEnabled) list.push(PayoutMethodType.BANK);
    return list;
  }, [upiEnabled, impsEnabled]);

  const updateProfile = useUpdateProfile();
  const createPayout = useCreatePayoutMethod();
  const deletePayout = useDeletePayoutMethod();
  const setDefaultPayout = useSetDefaultPayoutMethod();
  const logout = useLogout();

  // Payout Form State
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [pmType, setPmType] = useState<PayoutMethodType>(PayoutMethodType.UPI);
  const [pmLabel, setPmLabel] = useState("");
  const [pmHolder, setPmHolder] = useState("");
  const [pmUpi, setPmUpi] = useState("");
  const [pmAccount, setPmAccount] = useState("");
  const [pmIfsc, setPmIfsc] = useState("");
  const [pmBank, setPmBank] = useState("");

  // If the currently-selected type becomes disabled by admin, switch to the first allowed.
  useEffect(() => {
    if (allowedTypes.length === 0) return;
    if (!allowedTypes.includes(pmType)) setPmType(allowedTypes[0]);
  }, [allowedTypes, pmType]);

  const handleToggleNotification = (field: 'notifyOrderUpdates' | 'notifyReferralEarnings', value: boolean) => {
    updateProfile.mutate({
      data: { [field]: value }
    }, {
      onSuccess: () => {
        toast.success("Preferences updated");
        refetchProfile();
      }
    });
  };

  const handleAddPayoutMethod = () => {
    if (!allowedTypes.includes(pmType)) {
      toast.error("Selected payout type is currently disabled by the platform");
      return;
    }
    createPayout.mutate({
      data: {
        type: pmType,
        label: pmLabel || `${pmType} Account`,
        accountHolderName: pmHolder,
        upiId: pmType === PayoutMethodType.UPI ? pmUpi : undefined,
        accountNumber: pmType === PayoutMethodType.BANK ? pmAccount : undefined,
        ifsc: pmType === PayoutMethodType.BANK ? pmIfsc : undefined,
        bankName: pmType === PayoutMethodType.BANK ? pmBank : undefined,
      }
    }, {
      onSuccess: () => {
        toast.success("Payout method added");
        setIsPayoutModalOpen(false);
        setPmLabel(""); setPmHolder(""); setPmUpi(""); setPmAccount(""); setPmIfsc(""); setPmBank("");
        refetchPayouts();
      },
      onError: (err) => {
        toast.error(getApiErrorMessage(err, "Failed to add payout method"));
      }
    });
  };

  const handleDeletePayout = (id: number) => {
    if (!confirm("Are you sure you want to delete this payout method?")) return;
    deletePayout.mutate({ payoutMethodId: id }, {
      onSuccess: () => {
        toast.success("Payout method deleted");
        refetchPayouts();
      }
    });
  };

  const handleSetDefault = (id: number) => {
    setDefaultPayout.mutate({ payoutMethodId: id }, {
      onSuccess: () => {
        toast.success("Default payout method updated");
        refetchPayouts();
      }
    });
  };

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => {
        setLocation("/");
      }
    });
  };

  if (profileLoading) {
    return <UserLayout><div className="max-w-4xl mx-auto space-y-6"><Skeleton className="h-64 w-full" /></div></UserLayout>;
  }

  return (
    <UserLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight">Profile & Settings</h1>
          <Button variant="outline" onClick={handleLogout} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
            <LogOut className="w-4 h-4 mr-2" /> Sign Out
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-1 space-y-6">
            <Card className="border-muted shadow-sm">
              <CardContent className="p-6 text-center">
                <div className="w-24 h-24 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4 text-3xl font-bold">
                  {profile?.user?.name?.charAt(0) || profile?.user?.email.charAt(0).toUpperCase()}
                </div>
                <h2 className="text-xl font-bold">{profile?.user?.name || "User"}</h2>
                <p className="text-muted-foreground">{profile?.user?.email}</p>
                <div className="mt-4 pt-4 border-t border-muted">
                  <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20">
                    KYC: {profile?.user?.kycStatus || "NOT REQUIRED"}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card className="border-muted shadow-sm">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-2">
                  <Bell className="w-5 h-5 text-primary" />
                  <CardTitle className="text-lg">Notifications</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Order Updates</Label>
                    <p className="text-xs text-muted-foreground">Status changes on orders</p>
                  </div>
                  <Switch 
                    checked={profile?.notifyOrderUpdates} 
                    onCheckedChange={(v) => handleToggleNotification('notifyOrderUpdates', v)} 
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Referral Earnings</Label>
                    <p className="text-xs text-muted-foreground">When you earn commission</p>
                  </div>
                  <Switch 
                    checked={profile?.notifyReferralEarnings} 
                    onCheckedChange={(v) => handleToggleNotification('notifyReferralEarnings', v)} 
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="md:col-span-2 space-y-6">
            <Card className="border-muted shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-primary" />
                  <div>
                    <CardTitle>Payout Methods</CardTitle>
                    <CardDescription>Where you receive your INR</CardDescription>
                  </div>
                </div>
                <Dialog open={isPayoutModalOpen} onOpenChange={setIsPayoutModalOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" disabled={allowedTypes.length === 0}>
                      <Plus className="w-4 h-4 mr-1" /> Add New
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                      <DialogTitle>Add Payout Method</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label>Type</Label>
                        <div className="grid grid-cols-2 gap-3">
                          {upiEnabled && (
                            <button
                              type="button"
                              onClick={() => setPmType(PayoutMethodType.UPI)}
                              className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${pmType === PayoutMethodType.UPI ? "border-primary ring-1 ring-primary bg-primary/5" : "border-muted hover:border-primary/40"}`}
                            >
                              <img src={UPI_LOGO} alt="UPI" className="h-7 w-auto" />
                              <div>
                                <div className="font-bold text-sm leading-none">UPI</div>
                                <div className="text-[11px] text-muted-foreground mt-0.5">name@bank</div>
                              </div>
                            </button>
                          )}
                          {impsEnabled && (
                            <button
                              type="button"
                              onClick={() => setPmType(PayoutMethodType.BANK)}
                              className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${pmType === PayoutMethodType.BANK ? "border-primary ring-1 ring-primary bg-primary/5" : "border-muted hover:border-primary/40"}`}
                            >
                              <img src={IMPS_LOGO} alt="IMPS" className="h-7 w-auto" />
                              <div>
                                <div className="font-bold text-sm leading-none">IMPS</div>
                                <div className="text-[11px] text-muted-foreground mt-0.5">Bank Transfer</div>
                              </div>
                            </button>
                          )}
                        </div>
                        {!upiEnabled && !impsEnabled && (
                          <p className="text-xs text-destructive">Both payout methods are currently disabled by the admin.</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label>Label (Optional)</Label>
                        <Input placeholder="e.g. Personal UPI" value={pmLabel} onChange={e => setPmLabel(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label>Account Holder Name</Label>
                        <Input placeholder="John Doe" value={pmHolder} onChange={e => setPmHolder(e.target.value)} />
                      </div>

                      {pmType === PayoutMethodType.UPI && upiEnabled && (
                        <div className="space-y-2">
                          <Label>UPI ID</Label>
                          <Input placeholder="name@bank" value={pmUpi} onChange={e => setPmUpi(e.target.value)} />
                          <p className="text-xs text-muted-foreground">The exact UPI ID where you want to receive INR.</p>
                        </div>
                      )}

                      {pmType === PayoutMethodType.BANK && impsEnabled && (
                        <>
                          <div className="space-y-2">
                            <Label>Account Number</Label>
                            <Input placeholder="1234567890" value={pmAccount} onChange={e => setPmAccount(e.target.value)} />
                          </div>
                          <div className="space-y-2">
                            <Label>IFSC Code</Label>
                            <Input placeholder="HDFC0001234" value={pmIfsc} onChange={e => setPmIfsc(e.target.value)} />
                          </div>
                          <div className="space-y-2">
                            <Label>Bank Name</Label>
                            <Input placeholder="HDFC Bank" value={pmBank} onChange={e => setPmBank(e.target.value)} />
                          </div>
                          <p className="text-xs text-muted-foreground">Funds are sent via IMPS to this bank account.</p>
                        </>
                      )}
                    </div>
                    <Button onClick={handleAddPayoutMethod} disabled={createPayout.isPending || allowedTypes.length === 0} className="w-full">
                      Save Method
                    </Button>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {payoutLoading ? (
                  <div className="space-y-4">
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ) : payoutMethods?.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground border border-dashed rounded-xl">
                    No payout methods added yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {payoutMethods?.map(pm => (
                      <div key={pm.id} className={`flex items-center justify-between p-4 rounded-xl border transition-all ${pm.isDefault ? 'border-primary/50 bg-primary/5' : 'bg-card'}`}>
                        <div className="flex gap-3 items-center min-w-0">
                          <div className="h-12 w-12 rounded-xl bg-white border flex items-center justify-center flex-shrink-0 p-1.5">
                            <img
                              src={pm.type === "UPI" ? UPI_LOGO : IMPS_LOGO}
                              alt={pm.type}
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold flex items-center gap-2 truncate">
                              {pm.label}
                              <Badge variant="outline" className="text-[10px]">
                                {pm.type === "UPI" ? "UPI" : "IMPS"}
                              </Badge>
                              {pm.isDefault && <Badge variant="secondary" className="text-[10px] uppercase">Default</Badge>}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">
                              {pm.accountHolderName} • {pm.type === 'UPI' ? pm.upiIdMasked : pm.accountNumberMasked}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {!pm.isDefault && (
                            <Button variant="ghost" size="icon" onClick={() => handleSetDefault(pm.id)} title="Set as default">
                              <Star className="w-4 h-4 text-muted-foreground hover:text-amber-400" />
                            </Button>
                          )}
                          <Button variant="ghost" size="icon" onClick={() => handleDeletePayout(pm.id)} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </UserLayout>
  );
}
