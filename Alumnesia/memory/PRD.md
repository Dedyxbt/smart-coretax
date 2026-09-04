# Alumnesia — Product Requirements Document

## Original Problem Statement (verbatim)
> saya sebelumnya sudah buat aplikasi untuk chat alumni sekolah menengah lulusan saya, terlampir kodingnya saya mau kamu lakukan modifikasi agar lebih menarik dan berlaku untuk semua orang, misalnya saya lulusan dari SD sampai kuliah saya bisa login dan saya bisa bertemu dengan teman teman saya jika ada teman saya yang login juga dan input nama sekolah yang sama, kalo bisa nama sekolahnya otomatis terisi nama sekolah se indonesia dari sd sampai kuliah, di dalam aplikasi saya bisa chat, video call, video call group, posting, like, coment, share dan bisa meeting yang bisa berbagi tampilan dokumeen seperti gmeet tau zoom

## User Choices
- Auth: JWT + Emergent Google Auth (both)
- Schools DB: Kombinasi (seed populer + autocomplete + user-created)
- Video: Jitsi Meet (embed)
- Features: All at once
- LLM: Emergent Universal Key (Claude Sonnet)
- UX must be user-friendly

## Architecture
- Backend: FastAPI + Motor MongoDB, JWT (PyJWT), bcrypt, httpx for Emergent Auth
- Frontend: React 19 + Tailwind + shadcn/ui + framer-motion + @jitsi/react-sdk + sonner
- Fonts: Outfit (headings) + Plus Jakarta Sans (body)

## Personas
- Alumni SD/SMP/SMA/Kuliah se-Indonesia yang ingin reconnect
- Host reuni untuk mengadakan meeting virtual

## Implemented (Feb 2026)
- Auth: register / login (JWT), Google login via Emergent, `/auth/me`, logout
- Profile: multi-level education (SD/SMP/SMA/Kuliah), autocomplete schools, city, bio, picture (real upload), **career info (posisi, perusahaan, industri, LinkedIn)**
- Schools: seeded 30+ sekolah populer (SD/SMP/SMA/Kuliah), search + create-on-demand
- Alumni Discovery: search by school + jenjang + tahun lulus
- Feed: post (upload gambar Emergent Object Storage), like/comment/share. AI moderasi non-blocking.
- **Chat 1-on-1 real-time via WebSocket** (autentikasi JWT, reconnect otomatis, safety polling 10s)
- Meetings: Jitsi (video call, group call, screen share)
- AI: content moderation (Claude Sonnet 4.5), friend suggestions
- Notifications: bell + badge unread, **browser push (Notification API) saat tab tidak fokus**, auto-trigger like/comment/message/RSVP/group message
- **Groups (Angkatan)**: chat multi-user via WebSocket, tabs Disarankan/Saya/Semua
- **Events (Reuni)**: create + RSVP + **Galeri Foto Reuni** (upload, lightbox, hapus)
- **Jobs / Papan Karir Alumni**: pasang lowongan (title/company/desc/lokasi/remote/gaji/URL/email/tipe), search, filter remote, hapus milik sendiri, chat pemasang lowongan
- WebSocket routes: `/api/ws/chat/{user_id}?token=<jwt>` dan `/api/ws/group/{group_id}/{user_id}?token=<jwt>` — auth wajib

## Backlog / Next
- P1: WebSocket reconnect status indicator ("Reconnecting..." UI)
- P1: Push notif via service worker (PWA) untuk mobile background
- P2: Job saved/bookmark + tracking pelamar
- P2: Event share ke chat/group ("undang teman")
- P3: Refactor server.py ke multi-file routers
