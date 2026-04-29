import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Link href="/" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to home
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">Last updated: April 2026</p>
        <div className="prose prose-sm max-w-none space-y-4 text-muted-foreground">
          <p>
            We collect the minimum information needed to operate USDTMarket: your email, name, payment payout
            details, KYC documents (when required), and on-chain transaction data linked to your orders.
          </p>
          <h2 className="text-lg font-semibold text-foreground">How we use your data</h2>
          <p>To process orders, prevent fraud, comply with AML/KYC obligations, and improve the service.</p>
          <h2 className="text-lg font-semibold text-foreground">Sharing</h2>
          <p>
            We share data only with regulated payment partners and law-enforcement when legally required. We never
            sell your data.
          </p>
          <h2 className="text-lg font-semibold text-foreground">Retention</h2>
          <p>Order, KYC, and transaction records are retained as long as required by law.</p>
          <h2 className="text-lg font-semibold text-foreground">Your rights</h2>
          <p>You can request access, correction, or deletion of your data by contacting our support team.</p>
        </div>
      </div>
    </div>
  );
}
