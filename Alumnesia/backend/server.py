"""Alumni Connect Indonesia - Backend API
Features: JWT auth, Multi-level education, Alumni discovery, Chat, Feed, Meetings (Jitsi), AI moderation (Groq), Cloudinary Storage.
"""
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, WebSocket, WebSocketDisconnect, UploadFile, File, Header, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import secrets
import requests
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict
import uuid
import bcrypt
import jwt
import httpx
from datetime import datetime, timezone, timedelta

# Import Cloudinary & Groq
import cloudinary
import cloudinary.uploader
from groq import Groq

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get('JWT_SECRET', 'change-me')

# === Inisialisasi Cloudinary ===
cloudinary.config(
    cloud_name=os.environ.get("CLOUDINARY_CLOUD_NAME"),
    api_key=os.environ.get("CLOUDINARY_API_KEY"),
    api_secret=os.environ.get("CLOUDINARY_API_SECRET")
)

# === Inisialisasi Groq Client ===
groq_client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

app = FastAPI(title="Alumni Connect Indonesia")
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)


def utc_now():
    return datetime.now(timezone.utc)


def make_token(user_id: str) -> str:
    payload = {"user_id": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=30)}
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


async def get_current_user(request: Request, credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)):
    """Support JWT (Authorization Bearer) or session_token (cookie)."""
    token = None
    if credentials:
        token = credentials.credentials
    if not token:
        token = request.cookies.get("session_token")
    if not token:
        raise HTTPException(401, "Not authenticated")

    # Try JWT first
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        user_id = payload["user_id"]
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
        if user:
            return user
    except jwt.PyJWTError:
        pass

    # Try session_token fallback
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if session:
        expires_at = session["expires_at"]
        if isinstance(expires_at, str):
            expires_at = datetime.fromisoformat(expires_at)
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at >= datetime.now(timezone.utc):
            user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0, "password_hash": 0})
            if user:
                return user
    raise HTTPException(401, "Invalid or expired token")


# ============ Models ============
class Education(BaseModel):
    level: str
    school_name: str
    year_graduated: Optional[int] = None
    major: Optional[str] = None

class RegisterInput(BaseModel):
    name: str
    email: EmailStr
    password: str
    bio: Optional[str] = ""

class LoginInput(BaseModel):
    email: EmailStr
    password: str

class Career(BaseModel):
    title: Optional[str] = ""
    company: Optional[str] = ""
    industry: Optional[str] = ""
    linkedin: Optional[str] = ""

class ProfileUpdateInput(BaseModel):
    name: Optional[str] = None
    bio: Optional[str] = None
    picture: Optional[str] = None
    city: Optional[str] = None
    education: Optional[List[Education]] = None
    career: Optional[Career] = None

class SchoolInput(BaseModel):
    name: str
    level: str
    city: Optional[str] = ""

class PostInput(BaseModel):
    content: str
    image_url: Optional[str] = None

class CommentInput(BaseModel):
    content: str

class MessageInput(BaseModel):
    to_user_id: str
    content: str

class MeetingInput(BaseModel):
    title: str
    scheduled_at: Optional[str] = None

class ModerationInput(BaseModel):
    content: str

class GroupCreateInput(BaseModel):
    name: str
    school_name: str
    level: str
    year_graduated: Optional[int] = None
    description: Optional[str] = ""

class GroupMessageInput(BaseModel):
    content: str

class EventCreateInput(BaseModel):
    title: str
    description: Optional[str] = ""
    event_date: str
    location: Optional[str] = ""
    school_name: Optional[str] = ""
    is_online: bool = False

class RSVPInput(BaseModel):
    status: str

class EventPhotoInput(BaseModel):
    image_url: str
    caption: Optional[str] = ""

class JobInput(BaseModel):
    title: str
    company: str
    description: str
    location: Optional[str] = ""
    is_remote: bool = False
    employment_type: Optional[str] = "Full-time"
    salary_range: Optional[str] = ""
    apply_url: Optional[str] = ""
    contact_email: Optional[str] = ""


# ============ Notification Helper ============
async def create_notification(user_id: str, notif_type: str, actor_id: str, actor_name: str,
                              actor_picture: str, target_id: str, target_type: str,
                              message: str, url: str = ""):
    if actor_id == user_id:
        return
    doc = {
        "notif_id": f"ntf_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "type": notif_type,
        "actor_id": actor_id,
        "actor_name": actor_name,
        "actor_picture": actor_picture,
        "target_id": target_id,
        "target_type": target_type,
        "message": message,
        "url": url,
        "read": False,
        "created_at": utc_now().isoformat(),
    }
    await db.notifications.insert_one(doc)


