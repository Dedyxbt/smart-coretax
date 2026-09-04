import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Video, Plus, Copy, Users, Calendar } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";

export default function Meetings() {
  const { api } = useAuth();
  const [meetings, setMeetings] = useState([]);
  const [title, setTitle] = useState("");
  const [open, setOpen] = useState(false);

  const load = async () => {
    const res = await api.get("/meetings");
    setMeetings(res.data);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, []);

  const create = async () => {
    if (!title.trim()) return;
    try {
      const res = await api.post("/meetings", { title });
      setTitle("");
      setOpen(false);
      await load();
      toast.success("Meeting dibuat! Membuka Jitsi...");
      // LANGSUNG buka Jitsi di tab baru (tidak ada batas 5 menit)
      window.open(`https://meet.jit.si/${res.data.room_name}`, "_blank");
    } catch (err) {
      toast.error("Gagal membuat meeting");
    }
  };

  const joinMeeting = (m) => {
    // LANGSUNG buka Jitsi di tab baru
    window.open(`https://meet.jit.si/${m.room_name}`, "_blank");
  };

  const copyLink = (m) => {
    // Copy link halaman meeting Alumnesia (bukan Jitsi langsung)
    const url = `${window.location.origin}/meetings/${m.meeting_id}`;
    navigator.clipboard.writeText(url);
    toast.success("Link meeting disalin");
  };

  return (
    <div>
      <div className="flex items-end justify-between mb-8 flex-wrap gap-4">
        <div>
          <h1 className="font-display font-extrabold text-4xl md:text-5xl tracking-tighter text-stone-900">
            Meeting & Video Call
          </h1>
          <p className="text-stone-600 mt-2">
            Buat ruang meeting dengan screen sharing, group call, dan chat.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              data-testid="new-meeting-btn"
              className="rounded-full h-12 px-6 text-white font-semibold"
              style={{ background: "#E06C53" }}
            >
              <Plus className="w-4 h-4 mr-2" /> Meeting Baru
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-3xl">
            <DialogHeader>
              <DialogTitle className="font-display">Mulai Meeting Baru</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div>
                <Label>Judul Meeting</Label>
                <Input
                  data-testid="meeting-title-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Reuni Angkatan '15"
                  className="mt-1.5 h-11 rounded-xl"
                />
              </div>
              <Button
                data-testid="meeting-create-submit"
                onClick={create}
                className="w-full h-11 rounded-xl text-white font-semibold"
                style={{ background: "#E06C53" }}
              >
                Mulai & Buka Jitsi
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {meetings.map((m, idx) => (
          <motion.div
            key={m.meeting_id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04 }}
            className="bg-white p-6 rounded-3xl border border-stone-100 hover:-translate-y-1 hover:shadow-[0_20px_40px_rgb(0,0,0,0.08)] transition-all"
          >
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4"
              style={{ background: "#FDF2EE" }}
            >
              <Video className="w-6 h-6" style={{ color: "#E06C53" }} />
            </div>
            <div className="font-display font-bold text-lg text-stone-900">{m.title}</div>
            <div className="text-xs text-stone-500 flex items-center gap-1 mt-1">
              <Calendar className="w-3 h-3" />
              {new Date(m.created_at).toLocaleString("id-ID")}
            </div>
            <div className="text-xs text-stone-500 mt-1">Host: {m.host_name}</div>
            <div className="flex gap-2 mt-4">
              <Button
                data-testid={`join-${m.meeting_id}`}
                onClick={() => joinMeeting(m)}
                className="flex-1 rounded-full text-white font-semibold"
                style={{ background: "#E06C53" }}
              >
                <Users className="w-4 h-4 mr-2" /> Gabung
              </Button>
              <Button
                data-testid={`copy-${m.meeting_id}`}
                onClick={() => copyLink(m)}
                variant="outline"
                className="rounded-full border-stone-200"
              >
                <Copy className="w-4 h-4" />
              </Button>
            </div>
          </motion.div>
        ))}
      </div>

      {meetings.length === 0 && (
        <div className="text-center py-16 text-stone-500">
          Belum ada meeting. Klik "Meeting Baru" untuk mulai.
        </div>
      )}
    </div>
  );
}