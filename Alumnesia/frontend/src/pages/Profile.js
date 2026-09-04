import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { GraduationCap, Plus, Trash2, Save, MapPin, Check } from "lucide-react";
import { toast } from "sonner";
import ImageUpload from "@/components/ImageUpload";

const LEVELS = ["SD", "SMP", "SMA/SMK", "Kuliah"];
const YEARS = Array.from({ length: 55 }, (_, i) => new Date().getFullYear() - i);

function SchoolAutocomplete({ level, value, onChange }) {
  const { api } = useAuth();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState(value || "");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(async () => {
      const params = new URLSearchParams();
      if (q) params.append("q", q);
      if (level) params.append("level", level);
      const res = await api.get(`/schools/search?${params.toString()}`);
      setItems(res.data);
    }, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line
  }, [q, level]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" className="w-full justify-between rounded-xl h-11 border-stone-200 font-normal text-left" data-testid={`school-select-${level}`}>
          <span className="truncate">{value || `Pilih/ketik nama sekolah ${level}`}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Ketik nama sekolah..." value={q} onValueChange={setQ} />
          <CommandList>
            <CommandEmpty>
              <div className="p-2">
                <Button size="sm" onClick={() => { onChange(q); setOpen(false); }} className="w-full text-white rounded-lg" style={{ background: "#E06C53" }}>Gunakan "{q}"</Button>
              </div>
            </CommandEmpty>
            <CommandGroup>
              {items.map(s => (
                <CommandItem key={s.school_id} value={s.name} onSelect={() => { onChange(s.name); setOpen(false); }}>
                  <Check className={`mr-2 h-4 w-4 ${value === s.name ? "opacity-100" : "opacity-0"}`} />
                  <div><div className="text-sm">{s.name}</div>{s.city && <div className="text-xs text-stone-500">{s.city}</div>}</div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default function Profile() {
  const { user: current, api, setUser } = useAuth();
  const { userId } = useParams();
  const isMe = !userId || userId === current?.user_id;
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [picture, setPicture] = useState("");
  const [education, setEducation] = useState([]);
  const [career, setCareer] = useState({ title: "", company: "", industry: "", linkedin: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (isMe) {
        setProfile(current);
        setName(current?.name || ""); setBio(current?.bio || "");
        setCity(current?.city || ""); setPicture(current?.picture || "");
        setEducation(current?.education || []);
        setCareer(current?.career || { title: "", company: "", industry: "", linkedin: "" });
      } else {
        const res = await api.get(`/profile/${userId}`);
        setProfile(res.data);
      }
    })();
    // eslint-disable-next-line
  }, [userId, current]);

  const addEdu = () => setEducation([...education, { level: "SMA/SMK", school_name: "", year_graduated: null, major: "" }]);
  const updEdu = (i, patch) => setEducation(education.map((e, idx) => idx === i ? { ...e, ...patch } : e));
  const rmEdu = (i) => setEducation(education.filter((_, idx) => idx !== i));

  const save = async () => {
    setBusy(true);
    try {
      const cleaned = education.filter(e => e.school_name);
      const res = await api.put("/profile", { name, bio, city, picture, education: cleaned, career });
      setUser(res.data);
      toast.success("Profil disimpan");
    } catch {
      toast.error("Gagal menyimpan");
    } finally { setBusy(false); }
  };

  if (!profile) return <div className="text-center py-16 text-stone-500">Memuat...</div>;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white rounded-3xl border border-stone-100 p-8">
        <div className="flex flex-col md:flex-row items-start gap-6">
          <Avatar className="h-24 w-24 border-4 border-white shadow-lg">
            <AvatarImage src={isMe ? picture : profile.picture} />
            <AvatarFallback className="text-3xl" style={{ background: "#FDF2EE", color: "#E06C53" }}>{profile.name?.[0]}</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            {isMe ? (
              <div className="space-y-3">
                <Input data-testid="profile-name" value={name} onChange={e => setName(e.target.value)} className="text-2xl font-display font-bold rounded-xl h-12 border-stone-200" placeholder="Nama Anda" />
                <div><Label className="text-xs text-stone-500">Foto Profil</Label><div className="mt-1.5"><ImageUpload value={picture} onChange={setPicture} label="Ganti Foto" testId="profile-picture-upload" /></div></div>
                <Input data-testid="profile-city" value={city} onChange={e => setCity(e.target.value)} className="rounded-xl border-stone-200" placeholder="Kota tinggal (opsional)" />
                <Textarea data-testid="profile-bio" value={bio} onChange={e => setBio(e.target.value)} className="rounded-xl border-stone-200 min-h-[70px]" placeholder="Bio singkat" />
              </div>
            ) : (
              <div>
                <h1 className="font-display font-bold text-3xl text-stone-900">{profile.name}</h1>
                {profile.city && <div className="text-sm text-stone-500 flex items-center gap-1 mt-1"><MapPin className="w-3 h-3" />{profile.city}</div>}
                {profile.bio && <p className="text-stone-700 mt-3 whitespace-pre-wrap">{profile.bio}</p>}
              </div>
            )}
          </div>
        </div>

        <div className="mt-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-xl text-stone-900 flex items-center gap-2"><GraduationCap className="w-5 h-5" style={{ color: "#E06C53" }} />Riwayat Pendidikan</h2>
            {isMe && <Button data-testid="add-education" onClick={addEdu} variant="outline" size="sm" className="rounded-full border-stone-200"><Plus className="w-4 h-4 mr-1" />Tambah</Button>}
          </div>

          <div className="space-y-4">
            {(isMe ? education : profile.education || []).map((e, i) => (
              <div key={i} className="p-4 rounded-2xl border border-stone-100 bg-stone-50/30">
                {isMe ? (
                  <div className="grid md:grid-cols-3 gap-3">
                    <div>
                      <Label className="text-xs">Jenjang</Label>
                      <Select value={e.level} onValueChange={v => updEdu(i, { level: v })}>
                        <SelectTrigger data-testid={`edu-level-${i}`} className="rounded-xl mt-1 h-11 border-stone-200"><SelectValue /></SelectTrigger>
                        <SelectContent>{LEVELS.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="md:col-span-2">
                      <Label className="text-xs">Nama Sekolah</Label>
                      <div className="mt-1"><SchoolAutocomplete level={e.level} value={e.school_name} onChange={(v) => updEdu(i, { school_name: v })} /></div>
                    </div>
                    <div>
                      <Label className="text-xs">Tahun Lulus</Label>
                      <Select value={e.year_graduated ? String(e.year_graduated) : ""} onValueChange={v => updEdu(i, { year_graduated: parseInt(v) })}>
                        <SelectTrigger data-testid={`edu-year-${i}`} className="rounded-xl mt-1 h-11 border-stone-200"><SelectValue placeholder="Pilih" /></SelectTrigger>
                        <SelectContent>{YEARS.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="md:col-span-2">
                      <Label className="text-xs">Jurusan/Prodi (opsional)</Label>
                      <Input data-testid={`edu-major-${i}`} value={e.major || ""} onChange={ev => updEdu(i, { major: ev.target.value })} placeholder="IPA / Teknik Informatika" className="rounded-xl mt-1 h-11 border-stone-200" />
                    </div>
                    <div className="md:col-span-3 flex justify-end">
                      <Button data-testid={`rm-edu-${i}`} onClick={() => rmEdu(i)} variant="ghost" size="sm" className="text-red-500 rounded-full"><Trash2 className="w-4 h-4 mr-1" />Hapus</Button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-sm font-semibold text-stone-900">{e.school_name}</div>
                    <div className="text-xs text-stone-500">{e.level}{e.major ? ` · ${e.major}` : ""}{e.year_graduated ? ` · Lulus ${e.year_graduated}` : ""}</div>
                  </div>
                )}
              </div>
            ))}
            {(isMe ? education : profile.education || []).length === 0 && <p className="text-sm text-stone-500">Belum ada riwayat pendidikan.</p>}
          </div>

          {/* Career section */}
          <div className="mt-8 pt-6 border-t border-stone-100">
            <h2 className="font-display font-bold text-xl text-stone-900 mb-4 flex items-center gap-2">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="#E06C53" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
              Karir & Pekerjaan
            </h2>
            {isMe ? (
              <div className="grid md:grid-cols-2 gap-3">
                <div><Label className="text-xs">Posisi/Jabatan</Label><Input data-testid="career-title" value={career.title} onChange={e => setCareer({ ...career, title: e.target.value })} placeholder="Product Designer" className="rounded-xl mt-1 h-11 border-stone-200" /></div>
                <div><Label className="text-xs">Perusahaan</Label><Input data-testid="career-company" value={career.company} onChange={e => setCareer({ ...career, company: e.target.value })} placeholder="Gojek" className="rounded-xl mt-1 h-11 border-stone-200" /></div>
                <div><Label className="text-xs">Industri</Label><Input data-testid="career-industry" value={career.industry} onChange={e => setCareer({ ...career, industry: e.target.value })} placeholder="Teknologi" className="rounded-xl mt-1 h-11 border-stone-200" /></div>
                <div><Label className="text-xs">LinkedIn URL</Label><Input data-testid="career-linkedin" value={career.linkedin} onChange={e => setCareer({ ...career, linkedin: e.target.value })} placeholder="https://linkedin.com/in/..." className="rounded-xl mt-1 h-11 border-stone-200" /></div>
              </div>
            ) : (
              profile.career?.title || profile.career?.company ? (
                <div className="p-4 rounded-2xl border border-stone-100 bg-stone-50/30">
                  <div className="text-sm font-semibold text-stone-900">{profile.career?.title}{profile.career?.company ? ` @ ${profile.career.company}` : ""}</div>
                  {profile.career?.industry && <div className="text-xs text-stone-500 mt-1">{profile.career.industry}</div>}
                  {profile.career?.linkedin && <a href={profile.career.linkedin} target="_blank" rel="noopener noreferrer" className="text-xs mt-1 inline-block hover:underline" style={{ color: "#E06C53" }}>LinkedIn Profile</a>}
                </div>
              ) : <p className="text-sm text-stone-500">Belum ada info karir.</p>
            )}
          </div>

          {isMe && (
            <Button data-testid="save-profile" onClick={save} disabled={busy} className="mt-6 rounded-full text-white font-semibold px-8 h-11" style={{ background: "#E06C53" }}>
              <Save className="w-4 h-4 mr-2" />{busy ? "Menyimpan..." : "Simpan Profil"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
