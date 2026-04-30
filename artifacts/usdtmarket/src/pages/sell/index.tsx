import { UserLayout } from "@/components/layout/UserLayout";
import { SafeSvg } from "@/components/safe-svg";
import { getApiErrorMessage } from "@/lib/api-error";
import { useState, useMemo } from "react";
import { useLocation, Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import { 
  useListActiveFunds, 
  useListActiveNetworks, 
  useCreateOrder, 
  useSelectOrderNetwork,
  useSubmitOrderTransaction,
  OrderSource,
  useGetWallet,
  useListPayoutMethods,
  PayoutMethodType,
  OrderStatus,
  useGetPublicSettings
} from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { ArrowRight, Coins, ShieldCheck, Wallet, ChevronLeft, Copy, CheckCircle2 } from "lucide-react";
import { formatCrypto, formatMoney } from "@/lib/format";
import { QRCodeSVG } from "qrcode.react";
import { USDT_LOGO, UPI_LOGO, IMPS_LOGO, getNetworkLogo } from "@/lib/icons";

export default function Sell() {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState(1);
  
  // Data
  const { data: funds, isLoading: fundsLoading } = useListActiveFunds();
  const { data: networks, isLoading: networksLoading } = useListActiveNetworks();
  const { data: wallet } = useGetWallet();
  const { data: payoutMethods } = useListPayoutMethods();
  const { data: publicSettings } = useGetPublicSettings();
  const upiEnabled = publicSettings?.payoutMethodUpiEnabled ?? true;
  const impsEnabled = publicSettings?.payoutMethodImpsEnabled ?? true;
  const enabledPayoutMethods = useMemo(
    () =>
      (payoutMethods ?? []).filter(pm =>
        pm.type === PayoutMethodType.UPI ? upiEnabled : impsEnabled
      ),
    [payoutMethods, upiEnabled, impsEnabled]
  );
  
  // Mutations
  const createOrder = useCreateOrder();
  const selectNetwork = useSelectOrderNetwork();
  const submitTx = useSubmitOrderTransaction();
  
  // Form State
  const [fundId, setFundId] = useState<number | null>(null);
  const [sellAmount, setSellAmount] = useState<string>("");
  const [source, setSource] = useState<OrderSource | null>(null);
  const [payoutMethodId, setPayoutMethodId] = useState<number | null>(null);
  
  // Order State (after creation)
  const [orderId, setOrderId] = useState<number | null>(null);
  const [depositAddress, setDepositAddress] = useState<string>("");
  const [txHash, setTxHash] = useState<string>("");
  const [orderNumber, setOrderNumber] = useState<string>("");

  const selectedFund = useMemo(() => funds?.find(f => f.id === fundId), [funds, fundId]);
  
  const calculations = useMemo(() => {
    if (!selectedFund || !sellAmount || isNaN(Number(sellAmount))) return null;
    const amount = Number(sellAmount);
    const rate = Number(selectedFund.exchangeRateInrPerUsdt);
    const feePct = Number(selectedFund.feePercentage);
    
    const gross = amount * rate;
    const fee = gross * (feePct / 100);
    const final = gross - fee;
    
    return { gross, fee, final };
  }, [selectedFund, sellAmount]);

  const handleCreateOrder = () => {
    if (!fundId || !sellAmount || !source) return;
    if (source === OrderSource.INTERNAL_WALLET && !payoutMethodId) {
      toast.error("Please select a payout method");
      return;
    }
    
    createOrder.mutate({
      data: {
        fundId,
        sellAmountUsdt: Number(sellAmount),
        source,
        payoutMethodId: source === OrderSource.INTERNAL_WALLET ? payoutMethodId : undefined
      }
    }, {
      onSuccess: (order) => {
        setOrderId(order.id);
        setOrderNumber(order.orderNumber);
        if (source === OrderSource.EXTERNAL_DEPOSIT) {
          setStep(4); // Select Network
        } else {
          // Internal wallet automatically deducts and goes to pending payment
          toast.success("Order created successfully!");
          setLocation(`/orders/${order.id}`);
        }
      },
      onError: (err) => {
        toast.error(getApiErrorMessage(err, "Failed to create order"));
      }
    });
  };

  const handleSelectNetwork = (networkId: number) => {
    if (!orderId) return;
    selectNetwork.mutate({ orderId, data: { networkId } }, {
      onSuccess: (order) => {
        setDepositAddress(order.depositAddress || "");
        setStep(5); // Deposit
      },
      onError: (err) => {
        toast.error(getApiErrorMessage(err, "Failed to select network"));
      }
    });
  };

  const handleSubmitTx = () => {
    if (!orderId || !txHash) return;
    submitTx.mutate({ orderId, data: { transactionHash: txHash } }, {
      onSuccess: () => {
        toast.success("Transaction submitted successfully!");
        setLocation(`/orders/${orderId}`);
      },
      onError: (err) => {
        toast.error(getApiErrorMessage(err, "Failed to submit transaction"));
      }
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  return (
    <UserLayout>
      <div className="max-w-3xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight">Sell USDT</h1>
          <p className="text-muted-foreground mt-1">Convert your crypto to INR instantly</p>
        </div>
        
        {step === 1 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <h2 className="text-xl font-bold">1. Select a Fund</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {fundsLoading ? (
                <>
                  <Skeleton className="h-32 rounded-xl" />
                  <Skeleton className="h-32 rounded-xl" />
                </>
              ) : funds?.map(fund => (
                <Card 
                  key={fund.id} 
                  className={`cursor-pointer transition-all hover-elevate ${fundId === fund.id ? 'border-primary ring-1 ring-primary' : 'border-muted'}`}
                  onClick={() => setFundId(fund.id)}
                >
                  <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2">
                        {fund.fundSvgIcon ? (
                          <SafeSvg svg={fund.fundSvgIcon} className="w-8 h-8" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                            <Coins className="w-4 h-4" />
                          </div>
                        )}
                        <CardTitle className="text-lg">{fund.displayName}</CardTitle>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-lg">{formatMoney(fund.exchangeRateInrPerUsdt)}</div>
                        <div className="text-xs text-muted-foreground">per USDT</div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-sm text-muted-foreground">Fee: {fund.feePercentage}%</div>
                    <div className="text-xs text-muted-foreground mt-1">Limits: {fund.minSellUsdt} - {fund.maxSellUsdt} USDT</div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="flex justify-end">
              <Button size="lg" disabled={!fundId} onClick={() => setStep(2)}>
                Next <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="flex items-center gap-4 mb-4">
              <Button variant="ghost" size="icon" onClick={() => setStep(1)}><ChevronLeft className="w-5 h-5" /></Button>
              <h2 className="text-xl font-bold">2. Enter Amount</h2>
            </div>
            
            <Card className="border-muted shadow-sm">
              <CardContent className="p-6 space-y-6">
                <div className="space-y-3">
                  <Label className="text-base">Amount to Sell (USDT)</Label>
                  <div className="relative">
                    <Input 
                      type="number" 
                      placeholder="0.00" 
                      className="text-2xl h-14 pl-4 pr-20 font-bold"
                      value={sellAmount}
                      onChange={(e) => setSellAmount(e.target.value)}
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-muted-foreground">USDT</div>
                  </div>
                  {selectedFund && (
                    <div className="text-sm text-muted-foreground">
                      Min: {selectedFund.minSellUsdt} | Max: {selectedFund.maxSellUsdt}
                    </div>
                  )}
                </div>

                {calculations && (
                  <div className="bg-muted/30 p-4 rounded-xl space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Exchange Rate</span>
                      <span className="font-semibold">{formatMoney(selectedFund!.exchangeRateInrPerUsdt)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Gross Amount</span>
                      <span className="font-semibold">{formatMoney(calculations.gross)}</span>
                    </div>
                    <div className="flex justify-between text-sm text-destructive">
                      <span>Fee ({selectedFund!.feePercentage}%)</span>
                      <span>-{formatMoney(calculations.fee)}</span>
                    </div>
                    <div className="pt-3 border-t flex justify-between items-center">
                      <span className="font-bold text-base">You will receive</span>
                      <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                        {formatMoney(calculations.final)}
                      </span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
            
            <div className="flex justify-end">
              <Button size="lg" disabled={!calculations || Number(sellAmount) < Number(selectedFund?.minSellUsdt) || Number(sellAmount) > Number(selectedFund?.maxSellUsdt)} onClick={() => setStep(3)}>
                Next <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="flex items-center gap-4 mb-4">
              <Button variant="ghost" size="icon" onClick={() => setStep(2)}><ChevronLeft className="w-5 h-5" /></Button>
              <h2 className="text-xl font-bold">3. Source & Payout</h2>
            </div>
            
            <div className="space-y-4">
              <Label className="text-base">Source of Funds</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Card 
                  className={`cursor-pointer transition-all hover-elevate ${source === OrderSource.EXTERNAL_DEPOSIT ? 'border-primary ring-1 ring-primary' : 'border-muted'}`}
                  onClick={() => setSource(OrderSource.EXTERNAL_DEPOSIT)}
                >
                  <CardContent className="p-6 flex items-start gap-4">
                    <div className="p-3 bg-primary/10 text-primary rounded-full">
                      <ArrowRight className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="font-bold text-lg mb-1">External Deposit</div>
                      <div className="text-sm text-muted-foreground">Send USDT from an external wallet or exchange.</div>
                    </div>
                  </CardContent>
                </Card>
                <Card 
                  className={`cursor-pointer transition-all hover-elevate ${source === OrderSource.INTERNAL_WALLET ? 'border-primary ring-1 ring-primary' : 'border-muted'} ${Number(wallet?.availableUsdt || 0) < Number(sellAmount) ? 'opacity-50 pointer-events-none' : ''}`}
                  onClick={() => {
                    if (Number(wallet?.availableUsdt || 0) >= Number(sellAmount)) {
                      setSource(OrderSource.INTERNAL_WALLET);
                    }
                  }}
                >
                  <CardContent className="p-6 flex items-start gap-4">
                    <div className="p-3 bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 rounded-full">
                      <Wallet className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="font-bold text-lg mb-1 flex items-center justify-between">
                        Internal Wallet
                        <span className="text-sm font-semibold">{formatCrypto(wallet?.availableUsdt || 0)}</span>
                      </div>
                      <div className="text-sm text-muted-foreground">Deduct directly from your USDTMarket balance.</div>
                      {Number(wallet?.availableUsdt || 0) < Number(sellAmount) && (
                        <div className="text-xs text-destructive mt-2 font-semibold">Insufficient balance</div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {source === OrderSource.INTERNAL_WALLET && (
              <div className="space-y-4 animate-in fade-in duration-300 pt-4">
                <div className="flex items-center justify-between">
                  <Label className="text-base">Select Payout Method</Label>
                  <Link href="/profile" className="text-sm text-primary font-semibold hover:underline">Add New</Link>
                </div>
                {enabledPayoutMethods.length === 0 ? (
                  <div className="p-4 border border-dashed rounded-xl text-center text-muted-foreground">
                    {(payoutMethods?.length ?? 0) === 0
                      ? <>No payout methods found. <Link href="/profile" className="text-primary hover:underline">Add one first.</Link></>
                      : <>None of your saved payout methods are currently enabled by the platform. <Link href="/profile" className="text-primary hover:underline">Add a new one.</Link></>}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {enabledPayoutMethods.map(pm => (
                      <Card 
                        key={pm.id}
                        className={`cursor-pointer transition-all hover-elevate ${payoutMethodId === pm.id ? 'border-primary ring-1 ring-primary bg-primary/5' : 'border-muted'}`}
                        onClick={() => setPayoutMethodId(pm.id)}
                      >
                        <CardContent className="p-4 flex items-center gap-3">
                          <img
                            src={pm.type === PayoutMethodType.UPI ? UPI_LOGO : IMPS_LOGO}
                            alt={pm.type}
                            className="h-8 w-auto object-contain"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="font-bold mb-0.5 truncate flex items-center gap-2">
                              {pm.label}
                              <Badge variant="outline" className="text-[10px]">
                                {pm.type === PayoutMethodType.UPI ? "UPI" : "IMPS"}
                              </Badge>
                            </div>
                            <div className="text-xs text-muted-foreground truncate">
                              {pm.type === PayoutMethodType.UPI ? pm.upiIdMasked : pm.accountNumberMasked}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}
            
            <div className="flex justify-end pt-4">
              <Button size="lg" disabled={!source || (source === OrderSource.INTERNAL_WALLET && !payoutMethodId) || createOrder.isPending} onClick={handleCreateOrder}>
                {createOrder.isPending ? "Creating..." : "Confirm & Create Order"} <CheckCircle2 className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="text-center py-4">
              <ShieldCheck className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
              <h2 className="text-2xl font-bold">Order Created!</h2>
              <p className="text-muted-foreground">Order #{orderNumber}</p>
            </div>

            <div className="space-y-4">
              <Label className="text-base">Select Deposit Network</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {networksLoading ? (
                  <Skeleton className="h-24 w-full" />
                ) : networks?.filter(n => n.isActive).map(net => {
                  const logo = getNetworkLogo(net.chainKey);
                  return (
                    <Card
                      key={net.id}
                      className="cursor-pointer transition-all hover-elevate border-muted hover:border-primary"
                      onClick={() => handleSelectNetwork(net.id)}
                    >
                      <CardContent className="p-4 flex items-center gap-4">
                        {logo ? (
                          <img src={logo} alt={net.chainName} className="w-10 h-10" />
                        ) : net.networkSvgIcon ? (
                          <SafeSvg svg={net.networkSvgIcon} className="w-10 h-10" />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">{net.chainKey}</div>
                        )}
                        <div>
                          <div className="font-bold">{net.chainName}</div>
                          <div className="text-xs text-muted-foreground">{net.chainKey} • Min {net.minDeposit} USDT</div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <Card className="border-muted shadow-sm overflow-hidden">
              <CardHeader className="bg-primary/5 text-center border-b">
                <CardTitle>Deposit USDT</CardTitle>
                <CardDescription>Send exactly <strong className="text-foreground">{sellAmount} USDT</strong> to the address below</CardDescription>
              </CardHeader>
              <CardContent className="p-8 flex flex-col items-center space-y-6">
                <div className="bg-white p-4 rounded-xl shadow-sm border relative">
                  <QRCodeSVG value={depositAddress} size={200} />
                  <img
                    src={USDT_LOGO}
                    alt="USDT"
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 bg-white rounded-full p-1 border"
                  />
                </div>
                
                <div className="w-full space-y-2">
                  <Label>Deposit Address</Label>
                  <div className="flex gap-2">
                    <Input readOnly value={depositAddress} className="font-mono text-sm bg-muted/30" />
                    <Button variant="secondary" onClick={() => copyToClipboard(depositAddress)}>
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-muted">
              <CardContent className="p-6 space-y-4">
                <Label className="text-base">I have sent the payment</Label>
                <div className="space-y-2">
                  <Input 
                    placeholder="Enter Transaction Hash (TxID)" 
                    value={txHash}
                    onChange={e => setTxHash(e.target.value)}
                    className="font-mono"
                  />
                  <p className="text-xs text-muted-foreground">Please double check your transaction hash before submitting.</p>
                </div>
                <Button className="w-full" size="lg" disabled={!txHash || submitTx.isPending} onClick={handleSubmitTx}>
                  {submitTx.isPending ? "Submitting..." : "Submit Transaction"}
                </Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </UserLayout>
  );
}
