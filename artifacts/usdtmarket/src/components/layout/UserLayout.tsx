import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Home, Wallet, ListOrdered, User, Bell, ArrowRightLeft } from "lucide-react";
import { useGetCurrentUser, useListNotifications } from "@workspace/api-client-react";

interface UserLayoutProps {
  children: ReactNode;
}

export function UserLayout({ children }: UserLayoutProps) {
  const [location] = useLocation();
  const { data: userResp } = useGetCurrentUser();
  const { data: notifications } = useListNotifications();
  
  const unreadCount = notifications?.filter(n => !n.isRead).length || 0;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background md:flex-row">
      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-50 flex items-center justify-between px-4 h-16 bg-card border-b">
        <Link href="/dashboard" className="font-bold text-primary text-xl tracking-tight">USDTMarket</Link>
        <div className="relative">
          <Bell className="w-6 h-6 text-muted-foreground" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </div>
      </header>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r bg-card min-h-[100dvh] sticky top-0">
        <div className="p-6">
          <Link href="/dashboard" className="font-bold text-primary text-2xl tracking-tight">USDTMarket</Link>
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
          <div className="relative cursor-pointer hover-elevate p-2 rounded-full">
            <Bell className="w-5 h-5 text-muted-foreground" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </div>
        </header>

        <div className="p-4 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out fill-mode-both">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-card border-t flex items-center justify-around px-2 z-50 safe-area-bottom">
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
