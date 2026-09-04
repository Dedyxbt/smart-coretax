import "@/App.css";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/outfit/800.css";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import Landing from "@/pages/Landing";
import Feed from "@/pages/Feed";
import Discover from "@/pages/Discover";
import Chat from "@/pages/Chat";
import Meetings from "@/pages/Meetings";
import MeetingRoom from "@/pages/MeetingRoom";
import Profile from "@/pages/Profile";
import Groups from "@/pages/Groups";
import GroupChat from "@/pages/GroupChat";
import Events from "@/pages/Events";
import EventDetail from "@/pages/EventDetail";
import Jobs from "@/pages/Jobs";
import AuthCallback from "@/pages/AuthCallback";
import AppShell from "@/components/AppShell";
import { Toaster } from "sonner";

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex items-center justify-center h-screen text-stone-500">Memuat...</div>;
  if (!user) return <Navigate to="/" replace />;
  return <AppShell>{children}</AppShell>;
}

function Router() {
  const location = useLocation();
  if (location.hash?.includes("session_id=")) return <AuthCallback />;
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/feed" element={<Protected><Feed /></Protected>} />
      <Route path="/discover" element={<Protected><Discover /></Protected>} />
      <Route path="/chat" element={<Protected><Chat /></Protected>} />
      <Route path="/chat/:userId" element={<Protected><Chat /></Protected>} />
      <Route path="/meetings" element={<Protected><Meetings /></Protected>} />
      <Route path="/meetings/:meetingId" element={<Protected><MeetingRoom /></Protected>} />
      <Route path="/groups" element={<Protected><Groups /></Protected>} />
      <Route path="/groups/:groupId" element={<Protected><GroupChat /></Protected>} />
      <Route path="/events" element={<Protected><Events /></Protected>} />
      <Route path="/events/:eventId" element={<Protected><EventDetail /></Protected>} />
      <Route path="/jobs" element={<Protected><Jobs /></Protected>} />
      <Route path="/profile" element={<Protected><Profile /></Protected>} />
      <Route path="/profile/:userId" element={<Protected><Profile /></Protected>} />
    </Routes>
  );
}

export default function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <Router />
          <Toaster position="top-right" richColors />
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}
