import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Heart, MessageCircle, Share2, Send, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import ImageUpload from "@/components/ImageUpload";

function timeAgo(iso) {
  const d = new Date(iso);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "baru saja";
  if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  return `${Math.floor(diff / 86400)} hari lalu`;
}

export default function Feed() {
  const { api, user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [openComments, setOpenComments] = useState({});
  const [commentText, setCommentText] = useState({});
  const [suggestions, setSuggestions] = useState([]);

  const load = async () => {
    const res = await api.get("/posts");
    setPosts(res.data);
  };
  const loadSuggestions = async () => {
    try {
      const res = await api.post("/ai/friend-suggestions");
      setSuggestions(res.data.suggestions || []);
    } catch {}
  };

  useEffect(() => { load(); loadSuggestions(); /* eslint-disable-next-line */ }, []);

  const publish = async () => {
    if (!content.trim()) return;
    setBusy(true);
    try {
      // Fire-and-forget moderation (background); don't block post creation.
      // If content is unsafe, post can be removed later by admin.
      api.post("/ai/moderate", { content }).then(({ data }) => {
        if (data?.safe === false) toast.warning("Moderator AI: " + data.verdict);
      }).catch(() => {});
      await api.post("/posts", { content, image_url: imageUrl || null });
      setContent(""); setImageUrl("");
      await load();
      toast.success("Postingan terkirim");
    } catch (e) {
      toast.error("Gagal memposting");
    } finally { setBusy(false); }
  };

  const toggleLike = async (post_id) => {
    const res = await api.post(`/posts/${post_id}/like`);
    setPosts(prev => prev.map(p => p.post_id === post_id ? res.data.post : p));
  };
  const sharePost = async (post_id) => {
    const res = await api.post(`/posts/${post_id}/share`);
    setPosts(prev => prev.map(p => p.post_id === post_id ? res.data : p));
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/feed#${post_id}`);
      toast.success("Link disalin ke clipboard");
    } catch { toast.success("Post dibagikan"); }
  };
  const submitComment = async (post_id) => {
    const text = commentText[post_id];
    if (!text?.trim()) return;
    const res = await api.post(`/posts/${post_id}/comment`, { content: text });
    setPosts(prev => prev.map(p => p.post_id === post_id ? res.data : p));
    setCommentText({ ...commentText, [post_id]: "" });
  };

  return (
    <div className="grid lg:grid-cols-12 gap-8">
      <div className="lg:col-span-8 space-y-5">
        {/* Composer */}
        <div className="bg-white rounded-3xl border border-stone-100 p-6 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
          <div className="flex gap-3">
            <Avatar className="h-11 w-11 border border-stone-200">
              <AvatarImage src={user?.picture} />
              <AvatarFallback style={{ background: "#FDF2EE", color: "#E06C53" }}>{user?.name?.[0]}</AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <Textarea data-testid="post-input" placeholder={`Apa cerita Anda hari ini, ${user?.name?.split(" ")[0]}?`} value={content} onChange={e => setContent(e.target.value)} className="rounded-2xl border-stone-200 resize-none min-h-[80px]" />
              <div className="flex items-center justify-between mt-3 gap-2 flex-wrap">
                <ImageUpload value={imageUrl} onChange={setImageUrl} label="Foto" testId="post-image-upload" />
                <Button data-testid="post-submit" disabled={busy || !content.trim()} onClick={publish} className="rounded-full text-white font-semibold" style={{ background: "#E06C53" }}>
                  <Send className="w-4 h-4 mr-2" />{busy ? "Mengirim..." : "Posting"}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Posts */}
        <AnimatePresence>
          {posts.map((p, idx) => {
            const liked = p.likes?.includes(user?.user_id);
            const opened = openComments[p.post_id];
            return (
              <motion.article
                key={p.post_id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="bg-white rounded-3xl border border-stone-100 shadow-[0_8px_30px_rgb(0,0,0,0.03)] overflow-hidden"
                data-testid={`post-${p.post_id}`}
              >
                <div className="p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <Link to={`/profile/${p.user_id}`}>
                      <Avatar className="h-11 w-11 border border-stone-200">
                        <AvatarImage src={p.author_picture} />
                        <AvatarFallback style={{ background: "#FDF2EE", color: "#E06C53" }}>{p.author_name?.[0]}</AvatarFallback>
                      </Avatar>
                    </Link>
                    <div>
                      <Link to={`/profile/${p.user_id}`} className="font-semibold text-stone-900 hover:underline">{p.author_name}</Link>
                      <div className="text-xs text-stone-500">{timeAgo(p.created_at)}</div>
                    </div>
                  </div>
                  <p className="text-stone-800 leading-relaxed whitespace-pre-wrap">{p.content}</p>
                  {p.image_url && <img src={p.image_url} alt="" className="mt-4 rounded-2xl max-h-96 w-full object-cover" />}
                </div>
                <div className="px-6 pb-4 flex items-center gap-6 text-sm">
                  <button data-testid={`like-${p.post_id}`} onClick={() => toggleLike(p.post_id)} className="flex items-center gap-1.5 hover:text-red-500 transition-colors" style={liked ? { color: "#E06C53" } : { color: "#4B5563" }}>
                    <Heart className="w-5 h-5" fill={liked ? "#E06C53" : "none"} />
                    <span className="font-medium">{p.likes?.length || 0}</span>
                  </button>
                  <button data-testid={`comment-${p.post_id}`} onClick={() => setOpenComments({ ...openComments, [p.post_id]: !opened })} className="flex items-center gap-1.5 text-stone-600 hover:text-stone-900">
                    <MessageCircle className="w-5 h-5" />
                    <span className="font-medium">{p.comments?.length || 0}</span>
                  </button>
                  <button data-testid={`share-${p.post_id}`} onClick={() => sharePost(p.post_id)} className="flex items-center gap-1.5 text-stone-600 hover:text-stone-900">
                    <Share2 className="w-5 h-5" />
                    <span className="font-medium">{p.share_count || 0}</span>
                  </button>
                </div>
                {opened && (
                  <div className="border-t border-stone-100 p-4 space-y-3 bg-stone-50/50">
                    {p.comments?.map(c => (
                      <div key={c.comment_id} className="flex gap-2">
                        <Avatar className="h-8 w-8"><AvatarImage src={c.author_picture} /><AvatarFallback style={{ background: "#FDF2EE", color: "#E06C53" }}>{c.author_name?.[0]}</AvatarFallback></Avatar>
                        <div className="bg-white rounded-2xl px-4 py-2 flex-1 border border-stone-100">
                          <div className="text-xs font-semibold text-stone-900">{c.author_name}</div>
                          <div className="text-sm text-stone-700">{c.content}</div>
                        </div>
                      </div>
                    ))}
                    <div className="flex gap-2 pt-1">
                      <Input data-testid={`comment-input-${p.post_id}`} placeholder="Tulis komentar..." value={commentText[p.post_id] || ""} onChange={e => setCommentText({ ...commentText, [p.post_id]: e.target.value })} onKeyDown={e => e.key === "Enter" && submitComment(p.post_id)} className="rounded-full border-stone-200 h-10 bg-white" />
                      <Button data-testid={`comment-send-${p.post_id}`} onClick={() => submitComment(p.post_id)} className="rounded-full text-white" style={{ background: "#E06C53" }}><Send className="w-4 h-4" /></Button>
                    </div>
                  </div>
                )}
              </motion.article>
            );
          })}
        </AnimatePresence>
        {posts.length === 0 && <div className="text-center py-16 text-stone-500">Belum ada postingan. Jadilah yang pertama!</div>}
      </div>

      <aside className="lg:col-span-4 space-y-5">
        <div className="bg-white rounded-3xl border border-stone-100 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4" style={{ color: "#E06C53" }} />
            <h3 className="font-display font-bold text-lg text-stone-900">Teman se-almamater</h3>
          </div>
          {suggestions.length === 0 && <p className="text-sm text-stone-500">Lengkapi riwayat pendidikan Anda di profil untuk mendapatkan saran teman.</p>}
          <div className="space-y-3">
            {suggestions.slice(0, 5).map(s => (
              <Link key={s.user_id} to={`/profile/${s.user_id}`} className="flex items-center gap-3 p-2 rounded-2xl hover:bg-stone-50 transition-colors">
                <Avatar className="h-10 w-10"><AvatarImage src={s.picture} /><AvatarFallback style={{ background: "#FDF2EE", color: "#E06C53" }}>{s.name?.[0]}</AvatarFallback></Avatar>
                <div className="flex-1">
                  <div className="font-medium text-sm text-stone-900">{s.name}</div>
                  <div className="text-xs text-stone-500 truncate">{s.education?.[0]?.school_name}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
