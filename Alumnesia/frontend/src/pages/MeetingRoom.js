import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Copy, Video, ExternalLink } from "lucide-react";
import { toast } from "sonner";

export default function MeetingRoom() {
  const { meetingId } = useParams();
  const { api, user } = useAuth();
  const navigate = useNavigate();
  const [meeting, setMeeting] = useState(null);

  useEffect(() => {
    api
      .get(`/meetings/${meetingId}`)
      .then((r) => setMeeting(r.data))
      .catch(() => {
        toast.error("Meeting tidak ditemukan");
        navigate("/meetings");
      });
    // eslint-disable-next-line
  }, [meetingId]);

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success("Link meeting disalin — bagikan ke teman!");
  };

  const openJitsi = () => {
    if (meeting) {
      window.open(`https://meet.jit.si/${meeting.room_name}`, "_blank");
    }
  };

  if (!meeting) {
    return (
      <div className="text-center py-16 text-stone-500">Memuat...</div>
    );
  }

  const jitsiUrl = `https://meet.jit.si/${meeting.room_name}`;

  return (
    <div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Button
            data-testid="back-to-meetings"
            variant="ghost"
            onClick={() => navigate("/meetings")}
            className="rounded-full"
          >
            <ArrowLeft className="w-4 h-4 mr-2" /> Kembali
          </Button>
          <div>
            <h1 className="font-display font-bold text-2xl text-stone-900">
              {meeting.title}
            </h1>
            <p className="text-xs text-stone-500">Host: {meeting.host_name}</p>
          </div>
        </div>
        <Button
          data-testid="copy-meeting-link"
          onClick={copyLink}
          variant="outline"
          className="rounded-full border-stone-200"
        >
          <Copy className="w-4 h-4 mr-2" /> Salin Link Undangan
        </Button>
      </div>

      {/* Card besar untuk buka Jitsi - tanpa embed, tanpa batas 5 menit */}
      <div className="bg-gradient-to-br from-stone-900 to-stone-800 rounded-3xl p-8 md:p-12 text-center shadow-[0_20px_60px_rgb(0,0,0,0.15)]">
        <div
          className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
          style={{ background: "#E06C53" }}
        >
          <Video className="w-10 h-10 text-white" />
        </div>
        <h2 className="font-display font-bold text-3xl text-white mb-2">
          {meeting.title}
        </h2>
        <p className="text-stone-400 mb-2">
          Hosted by <span className="text-white font-semibold">{meeting.host_name}</span>
        </p>
        <p className="text-stone-500 text-sm mb-8">
          Klik tombol di bawah untuk bergabung via Jitsi Meet (tanpa batas waktu)
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
          <Button
            data-testid="open-jitsi-btn"
            onClick={openJitsi}
            className="h-14 px-8 rounded-full text-white font-semibold text-lg"
            style={{ background: "#E06C53" }}
          >
            <ExternalLink className="w-5 h-5 mr-2" />
            Buka di Jitsi Meet
          </Button>
        </div>

        <div className="mt-8 pt-6 border-t border-stone-700">
          <p className="text-stone-500 text-xs mb-2">Atau salin link Jitsi langsung:</p>
          <div className="flex items-center justify-center gap-2">
            <code className="bg-stone-950 text-stone-300 px-3 py-2 rounded-lg text-xs break-all">
              {jitsiUrl}
            </code>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                navigator.clipboard.writeText(jitsiUrl);
                toast.success("Link Jitsi disalin");
              }}
              className="text-stone-400 hover:text-white"
            >
              <Copy className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-6 bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900">
        <p className="font-semibold mb-1">💡 Tips:</p>
        <ul className="list-disc list-inside space-y-1 text-amber-800">
          <li>Meeting dibuka di tab baru Jitsi Meet — <strong>tanpa batas waktu 5 menit</strong></li>
          <li>Bagikan link undangan Alumnesia ini ke teman agar mereka bisa join</li>
          <li>Fitur: screen share, chat dalam meeting, ganti background, rekam (via Jitsi)</li>
        </ul>
      </div>
    </div>
  );
}