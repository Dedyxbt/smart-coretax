import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth, API } from "@/context/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, Search } from "lucide-react";

export default function Chat() {
  const { api, user, token } = useAuth();
  const { userId } = useParams();
  const navigate = useNavigate();
  const [convos, setConvos] = useState([]);
  const [partner, setPartner] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [alumni, setAlumni] = useState([]);
  const scrollRef = useRef();
  const wsRef = useRef();

  const loadConvos = async () => {
    const res = await api.get("/chat/conversations");
    setConvos(res.data);
  };
  const loadPartner = async (uid) => {
    const res = await api.get(`/profile/${uid}`);
    setPartner(res.data);
    const m = await api.get(`/chat/messages/${uid}`);
    setMessages(m.data);
  };

  useEffect(() => { loadConvos(); /* eslint-disable-next-line */ }, []);
  useEffect(() => { if (userId) loadPartner(userId); /* eslint-disable-next-line */ }, [userId]);
  useEffect(() => { scrollRef.current?.scrollTo({ top: 1e9, behavior: "smooth" }); }, [messages]);

  // WebSocket connection tied to current user (open once, reconnect on close)
  useEffect(() => {
    if (!user?.user_id || !token) return;
    let closed = false;
    let retry = 0;
    const wsBase = API.replace(/^http/, "ws");
    const connect = () => {
      if (closed) return;
      const ws = new WebSocket(`${wsBase}/ws/chat/${user.user_id}?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          setMessages(prev => prev.some(m => m.message_id === msg.message_id) ? prev : [...prev, msg]);
          loadConvos();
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
    // eslint-disable-next-line
  }, [user?.user_id, token]);

  // Safety net: refetch messages when partner changes and every 10s (in case WS dropped)
  useEffect(() => {
    if (!partner) return;
    const iv = setInterval(async () => {
      try {
        const m = await api.get(`/chat/messages/${partner.user_id}`);
        setMessages(prev => {
          const ids = new Set(prev.map(x => x.message_id));
          return [...prev, ...m.data.filter(x => !ids.has(x.message_id))];
        });
      } catch {}
    }, 10000);
    return () => clearInterval(iv);
    // eslint-disable-next-line
  }, [partner?.user_id]);

  const send = async () => {
    if (!text.trim() || !partner) return;
    // Prefer WS if connected
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ to_user_id: partner.user_id, content: text }));
    } else {
      await api.post("/chat/send", { to_user_id: partner.user_id, content: text });
      const m = await api.get(`/chat/messages/${partner.user_id}`);
      setMessages(m.data);
      loadConvos();
    }
    setText("");
  };

  const searchAlumni = async () => {
    if (!q.trim()) { setAlumni([]); return; }
    const res = await api.get(`/alumni/search?school=${encodeURIComponent(q)}`);
    setAlumni(res.data);
  };
  useEffect(() => { const t = setTimeout(searchAlumni, 300); return () => clearTimeout(t); /* eslint-disable-next-line */ }, [q]);

  return (
    <div className="grid md:grid-cols-12 gap-6 h-[calc(100vh-6rem)] md:h-[calc(100vh-8rem)]">
      <aside className="md:col-span-4 bg-white rounded-3xl border border-stone-100 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-stone-100">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <Input data-testid="chat-search" placeholder="Cari alumni untuk chat..." value={q} onChange={e => setQ(e.target.value)} className="pl-9 rounded-full border-stone-200 h-10" />
          </div>
        </div>
        <div className="overflow-y-auto flex-1">
          {q && alumni.length > 0 && (
            <div className="p-2">
              <div className="text-xs text-stone-500 uppercase font-semibold px-3 py-2">Hasil pencarian</div>
              {alumni.map(a => (
                <button key={a.user_id} data-testid={`start-chat-${a.user_id}`} onClick={() => navigate(`/chat/${a.user_id}`)} className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-stone-50 text-left">
                  <Avatar className="h-10 w-10"><AvatarImage src={a.picture} /><AvatarFallback style={{ background: "#FDF2EE", color: "#E06C53" }}>{a.name?.[0]}</AvatarFallback></Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm text-stone-900 truncate">{a.name}</div>
                    <div className="text-xs text-stone-500 truncate">{a.education?.[0]?.school_name}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
          {!q && (
            <div className="p-2">
              <div className="text-xs text-stone-500 uppercase font-semibold px-3 py-2">Percakapan</div>
              {convos.map(c => (
                <button key={c.user.user_id} data-testid={`open-conv-${c.user.user_id}`} onClick={() => navigate(`/chat/${c.user.user_id}`)} className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left ${userId === c.user.user_id ? "bg-stone-100" : "hover:bg-stone-50"}`}>
                  <Avatar className="h-10 w-10"><AvatarImage src={c.user.picture} /><AvatarFallback style={{ background: "#FDF2EE", color: "#E06C53" }}>{c.user.name?.[0]}</AvatarFallback></Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm text-stone-900 truncate">{c.user.name}</div>
                    <div className="text-xs text-stone-500 truncate">{c.last_message}</div>
                  </div>
                </button>
              ))}
              {convos.length === 0 && <div className="text-center py-8 text-sm text-stone-500 px-4">Belum ada percakapan. Cari alumni di atas untuk mulai chat.</div>}
            </div>
          )}
        </div>
      </aside>

      <section className="md:col-span-8 bg-white rounded-3xl border border-stone-100 flex flex-col overflow-hidden">
        {partner ? (
          <>
            <div className="p-4 border-b border-stone-100 flex items-center gap-3">
              <Avatar className="h-10 w-10"><AvatarImage src={partner.picture} /><AvatarFallback style={{ background: "#FDF2EE", color: "#E06C53" }}>{partner.name?.[0]}</AvatarFallback></Avatar>
              <div>
                <div className="font-semibold text-stone-900">{partner.name}</div>
                <div className="text-xs text-stone-500 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500" />Online real-time
                </div>
              </div>
            </div>
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-3 bg-stone-50/40">
              {messages.map(m => {
                const mine = m.from_user_id === user.user_id;
                return (
                  <div key={m.message_id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div className={`px-4 py-2 max-w-[75%] ${mine ? "chat-bubble-mine" : "chat-bubble-other"}`}>
                      <div className="whitespace-pre-wrap break-words text-sm">{m.content}</div>
                      <div className={`text-[10px] mt-1 ${mine ? "text-white/70" : "text-stone-500"}`}>{new Date(m.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</div>
                    </div>
                  </div>
                );
              })}
              {messages.length === 0 && <div className="text-center text-sm text-stone-500 py-10">Kirim pesan pertama untuk memulai percakapan.</div>}
            </div>
            <div className="p-4 border-t border-stone-100 flex gap-2">
              <Input data-testid="chat-input" placeholder="Ketik pesan..." value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} className="rounded-full border-stone-200 h-11" />
              <Button data-testid="chat-send" onClick={send} className="rounded-full text-white" style={{ background: "#E06C53" }}><Send className="w-4 h-4" /></Button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-stone-500">Pilih percakapan atau cari alumni.</div>
        )}
      </section>
    </div>
  );
}
