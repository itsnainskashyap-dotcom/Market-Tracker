import { AdminLayout } from "@/components/layout/AdminLayout";
import { getApiErrorMessage } from "@/lib/api-error";
import { useListAdminNetworks, useCreateNetwork, useUpdateNetwork, useDeleteNetwork, ChainKey, type BlockchainNetwork } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Edit, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useState } from "react";
import { getNetworkLogo } from "@/lib/icons";

export default function AdminNetworksList() {
  const { data: networks, isLoading, refetch } = useListAdminNetworks();
  const createNet = useCreateNetwork();
  const updateNet = useUpdateNetwork();
  const deleteNet = useDeleteNetwork();

  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  
  const [formData, setFormData] = useState<{
    chainName: string;
    chainKey: ChainKey;
    tokenSymbol: string;
    tokenContractAddress: string;
    depositAddress: string;
    requiredConfirmations: string;
    minDeposit: string;
    explorerUrlPattern: string;
    isActive: boolean;
    priority: string;
  }>({
    chainName: "",
    chainKey: ChainKey.TRC20,
    tokenSymbol: "USDT",
    tokenContractAddress: "",
    depositAddress: "",
    requiredConfirmations: "1",
    minDeposit: "10",
    explorerUrlPattern: "",
    isActive: true,
    priority: "0"
  });

  const handleOpenNew = () => {
    setEditingId(null);
    setFormData({
      chainName: "", chainKey: ChainKey.TRC20, tokenSymbol: "USDT", tokenContractAddress: "",
      depositAddress: "", requiredConfirmations: "1", minDeposit: "10",
      explorerUrlPattern: "", isActive: true, priority: "0"
    });
    setIsOpen(true);
  };

  const handleOpenEdit = (net: BlockchainNetwork) => {
    setEditingId(net.id);
    setFormData({
      chainName: net.chainName,
      chainKey: net.chainKey,
      tokenSymbol: net.tokenSymbol,
      tokenContractAddress: net.tokenContractAddress,
      depositAddress: net.depositAddress,
      requiredConfirmations: net.requiredConfirmations.toString(),
      minDeposit: net.minDeposit || "10",
      explorerUrlPattern: net.explorerUrlPattern,
      isActive: net.isActive,
      priority: (net.priority || 0).toString()
    });
    setIsOpen(true);
  };

  const handleSave = () => {
    const payload = {
      chainName: formData.chainName,
      chainKey: formData.chainKey,
      tokenSymbol: formData.tokenSymbol,
      tokenContractAddress: formData.tokenContractAddress,
      depositAddress: formData.depositAddress,
      requiredConfirmations: Number(formData.requiredConfirmations),
      minDeposit: Number(formData.minDeposit),
      explorerUrlPattern: formData.explorerUrlPattern,
      isActive: formData.isActive,
      priority: Number(formData.priority)
    };

    if (editingId) {
      updateNet.mutate({ networkId: editingId, data: payload }, {
        onSuccess: () => { toast.success("Network updated"); setIsOpen(false); refetch(); },
        onError: (err) => toast.error(getApiErrorMessage(err, "Failed to update network"))
      });
    } else {
      createNet.mutate({ data: payload }, {
        onSuccess: () => { toast.success("Network created"); setIsOpen(false); refetch(); },
        onError: (err) => toast.error(getApiErrorMessage(err, "Failed to create network"))
      });
    }
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete network?")) return;
    deleteNet.mutate({ networkId: id }, { onSuccess: () => { toast.success("Deleted"); refetch(); } });
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Networks</h1>
          </div>
          <Button onClick={handleOpenNew}><Plus className="w-4 h-4 mr-2" /> Add Network</Button>
        </div>

        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Network" : "Add Network"}</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="space-y-2">
                <Label>Chain Name</Label>
                <Input value={formData.chainName} onChange={e => setFormData({...formData, chainName: e.target.value})} placeholder="Tron (TRC20)" />
              </div>
              <div className="space-y-2">
                <Label>Chain Key</Label>
                <Select value={formData.chainKey} onValueChange={(v: string) => setFormData({...formData, chainKey: v as ChainKey})}>
                  <SelectTrigger><SelectValue/></SelectTrigger>
                  <SelectContent>
                    {Object.values(ChainKey).map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 col-span-2">
                <Label>Deposit Address (Company Wallet)</Label>
                <Input value={formData.depositAddress} onChange={e => setFormData({...formData, depositAddress: e.target.value})} className="font-mono text-xs" />
              </div>
              <div className="space-y-2 col-span-2">
                <Label>Token Contract Address</Label>
                <Input value={formData.tokenContractAddress} onChange={e => setFormData({...formData, tokenContractAddress: e.target.value})} className="font-mono text-xs" />
              </div>
              <div className="space-y-2">
                <Label>Req. Confirmations</Label>
                <Input type="number" value={formData.requiredConfirmations} onChange={e => setFormData({...formData, requiredConfirmations: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Min Deposit</Label>
                <Input type="number" value={formData.minDeposit} onChange={e => setFormData({...formData, minDeposit: e.target.value})} />
              </div>
              <div className="space-y-2 flex flex-col justify-center">
                <Label className="mb-2">Is Active</Label>
                <Switch checked={formData.isActive} onCheckedChange={v => setFormData({...formData, isActive: v})} />
              </div>
            </div>
            <Button onClick={handleSave} className="w-full">Save Network</Button>
          </DialogContent>
        </Dialog>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {isLoading ? (
            <Skeleton className="h-48 w-full rounded-xl" />
          ) : networks?.map(net => {
            const logo = getNetworkLogo(net.chainKey);
            return (
            <Card key={net.id} className={`border-muted shadow-sm ${!net.isActive ? 'opacity-60' : ''}`}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    {logo ? (
                      <img src={logo} alt={net.chainName} className="w-11 h-11" />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">{net.chainKey}</div>
                    )}
                    <div>
                      <h3 className="font-bold text-lg leading-none">{net.chainName}</h3>
                      <span className="text-xs text-muted-foreground">{net.tokenSymbol} • {net.chainKey}</span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenEdit(net)}><Edit className="w-4 h-4" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(net.id)}><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </div>
                
                <div className="bg-muted/30 p-3 rounded-lg text-xs font-mono break-all mb-3">
                  {net.depositAddress}
                </div>
                
                <div className="flex gap-4 text-sm text-muted-foreground">
                  <div>Min: <span className="font-semibold text-foreground">{net.minDeposit} USDT</span></div>
                  <div>Confs: <span className="font-semibold text-foreground">{net.requiredConfirmations}</span></div>
                </div>
              </CardContent>
            </Card>
            );
          })}
        </div>
      </div>
    </AdminLayout>
  );
}