# ============ Auth Endpoints ============
@api_router.post("/auth/register")
async def register(inp: RegisterInput):
    existing = await db.users.find_one({"email": inp.email})
    if existing:
        raise HTTPException(400, "Email sudah terdaftar")
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    pw_hash = bcrypt.hashpw(inp.password.encode(), bcrypt.gensalt()).decode()
    doc = {
        "user_id": user_id,
        "email": inp.email,
        "name": inp.name,
        "bio": inp.bio or "",
        "picture": f"https://api.dicebear.com/7.x/avataaars/svg?seed={user_id}",
        "city": "",
        "education": [],
        "password_hash": pw_hash,
        "auth_provider": "email",
        "created_at": utc_now().isoformat(),
    }
    await db.users.insert_one(doc)
    token = make_token(user_id)
    doc.pop("password_hash", None)
    doc.pop("_id", None)
    return {"token": token, "user": doc}


@api_router.post("/auth/login")
async def login(inp: LoginInput):
    user = await db.users.find_one({"email": inp.email})
    if not user or not user.get("password_hash"):
        raise HTTPException(401, "Email atau password salah")
    if not bcrypt.checkpw(inp.password.encode(), user["password_hash"].encode()):
        raise HTTPException(401, "Email atau password salah")
    token = make_token(user["user_id"])
    user.pop("_id", None)
    user.pop("password_hash", None)
    return {"token": token, "user": user}


@api_router.get("/auth/me")
async def me(current=Depends(get_current_user)):
    return current


@api_router.post("/auth/logout")
async def logout(response: Response, request: Request):
    token = request.cookies.get("session_token")
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie("session_token", path="/")
    return {"ok": True}


# ============ Profile ============
@api_router.put("/profile")
async def update_profile(inp: ProfileUpdateInput, current=Depends(get_current_user)):
    upd = {k: v for k, v in inp.model_dump().items() if v is not None}
    if "education" in upd:
        upd["education"] = [e for e in upd["education"]]
        for e in upd["education"]:
            existing = await db.schools.find_one({"name": e["school_name"], "level": e["level"]})
            if not existing:
                await db.schools.insert_one({
                    "school_id": f"sch_{uuid.uuid4().hex[:10]}",
                    "name": e["school_name"],
                    "level": e["level"],
                    "created_at": utc_now().isoformat(),
                })
    await db.users.update_one({"user_id": current["user_id"]}, {"$set": upd})
    user = await db.users.find_one({"user_id": current["user_id"]}, {"_id": 0, "password_hash": 0})
    return user


@api_router.get("/profile/{user_id}")
async def get_profile(user_id: str, current=Depends(get_current_user)):
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(404, "User not found")
    return user


# ============ Schools ============
SEED_SCHOOLS = [
    ("SD Negeri 01 Menteng", "SD", "Jakarta"),
    ("SMP Negeri 1 Jakarta", "SMP", "Jakarta"),
    ("SMA Negeri 3 Bandung", "SMA/SMK", "Bandung"),
    ("Universitas Indonesia (UI)", "Kuliah", "Depok"),
    ("Institut Teknologi Bandung (ITB)", "Kuliah", "Bandung"),
]

@api_router.on_event("startup")
async def seed_schools():
    count = await db.schools.count_documents({})
    if count == 0:
        docs = [{
            "school_id": f"sch_{uuid.uuid4().hex[:10]}",
            "name": n, "level": lv, "city": c,
            "created_at": utc_now().isoformat(),
        } for (n, lv, c) in SEED_SCHOOLS]
        await db.schools.insert_many(docs)
    # init_storage() DIHAPUS


@api_router.get("/schools/search")
async def search_schools(q: str = "", level: str = "", limit: int = 20):
    query = {}
    if q:
        query["name"] = {"$regex": q, "$options": "i"}
    if level:
        query["level"] = level
    schools = await db.schools.find(query, {"_id": 0}).limit(limit).to_list(limit)
    return schools


@api_router.post("/schools")
async def create_school(inp: SchoolInput, current=Depends(get_current_user)):
    existing = await db.schools.find_one({"name": inp.name, "level": inp.level})
    if existing:
        return existing
    doc = {
        "school_id": f"sch_{uuid.uuid4().hex[:10]}",
        "name": inp.name,
        "level": inp.level,
        "city": inp.city or "",
        "created_at": utc_now().isoformat(),
    }
    await db.schools.insert_one(doc)
    doc.pop("_id", None)
    return doc


