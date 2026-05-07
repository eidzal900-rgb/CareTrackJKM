import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { clearAuth, getAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  ClipboardList,
  LogOut,
  Menu,
  X,
  Heart,
  UserCircle,
  MessageSquareWarning,
  KeyRound,
  FileBarChart,
  Building2,
  Cpu,
  Clock,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

const adminNav: NavItem[] = [
  { href: "/", label: "Dashboard", icon: <LayoutDashboard size={18} /> },
  { href: "/admin/workers", label: "Pekerja", icon: <UserCheck size={18} /> },
  { href: "/admin/clients", label: "Klien", icon: <Users size={18} /> },
  { href: "/admin/logs", label: "Log Penjagaan", icon: <ClipboardList size={18} /> },
  { href: "/admin/reports", label: "Laporan & Aduan", icon: <MessageSquareWarning size={18} /> },
  { href: "/admin/laporan-himpunan", label: "Laporan Himpunan", icon: <FileBarChart size={18} /> },
  { href: "/admin/institusi", label: "Institusi", icon: <Building2 size={18} /> },
  { href: "/admin/pengurusan-masa", label: "Pengurusan Masa", icon: <Clock size={18} /> },
  { href: "/admin/peranti", label: "Peranti Penggera", icon: <Cpu size={18} /> },
  { href: "/profil", label: "Profil", icon: <UserCircle size={18} /> },
  { href: "/tukar-katalaluan", label: "Tukar Kata Laluan", icon: <KeyRound size={18} /> },
];

const workerNav: NavItem[] = [
  { href: "/worker", label: "Dashboard", icon: <LayoutDashboard size={18} /> },
  { href: "/profil", label: "Profil", icon: <UserCircle size={18} /> },
  { href: "/tukar-katalaluan", label: "Tukar Kata Laluan", icon: <KeyRound size={18} /> },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const auth = getAuth();
  const [, navigate] = useLocation();
  const [location] = useLocation();
  const { toast } = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!auth) {
    navigate("/login");
    return null;
  }

  const nav = auth.role === "admin" ? adminNav : workerNav;

  const handleLogout = () => {
    clearAuth();
    navigate("/login");
    toast({ title: "Berjaya log keluar" });
  };

  const Sidebar = () => (
    <aside className="flex flex-col h-full bg-sidebar border-r border-sidebar-border w-64 min-w-[256px]">
      <div className="flex items-center gap-2 px-5 py-5 border-b border-sidebar-border">
        <img
          src={`${import.meta.env.BASE_URL}logo.png`}
          alt="CareTrack JKM"
          className="w-8 h-8 rounded-lg object-cover"
        />
        <div>
          <p className="font-semibold text-sidebar-foreground text-sm leading-tight">CareTrack JKM</p>
          <p className="text-xs text-muted-foreground capitalize">{auth.role === "admin" ? "Pentadbir" : `Pekerja${auth.workerName ? ` — ${auth.workerName}` : ""}`}</p>
        </div>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {nav.map((item) => {
          const active = location === item.href || (item.href !== "/" && item.href !== "/worker" && location.startsWith(item.href));
          return (
            <Link key={item.href} href={item.href}>
              <a
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
                onClick={() => setSidebarOpen(false)}
              >
                {item.icon}
                {item.label}
              </a>
            </Link>
          );
        })}
      </nav>
      <div className="px-3 py-4 border-t border-sidebar-border">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-sidebar-foreground hover:bg-destructive/10 hover:text-destructive w-full transition-colors"
        >
          <LogOut size={18} />
          Log Keluar
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex">
        <Sidebar />
      </div>
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <div className="relative flex">
            <Sidebar />
          </div>
        </div>
      )}
      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-border bg-card text-[#1d2530] border-t-[#54b620] border-r-[#54b620] border-b-[#54b620] border-l-[#54b620]">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-md hover:bg-muted"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="flex items-center gap-2">
            <img
              src={`${import.meta.env.BASE_URL}logo.png`}
              alt="CareTrack JKM"
              className="w-6 h-6 rounded-md object-cover"
            />
            <span className="font-semibold text-sm">CareTrack JKM</span>
          </div>
          <div className="w-8" />
        </header>
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
