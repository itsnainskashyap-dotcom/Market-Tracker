import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Home, Wallet, ListOrdered, User, ArrowRightLeft } from "lucide-react";
import { useGetCurrentUser } from "@workspace/api-client-react";
import { NotificationBell } from "@/components/notification-bell";
import { USDT_LOGO } from "@/lib/icons";

interface UserLayoutProps {
  children: ReactNode;
}

export function UserLayout({ children }: UserLayoutProps) {
  const [location] = useLocation();
  const { data: userResp } = useGetCurrentUser();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background md:flex-row">
      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-50 flex items-center justify-between px-4 h-14 bg-card/90 backdrop-blur-md border-b">
        <Link href="/dashboard" className="flex items-center gap-2">
          <img src={USDT_LOGO} alt="USDT" className="w-7 h-7" />
          <span className="font-bold text-foreground text-lg tracking-tight">USDT<span className="text-primary">Market</span></span>
        </Link>
        <NotificationBell iconClassName="w-6 h-6 text-muted-foreground" />
      </header>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r bg-card min-h-[100dvh] sticky top-0">
        <div className="p-6">
          <Link href="/dashboard" className="flex items-center gap-2">
            <img src={USDT_LOGO} alt="USDT" className="w-8 h-8" />
            <span className="font-bold text-foreground text-2xl tracking-tight">USDT<span className="text-primary">Market</span></span>
          </Link>
        </div>
        
        <nav className="flex-1 px-4 space-y-2 mt-4">
          <NavLink href="/dashboard" icon={<Home />} label="Dashboard" active={location === "/dashboard"} />
          <NavLink href="/sell" icon={<ArrowRightLeft />} label="Sell USDT" active={location.startsWith("/sell")} />
          <NavLink href="/wallet" icon={<Wallet />} label="Wallet" active={location.startsWith("/wallet")} />
          <NavLink href="/orders" icon={<ListOrdered />} label="Orders" active={location === "/orders"} />
          <NavLink href="/profile" icon={<User />} label="Profile" active={location.startsWith("/profile") || location.startsWith("/referrals")} />
        </nav>

        {userResp?.user?.isAdmin && (
          <div className="p-4 border-t">
            <Link href="/admin" className="flex items-center gap-3 px-4 py-3 rounded-xl bg-primary/10 text-primary font-semibold hover:bg-primary/20 transition-colors">
              Admin Panel
            </Link>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-0 relative max-w-full overflow-x-hidden">
        {/* Desktop Header */}
        <header className="hidden md:flex items-center justify-end px-8 h-16 border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
          <NotificationBell />
        </header>

        <div className="p-4 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out fill-mode-both">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-card/95 backdrop-blur-md border-t flex items-center justify-around px-1 z-50 safe-area-bottom shadow-[0_-2px_10px_-2px_rgba(0,0,0,0.05)]">
        <MobileNavLink href="/dashboard" icon={<Home />} label="Home" active={location === "/dashboard"} />
        <MobileNavLink href="/sell" icon={<ArrowRightLeft />} label="Sell" active={location.startsWith("/sell")} />
        <MobileNavLink href="/wallet" icon={<Wallet />} label="Wallet" active={location.startsWith("/wallet")} />
        <MobileNavLink href="/orders" icon={<ListOrdered />} label="Orders" active={location === "/orders"} />
        <MobileNavLink href="/profile" icon={<User />} label="Profile" active={location.startsWith("/profile")} />
      </nav>
    </div>
  );
}

function NavLink({ href, icon, label, active }: { href: string; icon: ReactNode; label: string; active: boolean }) {
  return (
    <Link href={href} className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all duration-200 ${
      active 
        ? "bg-primary text-primary-foreground shadow-md shadow-primary/20" 
        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
    }`}>
      {icon}
      {label}
    </Link>
  );
}

function MobileNavLink({ href, icon, label, active }: { href: string; icon: ReactNode; label: string; active: boolean }) {
  return (
    <Link href={href} className={`flex flex-col items-center justify-center w-16 h-full gap-1 ${
      active ? "text-primary" : "text-muted-foreground hover:text-foreground"
    }`}>
      <div className={`transition-transform duration-200 ${active ? "scale-110" : "scale-100"}`}>
        {icon}
      </div>
      <span className="text-[10px] font-medium">{label}</span>
    </Link>
  );
}