# ============ Alumni Search ============
@api_router.get("/alumni/search")
async def search_alumni(school: str = "", level: str = "", year: Optional[int] = None, current=Depends(get_current_user)):
    query = {"user_id": {"$ne": current["user_id"]}}
    if school:
        edu_match = {"school_name": {"$regex": school, "$options": "i"}}
        if level:
            edu_match["level"] = level
        if year:
            edu_match["year_graduated"] = year
        query["education"] = {"$elemMatch": edu_match}
    users = await db.users.find(query, {"_id": 0, "password_hash": 0}).limit(50).to_list(50)
    return users


# ============ Feed / Posts ============
@api_router.post("/posts")
async def create_post(inp: PostInput, current=Depends(get_current_user)):
    post_id = f"post_{uuid.uuid4().hex[:12]}"
    doc = {
        "post_id": post_id,
        "user_id": current["user_id"],
        "author_name": current["name"],
        "author_picture": current.get("picture", ""),
        "content": inp.content,
        "image_url": inp.image_url,
        "likes": [],
        "comments": [],
        "share_count": 0,
        "created_at": utc_now().isoformat(),
    }
    await db.posts.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/posts")
async def list_posts(current=Depends(get_current_user)):
    posts = await db.posts.find({}, {"_id": 0}).sort("created_at", -1).limit(100).to_list(100)
    return posts


@api_router.post("/posts/{post_id}/like")
async def toggle_like(post_id: str, current=Depends(get_current_user)):
    post = await db.posts.find_one({"post_id": post_id})
    if not post:
        raise HTTPException(404, "Post tidak ditemukan")
    uid = current["user_id"]
    if uid in post.get("likes", []):
        await db.posts.update_one({"post_id": post_id}, {"$pull": {"likes": uid}})
        liked = False
    else:
        await db.posts.update_one({"post_id": post_id}, {"$addToSet": {"likes": uid}})
        liked = True
        await create_notification(
            user_id=post["user_id"], notif_type="like",
            actor_id=uid, actor_name=current["name"], actor_picture=current.get("picture", ""),
            target_id=post_id, target_type="post",
            message=f"{current['name']} menyukai postingan Anda",
            url=f"/feed#{post_id}",
        )
    updated = await db.posts.find_one({"post_id": post_id}, {"_id": 0})
    return {"liked": liked, "post": updated}


@api_router.post("/posts/{post_id}/comment")
async def add_comment(post_id: str, inp: CommentInput, current=Depends(get_current_user)):
    post = await db.posts.find_one({"post_id": post_id})
    if not post:
        raise HTTPException(404, "Post tidak ditemukan")
    comment = {
        "comment_id": f"cmt_{uuid.uuid4().hex[:10]}",
        "user_id": current["user_id"],
        "author_name": current["name"],
        "author_picture": current.get("picture", ""),
        "content": inp.content,
        "created_at": utc_now().isoformat(),
    }
    await db.posts.update_one({"post_id": post_id}, {"$push": {"comments": comment}})
    await create_notification(
        user_id=post["user_id"], notif_type="comment",
        actor_id=current["user_id"], actor_name=current["name"], actor_picture=current.get("picture", ""),
        target_id=post_id, target_type="post",
        message=f"{current['name']} berkomentar: {inp.content[:60]}",
        url=f"/feed#{post_id}",
    )
    updated = await db.posts.find_one({"post_id": post_id}, {"_id": 0})
    return updated


@api_router.post("/posts/{post_id}/share")
async def share_post(post_id: str, current=Depends(get_current_user)):
    post = await db.posts.find_one({"post_id": post_id})
    if not post:
        raise HTTPException(404, "Post tidak ditemukan")
    await db.posts.update_one({"post_id": post_id}, {"$inc": {"share_count": 1}})
    updated = await db.posts.find_one({"post_id": post_id}, {"_id": 0})
    return updated


# ============ Chat ============
@api_router.get("/chat/conversations")
async def list_conversations(current=Depends(get_current_user)):
    uid = current["user_id"]
    pipeline = [
        {"$match": {"$or": [{"from_user_id": uid}, {"to_user_id": uid}]}},
        {"$sort": {"created_at": -1}},
        {"$group": {
            "_id": {"$cond": [{"$eq": ["$from_user_id", uid]}, "$to_user_id", "$from_user_id"]},
            "last_message": {"$first": "$content"},
            "last_at": {"$first": "$created_at"},
        }},
        {"$sort": {"last_at": -1}},
    ]
    convs = await db.messages.aggregate(pipeline).to_list(100)
    result = []
    for c in convs:
        partner = await db.users.find_one({"user_id": c["_id"]}, {"_id": 0, "password_hash": 0})
        if partner:
            result.append({
                "user": partner,
                "last_message": c["last_message"],
                "last_at": c["last_at"],
            })
    return result


