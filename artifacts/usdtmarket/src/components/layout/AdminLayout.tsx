import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, ListOrdered, Users, Network, Settings, ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";

interface AdminLayoutProps {
  children: ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const [location] = useLocation();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r bg-card min-h-[100dvh] sticky top-0">
        <div className="p-6 border-b flex flex-col gap-4">
          <Link href="/dashboard" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit">
            <ArrowLeft className="w-4 h-4" /> Back to App
          </Link>
          <div className="flex items-center gap-2">
            <span className="bg-destructive/10 text-destructive px-2 py-0.5 rounded-md text-xs uppercase tracking-wider font-bold">Admin</span>
            <Brand logoSize={28} textClassName="text-base" />
          </div>
        </div>
        
        <nav className="flex-1 px-4 space-y-1 mt-4 overflow-y-auto">
          <NavLink href="/admin" icon={<LayoutDashboard />} label="Overview" active={location === "/admin"} />
          <NavLink href="/admin/orders" icon={<ListOrdered />} label="Orders" active={location.startsWith("/admin/orders")} />
          <NavLink href="/admin/users" icon={<Users />} label="Users & Wallets" active={location.startsWith("/admin/users") || location === "/admin/wallets"} />
          <NavLink href="/admin/funds" icon={<Network />} label="Funds & Networks" active={location.startsWith("/admin/funds") || location.startsWith("/admin/networks")} />
          <NavLink href="/admin/settings" icon={<Settings />} label="Settings" active={location.startsWith("/admin/settings")} />
        </nav>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-50 flex items-center justify-between px-4 h-16 bg-card border-b">
        <Link href="/dashboard" className="text-muted-foreground">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <span className="font-bold text-foreground">Admin Panel</span>
        <div className="w-5" /> {/* Spacer */}
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-0 relative max-w-full overflow-x-hidden">
        <div className="p-4 md:p-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-card border-t flex items-center justify-around px-2 z-50 safe-area-bottom">
        <MobileNavLink href="/admin" icon={<LayoutDashboard />} label="Overview" active={location === "/admin"} />
        <MobileNavLink href="/admin/orders" icon={<ListOrdered />} label="Orders" active={location.startsWith("/admin/orders")} />
        <MobileNavLink href="/admin/users" icon={<Users />} label="Users" active={location.startsWith("/admin/users")} />
        <MobileNavLink href="/admin/funds" icon={<Network />} label="System" active={location.startsWith("/admin/funds") || location.startsWith("/admin/networks")} />
      </nav>
    </div>
  );
}

function NavLink({ href, icon, label, active }: { href: string; icon: ReactNode; label: string; active: boolean }) {
  return (
    <Link href={href} className={`flex items-center gap-3 px-4 py-2.5 rounded-lg font-medium transition-colors ${
      active 
        ? "bg-secondary text-foreground" 
        : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
    }`}>
      {icon}
      {label}
    </Link>
  );
}

function MobileNavLink({ href, icon, label, active }: { href: string; icon: ReactNode; label: string; active: boolean }) {
  return (
    <Link href={href} className={`flex flex-col items-center justify-center w-16 h-full gap-1 ${
      active ? "text-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
    }`}>
      <div className={`transition-transform duration-200 ${active ? "scale-110" : "scale-100"}`}>
        {icon}
      </div>
      <span className="text-[10px]">{label}</span>
    </Link>
  );
}
