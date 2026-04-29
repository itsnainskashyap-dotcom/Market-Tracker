import { useState } from "react";
import { SafeSvg } from "@/components/safe-svg";
import { getApiErrorMessage } from "@/lib/api-error";
import { UserLayout } from "@/components/layout/UserLayout";
import { useListActiveNetworks, useCreateWalletDeposit } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { ArrowLeft, Copy, QrCode } from "lucide-react";
import { Link, useLocation } from "wouter";
import { QRCodeSVG } from "qrcode.react";

export default function WalletDeposit() {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState(1);
  const [networkId, setNetworkId] = useState<number | null>(null);
  const [amount, setAmount] = useState("");
  const [txHash, setTxHash] = useState("");

  const { data: networks, isLoading: networksLoading } = useListActiveNetworks();
  const createDeposit = useCreateWalletDeposit();

  const selectedNetwork = networks?.find(n => n.id === networkId);

  const handleSubmit = () => {
    if (!networkId || !amount || !txHash) return;
    
    createDeposit.mutate({
      data: {
        networkId,
        amountUsdt: Number(amount),
        transactionHash: txHash
      }
    }, {
      onSuccess: () => {
        toast.success("Deposit submitted successfully");
        setLocation("/wallet");
      },
      onError: (err) => {
        toast.error(getApiErrorMessage(err, "Failed to submit deposit"));
      }
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  return (
    <UserLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/wallet">
            <Button variant="ghost" size="icon"><ArrowLeft className="w-5 h-5" /></Button>
          </Link>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Deposit USDT</h1>
            <p className="text-muted-foreground mt-1">Add funds to your internal wallet</p>
          </div>
        </div>

        {step === 1 && (
          <Card className="border-muted shadow-sm">
            <CardHeader>
              <CardTitle>1. Select Network</CardTitle>
              <CardDescription>Choose the blockchain network to deposit from</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {networksLoading ? (
                  <Skeleton className="h-24 w-full" />
                ) : networks?.filter(n => n.isActive).map(net => (
                  <Card 
                    key={net.id}
                    className={`cursor-pointer transition-all hover-elevate ${networkId === net.id ? 'border-primary ring-1 ring-primary' : 'border-muted'}`}
                    onClick={() => {
                      setNetworkId(net.id);
                      setStep(2);
                    }}
                  >
                    <CardContent className="p-4 flex items-center gap-4">
                      {net.networkSvgIcon ? (
                        <SafeSvg svg={net.networkSvgIcon} className="w-8 h-8" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">{net.chainKey}</div>
                      )}
                      <div>
                        <div className="font-bold">{net.chainName}</div>
                        <div className="text-xs text-muted-foreground">Min: {net.minDeposit} USDT</div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {step === 2 && selectedNetwork && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
            <Card className="border-muted shadow-sm overflow-hidden">
              <CardHeader className="bg-primary/5 text-center border-b">
                <CardTitle>Send USDT ({selectedNetwork.chainKey})</CardTitle>
                <CardDescription>Scan QR or copy the address below</CardDescription>
              </CardHeader>
              <CardContent className="p-8 flex flex-col items-center space-y-6">
                <div className="bg-white p-4 rounded-xl shadow-sm border">
                  <QRCodeSVG value={selectedNetwork.depositAddress} size={200} />
                </div>
                
                <div className="w-full space-y-2">
                  <Label>Deposit Address</Label>
                  <div className="flex gap-2">
                    <Input readOnly value={selectedNetwork.depositAddress} className="font-mono text-sm bg-muted/30" />
                    <Button variant="secondary" onClick={() => copyToClipboard(selectedNetwork.depositAddress)}>
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground text-center mt-2">
                    Only send USDT on {selectedNetwork.chainName}. Sending any other asset will result in permanent loss.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-muted shadow-sm">
              <CardHeader>
                <CardTitle>2. Submit Details</CardTitle>
                <CardDescription>After sending the funds, submit your transaction details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Amount Sent (USDT)</Label>
                  <Input 
                    type="number" 
                    placeholder="0.00" 
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Transaction Hash (TxID)</Label>
                  <Input 
                    placeholder="Enter the transaction hash" 
                    className="font-mono text-sm"
                    value={txHash}
                    onChange={e => setTxHash(e.target.value)}
                  />
                </div>
                <Button 
                  className="w-full mt-4" 
                  size="lg" 
                  disabled={!amount || !txHash || createDeposit.isPending}
                  onClick={handleSubmit}
                >
                  {createDeposit.isPending ? "Submitting..." : "Submit Deposit"}
                </Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </UserLayout>
  );
}
