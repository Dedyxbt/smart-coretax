import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Calendar as CalendarIcon, MapPin, Plus, Video, Users } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function Events() {
  const { api, user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", event_date: "", location: "", school_name: "", is_online: false });

  const load = async () => {
    const res = await api.get("/events");
    setEvents(res.data);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const create = async () => {
    if (!form.title.trim() || !form.event_date) return toast.error("Judul dan tanggal wajib diisi");
    await api.post("/events", { ...form, event_date: new Date(form.event_date).toISOString() });
    setOpen(false); setForm({ title: "", description: "", event_date: "", location: "", school_name: "", is_online: false });
    toast.success("Event dibuat!");
    load();
  };

  const rsvp = async (eid, status) => {
    await api.post(`/events/${eid}/rsvp`, { status });
    toast.success(status === "going" ? "Kamu hadir!" : status === "maybe" ? "Mungkin hadir" : "Tidak hadir");
    load();
  };

  return (
    <div>
      <div className="flex items-end justify-between mb-8 flex-wrap gap-4">
        <div>
          <h1 className="font-display font-extrabold text-4xl md:text-5xl tracking-tighter text-stone-900">Reuni & Event</h1>
          <p className="text-stone-600 mt-2">Rencanakan reuni angkatan atau ikuti event alumni.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="new-event-btn" className="rounded-full h-12 px-6 text-white font-semibold" style={{ background: "#E06C53" }}><Plus className="w-4 h-4 mr-2" />Buat Event</Button>
          </DialogTrigger>
          <DialogContent className="rounded-3xl max-w-md">
            <DialogHeader><DialogTitle className="font-display">Buat Event Baru</DialogTitle></DialogHeader>
            <div className="space-y-3 pt-2">
              <div><Label>Judul Event</Label><Input data-testid="event-title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Reuni Akbar 2026" className="mt-1 h-11 rounded-xl" /></div>
              <div><Label>Tanggal & Waktu</Label><Input data-testid="event-date" type="datetime-local" value={form.event_date} onChange={e => setForm({ ...form, event_date: e.target.value })} className="mt-1 h-11 rounded-xl" /></div>
              <div className="flex items-center justify-between p-3 border border-stone-200 rounded-xl">
                <Label htmlFor="online" className="text-sm">Event online</Label>
                <Switch data-testid="event-online" id="online" checked={form.is_online} onCheckedChange={v => setForm({ ...form, is_online: v })} />
              </div>
              <div><Label>{form.is_online ? "Link/Platform" : "Lokasi"}</Label><Input data-testid="event-location" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder={form.is_online ? "Zoom/GMeet link" : "Alamat lengkap"} className="mt-1 h-11 rounded-xl" /></div>
              <div><Label>Sekolah (opsional)</Label><Input data-testid="event-school" value={form.school_name} onChange={e => setForm({ ...form, school_name: e.target.value })} placeholder="SMA Negeri 1 Jakarta" className="mt-1 h-11 rounded-xl" /></div>
              <div><Label>Deskripsi</Label><Textarea data-testid="event-desc" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="mt-1 rounded-xl min-h-[70px]" placeholder="Detail acara, dresscode, biaya..." /></div>
              <Button data-testid="event-create-submit" onClick={create} className="w-full h-11 rounded-xl text-white font-semibold" style={{ background: "#E06C53" }}>Buat Event</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {events.map((e, idx) => {
          const going = Object.values(e.rsvps || {}).filter(r => r.status === "going");
          const myStatus = e.rsvps?.[user.user_id]?.status;
          const eventDt = new Date(e.event_date);
          const past = eventDt < new Date();
          return (
            <motion.div key={e.event_id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }} className="bg-white p-6 rounded-3xl border border-stone-100 hover:-translate-y-1 hover:shadow-[0_20px_40px_rgb(0,0,0,0.08)] transition-all cursor-pointer" onClick={() => navigate(`/events/${e.event_id}`)} data-testid={`event-card-${e.event_id}`}>
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <div className="font-display font-bold text-xl text-stone-900">{e.title}</div>
                  <div className="text-xs text-stone-500 flex items-center gap-1 mt-1"><CalendarIcon className="w-3 h-3" />{eventDt.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}</div>
                  <div className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">{e.is_online ? <Video className="w-3 h-3" /> : <MapPin className="w-3 h-3" />}{e.location || (e.is_online ? "Online" : "TBA")}</div>
                </div>
                {past && <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 uppercase font-semibold">Selesai</span>}
              </div>
              {e.description && <p className="text-sm text-stone-700 line-clamp-2 mb-3">{e.description}</p>}
              <div className="flex items-center gap-3 mb-4">
                <div className="flex -space-x-2">
                  {going.slice(0, 4).map((r, i) => (
                    <Avatar key={i} className="h-7 w-7 border-2 border-white"><AvatarImage src={r.picture} /><AvatarFallback className="text-[10px]" style={{ background: "#FDF2EE", color: "#E06C53" }}>{r.name?.[0]}</AvatarFallback></Avatar>
                  ))}
                </div>
                <div className="text-xs text-stone-600 flex items-center gap-1"><Users className="w-3 h-3" />{going.length} akan hadir</div>
              </div>
              <div className="flex gap-2" onClick={e2 => e2.stopPropagation()}>
                <Button data-testid={`rsvp-going-${e.event_id}`} onClick={() => rsvp(e.event_id, "going")} className={`flex-1 rounded-full font-medium ${myStatus === "going" ? "text-white" : "text-stone-700"}`} style={{ background: myStatus === "going" ? "#E06C53" : "#F3F0EB" }}>Hadir</Button>
                <Button data-testid={`rsvp-maybe-${e.event_id}`} onClick={() => rsvp(e.event_id, "maybe")} className={`flex-1 rounded-full font-medium ${myStatus === "maybe" ? "text-white" : "text-stone-700"}`} style={{ background: myStatus === "maybe" ? "#F4A261" : "#F3F0EB" }}>Mungkin</Button>
                <Button data-testid={`rsvp-notgoing-${e.event_id}`} onClick={() => rsvp(e.event_id, "not_going")} variant="outline" className="rounded-full border-stone-200">Tidak</Button>
              </div>
            </motion.div>
          );
        })}
      </div>
      {events.length === 0 && <div className="text-center py-16 text-stone-500">Belum ada event. Buat event pertama Anda!</div>}
    </div>
  );
}
