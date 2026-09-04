import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users, User as UserIcon, Search, Send } from "lucide-react";
import { toast } from "sonner";

/**
 * Share dialog: send a given text (e.g. event invitation) to a 1-on-1 chat or a group.
 * Props: open, onOpenChange, content (string to send)
 */
export default function ShareDialog({ open, onOpenChange, content, title = "Bagikan ke chat/grup" }) {
  const { api } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [groups, setGroups] = useState([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    if (!open) return;
    (async () => {
      const [c, g] = await Promise.all([
        api.get("/chat/conversations"),
        api.get("/groups?mine=true"),
      ]);
      setConversations(c.data);
      setGroups(g.data);
    })();
    // eslint-disable-next-line
  }, [open]);

  const sendChat = async (u) => {
    setBusy("u_" + u.user_id);
    try {
      await api.post("/chat/send", { to_user_id: u.user_id, content });
      toast.success(`Terkirim ke ${u.name}`);
    } catch { toast.error("Gagal mengirim"); }
    finally { setBusy(null); }
  };
  const sendGroup = async (g) => {
    setBusy("g_" + g.group_id);
    try {
      await api.post(`/groups/${g.group_id}/messages`, { content });
      toast.success(`Terkirim ke ${g.name}`);
    } catch { toast.error("Gagal mengirim"); }
    finally { setBusy(null); }
  };
  const copyLink = () => {
    navigator.clipboard.writeText(content);
    toast.success("Link disalin");
  };

  const filteredConvos = conversations.filter(c => !q || c.user.name?.toLowerCase().includes(q.toLowerCase()));
  const filteredGroups = groups.filter(g => !q || g.name?.toLowerCase().includes(q.toLowerCase()));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">{title}</DialogTitle>
          <DialogDescription>Pilih teman atau grup tujuan.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <Input data-testid="share-search" placeholder="Cari nama/grup..." value={q} onChange={e => setQ(e.target.value)} className="pl-9 rounded-full border-stone-200 h-10" />
        </div>
        <div className="max-h-72 overflow-y-auto -mx-1">
          {filteredGroups.length > 0 && (
            <div>
              <div className="text-xs text-stone-500 uppercase font-semibold px-2 py-2">Grup Saya</div>
              {filteredGroups.map(g => (
                <button key={g.group_id} data-testid={`share-group-${g.group_id}`} onClick={() => sendGroup(g)} disabled={busy === "g_" + g.group_id} className="w-full flex items-center gap-3 p-2 rounded-2xl hover:bg-stone-50 text-left">
                  <div className="w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "#FDF2EE" }}><Users className="w-5 h-5" style={{ color: "#E06C53" }} /></div>
                  <div className="flex-1 min-w-0"><div className="font-medium text-sm text-stone-900 truncate">{g.name}</div><div className="text-xs text-stone-500 truncate">{g.member_count} anggota</div></div>
                  <Send className="w-4 h-4 text-stone-400" />
                </button>
              ))}
            </div>
          )}
          {filteredConvos.length > 0 && (
            <div>
              <div className="text-xs text-stone-500 uppercase font-semibold px-2 py-2 mt-2">Percakapan</div>
              {filteredConvos.map(c => (
                <button key={c.user.user_id} data-testid={`share-chat-${c.user.user_id}`} onClick={() => sendChat(c.user)} disabled={busy === "u_" + c.user.user_id} className="w-full flex items-center gap-3 p-2 rounded-2xl hover:bg-stone-50 text-left">
                  <Avatar className="h-10 w-10"><AvatarImage src={c.user.picture} /><AvatarFallback style={{ background: "#FDF2EE", color: "#E06C53" }}>{c.user.name?.[0]}</AvatarFallback></Avatar>
                  <div className="flex-1 min-w-0"><div className="font-medium text-sm text-stone-900 truncate">{c.user.name}</div></div>
                  <Send className="w-4 h-4 text-stone-400" />
                </button>
              ))}
            </div>
          )}
          {filteredGroups.length === 0 && filteredConvos.length === 0 && (
            <div className="text-center text-sm text-stone-500 py-8">Tidak ada tujuan cocok. Coba salin link.</div>
          )}
        </div>
        <Button data-testid="share-copy" onClick={copyLink} variant="outline" className="w-full rounded-full border-stone-200">Salin Link</Button>
      </DialogContent>
    </Dialog>
  );
}