@api_router.get("/chat/messages/{other_id}")
async def get_messages(other_id: str, current=Depends(get_current_user)):
    uid = current["user_id"]
    msgs = await db.messages.find({
        "$or": [
            {"from_user_id": uid, "to_user_id": other_id},
            {"from_user_id": other_id, "to_user_id": uid},
        ]
    }, {"_id": 0}).sort("created_at", 1).to_list(1000)
    return msgs


@api_router.post("/chat/send")
async def send_message(inp: MessageInput, current=Depends(get_current_user)):
    msg = {
        "message_id": f"msg_{uuid.uuid4().hex[:12]}",
        "from_user_id": current["user_id"],
        "from_name": current["name"],
        "from_picture": current.get("picture", ""),
        "to_user_id": inp.to_user_id,
        "content": inp.content,
        "created_at": utc_now().isoformat(),
    }
    await db.messages.insert_one(msg)
    msg.pop("_id", None)
    await create_notification(
        user_id=inp.to_user_id, notif_type="message",
        actor_id=current["user_id"], actor_name=current["name"], actor_picture=current.get("picture", ""),
        target_id=current["user_id"], target_type="chat",
        message=f"Pesan baru: {inp.content[:60]}",
        url=f"/chat/{current['user_id']}",
    )
    return msg


# ============ Meetings ============
@api_router.post("/meetings")
async def create_meeting(inp: MeetingInput, current=Depends(get_current_user)):
    room_name = f"alumni-{secrets.token_urlsafe(16)}"
    doc = {
        "meeting_id": f"mtg_{uuid.uuid4().hex[:10]}",
        "room_name": room_name,
        "title": inp.title,
        "host_id": current["user_id"],
        "host_name": current["name"],
        "scheduled_at": inp.scheduled_at,
        "created_at": utc_now().isoformat(),
    }
    await db.meetings.insert_one(doc)
    doc.pop("_id", None)
    doc["join_url"] = f"https://meet.jit.si/{room_name}"
    return doc


