import { AdminLayout } from "@/components/layout/AdminLayout";
import { useGetAdminSettings, useUpdateAdminSettings, type AdminPlatformSettings } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { getApiErrorMessage } from "@/lib/api-error";
import { UPI_LOGO, IMPS_LOGO } from "@/lib/icons";

type FormState = Partial<AdminPlatformSettings>;

export default function AdminSettings() {
  const { data: settings, isLoading } = useGetAdminSettings();
  const updateSettings = useUpdateAdminSettings();

  const [form, setForm] = useState<FormState>({});

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  const handleSave = () => {
    updateSettings.mutate(
      {
        data: {
          platformName: form.platformName,
          maintenanceMode: form.maintenanceMode,
          referralLevel1Percent: form.referralLevel1Percent !== undefined ? Number(form.referralLevel1Percent) : undefined,
          referralLevel2Percent: form.referralLevel2Percent !== undefined ? Number(form.referralLevel2Percent) : undefined,
          referralLevel3Percent: form.referralLevel3Percent !== undefined ? Number(form.referralLevel3Percent) : undefined,
          orderExpiryMinutes: form.orderExpiryMinutes !== undefined ? Number(form.orderExpiryMinutes) : undefined,
          supportContact: form.supportContact,
          payoutMethodUpiEnabled: form.payoutMethodUpiEnabled,
          payoutMethodImpsEnabled: form.payoutMethodImpsEnabled,
        },
      },
      {
        onSuccess: () => toast.success("Settings saved"),
        onError: (err) => toast.error(getApiErrorMessage(err, "Failed to save settings")),
      }
    );
  };

  if (isLoading) return <AdminLayout><div>Loading...</div></AdminLayout>;

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-3xl">
        <h1 className="text-3xl font-extrabold tracking-tight">Platform Settings</h1>

        <Card>
          <CardHeader><CardTitle>General</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Platform Name</Label>
              <Input
                value={form.platformName ?? ""}
                onChange={(e) => setForm({ ...form, platformName: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Support Contact Email</Label>
              <Input
                value={form.supportContact ?? ""}
                onChange={(e) => setForm({ ...form, supportContact: e.target.value })}
              />
            </div>
            <div className="flex items-center justify-between pt-4 border-t">
              <Label className="text-destructive font-bold">Maintenance Mode</Label>
              <Switch
                checked={Boolean(form.maintenanceMode)}
                onCheckedChange={(v) => setForm({ ...form, maintenanceMode: v })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payout Methods</CardTitle>
            <CardDescription>
              Toggle which payout options users can add and use to receive INR.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between p-4 rounded-xl border bg-card">
              <div className="flex items-center gap-3">
                <img src={UPI_LOGO} alt="UPI" className="h-8 w-auto" />
                <div>
                  <div className="font-bold">UPI</div>
                  <div className="text-xs text-muted-foreground">Users can receive payouts via UPI ID (e.g. name@bank)</div>
                </div>
              </div>
              <Switch
                checked={Boolean(form.payoutMethodUpiEnabled)}
                onCheckedChange={(v) => setForm({ ...form, payoutMethodUpiEnabled: v })}
              />
            </div>
            <div className="flex items-center justify-between p-4 rounded-xl border bg-card">
              <div className="flex items-center gap-3">
                <img src={IMPS_LOGO} alt="IMPS" className="h-8 w-auto" />
                <div>
                  <div className="font-bold">IMPS / Bank Transfer</div>
                  <div className="text-xs text-muted-foreground">Users can receive payouts via bank account &amp; IFSC over IMPS</div>
                </div>
              </div>
              <Switch
                checked={Boolean(form.payoutMethodImpsEnabled)}
                onCheckedChange={(v) => setForm({ ...form, payoutMethodImpsEnabled: v })}
              />
            </div>
            {!form.payoutMethodUpiEnabled && !form.payoutMethodImpsEnabled && (
              <p className="text-xs text-destructive font-semibold">
                Warning: Both methods are disabled — users will not be able to add a payout method.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Referral Commission (%)</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Level 1</Label>
              <Input
                type="number"
                value={form.referralLevel1Percent ?? ""}
                onChange={(e) => setForm({ ...form, referralLevel1Percent: e.target.value === "" ? undefined : Number(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label>Level 2</Label>
              <Input
                type="number"
                value={form.referralLevel2Percent ?? ""}
                onChange={(e) => setForm({ ...form, referralLevel2Percent: e.target.value === "" ? undefined : Number(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label>Level 3</Label>
              <Input
                type="number"
                value={form.referralLevel3Percent ?? ""}
                onChange={(e) => setForm({ ...form, referralLevel3Percent: e.target.value === "" ? undefined : Number(e.target.value) })}
              />
            </div>
          </CardContent>
        </Card>

        <Button size="lg" onClick={handleSave} disabled={updateSettings.isPending}>Save Settings</Button>
      </div>
    </AdminLayout>
  );
}
