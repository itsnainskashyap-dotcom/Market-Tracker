import { Link } from "wouter";
import { ArrowLeft, Mail, MessageCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Link href="/" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to home
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">Contact us</h1>
        <p className="text-muted-foreground">We typically respond within 24 hours.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardContent className="p-6 space-y-2">
              <Mail className="w-6 h-6 text-primary" />
              <div className="font-semibold">Email support</div>
              <a href="mailto:support@usdtmarket.example" className="text-sm text-primary hover:underline">
                support@usdtmarket.example
              </a>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6 space-y-2">
              <MessageCircle className="w-6 h-6 text-primary" />
              <div className="font-semibold">Live chat</div>
              <p className="text-sm text-muted-foreground">Available Mon-Fri, 9am-6pm IST</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
