import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth, API } from "@/context/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, ArrowLeft, Users } from "lucide-react";

export default function GroupChat() {
  const { groupId } = useParams();
  const { api, user, token } = useAuth();
  const navigate = useNavigate();
  const [group, setGroup] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const scrollRef = useRef();
  const wsRef = useRef();

  const loadGroup = async () => {
    const g = await api.get(`/groups/${groupId}`);
    setGroup(g.data);
  };
  const loadMessages = async () => {
    try {
      const m = await api.get(`/groups/${groupId}/messages`);
      setMessages(m.data);
    } catch (e) {
      if (e.response?.status === 403) navigate("/groups");
    }
  };

  useEffect(() => { loadGroup(); loadMessages(); /* eslint-disable-next-line */ }, [groupId]);
  useEffect(() => { scrollRef.current?.scrollTo({ top: 1e9, behavior: "smooth" }); }, [messages]);

  useEffect(() => {
    if (!user?.user_id || !groupId || !token) return;
    let closed = false;
    let retry = 0;
    const wsBase = API.replace(/^http/, "ws");
    const connect = () => {
      if (closed) return;
      const ws = new WebSocket(`${wsBase}/ws/group/${groupId}/${user.user_id}?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          setMessages(prev => prev.some(m => m.message_id === msg.message_id) ? prev : [...prev, msg]);
        } catch {}
      };
      ws.onclose = () => {
        if (closed) return;
        retry = Math.min(retry + 1, 5);
        setTimeout(connect, 1000 * retry);
      };
    };
    connect();
    return () => { closed = true; try { wsRef.current?.close(); } catch {} };
  }, [groupId, user?.user_id, token]);

  const send = async () => {
    if (!text.trim()) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ content: text }));
    } else {
      await api.post(`/groups/${groupId}/messages`, { content: text });
      loadMessages();
    }
    setText("");
  };

  if (!group) return <div className="text-center py-16 text-stone-500">Memuat...</div>;

  return (
    <div className="bg-white rounded-3xl border border-stone-100 h-[calc(100vh-8rem)] flex flex-col overflow-hidden">
      <div className="p-4 border-b border-stone-100 flex items-center gap-3">
        <Button data-testid="back-groups" variant="ghost" size="icon" onClick={() => navigate("/groups")} className="rounded-full"><ArrowLeft className="w-4 h-4" /></Button>
        <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ background: "#FDF2EE" }}><Users className="w-5 h-5" style={{ color: "#E06C53" }} /></div>
        <div className="flex-1 min-w-0">
          <div className="font-display font-bold text-lg truncate">{group.name}</div>
          <div className="text-xs text-stone-500 truncate flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500" />{group.school_name} · {group.member_count} anggota
          </div>
        </div>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-3 bg-stone-50/30">
        {messages.map(m => {
          const mine = m.from_user_id === user.user_id;
          return (
            <div key={m.message_id} className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
              {!mine && <Avatar className="h-8 w-8"><AvatarImage src={m.from_picture} /><AvatarFallback style={{ background: "#FDF2EE", color: "#E06C53" }}>{m.from_name?.[0]}</AvatarFallback></Avatar>}
              <div className={`px-4 py-2 max-w-[75%] ${mine ? "chat-bubble-mine" : "chat-bubble-other"}`}>
                {!mine && <div className="text-[10px] font-semibold mb-0.5 opacity-70">{m.from_name}</div>}
                <div className="whitespace-pre-wrap break-words text-sm">{m.content}</div>
                <div className={`text-[10px] mt-1 ${mine ? "text-white/70" : "text-stone-500"}`}>{new Date(m.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</div>
              </div>
            </div>
          );
        })}
        {messages.length === 0 && <div className="text-center text-sm text-stone-500 py-10">Belum ada pesan. Mulai obrolan!</div>}
      </div>
      <div className="p-4 border-t border-stone-100 flex gap-2">
        <Input data-testid="group-msg-input" placeholder="Ketik pesan..." value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} className="rounded-full border-stone-200 h-11" />
        <Button data-testid="group-msg-send" onClick={send} className="rounded-full text-white" style={{ background: "#E06C53" }}><Send className="w-4 h-4" /></Button>
      </div>
    </div>
  );
}
