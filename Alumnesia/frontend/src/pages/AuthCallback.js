import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

export default function AuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    // Karena login Google (Emergent) sudah kita hapus dari backend,
    // kita langsung arahkan kembali ke halaman utama/login.
    toast.info("Login Google sementara dinonaktifkan. Silakan gunakan Email & Password.");
    
    // Hapus hash session_id dari URL agar tidak loop
    window.history.replaceState(null, "", "/");
    navigate("/", { replace: true });
  }, [navigate]);

  return (
    <div className="flex items-center justify-center h-screen text-stone-600">
      Mengalihkan ke halaman login...
    </div>
  );
}