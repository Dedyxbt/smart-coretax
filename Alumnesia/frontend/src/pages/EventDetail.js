import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowLeft, Calendar, MapPin, Video, Users, Trash2, ImagePlus } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import ImageUpload from "@/components/ImageUpload";
import { Textarea } from "@/components/ui/textarea";

export default function EventDetail() {
  const { eventId } = useParams();
  const { api, user } = useAuth();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [newPhotoUrl, setNewPhotoUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [lightbox, setLightbox] = useState(null);

  const load = async () => {
    const [e, p] = await Promise.all([
      api.get(`/events/${eventId}`),
      api.get(`/events/${eventId}/photos`),
    ]);
    setEvent(e.data); setPhotos(p.data);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [eventId]);

  const rsvp = async (status) => {
    await api.post(`/events/${eventId}/rsvp`, { status });
    toast.success("RSVP tersimpan");
    load();
  };

  const uploadPhoto = async () => {
    if (!newPhotoUrl) return toast.error("Pilih foto dulu");
    await api.post(`/events/${eventId}/photos`, { image_url: newPhotoUrl, caption });
    setNewPhotoUrl(""); setCaption("");
    toast.success("Foto ditambahkan");
    load();
  };

  const removePhoto = async (pid) => {
    if (!window.confirm("Hapus foto ini?")) return;
    await api.delete(`/events/${eventId}/photos/${pid}`);
    load();
  };

  if (!event) return <div className="text-center py-16 text-stone-500">Memuat...</div>;

  const going = Object.values(event.rsvps || {}).filter(r => r.status === "going");
  const maybe = Object.values(event.rsvps || {}).filter(r => r.status === "maybe");
  const myStatus = event.rsvps?.[user.user_id]?.status;
  const dt = new Date(event.event_date);
  const past = dt < new Date();

  return (
    <div className="max-w-5xl mx-auto">
      <Button data-testid="back-events" variant="ghost" onClick={() => navigate("/events")} className="rounded-full mb-4">
        <ArrowLeft className="w-4 h-4 mr-2" />Kembali
      </Button>

      <div className="bg-white rounded-3xl border border-stone-100 p-8 mb-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="font-display font-extrabold text-3xl md:text-4xl tracking-tight text-stone-900">{event.title}</h1>
            <div className="text-sm text-stone-600 mt-2 flex items-center gap-1"><Calendar className="w-4 h-4" style={{ color: "#E06C53" }} />{dt.toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short" })}</div>
            <div className="text-sm text-stone-600 mt-1 flex items-center gap-1">{event.is_online ? <Video className="w-4 h-4" style={{ color: "#E06C53" }} /> : <MapPin className="w-4 h-4" style={{ color: "#E06C53" }} />}{event.location || (event.is_online ? "Online" : "TBA")}</div>
            <div className="text-xs text-stone-500 mt-3">Host: {event.host_name}</div>
          </div>
          {past && <span className="text-xs px-3 py-1 rounded-full bg-stone-100 text-stone-500 uppercase font-semibold">Selesai</span>}
        </div>
        {event.description && <p className="text-stone-700 mt-4 whitespace-pre-wrap leading-relaxed">{event.description}</p>}

        <div className="mt-6 flex gap-2 flex-wrap">
          <Button data-testid="detail-rsvp-going" onClick={() => rsvp("going")} className={`rounded-full font-medium ${myStatus === "going" ? "text-white" : "text-stone-700"}`} style={{ background: myStatus === "going" ? "#E06C53" : "#F3F0EB" }}>Hadir</Button>
          <Button data-testid="detail-rsvp-maybe" onClick={() => rsvp("maybe")} className={`rounded-full font-medium ${myStatus === "maybe" ? "text-white" : "text-stone-700"}`} style={{ background: myStatus === "maybe" ? "#F4A261" : "#F3F0EB" }}>Mungkin</Button>
          <Button data-testid="detail-rsvp-notgoing" onClick={() => rsvp("not_going")} variant="outline" className="rounded-full border-stone-200">Tidak</Button>
        </div>

        <div className="mt-6 flex items-center gap-4 text-sm text-stone-600">
          <div className="flex items-center gap-2"><Users className="w-4 h-4" />{going.length} hadir</div>
          <div>{maybe.length} mungkin</div>
        </div>
        <div className="flex -space-x-2 mt-3">
          {going.slice(0, 12).map((r, i) => (
            <Avatar key={i} className="h-8 w-8 border-2 border-white"><AvatarImage src={r.picture} /><AvatarFallback className="text-[10px]" style={{ background: "#FDF2EE", color: "#E06C53" }}>{r.name?.[0]}</AvatarFallback></Avatar>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-stone-100 p-8">
        <h2 className="font-display font-bold text-2xl text-stone-900 mb-4 flex items-center gap-2"><ImagePlus className="w-5 h-5" style={{ color: "#E06C53" }} />Galeri Reuni</h2>

        <div className="bg-stone-50 rounded-2xl p-4 border border-stone-100 mb-6">
          <div className="flex flex-col md:flex-row items-start gap-3">
            <ImageUpload value={newPhotoUrl} onChange={setNewPhotoUrl} label="Pilih Foto" testId="event-photo-upload" />
            <Textarea data-testid="event-photo-caption" value={caption} onChange={e => setCaption(e.target.value)} placeholder="Caption (opsional)" className="rounded-xl border-stone-200 min-h-[44px] flex-1 bg-white" />
            <Button data-testid="event-photo-add" onClick={uploadPhoto} disabled={!newPhotoUrl} className="rounded-full text-white font-semibold" style={{ background: "#E06C53" }}>Tambah</Button>
          </div>
        </div>

        {photos.length === 0 ? (
          <div className="text-center py-12 text-stone-500">Belum ada foto. Jadilah yang pertama berbagi!</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {photos.map((p, i) => (
              <motion.div key={p.photo_id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }} className="relative group rounded-2xl overflow-hidden aspect-square cursor-pointer" onClick={() => setLightbox(p)} data-testid={`photo-${p.photo_id}`}>
                <img src={p.image_url} alt={p.caption} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                {(p.user_id === user.user_id || event.host_id === user.user_id) && (
                  <button data-testid={`rm-photo-${p.photo_id}`} onClick={(e) => { e.stopPropagation(); removePhoto(p.photo_id); }} className="absolute top-2 right-2 bg-white/90 rounded-full p-1.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                    <Trash2 className="w-3.5 h-3.5 text-red-500" />
                  </button>
                )}
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                  <div className="text-xs text-white/90 truncate">{p.uploader_name}</div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {lightbox && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6" onClick={() => setLightbox(null)} data-testid="photo-lightbox">
          <div className="max-w-4xl max-h-[90vh] flex flex-col items-center gap-3" onClick={e => e.stopPropagation()}>
            <img src={lightbox.image_url} alt={lightbox.caption} className="max-h-[75vh] rounded-2xl" />
            <div className="text-white text-center">
              <div className="text-sm">{lightbox.caption}</div>
              <div className="text-xs opacity-70 mt-1">— {lightbox.uploader_name}</div>
            </div>
            <Button onClick={() => setLightbox(null)} className="rounded-full text-white" style={{ background: "#E06C53" }}>Tutup</Button>
          </div>
        </div>
      )}
    </div>
  );
}
