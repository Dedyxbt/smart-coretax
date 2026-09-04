import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Users, GraduationCap, MessageCircle, LogOut, LogIn } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

const LEVELS = ["SD", "SMP", "SMA/SMK", "Kuliah"];
const YEARS = Array.from({ length: 55 }, (_, i) => new Date().getFullYear() - i);

export default function Groups() {
  const { api } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState("suggested");
  const [suggested, setSuggested] = useState([]);
  const [mine, setMine] = useState([]);
  const [all, setAll] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", school_name: "", level: "SMA/SMK", year_graduated: "", description: "" });

  const load = async () => {
    const [s, m, a] = await Promise.all([
      api.get("/groups/suggested"),
      api.get("/groups?mine=true"),
      api.get("/groups"),
    ]);
    setSuggested(s.data); setMine(m.data); setAll(a.data);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const create = async () => {
    if (!form.name.trim() || !form.school_name.trim()) return toast.error("Nama grup dan sekolah wajib diisi");
    const res = await api.post("/groups", {
      ...form,
      year_graduated: form.year_graduated ? parseInt(form.year_graduated) : null,
    });
    setOpen(false); setForm({ name: "", school_name: "", level: "SMA/SMK", year_graduated: "", description: "" });
    toast.success("Grup dibuat");
    navigate(`/groups/${res.data.group_id}`);
  };

  const join = async (gid) => {
    await api.post(`/groups/${gid}/join`);
    toast.success("Bergabung ke grup");
    await load();
    navigate(`/groups/${gid}`);
  };

  const leave = async (gid) => {
    await api.post(`/groups/${gid}/leave`);
    toast.success("Keluar dari grup");
    await load();
  };

  const list = tab === "suggested" ? suggested : tab === "mine" ? mine : all;

  return (
    <div>
      <div className="flex items-end justify-between mb-8 flex-wrap gap-4">
        <div>
          <h1 className="font-display font-extrabold text-4xl md:text-5xl tracking-tighter text-stone-900">Grup Angkatan</h1>
          <p className="text-stone-600 mt-2">Ngobrol bareng seluruh angkatan dari sekolah yang sama.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="new-group-btn" className="rounded-full h-12 px-6 text-white font-semibold" style={{ background: "#E06C53" }}>
              <Plus className="w-4 h-4 mr-2" /> Buat Grup
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-3xl max-w-md">
            <DialogHeader><DialogTitle className="font-display">Buat Grup Angkatan</DialogTitle></DialogHeader>
            <div className="space-y-3 pt-2">
              <div><Label>Nama Grup</Label><Input data-testid="group-name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Angkatan 2015 SMA 1 Jakarta" className="mt-1 h-11 rounded-xl" /></div>
              <div><Label>Nama Sekolah</Label><Input data-testid="group-school" value={form.school_name} onChange={e => setForm({ ...form, school_name: e.target.value })} placeholder="SMA Negeri 1 Jakarta" className="mt-1 h-11 rounded-xl" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Jenjang</Label>
                  <Select value={form.level} onValueChange={v => setForm({ ...form, level: v })}>
                    <SelectTrigger data-testid="group-level" className="mt-1 h-11 rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>{LEVELS.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Tahun Lulus</Label>
                  <Select value={form.year_graduated || "any"} onValueChange={v => setForm({ ...form, year_graduated: v === "any" ? "" : v })}>
                    <SelectTrigger data-testid="group-year" className="mt-1 h-11 rounded-xl"><SelectValue placeholder="Semua" /></SelectTrigger>
                    <SelectContent><SelectItem value="any">Semua tahun</SelectItem>{YEARS.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div><Label>Deskripsi (opsional)</Label><Textarea data-testid="group-desc" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="mt-1 rounded-xl min-h-[60px]" /></div>
              <Button data-testid="group-create-submit" onClick={create} className="w-full h-11 rounded-xl text-white font-semibold" style={{ background: "#E06C53" }}>Buat</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mb-6">
        <TabsList className="rounded-full h-11 p-1">
          <TabsTrigger data-testid="tab-suggested" value="suggested" className="rounded-full px-5">Disarankan</TabsTrigger>
          <TabsTrigger data-testid="tab-mine" value="mine" className="rounded-full px-5">Grup Saya</TabsTrigger>
          <TabsTrigger data-testid="tab-all" value="all" className="rounded-full px-5">Semua</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {list.map((g, idx) => (
          <motion.div key={g.group_id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }} className="bg-white p-6 rounded-3xl border border-stone-100 hover:-translate-y-1 hover:shadow-[0_20px_40px_rgb(0,0,0,0.08)] transition-all">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4" style={{ background: "#FDF2EE" }}><Users className="w-6 h-6" style={{ color: "#E06C53" }} /></div>
            <div className="font-display font-bold text-lg text-stone-900">{g.name}</div>
            <div className="text-xs text-stone-500 flex items-center gap-1 mt-1"><GraduationCap className="w-3 h-3" />{g.school_name} · {g.level}{g.year_graduated ? ` · ${g.year_graduated}` : ""}</div>
            {g.description && <p className="text-sm text-stone-600 mt-2 line-clamp-2">{g.description}</p>}
            <div className="text-xs text-stone-500 mt-2">{g.member_count} anggota</div>
            <div className="flex gap-2 mt-4">
              {g.is_member ? (
                <>
                  <Button data-testid={`open-group-${g.group_id}`} onClick={() => navigate(`/groups/${g.group_id}`)} className="flex-1 rounded-full text-white" style={{ background: "#E06C53" }}><MessageCircle className="w-4 h-4 mr-2" />Buka</Button>
                  <Button data-testid={`leave-group-${g.group_id}`} onClick={() => leave(g.group_id)} variant="outline" className="rounded-full border-stone-200"><LogOut className="w-4 h-4" /></Button>
                </>
              ) : (
                <Button data-testid={`join-group-${g.group_id}`} onClick={() => join(g.group_id)} className="flex-1 rounded-full text-white" style={{ background: "#E06C53" }}><LogIn className="w-4 h-4 mr-2" />Gabung</Button>
              )}
            </div>
          </motion.div>
        ))}
      </div>
      {list.length === 0 && <div className="text-center py-16 text-stone-500">Belum ada grup di kategori ini.</div>}
    </div>
  );
}
