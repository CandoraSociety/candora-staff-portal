import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { LayoutDashboard, Calendar, FolderOpen, Users, BookOpen, Target, MessageSquare, ChevronLeft, ChevronRight, Menu, LogOut, Home, ShieldOff, Gavel, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import LogoutConfirmationDialog from "@/components/auth/LogoutConfirmationDialog";
import { base44 } from "@/api/base44Client";
import { useOrgSettings } from "@/lib/useOrgSettings";
import { useAuth } from "@/lib/AuthContext";
import { clearBoardPortalTab, isBoardPortalTab } from "@/lib/boardPortal";

const navItems = [
  { path: "/board", label: "Dashboard", icon: LayoutDashboard },
  { path: "/board/meetings", label: "Meetings", icon: Calendar },
  { path: "/board/documents", label: "Documents", icon: FolderOpen },
  { path: "/board/members", label: "Board Members", icon: Users },
  { path: "/board/onboarding", label: "Onboarding", icon: BookOpen },
  { path: "/board/strategic-plan", label: "Strategic Plan", icon: Target },
  { path: "/board/motions", label: "Motions", icon: Gavel },
  { path: "/board/in-camera-notes", label: "In-Camera Notes", icon: ShieldAlert },
  { path: "/board/assistant", label: "Board Assistant", icon: MessageSquare },
];

export default function BoardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  const [accessState, setAccessState] = useState({ checked: false, denied: false });
  const location = useLocation();
  const navigate = useNavigate();
  const { logoUrl } = useOrgSettings();
  const { user } = useAuth();

  useEffect(() => {
    async function checkAccess() {
      if (!user) return;
      // Admins always have access
      if (['admin', 'super_admin', 'executive_director'].includes(user.role)) {
        setAccessState({ checked: true, denied: false });
        return;
      }
      // Delegated board administrators can manage the board portal without
      // being an active board member themselves.
      try {
        const caps = await base44.functions.invoke('boardPortalAccess', { action: 'getCapabilities' });
        if (caps.data?.can_manage_roster) {
          setAccessState({ checked: true, denied: false });
          return;
        }
      } catch {
        // Fall through to the board member check below.
      }
      // Check if user is an active board member
      try {
        const members = await base44.entities.BoardMember.list();
        const isBoardMember = members.some(m =>
          m.email?.toLowerCase() === user.email?.toLowerCase() && m.status !== 'inactive'
        );
        setAccessState({ checked: true, denied: !isBoardMember });
        if (!isBoardMember && !isBoardPortalTab()) setTimeout(() => navigate('/', { replace: true }), 3000);
      } catch {
        setAccessState({ checked: true, denied: true });
        if (!isBoardPortalTab()) setTimeout(() => navigate('/', { replace: true }), 3000);
      }
    }
    checkAccess();
  }, [user, navigate]);

  if (accessState.denied) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center space-y-4 p-8">
          <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto">
            <ShieldOff className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="text-xl font-bold text-gray-800">Access Restricted</h2>
          <p className="text-gray-500 max-w-xs mx-auto">
            The Board Portal is restricted to active board members and administrators.
          </p>
          {isBoardPortalTab() ? (
            <button
              onClick={() => { clearBoardPortalTab(); base44.auth.logout('/login'); }}
              className="text-sm text-blue-600 hover:underline"
            >
              Sign out
            </button>
          ) : (
            <>
              <p className="text-sm text-gray-400">Redirecting to dashboard…</p>
              <button onClick={() => navigate('/')} className="text-sm text-blue-600 hover:underline">Go now</button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (!accessState.checked) return null;

  const handleLogout = () => {
    clearBoardPortalTab();
    base44.auth.logout("/login");
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-sidebar">
      {/* Logo / Branding */}
      <div className={cn("flex items-center gap-3 px-3 py-4 border-b border-sidebar-border", collapsed ? "justify-center" : "")}>
        <Link to={isBoardPortalTab() ? "/board" : "/"} className="flex items-center gap-2 flex-shrink-0">
          <img src={logoUrl} alt="Candora" className="w-8 h-8 rounded-full flex-shrink-0 object-cover" />
        </Link>
        {!collapsed && (
          <div className="min-w-0">
            <p className="font-display font-bold text-sm leading-none text-sidebar-primary">CANDORA</p>
            <p className="text-xs mt-0.5 truncate text-sidebar-foreground/60">Board Governance</p>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cn("ml-auto p-1 rounded transition-colors hover:bg-white/10 hidden lg:flex", collapsed && "ml-0")}
          style={{ color: "hsl(var(--sidebar-foreground)/0.5)" }}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Back to Dashboard — not shown to a member who came in through their portal link */}
      {!isBoardPortalTab() && (
        <Link
          to="/"
          className={cn("flex items-center gap-2 px-3 py-2.5 text-sm transition-colors hover:bg-white/10 border-b border-sidebar-border", collapsed ? "justify-center" : "")}
          style={{ color: "hsl(var(--sidebar-foreground)/0.7)" }}
        >
          <Home className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span className="text-xs">Back to Dashboard</span>}
        </Link>
      )}

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
        {navItems.map(({ path, label, icon: Icon }) => {
          const active = location.pathname === path || (path !== "/board" && location.pathname.startsWith(path));
          return (
            <Link
              key={path}
              to={path}
              onClick={() => setMobileOpen(false)}
              className={cn("flex items-center gap-3 px-2 py-2 rounded-md text-sm transition-colors", collapsed && "justify-center")}
              style={active
                ? { backgroundColor: "hsl(var(--sidebar-primary))", color: "hsl(var(--sidebar-primary-foreground))" }
                : { color: "hsl(var(--sidebar-foreground)/0.75)" }
              }
              onMouseEnter={e => { if (!active) { e.currentTarget.style.backgroundColor = "hsl(var(--sidebar-accent))"; e.currentTarget.style.color = "hsl(var(--sidebar-accent-foreground))"; } }}
              onMouseLeave={e => { if (!active) { e.currentTarget.style.backgroundColor = ""; e.currentTarget.style.color = "hsl(var(--sidebar-foreground)/0.75)"; } }}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-2 border-t border-sidebar-border">
        <button
          onClick={() => setShowLogout(true)}
          className={cn("flex items-center gap-2 w-full px-2 py-2 rounded-md text-sm transition-colors hover:bg-white/10", collapsed && "justify-center")}
          style={{ color: "hsl(var(--sidebar-foreground)/0.6)" }}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile overlay */}
      {mobileOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setMobileOpen(false)} />}
      <aside className={cn("fixed inset-y-0 left-0 z-50 w-64 transition-transform duration-200 lg:hidden", mobileOpen ? "translate-x-0" : "-translate-x-full")}>
        <SidebarContent />
      </aside>

      {/* Desktop sidebar */}
      <aside className={cn("hidden lg:flex flex-col transition-all duration-200 shrink-0", collapsed ? "w-16" : "w-60")}>
        <SidebarContent />
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => setMobileOpen(true)} className="text-foreground"><Menu size={20} /></button>
          <h1 className="font-display font-bold text-foreground">Candora Board</h1>
        </header>
        <main className="flex-1 overflow-y-auto"><Outlet /></main>
      </div>

      <LogoutConfirmationDialog open={showLogout} onOpenChange={setShowLogout} onConfirm={handleLogout} />
    </div>
  );
}