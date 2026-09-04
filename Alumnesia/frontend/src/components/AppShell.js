import { Link, useLocation, useNavigate } from "react-router-dom";
import { Home, Users, MessageCircle, Video, User as UserIcon, LogOut, GraduationCap, Users2, Calendar, Briefcase } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import NotificationsBell from "@/components/NotificationsBell";

const links = [
  { to: "/feed", label: "Beranda", icon: Home, tid: "nav-feed" },
  { to: "/discover", label: "Alumni", icon: Users, tid: "nav-discover" },
  { to: "/chat", label: "Chat", icon: MessageCircle, tid: "nav-chat" },
  { to: "/groups", label: "Grup", icon: Users2, tid: "nav-groups" },
  { to: "/meetings", label: "Meeting", icon: Video, tid: "nav-meetings" },
  { to: "/events", label: "Reuni", icon: Calendar, tid: "nav-events" },
  { to: "/jobs", label: "Karir", icon: Briefcase, tid: "nav-jobs" },
  { to: "/profile", label: "Profil", icon: UserIcon, tid: "nav-profile" },
];

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen" style={{ background: "#FDFBF7" }}>
      {/* Top glass nav */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-stone-200/60">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
          <Link to="/feed" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "#E06C53" }}>
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <span className="font-display font-bold text-xl text-stone-900 hidden sm:block">Alumnesia</span>
          </Link>
          <nav className="hidden md:flex items-center gap-0.5 lg:gap-1">
            {links.map(({ to, label, icon: Icon, tid }) => {
              const active = location.pathname === to || location.pathname.startsWith(to + "/");
              return (
                <Link key={to} to={to} data-testid={tid} className={`flex items-center gap-1.5 px-2.5 lg:px-3.5 py-2 rounded-full text-xs lg:text-sm font-medium transition-colors ${active ? "text-white" : "text-stone-700 hover:bg-stone-100"}`} style={active ? { background: "#E06C53" } : {}}>
                  <Icon className="w-4 h-4" />
                  <span className="hidden lg:inline">{label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <Link to="/profile" className="flex items-center gap-2" data-testid="header-profile-link">
              <Avatar className="h-9 w-9 border border-stone-200">
                <AvatarImage src={user?.picture} alt={user?.name} />
                <AvatarFallback style={{ background: "#FDF2EE", color: "#E06C53" }}>{user?.name?.[0]?.toUpperCase() || "A"}</AvatarFallback>
              </Avatar>
              <span className="hidden lg:block text-sm font-medium text-stone-800">{user?.name}</span>
            </Link>
            <Button data-testid="logout-btn" variant="ghost" size="icon" onClick={handleLogout} className="rounded-full text-stone-600 hover:text-stone-900">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 md:px-8 py-6 pb-24 md:pb-6">{children}</main>

      {/* Bottom mobile nav (scrollable to fit all links) */}
      <nav className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 backdrop-blur-xl border-t border-stone-200">
        <div className="flex items-center gap-1 py-2 px-2 overflow-x-auto scrollbar-none">
          {links.map(({ to, label, icon: Icon, tid }) => {
            const active = location.pathname === to || location.pathname.startsWith(to + "/");
            return (
              <Link key={to} to={to} data-testid={`m-${tid}`} className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl flex-shrink-0 min-w-[60px]">
                <Icon className={`w-5 h-5 ${active ? "" : "text-stone-500"}`} style={active ? { color: "#E06C53" } : {}} />
                <span className={`text-[10px] ${active ? "font-semibold" : "text-stone-500"}`} style={active ? { color: "#E06C53" } : {}}>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
