import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Link href="/" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to home
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">Terms of Service</h1>
        <p className="text-sm text-muted-foreground">Last updated: April 2026</p>
        <div className="prose prose-sm max-w-none space-y-4 text-muted-foreground">
          <p>
            By using USDTMarket you agree to these terms. USDTMarket is a peer-to-peer service that
            facilitates the sale of USDT for INR through verified payment partners.
          </p>
          <h2 className="text-lg font-semibold text-foreground">1. Eligibility</h2>
          <p>You must be at least 18 years old and a resident of a jurisdiction where USDT trading is permitted.</p>
          <h2 className="text-lg font-semibold text-foreground">2. KYC and verification</h2>
          <p>You agree to provide accurate identity information and complete KYC where required by law or our partners.</p>
          <h2 className="text-lg font-semibold text-foreground">3. Order finality</h2>
          <p>
            On-chain transfers are irreversible. Once a deposit is confirmed and a payout is dispatched, orders
            cannot be reversed.
          </p>
          <h2 className="text-lg font-semibold text-foreground">4. Fees</h2>
          <p>Fees are shown clearly during the sell flow before you confirm an order.</p>
          <h2 className="text-lg font-semibold text-foreground">5. Suspension</h2>
          <p>We may suspend accounts for suspected fraud, AML violations, or breach of these terms.</p>
        </div>
      </div>
    </div>
  );
}
