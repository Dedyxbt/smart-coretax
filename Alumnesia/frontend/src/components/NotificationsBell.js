import { useEffect, useState, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { Bell, Heart, MessageCircle, Send, Calendar, Users2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const iconFor = (type) => {
  if (type === "like") return <Heart className="w-4 h-4 text-red-500" />;
  if (type === "comment") return <MessageCircle className="w-4 h-4" style={{ color: "#E06C53" }} />;
  if (type === "message") return <Send className="w-4 h-4" style={{ color: "#E06C53" }} />;
  if (type === "group_message") return <Users2 className="w-4 h-4" style={{ color: "#E06C53" }} />;
  if (type === "rsvp") return <Calendar className="w-4 h-4" style={{ color: "#E06C53" }} />;
  return <Bell className="w-4 h-4" />;
};

function timeAgo(iso) {
  const d = new Date(iso);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "baru saja";
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}j`;
  return `${Math.floor(diff / 86400)}h`;
}

export default function NotificationsBell() {
  const { api } = useAuth();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const lastIdsRef = useRef(new Set());

  // Request browser notification permission on mount
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission().catch(() => {});
      }
    }
  }, []);

  const showBrowserNotif = (n) => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    if (document.visibilityState === "visible") return; // don't spam while user is active
    try {
      const notif = new Notification("Alumnesia", {
        body: n.message,
        icon: n.actor_picture || "/favicon.ico",
        tag: n.notif_id,
      });
      notif.onclick = () => {
        window.focus();
        if (n.url) window.location.href = n.url;
        notif.close();
      };
    } catch {}
  };

  const load = async () => {
    try {
      const res = await api.get("/notifications");
      const newItems = res.data.notifications || [];
      // Fire browser notif for anything new since last load
      newItems.forEach(n => {
        if (!n.read && !lastIdsRef.current.has(n.notif_id)) {
          showBrowserNotif(n);
        }
      });
      lastIdsRef.current = new Set(newItems.map(n => n.notif_id));
      setItems(newItems);
      setUnread(res.data.unread_count || 0);
    } catch {}
  };

  useEffect(() => {
    load();
    const iv = setInterval(load, 15000);
    return () => clearInterval(iv);
    // eslint-disable-next-line
  }, []);

  const openItem = async (n) => {
    if (!n.read) {
      await api.post(`/notifications/${n.notif_id}/read`);
      setUnread(Math.max(0, unread - 1));
      setItems(items.map(i => i.notif_id === n.notif_id ? { ...i, read: true } : i));
    }
    setOpen(false);
    if (n.url) navigate(n.url.startsWith("/") ? n.url : `/${n.url}`);
  };

  const markAll = async () => {
    await api.post("/notifications/mark-all-read");
    setUnread(0);
    setItems(items.map(i => ({ ...i, read: true })));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button data-testid="notif-bell" variant="ghost" size="icon" className="relative rounded-full text-stone-700 hover:bg-stone-100">
          <Bell className="w-5 h-5" />
          {unread > 0 && (
            <span data-testid="notif-badge" className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center" style={{ background: "#E06C53" }}>
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-0 rounded-3xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="font-display font-bold text-lg">Notifikasi</div>
          {unread > 0 && <button data-testid="notif-mark-all" onClick={markAll} className="text-xs font-medium hover:underline" style={{ color: "#E06C53" }}>Tandai semua dibaca</button>}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {items.length === 0 && <div className="text-sm text-stone-500 text-center py-10">Belum ada notifikasi</div>}
          {items.map(n => (
            <button key={n.notif_id} data-testid={`notif-${n.notif_id}`} onClick={() => openItem(n)} className={`w-full flex items-start gap-3 px-5 py-3 text-left hover:bg-stone-50 border-b border-stone-50 ${!n.read ? "bg-orange-50/40" : ""}`}>
              <Avatar className="h-9 w-9"><AvatarImage src={n.actor_picture} /><AvatarFallback style={{ background: "#FDF2EE", color: "#E06C53" }}>{n.actor_name?.[0]}</AvatarFallback></Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  {iconFor(n.type)}
                  <span className="text-sm text-stone-800 truncate">{n.message}</span>
                </div>
                <div className="text-[11px] text-stone-500 mt-0.5">{timeAgo(n.created_at)}</div>
              </div>
              {!n.read && <span className="w-2 h-2 mt-2 rounded-full" style={{ background: "#E06C53" }} />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
