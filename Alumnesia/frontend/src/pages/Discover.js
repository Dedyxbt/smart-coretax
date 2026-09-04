import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, MessageCircle, GraduationCap, MapPin } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const LEVELS = ["", "SD", "SMP", "SMA/SMK", "Kuliah"];

export default function Discover() {
  const { api } = useAuth();
  const [q, setQ] = useState("");
  const [level, setLevel] = useState("");
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    setBusy(true);
    try {
      const params = new URLSearchParams();
      if (q) params.append("school", q);
      if (level) params.append("level", level);
      const res = await api.get(`/alumni/search?${params.toString()}`);
      setResults(res.data);
    } finally { setBusy(false); }
  };

  useEffect(() => { search(); /* eslint-disable-next-line */ }, []);

  return (
    <div>
      <div className="mb-8">
        <h1 className="font-display font-extrabold text-4xl md:text-5xl tracking-tighter text-stone-900">Temukan alumni Anda.</h1>
        <p className="text-stone-600 mt-2">Cari berdasarkan nama sekolah dan jenjang.</p>
      </div>

      <div className="bg-white rounded-3xl border border-stone-100 p-4 flex flex-col md:flex-row gap-3 mb-8">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <Input data-testid="discover-search" placeholder="Nama sekolah (mis. SMA Negeri 1 Jakarta)" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && search()} className="pl-11 h-12 rounded-full border-stone-200" />
        </div>
        <Select value={level || "all"} onValueChange={(v) => setLevel(v === "all" ? "" : v)}>
          <SelectTrigger data-testid="discover-level" className="w-full md:w-48 h-12 rounded-full border-stone-200"><SelectValue placeholder="Jenjang" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua jenjang</SelectItem>
            {LEVELS.filter(Boolean).map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button data-testid="discover-btn" onClick={search} disabled={busy} className="h-12 rounded-full text-white font-semibold px-8" style={{ background: "#E06C53" }}>{busy ? "..." : "Cari"}</Button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {results.map((u, idx) => (
          <motion.div key={u.user_id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }} className="bg-white p-6 rounded-3xl border border-stone-100 hover:-translate-y-1 hover:shadow-[0_20px_40px_rgb(0,0,0,0.08)] transition-all duration-300">
            <div className="flex items-center gap-3 mb-4">
              <Avatar className="h-14 w-14 border border-stone-200"><AvatarImage src={u.picture} /><AvatarFallback style={{ background: "#FDF2EE", color: "#E06C53" }}>{u.name?.[0]}</AvatarFallback></Avatar>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-stone-900 truncate">{u.name}</div>
                {u.city && <div className="text-xs text-stone-500 flex items-center gap-1"><MapPin className="w-3 h-3" />{u.city}</div>}
              </div>
            </div>
            {u.bio && <p className="text-sm text-stone-600 line-clamp-2 mb-3">{u.bio}</p>}
            {u.education?.slice(0, 2).map((e, i) => (
              <div key={i} className="flex items-center gap-2 text-xs text-stone-600 mb-1">
                <GraduationCap className="w-3.5 h-3.5" style={{ color: "#E06C53" }} />
                <span className="font-medium">{e.level}:</span>
                <span className="truncate">{e.school_name}</span>
                {e.year_graduated && <span className="text-stone-400">'{String(e.year_graduated).slice(2)}</span>}
              </div>
            ))}
            <div className="flex gap-2 mt-4">
              <Link to={`/profile/${u.user_id}`} className="flex-1"><Button data-testid={`view-${u.user_id}`} variant="outline" className="w-full rounded-full border-stone-200">Profil</Button></Link>
              <Link to={`/chat/${u.user_id}`}><Button data-testid={`chat-${u.user_id}`} className="rounded-full text-white" style={{ background: "#E06C53" }}><MessageCircle className="w-4 h-4" /></Button></Link>
            </div>
          </motion.div>
        ))}
      </div>
      {results.length === 0 && !busy && <div className="text-center py-16 text-stone-500">Belum ada hasil. Coba kata kunci lain.</div>}
    </div>
  );
}
