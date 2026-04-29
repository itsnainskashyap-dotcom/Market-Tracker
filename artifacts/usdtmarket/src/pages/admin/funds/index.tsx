import { AdminLayout } from "@/components/layout/AdminLayout";
import { SafeSvg } from "@/components/safe-svg";
import { getApiErrorMessage } from "@/lib/api-error";
import { useListAdminFunds, useCreateFund, useUpdateFund, useDeleteFund, type Fund } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Plus, Edit, Trash2, Coins } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useState } from "react";
import { formatMoney } from "@/lib/format";

export default function AdminFundsList() {
  const { data: funds, isLoading, refetch } = useListAdminFunds();
  const createFund = useCreateFund();
  const updateFund = useUpdateFund();
  const deleteFund = useDeleteFund();

  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  
  // Form state
  const [formData, setFormData] = useState({
    fundName: "",
    displayName: "",
    description: "",
    exchangeRateInrPerUsdt: "88.50",
    minSellUsdt: "10",
    maxSellUsdt: "10000",
    feePercentage: "1.5",
    isActive: true,
    priority: "0",
    fundSvgIcon: ""
  });

  const handleOpenNew = () => {
    setEditingId(null);
    setFormData({
      fundName: "", displayName: "", description: "",
      exchangeRateInrPerUsdt: "88.50", minSellUsdt: "10", maxSellUsdt: "10000",
      feePercentage: "1.5", isActive: true, priority: "0", fundSvgIcon: ""
    });
    setIsOpen(true);
  };

  const handleOpenEdit = (fund: Fund) => {
    setEditingId(fund.id);
    setFormData({
      fundName: fund.fundName,
      displayName: fund.displayName,
      description: fund.description || "",
      exchangeRateInrPerUsdt: fund.exchangeRateInrPerUsdt,
      minSellUsdt: fund.minSellUsdt,
      maxSellUsdt: fund.maxSellUsdt,
      feePercentage: fund.feePercentage,
      isActive: fund.isActive,
      priority: fund.priority.toString(),
      fundSvgIcon: fund.fundSvgIcon || ""
    });
    setIsOpen(true);
  };

  const handleSave = () => {
    const payload = {
      fundName: formData.fundName,
      displayName: formData.displayName,
      description: formData.description,
      exchangeRateInrPerUsdt: Number(formData.exchangeRateInrPerUsdt),
      minSellUsdt: Number(formData.minSellUsdt),
      maxSellUsdt: Number(formData.maxSellUsdt),
      feePercentage: Number(formData.feePercentage),
      isActive: formData.isActive,
      priority: Number(formData.priority),
      fundSvgIcon: formData.fundSvgIcon
    };

    if (editingId) {
      updateFund.mutate({ fundId: editingId, data: payload }, {
        onSuccess: () => {
          toast.success("Fund updated");
          setIsOpen(false);
          refetch();
        },
        onError: (err) => toast.error(getApiErrorMessage(err, "Failed to update fund"))
      });
    } else {
      createFund.mutate({ data: payload }, {
        onSuccess: () => {
          toast.success("Fund created");
          setIsOpen(false);
          refetch();
        },
        onError: (err) => toast.error(getApiErrorMessage(err, "Failed to create fund"))
      });
    }
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this fund? This may break existing orders tied to it.")) return;
    deleteFund.mutate({ fundId: id }, {
      onSuccess: () => {
        toast.success("Fund deleted");
        refetch();
      }
    });
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Funds</h1>
            <p className="text-muted-foreground mt-1">Manage USDT funds and exchange rates</p>
          </div>
          <Button onClick={handleOpenNew}><Plus className="w-4 h-4 mr-2" /> Add Fund</Button>
        </div>

        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Fund" : "Add Fund"}</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="space-y-2">
                <Label>Internal Key (e.g. USDT_MAIN)</Label>
                <Input value={formData.fundName} onChange={e => setFormData({...formData, fundName: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Display Name (e.g. USDT Standard)</Label>
                <Input value={formData.displayName} onChange={e => setFormData({...formData, displayName: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Exchange Rate (INR per USDT)</Label>
                <Input type="number" value={formData.exchangeRateInrPerUsdt} onChange={e => setFormData({...formData, exchangeRateInrPerUsdt: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Fee Percentage</Label>
                <Input type="number" value={formData.feePercentage} onChange={e => setFormData({...formData, feePercentage: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Min Sell (USDT)</Label>
                <Input type="number" value={formData.minSellUsdt} onChange={e => setFormData({...formData, minSellUsdt: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Max Sell (USDT)</Label>
                <Input type="number" value={formData.maxSellUsdt} onChange={e => setFormData({...formData, maxSellUsdt: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Priority (Higher = first)</Label>
                <Input type="number" value={formData.priority} onChange={e => setFormData({...formData, priority: e.target.value})} />
              </div>
              <div className="space-y-2 flex flex-col justify-center">
                <Label className="mb-2">Is Active</Label>
                <Switch checked={formData.isActive} onCheckedChange={v => setFormData({...formData, isActive: v})} />
              </div>
              <div className="space-y-2 col-span-2">
                <Label>Description</Label>
                <Input value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
              </div>
              <div className="space-y-2 col-span-2">
                <Label>SVG Icon (Raw HTML)</Label>
                <Textarea className="font-mono text-xs" value={formData.fundSvgIcon} onChange={e => setFormData({...formData, fundSvgIcon: e.target.value})} />
              </div>
            </div>
            <Button onClick={handleSave} className="w-full" disabled={createFund.isPending || updateFund.isPending}>Save Fund</Button>
          </DialogContent>
        </Dialog>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {isLoading ? (
            [1,2,3].map(i => <Skeleton key={i} className="h-48 w-full rounded-xl" />)
          ) : funds?.map(fund => (
            <Card key={fund.id} className={`border-muted shadow-sm ${!fund.isActive ? 'opacity-60' : ''}`}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    {fund.fundSvgIcon ? (
                      <SafeSvg svg={fund.fundSvgIcon} className="w-8 h-8" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                        <Coins className="w-4 h-4" />
                      </div>
                    )}
                    <div>
                      <h3 className="font-bold text-lg leading-none">{fund.displayName}</h3>
                      <span className="text-xs text-muted-foreground">{fund.fundName}</span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenEdit(fund)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(fund.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Rate</span>
                    <span className="font-bold text-emerald-600">{formatMoney(fund.exchangeRateInrPerUsdt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Fee</span>
                    <span className="font-semibold">{fund.feePercentage}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Limits</span>
                    <span>{fund.minSellUsdt} - {fund.maxSellUsdt} USDT</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
}