@api_router.get("/meetings")
async def list_meetings(current=Depends(get_current_user)):
    meetings = await db.meetings.find({}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    for m in meetings:
        m["join_url"] = f"https://meet.jit.si/{m['room_name']}"
    return meetings


@api_router.get("/meetings/{meeting_id}")
async def get_meeting(meeting_id: str, current=Depends(get_current_user)):
    m = await db.meetings.find_one({"meeting_id": meeting_id}, {"_id": 0})
    if not m:
        raise HTTPException(404, "Meeting tidak ditemukan")
    m["join_url"] = f"https://meet.jit.si/{m['room_name']}"
    return m


# ============ Object Storage (CLOUDINARY) ============
@api_router.post("/upload")
async def upload_file(file: UploadFile = File(...), current=Depends(get_current_user)):
    if file.size and file.size > 10 * 1024 * 1024:
        raise HTTPException(413, "Ukuran file maksimal 10MB")
    
    ext = (file.filename or "").rsplit(".", 1)[-1].lower() if file.filename and "." in file.filename else "bin"
    if ext not in ["jpg", "jpeg", "png", "gif", "webp"]:
        raise HTTPException(400, "Hanya file gambar yang didukung (jpg, png, gif, webp)")

    try:
        # Upload langsung ke Cloudinary
        upload_result = cloudinary.uploader.upload(
            file.file,
            folder="alumnesia_uploads",
            resource_type="image"
        )
        
        # Simpan metadata ke database untuk tracking
        doc = {
            "file_id": uuid.uuid4().hex,
            "url": upload_result["secure_url"],
            "public_id": upload_result["public_id"],
            "user_id": current["user_id"],
            "original_filename": file.filename,
            "created_at": utc_now().isoformat(),
        }
        await db.files.insert_one(doc)
        
        return {
            "file_id": doc["file_id"], 
            "url": upload_result["secure_url"], 
            "public_id": upload_result["public_id"]
        }
    except Exception as e:
        logging.error(f"Upload failed: {e}")
        raise HTTPException(status_code=500, detail="Gagal mengupload file ke Cloudinary")


# ============ Notifications ============
@api_router.get("/notifications")
async def list_notifications(current=Depends(get_current_user)):
    notifs = await db.notifications.find({"user_id": current["user_id"]}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    unread_count = await db.notifications.count_documents({"user_id": current["user_id"], "read": False})
    return {"notifications": notifs, "unread_count": unread_count}


@api_router.post("/notifications/{notif_id}/read")
async def mark_notif_read(notif_id: str, current=Depends(get_current_user)):
    await db.notifications.update_one({"notif_id": notif_id, "user_id": current["user_id"]}, {"$set": {"read": True}})
    return {"ok": True}


@api_router.post("/notifications/mark-all-read")
async def mark_all_read(current=Depends(get_current_user)):
    await db.notifications.update_many({"user_id": current["user_id"], "read": False}, {"$set": {"read": True}})
    return {"ok": True}


# ============ Group Chat (Angkatan) ============
@api_router.post("/groups")
async def create_group(inp: GroupCreateInput, current=Depends(get_current_user)):
    doc = {
        "group_id": f"grp_{uuid.uuid4().hex[:12]}",
        "name": inp.name,
        "school_name": inp.school_name,
        "level": inp.level,
        "year_graduated": inp.year_graduated,
        "description": inp.description or "",
        "created_by": current["user_id"],
        "members": [current["user_id"]],
        "created_at": utc_now().isoformat(),
    }
    await db.groups.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/groups")
async def list_groups(mine: bool = False, current=Depends(get_current_user)):
    query = {}
    if mine:
        query["members"] = current["user_id"]
    groups = await db.groups.find(query, {"_id": 0}).sort("created_at", -1).limit(100).to_list(100)
    for g in groups:
        g["member_count"] = len(g.get("members", []))
        g["is_member"] = current["user_id"] in g.get("members", [])
    return groups


@api_router.get("/groups/suggested")
async def suggested_groups(current=Depends(get_current_user)):
    my_edu = current.get("education", [])
    if not my_edu:
        return []
    or_clauses = []
    for e in my_edu:
        clause = {"school_name": e["school_name"], "level": e["level"]}
        if e.get("year_graduated"):
            clause["year_graduated"] = e["year_graduated"]
        or_clauses.append(clause)
    groups = await db.groups.find({"$or": or_clauses}, {"_id": 0}).limit(20).to_list(20)
    for g in groups:
        g["member_count"] = len(g.get("members", []))
        g["is_member"] = current["user_id"] in g.get("members", [])
    return groups


@api_router.post("/groups/{group_id}/join")
async def join_group(group_id: str, current=Depends(get_current_user)):
    g = await db.groups.find_one({"group_id": group_id})
    if not g:
        raise HTTPException(404, "Grup tidak ditemukan")
    await db.groups.update_one({"group_id": group_id}, {"$addToSet": {"members": current["user_id"]}})
    return {"ok": True}


@api_router.post("/groups/{group_id}/leave")
async def leave_group(group_id: str, current=Depends(get_current_user)):
    await db.groups.update_one({"group_id": group_id}, {"$pull": {"members": current["user_id"]}})
    return {"ok": True}


@api_router.get("/groups/{group_id}")
async def get_group(group_id: str, current=Depends(get_current_user)):
    g = await db.groups.find_one({"group_id": group_id}, {"_id": 0})
    if not g:
        raise HTTPException(404, "Grup tidak ditemukan")
    g["member_count"] = len(g.get("members", []))
    g["is_member"] = current["user_id"] in g.get("members", [])
    member_docs = await db.users.find({"user_id": {"$in": g.get("members", [])[:20]}}, {"_id": 0, "password_hash": 0}).to_list(20)
    g["members_preview"] = member_docs
    return g


@api_router.get("/groups/{group_id}/messages")
async def group_messages(group_id: str, current=Depends(get_current_user)):
    g = await db.groups.find_one({"group_id": group_id})
    if not g:
        raise HTTPException(404, "Grup tidak ditemukan")
    if current["user_id"] not in g.get("members", []):
        raise HTTPException(403, "Anda bukan anggota grup ini")
    msgs = await db.group_messages.find({"group_id": group_id}, {"_id": 0}).sort("created_at", 1).limit(500).to_list(500)
    return msgs


@api_router.post("/groups/{group_id}/messages")
async def send_group_message(group_id: str, inp: GroupMessageInput, current=Depends(get_current_user)):
    g = await db.groups.find_one({"group_id": group_id})
    if not g:
        raise HTTPException(404, "Grup tidak ditemukan")
    if current["user_id"] not in g.get("members", []):
        raise HTTPException(403, "Anda bukan anggota grup ini")
    msg = {
        "message_id": f"gmsg_{uuid.uuid4().hex[:12]}",
        "group_id": group_id,
        "from_user_id": current["user_id"],
        "from_name": current["name"],
        "from_picture": current.get("picture", ""),
        "content": inp.content,
        "created_at": utc_now().isoformat(),
    }
    await db.group_messages.insert_one(msg.copy())
    msg.pop("_id", None)
    for member_id in g.get("members", []):
        if member_id != current["user_id"]:
            await create_notification(
                user_id=member_id, notif_type="group_message",
                actor_id=current["user_id"], actor_name=current["name"], actor_picture=current.get("picture", ""),
                target_id=group_id, target_type="group",
                message=f"{g['name']}: {current['name']}: {inp.content[:50]}",
                url=f"/groups/{group_id}",
            )
    return msg


# ============ Events (Reuni) ============
@api_router.post("/events")
async def create_event(inp: EventCreateInput, current=Depends(get_current_user)):
    doc = {
        "event_id": f"evt_{uuid.uuid4().hex[:12]}",
        "title": inp.title,
        "description": inp.description or "",
        "event_date": inp.event_date,
        "location": inp.location or "",
        "school_name": inp.school_name or "",
        "is_online": inp.is_online,
        "host_id": current["user_id"],
        "host_name": current["name"],
        "host_picture": current.get("picture", ""),
        "rsvps": {},
        "created_at": utc_now().isoformat(),
    }
    await db.events.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/events")
async def list_events(upcoming_only: bool = False, current=Depends(get_current_user)):
    query = {}
    if upcoming_only:
        query["event_date"] = {"$gte": utc_now().isoformat()}
    events = await db.events.find(query, {"_id": 0}).sort("event_date", 1).limit(100).to_list(100)
    return events


@api_router.get("/events/{event_id}")
async def get_event(event_id: str, current=Depends(get_current_user)):
    e = await db.events.find_one({"event_id": event_id}, {"_id": 0})
    if not e:
        raise HTTPException(404, "Event tidak ditemukan")
    return e


@api_router.post("/events/{event_id}/rsvp")
async def rsvp_event(event_id: str, inp: RSVPInput, current=Depends(get_current_user)):
    if inp.status not in ["going", "maybe", "not_going"]:
        raise HTTPException(400, "Status tidak valid")
    e = await db.events.find_one({"event_id": event_id})
    if not e:
        raise HTTPException(404, "Event tidak ditemukan")
    uid = current["user_id"]
    await db.events.update_one(
        {"event_id": event_id},
        {"$set": {f"rsvps.{uid}": {
            "status": inp.status,
            "name": current["name"],
            "picture": current.get("picture", ""),
            "at": utc_now().isoformat(),
        }}}
    )
    await create_notification(
        user_id=e["host_id"], notif_type="rsvp",
        actor_id=uid, actor_name=current["name"], actor_picture=current.get("picture", ""),
        target_id=event_id, target_type="event",
        message=f"{current['name']} RSVP: {inp.status} untuk {e['title']}",
        url=f"/events/{event_id}",
    )
    updated = await db.events.find_one({"event_id": event_id}, {"_id": 0})
    return updated


@api_router.post("/events/{event_id}/photos")
async def add_event_photo(event_id: str, inp: EventPhotoInput, current=Depends(get_current_user)):
    e = await db.events.find_one({"event_id": event_id})
    if not e:
        raise HTTPException(404, "Event tidak ditemukan")
    doc = {
        "photo_id": f"pho_{uuid.uuid4().hex[:12]}",
        "event_id": event_id,
        "user_id": current["user_id"],
        "uploader_name": current["name"],
        "uploader_picture": current.get("picture", ""),
        "image_url": inp.image_url,
        "caption": inp.caption or "",
        "created_at": utc_now().isoformat(),
    }
    await db.event_photos.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/events/{event_id}/photos")
async def list_event_photos(event_id: str, current=Depends(get_current_user)):
    photos = await db.event_photos.find({"event_id": event_id}, {"_id": 0}).sort("created_at", -1).limit(500).to_list(500)
    return photos


@api_router.delete("/events/{event_id}/photos/{photo_id}")
async def delete_event_photo(event_id: str, photo_id: str, current=Depends(get_current_user)):
    p = await db.event_photos.find_one({"photo_id": photo_id})
    if not p:
        raise HTTPException(404, "Foto tidak ditemukan")
    if p["user_id"] != current["user_id"]:
        e = await db.events.find_one({"event_id": event_id})
        if not e or e["host_id"] != current["user_id"]:
            raise HTTPException(403, "Hanya pemilik foto atau host event yang boleh menghapus")
    await db.event_photos.delete_one({"photo_id": photo_id})
    return {"ok": True}


# ============ Jobs / Career Board ============
@api_router.post("/jobs")
async def create_job(inp: JobInput, current=Depends(get_current_user)):
    doc = {
        "job_id": f"job_{uuid.uuid4().hex[:12]}",
        "title": inp.title,
        "company": inp.company,
        "description": inp.description,
        "location": inp.location or "",
        "is_remote": inp.is_remote,
        "employment_type": inp.employment_type or "Full-time",
        "salary_range": inp.salary_range or "",
        "apply_url": inp.apply_url or "",
        "contact_email": inp.contact_email or "",
        "posted_by": current["user_id"],
        "poster_name": current["name"],
        "poster_picture": current.get("picture", ""),
        "created_at": utc_now().isoformat(),
    }
    await db.jobs.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/jobs")
async def list_jobs(q: str = "", remote_only: bool = False, current=Depends(get_current_user)):
    query = {}
    if q:
        query["$or"] = [
            {"title": {"$regex": q, "$options": "i"}},
            {"company": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
        ]
    if remote_only:
        query["is_remote"] = True
    jobs = await db.jobs.find(query, {"_id": 0}).sort("created_at", -1).limit(100).to_list(100)
    return jobs


@api_router.get("/jobs/{job_id}")
async def get_job(job_id: str, current=Depends(get_current_user)):
    j = await db.jobs.find_one({"job_id": job_id}, {"_id": 0})
    if not j:
        raise HTTPException(404, "Lowongan tidak ditemukan")
    return j


@api_router.delete("/jobs/{job_id}")
async def delete_job(job_id: str, current=Depends(get_current_user)):
    j = await db.jobs.find_one({"job_id": job_id})
    if not j:
        raise HTTPException(404, "Lowongan tidak ditemukan")
    if j["posted_by"] != current["user_id"]:
        raise HTTPException(403, "Hanya pemasang yang boleh menghapus")
    await db.jobs.delete_one({"job_id": job_id})
    return {"ok": True}


@api_router.post("/jobs/{job_id}/bookmark")
async def bookmark_job(job_id: str, current=Depends(get_current_user)):
    j = await db.jobs.find_one({"job_id": job_id})
    if not j:
        raise HTTPException(404, "Lowongan tidak ditemukan")
    await db.bookmarks.update_one(
        {"user_id": current["user_id"], "job_id": job_id},
        {"$setOnInsert": {"user_id": current["user_id"], "job_id": job_id, "created_at": utc_now().isoformat()}},
        upsert=True,
    )
    return {"bookmarked": True}


@api_router.delete("/jobs/{job_id}/bookmark")
async def unbookmark_job(job_id: str, current=Depends(get_current_user)):
    await db.bookmarks.delete_one({"user_id": current["user_id"], "job_id": job_id})
    return {"bookmarked": False}


@api_router.get("/bookmarks/jobs")
async def list_bookmarked_jobs(current=Depends(get_current_user)):
    bks = await db.bookmarks.find({"user_id": current["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    job_ids = [b["job_id"] for b in bks]
    jobs = await db.jobs.find({"job_id": {"$in": job_ids}}, {"_id": 0}).to_list(500)
    order = {jid: i for i, jid in enumerate(job_ids)}
    jobs.sort(key=lambda j: order.get(j["job_id"], 999))
    return jobs


@api_router.get("/bookmarks/job-ids")
async def list_bookmark_ids(current=Depends(get_current_user)):
    bks = await db.bookmarks.find({"user_id": current["user_id"]}, {"_id": 0, "job_id": 1}).to_list(2000)
    return [b["job_id"] for b in bks]


# ============ AI Moderation (GROQ) ============
@api_router.post("/ai/moderate")
async def ai_moderate(inp: ModerationInput, current=Depends(get_current_user)):
    """Return safety verdict for content using Groq (Llama 3)."""
    try:
        response = groq_client.chat.completions.create(
            model="llama-3.3-70b-versatile", # Model gratis, cepat, dan sangat bagus
            messages=[
                {"role": "system", "content": "Anda adalah moderator konten Bahasa Indonesia. Jawab HANYA dengan kata 'AMAN' jika konten sopan, atau 'BERBAHAYA: <alasan singkat maksimal 10 kata>' jika mengandung ujaran kebencian, SARA, kekerasan, atau pornografi."},
                {"role": "user", "content": inp.content}
            ],
            temperature=0.1,
            max_tokens=50
        )
        result = response.choices[0].message.content.strip().upper()
        is_safe = result.startswith("AMAN")
        return {"safe": is_safe, "verdict": result}
    except Exception as e:
        logging.exception("Groq moderation failed")
        return {"safe": True, "verdict": "moderation unavailable", "error": str(e)}


@api_router.post("/ai/friend-suggestions")
async def ai_friend_suggestions(current=Depends(get_current_user)):
    my_edu = current.get("education", [])
    if not my_edu:
        return {"suggestions": [], "insight": "Lengkapi profil pendidikan untuk saran teman."}
    schools = [e["school_name"] for e in my_edu]
    others = await db.users.find({
        "user_id": {"$ne": current["user_id"]},
        "education.school_name": {"$in": schools}
    }, {"_id": 0, "password_hash": 0}).limit(10).to_list(10)
    return {"suggestions": others, "insight": f"Menemukan {len(others)} alumni dengan riwayat sekolah yang sama."}


# ============ Health ============
@api_router.get("/")
async def root():
    return {"message": "Alumni Connect Indonesia API"}


# WebSocket for real-time chat
from collections import defaultdict
active_ws: Dict[str, set] = defaultdict(set)
group_ws: Dict[str, set] = defaultdict(set)


@app.websocket("/api/ws/chat/{user_id}")
async def ws_chat(websocket: WebSocket, user_id: str, token: Optional[str] = Query(None)):
    valid = False
    if token:
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
            if payload.get("user_id") == user_id:
                valid = True
        except jwt.PyJWTError:
            pass
        if not valid:
            session = await db.user_sessions.find_one({"session_token": token, "user_id": user_id})
            if session:
                valid = True
    if not valid:
        await websocket.close(code=4401)
        return
    await websocket.accept()
    active_ws[user_id].add(websocket)
    try:
        while True:
            data = await websocket.receive_json()
            to_uid = data.get("to_user_id")
            if not to_uid:
                continue
            user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
            if not user:
                continue
            msg = {
                "message_id": f"msg_{uuid.uuid4().hex[:12]}",
                "from_user_id": user_id,
                "from_name": user["name"],
                "from_picture": user.get("picture", ""),
                "to_user_id": to_uid,
                "content": data.get("content", ""),
                "created_at": utc_now().isoformat(),
            }
            await db.messages.insert_one(msg.copy())
            msg.pop("_id", None)
            await create_notification(
                user_id=to_uid, notif_type="message",
                actor_id=user_id, actor_name=user["name"], actor_picture=user.get("picture", ""),
                target_id=user_id, target_type="chat",
                message=f"Pesan baru: {msg['content'][:60]}",
                url=f"/chat/{user_id}",
            )
            for w in list(active_ws.get(to_uid, [])):
                try: await w.send_json(msg)
                except Exception: active_ws[to_uid].discard(w)
            for w in list(active_ws.get(user_id, [])):
                try: await w.send_json(msg)
                except Exception: active_ws[user_id].discard(w)
    except WebSocketDisconnect:
        active_ws[user_id].discard(websocket)
    except Exception:
        active_ws[user_id].discard(websocket)


@app.websocket("/api/ws/group/{group_id}/{user_id}")
async def ws_group(websocket: WebSocket, group_id: str, user_id: str, token: Optional[str] = Query(None)):
    valid = False
    if token:
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
            if payload.get("user_id") == user_id:
                valid = True
        except jwt.PyJWTError:
            pass
        if not valid:
            session = await db.user_sessions.find_one({"session_token": token, "user_id": user_id})
            if session:
                valid = True
    if not valid:
        await websocket.close(code=4401)
        return
    g = await db.groups.find_one({"group_id": group_id})
    if not g or user_id not in g.get("members", []):
        await websocket.close(code=4403)
        return
    await websocket.accept()
    entry = (user_id, websocket)
    group_ws[group_id].add(entry)
    try:
        while True:
            data = await websocket.receive_json()
            user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
            if not user:
                continue
            msg = {
                "message_id": f"gmsg_{uuid.uuid4().hex[:12]}",
                "group_id": group_id,
                "from_user_id": user_id,
                "from_name": user["name"],
                "from_picture": user.get("picture", ""),
                "content": data.get("content", ""),
                "created_at": utc_now().isoformat(),
            }
            await db.group_messages.insert_one(msg.copy())
            msg.pop("_id", None)
            for member_id in g.get("members", []):
                if member_id != user_id:
                    await create_notification(
                        user_id=member_id, notif_type="group_message",
                        actor_id=user_id, actor_name=user["name"], actor_picture=user.get("picture", ""),
                        target_id=group_id, target_type="group",
                        message=f"{g['name']}: {user['name']}: {msg['content'][:50]}",
                        url=f"/groups/{group_id}",
                    )
            for (_, w) in list(group_ws.get(group_id, [])):
                try: await w.send_json(msg)
                except Exception: pass
    except WebSocketDisconnect:
        group_ws[group_id].discard(entry)
    except Exception:
        group_ws[group_id].discard(entry)


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

# uvicorn server:app --reload --host 0.0.0.0 --port 8000