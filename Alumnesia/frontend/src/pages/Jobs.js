import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Briefcase, Plus, MapPin, Building2, ExternalLink, Search, MessageCircle, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const EMP_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Freelance"];

export default function Jobs() {
  const { api, user } = useAuth();
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [q, setQ] = useState("");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", company: "", description: "", location: "", is_remote: false, employment_type: "Full-time", salary_range: "", apply_url: "", contact_email: "" });

  const load = async () => {
    const params = new URLSearchParams();
    if (q) params.append("q", q);
    if (remoteOnly) params.append("remote_only", "true");
    const res = await api.get(`/jobs?${params.toString()}`);
    setJobs(res.data);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [remoteOnly]);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); /* eslint-disable-next-line */ }, [q]);

  const create = async () => {
    if (!form.title || !form.company || !form.description) return toast.error("Judul, perusahaan, dan deskripsi wajib diisi");
    await api.post("/jobs", form);
    setOpen(false);
    setForm({ title: "", company: "", description: "", location: "", is_remote: false, employment_type: "Full-time", salary_range: "", apply_url: "", contact_email: "" });
    toast.success("Lowongan diposting!");
    load();
  };

  const remove = async (jid) => {
    if (!window.confirm("Hapus lowongan?")) return;
    await api.delete(`/jobs/${jid}`);
    load();
  };

  return (
    <div>
      <div className="flex items-end justify-between mb-8 flex-wrap gap-4">
        <div>
          <h1 className="font-display font-extrabold text-4xl md:text-5xl tracking-tighter text-stone-900">Papan Karir Alumni</h1>
          <p className="text-stone-600 mt-2">Peluang kerja & magang dari sesama alumni. Bantu satu sama lain berkembang.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="new-job-btn" className="rounded-full h-12 px-6 text-white font-semibold" style={{ background: "#E06C53" }}><Plus className="w-4 h-4 mr-2" />Post Lowongan</Button>
          </DialogTrigger>
          <DialogContent className="rounded-3xl max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader><DialogTitle className="font-display">Pasang Lowongan</DialogTitle></DialogHeader>
            <div className="space-y-3 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Judul Posisi</Label><Input data-testid="job-title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Product Designer" className="mt-1 h-11 rounded-xl" /></div>
                <div><Label>Perusahaan</Label><Input data-testid="job-company" value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} placeholder="Gojek" className="mt-1 h-11 rounded-xl" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Tipe</Label>
                  <Select value={form.employment_type} onValueChange={v => setForm({ ...form, employment_type: v })}>
                    <SelectTrigger data-testid="job-type" className="mt-1 h-11 rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>{EMP_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Lokasi</Label><Input data-testid="job-location" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Jakarta" className="mt-1 h-11 rounded-xl" /></div>
              </div>
              <div className="flex items-center justify-between p-3 border border-stone-200 rounded-xl">
                <Label htmlFor="remote" className="text-sm">Remote / WFH</Label>
                <Switch data-testid="job-remote" id="remote" checked={form.is_remote} onCheckedChange={v => setForm({ ...form, is_remote: v })} />
              </div>
              <div><Label>Gaji (opsional)</Label><Input data-testid="job-salary" value={form.salary_range} onChange={e => setForm({ ...form, salary_range: e.target.value })} placeholder="Rp 10-15 juta" className="mt-1 h-11 rounded-xl" /></div>
              <div><Label>Link Lamar / URL</Label><Input data-testid="job-url" value={form.apply_url} onChange={e => setForm({ ...form, apply_url: e.target.value })} placeholder="https://..." className="mt-1 h-11 rounded-xl" /></div>
              <div><Label>Email Kontak</Label><Input data-testid="job-email" type="email" value={form.contact_email} onChange={e => setForm({ ...form, contact_email: e.target.value })} placeholder="hr@perusahaan.com" className="mt-1 h-11 rounded-xl" /></div>
              <div><Label>Deskripsi Lowongan</Label><Textarea data-testid="job-desc" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Requirement, benefit, deskripsi tugas..." className="mt-1 rounded-xl min-h-[100px]" /></div>
              <Button data-testid="job-create-submit" onClick={create} className="w-full h-11 rounded-xl text-white font-semibold" style={{ background: "#E06C53" }}>Posting</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white rounded-3xl border border-stone-100 p-4 flex items-center gap-3 mb-6 flex-wrap">
        <div className="flex-1 relative min-w-[200px]">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <Input data-testid="jobs-search" placeholder="Cari judul, perusahaan..." value={q} onChange={e => setQ(e.target.value)} className="pl-11 h-11 rounded-full border-stone-200" />
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-stone-50 border border-stone-200">
          <Label htmlFor="rem" className="text-sm">Remote saja</Label>
          <Switch data-testid="jobs-remote-filter" id="rem" checked={remoteOnly} onCheckedChange={setRemoteOnly} />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {jobs.map((j, idx) => (
          <motion.div key={j.job_id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }} className="bg-white p-6 rounded-3xl border border-stone-100 hover:-translate-y-1 hover:shadow-[0_20px_40px_rgb(0,0,0,0.08)] transition-all group">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "#FDF2EE" }}><Briefcase className="w-6 h-6" style={{ color: "#E06C53" }} /></div>
                <div>
                  <div className="font-display font-bold text-lg text-stone-900">{j.title}</div>
                  <div className="text-sm text-stone-700 flex items-center gap-1 mt-0.5"><Building2 className="w-3 h-3" />{j.company}</div>
                </div>
              </div>
              {j.posted_by === user.user_id && (
                <button data-testid={`rm-job-${j.job_id}`} onClick={() => remove(j.job_id)} className="md:opacity-0 md:group-hover:opacity-100 text-red-500 hover:bg-red-50 rounded-full p-2 transition-opacity"><Trash2 className="w-4 h-4" /></button>
              )}
            </div>
            <div className="flex items-center gap-3 flex-wrap text-xs text-stone-600 mb-3">
              <span className="px-2.5 py-0.5 rounded-full font-medium" style={{ background: "#FDF2EE", color: "#E06C53" }}>{j.employment_type}</span>
              {j.is_remote && <span className="px-2.5 py-0.5 rounded-full bg-green-50 text-green-700 font-medium">Remote</span>}
              {j.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{j.location}</span>}
              {j.salary_range && <span className="font-semibold text-stone-800">{j.salary_range}</span>}
            </div>
            <p className="text-sm text-stone-700 line-clamp-3 mb-4 whitespace-pre-wrap">{j.description}</p>
            <div className="flex items-center justify-between pt-3 border-t border-stone-100">
              <button onClick={() => navigate(`/profile/${j.posted_by}`)} className="flex items-center gap-2 hover:opacity-80" data-testid={`poster-${j.job_id}`}>
                <Avatar className="h-7 w-7"><AvatarImage src={j.poster_picture} /><AvatarFallback className="text-[10px]" style={{ background: "#FDF2EE", color: "#E06C53" }}>{j.poster_name?.[0]}</AvatarFallback></Avatar>
                <span className="text-xs text-stone-600">{j.poster_name}</span>
              </button>
              <div className="flex gap-2">
                <Button data-testid={`chat-poster-${j.job_id}`} onClick={() => navigate(`/chat/${j.posted_by}`)} variant="outline" size="sm" className="rounded-full border-stone-200"><MessageCircle className="w-3.5 h-3.5 mr-1" />Tanya</Button>
                {j.apply_url && <a data-testid={`apply-${j.job_id}`} href={j.apply_url} target="_blank" rel="noopener noreferrer"><Button size="sm" className="rounded-full text-white" style={{ background: "#E06C53" }}>Lamar<ExternalLink className="w-3.5 h-3.5 ml-1" /></Button></a>}
              </div>
            </div>
          </motion.div>
        ))}
      </div>
      {jobs.length === 0 && <div className="text-center py-16 text-stone-500">Belum ada lowongan. Jadilah yang pertama membantu alumni lain!</div>}
    </div>
  );
}
