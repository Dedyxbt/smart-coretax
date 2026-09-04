import { useState, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { API } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";

/**
 * Reusable image upload widget.
 * - Calls POST /api/upload and returns URL via onUploaded.
 * - Shows preview and remove option.
 */
export default function ImageUpload({ value, onChange, label = "Upload gambar", testId = "image-upload", accept = "image/*" }) {
  const { token } = useAuth();
  const inputRef = useRef();
  const [busy, setBusy] = useState(false);

  const handle = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Maksimal 10MB");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${API}/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) throw new Error("upload failed");
      const data = await res.json();
      // url returned as "/api/files/..."; make absolute
      const backend = process.env.REACT_APP_BACKEND_URL;
      const fullUrl = data.url.startsWith("http") ? data.url : `${backend}${data.url}`;
      onChange(fullUrl);
      toast.success("Gambar berhasil diunggah");
    } catch (err) {
      toast.error("Gagal mengunggah gambar");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="inline-flex flex-col gap-2">
      <input ref={inputRef} type="file" accept={accept} onChange={handle} className="hidden" data-testid={`${testId}-input`} />
      {value ? (
        <div className="relative inline-block">
          <img src={value} alt="preview" className="max-h-48 rounded-2xl border border-stone-200" />
          <button data-testid={`${testId}-remove`} onClick={() => onChange("")} className="absolute -top-2 -right-2 bg-white shadow rounded-full p-1 border border-stone-200 hover:bg-stone-50">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <Button data-testid={testId} type="button" variant="outline" onClick={() => inputRef.current?.click()} disabled={busy} className="rounded-full border-stone-200 gap-2">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}
          {busy ? "Mengunggah..." : label}
        </Button>
      )}
    </div>
  );
}
