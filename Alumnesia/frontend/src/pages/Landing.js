import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GraduationCap, MessageCircle, Users, Video, Sparkles, Heart } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

export default function Landing() {
  const { user, login, register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [regData, setRegData] = useState({ name: "", email: "", password: "" });

  useEffect(() => { if (user) navigate("/feed"); }, [user, navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(loginData.email, loginData.password);
      toast.success("Selamat datang kembali!");
      navigate("/feed");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Login gagal");
    } finally { setBusy(false); }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await register(regData.name, regData.email, regData.password);
      toast.success("Akun berhasil dibuat!");
      navigate("/feed");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Registrasi gagal");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: "#FDFBF7" }}>
      {/* Warm decorative blobs */}
      <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full blur-3xl opacity-40" style={{ background: "#E06C53" }} />
      <div className="absolute top-1/2 -left-40 w-96 h-96 rounded-full blur-3xl opacity-30" style={{ background: "#F4A261" }} />

      <nav className="relative z-10 px-6 md:px-16 py-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ background: "#E06C53" }}>
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <span className="font-display font-bold text-2xl text-stone-900">Alumnesia</span>
        </div>
        <div className="hidden md:flex gap-6 text-sm text-stone-700">
          <a href="#fitur" className="hover:text-stone-900">Fitur</a>
          <a href="#tentang" className="hover:text-stone-900">Tentang</a>
        </div>
      </nav>

      <div className="relative z-10 px-6 md:px-16 pt-8 md:pt-16 pb-24 grid lg:grid-cols-2 gap-16 items-center max-w-7xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/70 backdrop-blur border border-stone-200 text-xs font-medium text-stone-700 mb-6">
            <Sparkles className="w-3.5 h-3.5" style={{ color: "#E06C53" }} /> Reuni digital dari SD hingga Kuliah
          </div>
          <h1 className="font-display font-extrabold tracking-tighter text-5xl sm:text-6xl lg:text-7xl text-stone-900 leading-[0.95]">
            Rangkul lagi <span className="warm-gradient-text">teman lama</span> Anda.
          </h1>
          <p className="mt-6 text-lg text-stone-600 max-w-xl leading-relaxed">
            Temukan alumni sekolah Anda se-Indonesia. Ngobrol, video call, meeting dengan screen share, dan berbagi cerita bersama komunitas seangkatan.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-4 max-w-md">
            {[
              { icon: Users, label: "Cari alumni" },
              { icon: MessageCircle, label: "Chat real-time" },
              { icon: Video, label: "Video meeting" },
              { icon: Heart, label: "Feed komunitas" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white border border-stone-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
                <Icon className="w-5 h-5" style={{ color: "#E06C53" }} />
                <span className="text-sm font-medium text-stone-800">{label}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <div className="relative bg-white rounded-3xl border border-stone-100 shadow-[0_20px_60px_rgb(0,0,0,0.08)] p-8">
            <h2 className="font-display font-bold text-2xl text-stone-900">Masuk atau Daftar</h2>
            <p className="text-sm text-stone-500 mb-6">Gunakan email atau lanjut dengan Google.</p>

            

            <div className="flex items-center gap-4 mb-5">
              <div className="flex-1 h-px bg-stone-200" />
              <span className="text-xs text-stone-400 uppercase tracking-wider">atau email</span>
              <div className="flex-1 h-px bg-stone-200" />
            </div>

            <Tabs defaultValue="login">
              <TabsList className="grid grid-cols-2 w-full mb-4 rounded-xl">
                <TabsTrigger value="login" data-testid="tab-login">Masuk</TabsTrigger>
                <TabsTrigger value="register" data-testid="tab-register">Daftar</TabsTrigger>
              </TabsList>
              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <Label htmlFor="l-email">Email</Label>
                    <Input data-testid="login-email" id="l-email" type="email" required value={loginData.email} onChange={e => setLoginData({ ...loginData, email: e.target.value })} className="h-11 rounded-xl mt-1.5" />
                  </div>
                  <div>
                    <Label htmlFor="l-pw">Password</Label>
                    <Input data-testid="login-password" id="l-pw" type="password" required value={loginData.password} onChange={e => setLoginData({ ...loginData, password: e.target.value })} className="h-11 rounded-xl mt-1.5" />
                  </div>
                  <Button data-testid="login-submit" disabled={busy} type="submit" className="w-full h-12 rounded-xl text-white font-semibold active:scale-95 transition-transform" style={{ background: "#E06C53" }}>
                    {busy ? "Memuat..." : "Masuk"}
                  </Button>
                </form>
              </TabsContent>
              <TabsContent value="register">
                <form onSubmit={handleRegister} className="space-y-4">
                  <div>
                    <Label htmlFor="r-name">Nama Lengkap</Label>
                    <Input data-testid="reg-name" id="r-name" required value={regData.name} onChange={e => setRegData({ ...regData, name: e.target.value })} className="h-11 rounded-xl mt-1.5" />
                  </div>
                  <div>
                    <Label htmlFor="r-email">Email</Label>
                    <Input data-testid="reg-email" id="r-email" type="email" required value={regData.email} onChange={e => setRegData({ ...regData, email: e.target.value })} className="h-11 rounded-xl mt-1.5" />
                  </div>
                  <div>
                    <Label htmlFor="r-pw">Password (min 6 karakter)</Label>
                    <Input data-testid="reg-password" id="r-pw" type="password" required minLength={6} value={regData.password} onChange={e => setRegData({ ...regData, password: e.target.value })} className="h-11 rounded-xl mt-1.5" />
                  </div>
                  <Button data-testid="reg-submit" disabled={busy} type="submit" className="w-full h-12 rounded-xl text-white font-semibold active:scale-95 transition-transform" style={{ background: "#E06C53" }}>
                    {busy ? "Memuat..." : "Buat Akun"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </div>
        </motion.div>
      </div>

      <section id="fitur" className="relative z-10 max-w-7xl mx-auto px-6 md:px-16 pb-24">
        <h2 className="font-display font-bold text-3xl md:text-4xl text-stone-900 tracking-tight">Semua yang kamu butuhkan untuk terhubung.</h2>
        <div className="grid md:grid-cols-3 gap-6 mt-10">
          {[
            { icon: GraduationCap, title: "Riwayat pendidikan lengkap", desc: "Dari SD, SMP, SMA/SMK hingga Kuliah. Otomatis cocokkan dengan alumni seangkatan." },
            { icon: Video, title: "Meeting seperti Zoom", desc: "Video call, group call, screen share dokumen, chat dalam meeting." },
            { icon: MessageCircle, title: "Chat & Feed", desc: "Berbagi cerita, foto, like, komen, share. Chat 1-on-1 real-time." },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="bg-white p-8 rounded-3xl border border-stone-100 hover:-translate-y-1 transition-transform duration-300 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_20px_40px_rgb(0,0,0,0.08)]">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4" style={{ background: "#FDF2EE" }}>
                <Icon className="w-6 h-6" style={{ color: "#E06C53" }} />
              </div>
              <h3 className="font-display font-bold text-xl text-stone-900">{title}</h3>
              <p className="text-stone-600 mt-2 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
