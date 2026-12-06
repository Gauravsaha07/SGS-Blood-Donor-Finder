import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Droplets,
  HeartHandshake,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PlusCircle,
  Search,
  Settings,
  UserCheck,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { notificationsApi, chatApi } from "../../api/endpoints";
import { Avatar } from "../ui/Avatar";
import { ThemeToggle } from "../ui/ThemeToggle";
import { Logo } from "./Logo";
import { MEDICAL_DISCLAIMER } from "../../constants/bloodRules";

export const AppLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const isDonor = user?.role === "donor";

  const { data: unreadData } = useQuery({
    queryKey: ["notifications-unread"],
    queryFn: notificationsApi.unreadCount,
    enabled: Boolean(user?.phoneVerified),
    refetchInterval: 30000,
  });

  const { data: chatsData } = useQuery({
    queryKey: ["chats"],
    queryFn: chatApi.conversations,
    enabled: Boolean(user?.phoneVerified),
  });

  const unreadNotifications = unreadData?.count || 0;
  const unreadMessages = (chatsData?.conversations || []).reduce(
    (sum, c) => sum + (c.unreadCount || 0),
    0
  );

  const navItems = isDonor
    ? [
        { to: "/app/overview", label: "Overview", icon: LayoutDashboard },
        { to: "/app/notifications", label: "Nearby Requests", icon: Bell, badge: unreadNotifications },
        { to: "/app/find-donors", label: "Find Donors", icon: Search },
        { to: "/app/requests", label: "My Requests", icon: Droplets },
        { to: "/app/chats", label: "Chats", icon: MessageSquare, badge: unreadMessages },
        { to: "/app/history", label: "Donation History", icon: History },
        { to: "/app/account", label: "Donor Profile", icon: Settings },
      ]
    : [
        { to: "/app/requests", label: "My Requests", icon: Droplets },
        { to: "/app/requests/new", label: "New Request", icon: PlusCircle },
        { to: "/app/find-donors", label: "Find Donors", icon: Search },
        { to: "/app/notifications", label: "Notifications", icon: Bell, badge: unreadNotifications },
        { to: "/app/chats", label: "Chats", icon: MessageSquare, badge: unreadMessages },
        { to: "/app/account", label: "Account", icon: Settings },
      ];

  const mobileNavItems = navItems.slice(0, 5);

  const handleLogout = async () => {
    setMobileDrawerOpen(false);
    await logout();
    navigate("/login");
  };

  const renderSidebarContent = (collapsed = false, onNavigate = () => {}) => (
    <>
      <div className={`h-16 border-b flex items-center shrink-0 ${collapsed ? "justify-center px-2" : "justify-between px-5"}`}>
        <NavLink
          to="/"
          onClick={onNavigate}
          aria-label="BloodConnect Home"
          className="focus-ring rounded-xl"
        >
          <Logo showText={!collapsed} />
        </NavLink>
        {mobileDrawerOpen && (
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="md:hidden focus-ring p-1.5 rounded-lg text-ink-muted hover:text-ink"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className={`flex-1 overflow-y-auto space-y-1.5 ${collapsed ? "p-2.5" : "p-4"}`}>
        <NavLink
          to="/app/requests/new"
          onClick={onNavigate}
          title={isDonor ? "New Blood Request" : "Request Blood"}
          aria-label={isDonor ? "New Blood Request" : "Request Blood"}
          className={`focus-ring mb-4 w-full flex items-center justify-center gap-2 rounded-xl bg-crimson-600 text-white font-bold text-sm shadow-glow hover:bg-crimson-700 active:bg-crimson-800 transition ${
            collapsed ? "p-3" : "py-2.5 px-4"
          }`}
        >
          <PlusCircle className="w-4 h-4 shrink-0" />
          {!collapsed && <span>{isDonor ? "New Blood Request" : "Request Blood"}</span>}
        </NavLink>

        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/app/requests"}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              aria-label={item.label}
              className={({ isActive }) =>
                `focus-ring relative flex items-center rounded-xl text-sm font-semibold transition ${
                  collapsed ? "justify-center p-3" : "justify-between px-3.5 py-2.5"
                } ${
                  isActive
                    ? "bg-crimson-600 text-white shadow-sm"
                    : "text-slate-700 dark:text-slate-300 hover:text-ink hover:bg-surface-muted"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`flex items-center ${collapsed ? "" : "gap-3 min-w-0"}`}>
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {item.badge > 0 && (
                    <span
                      className={`${
                        collapsed ? "absolute top-1 right-1 min-w-[16px] h-[16px] px-1 text-[9px]" : "px-2 py-0.5 text-[11px]"
                      } font-bold rounded-full flex items-center justify-center shrink-0 ${
                        isActive
                          ? "bg-white text-crimson-700"
                          : "bg-crimson-600 text-white"
                      }`}
                    >
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}

        {!isDonor && !collapsed && (
          <NavLink
            to="/app/account?tab=donor"
            onClick={onNavigate}
            className="focus-ring mt-4 flex items-center gap-2.5 px-3.5 py-3 rounded-xl border border-dashed border-crimson-400 dark:border-crimson-700 bg-crimson-50/60 dark:bg-crimson-950/30 text-xs font-bold text-crimson-700 dark:text-crimson-300 hover:bg-crimson-100/70 dark:hover:bg-crimson-950/50 transition"
          >
            <HeartHandshake className="w-4 h-4 shrink-0" />
            <span>Want to save lives? Become a Donor</span>
          </NavLink>
        )}
      </div>

      <div className={`border-t shrink-0 ${collapsed ? "p-2.5" : "p-4"}`}>
        <div
          className={`flex items-center rounded-xl bg-surface-muted/80 ${
            collapsed ? "flex-col gap-2 p-2" : "gap-3 p-2.5"
          }`}
        >
          <Avatar src={user?.avatar?.url} name={user?.name} size="sm" />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-ink truncate" title={user?.name}>
                {user?.name}
              </p>
              <p className="text-xs text-ink-muted capitalize truncate">
                {user?.role === "donor"
                  ? `Donor • ${user?.donorProfile?.bloodGroup || ""}`
                  : "Patient / Requester"}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="focus-ring p-1.5 rounded-lg text-ink-muted hover:text-crimson-600 hover:bg-surface-card transition shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-surface overflow-x-hidden md:grid md:grid-cols-[var(--sidebar-width)_minmax(0,1fr)]">
      {/* Tablet (768px-1279px) Sticky Collapsed Icon Sidebar */}
      <aside
        aria-label="Tablet Sidebar"
        className="hidden md:flex xl:hidden flex-col sticky top-0 h-screen w-[var(--sidebar-width)] border-r bg-surface-card z-30"
      >
        {renderSidebarContent(true)}
      </aside>

      {/* Desktop (>=1280px) Sticky Full Sidebar */}
      <aside
        aria-label="Desktop Sidebar"
        className="hidden xl:flex flex-col sticky top-0 h-screen w-[var(--sidebar-width)] border-r bg-surface-card z-30"
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile (<768px) Slide-over Drawer + Backdrop */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside
            aria-label="Mobile Navigation Drawer"
            className="relative w-72 max-w-[85vw] h-full bg-surface-card border-r flex flex-col z-10 shadow-2xl"
          >
            {renderSidebarContent(false, () => setMobileDrawerOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Column (strictly starts after --sidebar-width) */}
      <div className="min-w-0 flex flex-col min-h-screen pb-20 md:pb-0">
        {/* Top Header */}
        <header className="h-16 sticky top-0 z-20 bg-surface-card/90 backdrop-blur-md border-b px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden focus-ring p-2 rounded-xl border bg-surface-card text-ink hover:bg-surface-muted transition shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="md:hidden shrink-0">
              <NavLink to="/" className="focus-ring rounded-xl">
                <Logo size="sm" />
              </NavLink>
            </div>

            <div className="hidden md:flex items-center gap-2 text-xs font-medium text-ink-muted min-w-0">
              <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">Verified Account • {user?.city}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <ThemeToggle />

            <NavLink
              to="/app/notifications"
              aria-label="Notifications"
              className="focus-ring relative p-2 rounded-xl border bg-surface-card text-ink-muted hover:text-ink transition shrink-0"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-crimson-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </NavLink>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="focus-ring flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border bg-surface-card hover:bg-surface-muted transition max-w-[180px] sm:max-w-[230px]"
              >
                <Avatar src={user?.avatar?.url} name={user?.name} size="xs" />
                <span className="hidden sm:inline text-xs font-semibold text-ink truncate" title={user?.name}>
                  {user?.name}
                </span>
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-56 card-surface p-2 z-40 space-y-1">
                    <div className="px-3 py-2 border-b mb-1">
                      <p className="text-xs font-bold text-ink truncate" title={user?.name}>
                        {user?.name}
                      </p>
                      <p className="text-[11px] text-ink-muted truncate">{user?.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate("/app/account");
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-ink hover:bg-surface-muted flex items-center gap-2"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Account Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        handleLogout();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>

        <footer className="px-6 py-4 border-t text-center text-[11px] text-ink-muted">
          {MEDICAL_DISCLAIMER}
        </footer>
      </div>

      {/* Mobile (<768px) Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface-card/95 backdrop-blur-md border-t flex items-center justify-around px-1 py-1.5"
      >
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/app/requests"}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold transition ${
                  isActive ? "text-crimson-600" : "text-ink-muted"
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[64px]">{item.label.split(" ")[0]}</span>
              {item.badge > 0 && (
                <span className="absolute top-0 right-1.5 w-4 h-4 rounded-full bg-crimson-600 text-white text-[9px] font-bold flex items-center justify-center">
                  {item.badge > 9 ? "9+" : item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
