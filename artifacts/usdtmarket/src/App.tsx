import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import NotFound from "@/pages/not-found";

// Public pages
import Home from "@/pages/index";
import Login from "@/pages/login";
import Register from "@/pages/register";
import DownloadPage from "@/pages/download";

// User pages
import Dashboard from "@/pages/dashboard";
import Sell from "@/pages/sell/index";
import OrderDetail from "@/pages/orders/[id]";
import OrdersList from "@/pages/orders/index";
import WalletDashboard from "@/pages/wallet/index";
import WalletDeposit from "@/pages/wallet/deposit";
import Profile from "@/pages/profile/index";
import Referrals from "@/pages/referrals/index";
import TermsPage from "@/pages/legal/terms";
import PrivacyPage from "@/pages/legal/privacy";
import ContactPage from "@/pages/legal/contact";

// Admin pages
import AdminOverview from "@/pages/admin/index";
import AdminOrdersList from "@/pages/admin/orders/index";
import AdminOrderDetail from "@/pages/admin/orders/[id]";
import AdminUsersList from "@/pages/admin/users/index";
import AdminUserDetail from "@/pages/admin/users/[id]";
import AdminFundsList from "@/pages/admin/funds/index";
import AdminNetworksList from "@/pages/admin/networks/index";
import AdminWalletsList from "@/pages/admin/wallets/index";
import AdminReferralsTree from "@/pages/admin/referrals/index";
import AdminSettings from "@/pages/admin/settings/index";
import AdminAuditLogs from "@/pages/admin/audit-logs/index";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/download" component={DownloadPage} />
      <Route path="/terms" component={TermsPage} />
      <Route path="/privacy" component={PrivacyPage} />
      <Route path="/contact" component={ContactPage} />

      {/* User Routes */}
      <Route path="/dashboard"><ProtectedRoute><Dashboard /></ProtectedRoute></Route>
      <Route path="/sell"><ProtectedRoute><Sell /></ProtectedRoute></Route>
      <Route path="/sell/:id"><ProtectedRoute><OrderDetail isSellFlow /></ProtectedRoute></Route>
      <Route path="/orders"><ProtectedRoute><OrdersList /></ProtectedRoute></Route>
      <Route path="/orders/:id"><ProtectedRoute><OrderDetail /></ProtectedRoute></Route>
      <Route path="/wallet"><ProtectedRoute><WalletDashboard /></ProtectedRoute></Route>
      <Route path="/wallet/deposit"><ProtectedRoute><WalletDeposit /></ProtectedRoute></Route>
      <Route path="/profile"><ProtectedRoute><Profile /></ProtectedRoute></Route>
      <Route path="/referrals"><ProtectedRoute><Referrals /></ProtectedRoute></Route>

      {/* Admin Routes */}
      <Route path="/admin"><ProtectedRoute adminOnly><AdminOverview /></ProtectedRoute></Route>
      <Route path="/admin/orders"><ProtectedRoute adminOnly><AdminOrdersList /></ProtectedRoute></Route>
      <Route path="/admin/orders/:id"><ProtectedRoute adminOnly><AdminOrderDetail /></ProtectedRoute></Route>
      <Route path="/admin/users"><ProtectedRoute adminOnly><AdminUsersList /></ProtectedRoute></Route>
      <Route path="/admin/users/:id"><ProtectedRoute adminOnly><AdminUserDetail /></ProtectedRoute></Route>
      <Route path="/admin/funds"><ProtectedRoute adminOnly><AdminFundsList /></ProtectedRoute></Route>
      <Route path="/admin/networks"><ProtectedRoute adminOnly><AdminNetworksList /></ProtectedRoute></Route>
      <Route path="/admin/wallets"><ProtectedRoute adminOnly><AdminWalletsList /></ProtectedRoute></Route>
      <Route path="/admin/referrals"><ProtectedRoute adminOnly><AdminReferralsTree /></ProtectedRoute></Route>
      <Route path="/admin/settings"><ProtectedRoute adminOnly><AdminSettings /></ProtectedRoute></Route>
      <Route path="/admin/audit-logs"><ProtectedRoute adminOnly><AdminAuditLogs /></ProtectedRoute></Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
