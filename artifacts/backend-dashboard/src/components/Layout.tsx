import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Store,
  Star,
  Users,
  UserCog,
  Truck,
  Tags,
  Wallet,
  Bell,
  BarChart3,
  Shield,
  Settings,
  LogOut,
  Menu,
  ChevronDown,
  MapPin,
  Activity,
  Terminal,
} from "lucide-react";
import { useBackendMe } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useState, useEffect } from "react";

type NavGroup = {
  label: string;
  items: NavItem[];
};

type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  roles?: string[];
  hidden?: boolean;
};

const navGroups: NavGroup[] = [
  {
    label: "Telemetry",
    items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Operations",
    items: [
      { href: "/tracking", label: "Live Tracking", icon: Activity, roles: ["super_admin", "admin", "manager"] },
      { href: "/orders", label: "Orders", icon: ShoppingCart },
      { href: "/products", label: "Products", icon: Package },
      { href: "/categories", label: "Categories", icon: Tags },
      { href: "/shops", label: "Shops", icon: Store },
      { href: "/reviews", label: "Reviews", icon: Star },
    ],
  },
  {
    label: "Fleet & Users",
    items: [
      { href: "/customers", label: "Customers", icon: Users, roles: ["super_admin", "admin", "manager"] },
      { href: "/staff", label: "Staff", icon: UserCog },
      { href: "/deliverymen", label: "Delivery", icon: Truck, roles: ["super_admin", "admin", "manager"] },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/roles", label: "Roles", icon: Shield, roles: ["super_admin"] },
      { href: "/settings", label: "Settings", icon: Terminal, roles: ["super_admin", "admin"] },
    ],
  },
];

function NavList({
  groups,
  location,
  showLabels = true,
  onNavigate,
}: {
  groups: NavGroup[];
  location: string;
  showLabels?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-6">
      {groups.map((group, idx) => (
        <div key={idx} className="px-3">
          {showLabels && (
            <h3 className="mb-2 px-4 text-[10px] font-mono font-bold text-primary/70 uppercase tracking-widest">
              {group.label}
            </h3>
          )}
          <div className="space-y-1">
            {group.items.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href} className="block" onClick={onNavigate}>
                  <div
                    className={`flex items-center px-4 py-2 text-sm rounded-md transition-all font-mono uppercase tracking-wider border border-transparent ${
                      isActive
                        ? "bg-primary/10 text-primary border-primary/20 shadow-[inset_0_0_10px_rgba(var(--primary),0.1)]"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground hover:border-border"
                    } ${!showLabels && "justify-center"}`}
                  >
                    <item.icon className={`h-4 w-4 ${showLabels ? "mr-3" : ""} ${isActive ? "text-primary" : ""}`} />
                    {showLabels && <span>{item.label}</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { data: me } = useBackendMe();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!me) return null;

  const handleLogout = () => {
    localStorage.removeItem("jatek_backend_token");
    setLocation("/login");
  };

  const filteredGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.hidden && (!item.roles || item.roles.includes(me.user.role))
      ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground dark selection:bg-primary/30">
      {/* Desktop Sidebar */}
      <aside
        className={`${
          sidebarOpen ? "w-64" : "w-20"
        } transition-all duration-300 border-r border-border/50 bg-sidebar flex-col hidden md:flex relative z-20`}
      >
        <div className="absolute top-0 right-0 w-[1px] h-full bg-gradient-to-b from-transparent via-primary/20 to-transparent"></div>
        <div className="h-16 flex items-center justify-between px-4 border-b border-border/50 bg-sidebar">
          {sidebarOpen && (
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_8px_rgba(var(--primary))]"></div>
              <span className="font-mono font-black text-lg text-primary tracking-tighter uppercase">JATEK_OPS</span>
            </div>
          )}
          {!sidebarOpen && <span className="font-mono font-black text-lg text-primary tracking-tighter mx-auto">J_</span>}
          <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(!sidebarOpen)} className="text-muted-foreground hover:text-primary hover:bg-primary/10">
            <Menu className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto py-4 custom-scrollbar">
          <NavList groups={filteredGroups} location={location} showLabels={sidebarOpen} />
        </div>
        {sidebarOpen && (
          <div className="p-4 border-t border-border/50 bg-card/30">
            <div className="text-[10px] font-mono text-muted-foreground uppercase flex justify-between">
              <span>Sys_Time:</span>
              <span className="text-primary">{time.toLocaleTimeString()}</span>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 p-0 bg-sidebar border-r border-primary/20 flex flex-col dark">
          <SheetHeader className="h-16 shrink-0 flex flex-row items-center justify-start px-6 border-b border-border/50 space-y-0 bg-sidebar">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_8px_rgba(var(--primary))]"></div>
              <SheetTitle className="font-mono font-black text-lg text-primary tracking-tighter uppercase text-left">
                JATEK_OPS
              </SheetTitle>
            </div>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto min-h-0 py-4 custom-scrollbar">
            <NavList
              groups={filteredGroups}
              location={location}
              showLabels
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* Background glow effects */}
        <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-primary/5 blur-[120px] pointer-events-none z-0"></div>
        <div className="absolute bottom-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-primary/5 blur-[120px] pointer-events-none z-0"></div>

        {/* Topbar */}
        <header className="h-16 flex items-center justify-between px-4 md:px-6 border-b border-border/50 bg-card/40 backdrop-blur-md gap-2 relative z-10">
          <div className="flex items-center md:hidden gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(true)}
              className="text-muted-foreground hover:text-primary hover:bg-primary/10"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_8px_rgba(var(--primary))]"></div>
              <span className="font-mono font-black text-lg text-primary tracking-tighter uppercase">JATEK_OPS</span>
            </div>
          </div>
          
          <div className="flex-1 hidden md:flex items-center">
            <div className="px-3 py-1 bg-muted/30 border border-border/50 rounded font-mono text-[10px] text-muted-foreground uppercase flex items-center gap-2">
              <Activity className="h-3 w-3 text-primary" />
              Environment: <span className="text-foreground font-bold">Production</span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-full flex items-center justify-start space-x-3 px-3 hover:bg-primary/10 rounded border border-transparent hover:border-primary/20 transition-all group">
                  <Avatar className="h-7 w-7 border border-primary/30 group-hover:border-primary transition-colors rounded-sm">
                    <AvatarFallback className="bg-primary/10 text-primary font-mono font-bold text-xs rounded-sm uppercase">
                      {me.user.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden sm:flex flex-col items-start font-mono">
                    <span className="text-xs font-bold leading-none uppercase">{me.user.name}</span>
                    <span className="text-[9px] text-primary/70 leading-none mt-1 uppercase tracking-widest">{me.user.role.replace("_", " ")}</span>
                  </div>
                  <ChevronDown className="h-3 w-3 text-muted-foreground ml-2 group-hover:text-primary transition-colors" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 font-mono text-xs uppercase dark bg-card/95 backdrop-blur-lg border-border/50">
                <DropdownMenuLabel className="text-muted-foreground">Operator Session</DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-border/50" />
                <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:bg-destructive/10 focus:text-destructive cursor-pointer hover:bg-destructive/10">
                  <LogOut className="mr-2 h-3 w-3" />
                  <span>Terminate Session</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-auto p-4 md:p-6 relative z-10 custom-scrollbar">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </div>
      </main>
      
      {/* Global Scrollbar Styles */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: hsl(var(--muted));
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: hsl(var(--primary) / 0.5);
        }
      `}</style>
    </div>
  );
}
