"""Iteration 2 backend tests: object storage upload, notifications, groups, events."""
import io
import time
import uuid

import pytest
import requests

# 1x1 transparent PNG
PNG_BYTES = bytes.fromhex(
    "89504e470d0a1a0a0000000d4948445200000001000000010806000000"
    "1f15c4890000000d49444154789c6360000002000100fbb2c1a4000000"
    "0049454e44ae426082"
)


# ============ Module: Object Storage (/api/upload, /api/files) ============
class TestUpload:
    def test_upload_image(self, api_base, user1):
        files = {"file": ("TEST_pic.png", io.BytesIO(PNG_BYTES), "image/png")}
        r = user1["client"].post(f"{api_base}/upload", files=files, timeout=120)
        assert r.status_code == 200, r.text[:500]
        d = r.json()
        assert "file_id" in d and "url" in d and "path" in d
        assert d["url"].startswith("/api/files/alumnesia/uploads/"), d["url"]
        assert d["url"].endswith(".png")
        assert user1["user_id"] in d["url"]
        pytest.uploaded_url = d["url"]
        pytest.uploaded_path = d["path"]

    def test_download_uploaded_file(self, api_base, user1):
        url = getattr(pytest, "uploaded_url", None)
        assert url, "upload test must run first"
        base = api_base[: -len("/api")]
        r = requests.get(f"{base}{url}", timeout=60)
        assert r.status_code == 200, r.text[:300]
        assert r.headers.get("Content-Type", "").startswith("image/png")
        assert r.content == PNG_BYTES

    def test_upload_rejects_non_image(self, api_base, user1):
        files = {"file": ("TEST_doc.txt", io.BytesIO(b"hello"), "text/plain")}
        r = user1["client"].post(f"{api_base}/upload", files=files, timeout=60)
        assert r.status_code == 400, f"expected 400, got {r.status_code}: {r.text[:300]}"

    def test_upload_requires_auth(self, api_base):
        files = {"file": ("TEST_pic.png", io.BytesIO(PNG_BYTES), "image/png")}
        r = requests.post(f"{api_base}/upload", files=files, timeout=60)
        assert r.status_code in (401, 403), r.status_code

    def test_download_unknown_file_404(self, api_base):
        base = api_base[: -len("/api")]
        r = requests.get(f"{base}/api/files/alumnesia/uploads/nope/{uuid.uuid4().hex}.png", timeout=30)
        assert r.status_code == 404, r.status_code


# ============ Module: Groups (create/list/suggested/join/leave/messages) ============
class TestGroups:
    created = []

    def test_create_group(self, api_base, user1):
        payload = {
            "name": f"TEST_Angkatan_{uuid.uuid4().hex[:6]}",
            "school_name": "TEST SMA Negeri QA",
            "level": "SMA",
            "year_graduated": 2010,
            "description": "TEST group",
        }
        r = user1["client"].post(f"{api_base}/groups", json=payload, timeout=30)
        assert r.status_code == 200, r.text[:400]
        g = r.json()
        assert "_id" not in g
        assert g["name"] == payload["name"]
        assert g["school_name"] == payload["school_name"]
        assert g["level"] == "SMA"
        assert g["year_graduated"] == 2010
        assert user1["user_id"] in g["members"], "creator should auto-join"
        TestGroups.created.append(g["group_id"])
        pytest.group_id = g["group_id"]
        pytest.group_payload = payload

    def test_get_group_detail(self, api_base, user1):
        gid = pytest.group_id
        r = user1["client"].get(f"{api_base}/groups/{gid}", timeout=30)
        assert r.status_code == 200, r.text[:300]
        g = r.json()
        assert g["group_id"] == gid
        assert g["is_member"] is True
        assert isinstance(g["members_preview"], list) and len(g["members_preview"]) >= 1
        assert all("password_hash" not in m for m in g["members_preview"])
        assert g["member_count"] >= 1

    def test_list_all_groups(self, api_base, user1):
        r = user1["client"].get(f"{api_base}/groups", timeout=30)
        assert r.status_code == 200
        groups = r.json()
        assert isinstance(groups, list)
        assert any(g["group_id"] == pytest.group_id for g in groups)

    def test_list_mine(self, api_base, user1, user2):
        r = user1["client"].get(f"{api_base}/groups", params={"mine": "true"}, timeout=30)
        assert r.status_code == 200
        assert any(g["group_id"] == pytest.group_id for g in r.json())
        # user2 is not a member -> should not appear
        r2 = user2["client"].get(f"{api_base}/groups", params={"mine": "true"}, timeout=30)
        assert r2.status_code == 200
        assert not any(g["group_id"] == pytest.group_id for g in r2.json())

    def test_suggested_groups_matches_education(self, api_base, user2):
        p = pytest.group_payload
        # give user2 matching education
        up = user2["client"].put(f"{api_base}/profile", json={
            "education": [{"school_name": p["school_name"], "level": p["level"], "year_graduated": p["year_graduated"]}]
        }, timeout=30)
        assert up.status_code == 200, up.text[:300]
        r = user2["client"].get(f"{api_base}/groups/suggested", timeout=30)
        assert r.status_code == 200, r.text[:300]
        sugg = r.json()
        assert any(g["group_id"] == pytest.group_id for g in sugg), f"suggested={[g.get('name') for g in sugg]}"

    def test_nonmember_cannot_send_or_read_messages(self, api_base, user2):
        gid = pytest.group_id
        r = user2["client"].post(f"{api_base}/groups/{gid}/messages", json={"content": "TEST hack"}, timeout=30)
        assert r.status_code == 403, f"expected 403, got {r.status_code}"
        r2 = user2["client"].get(f"{api_base}/groups/{gid}/messages", timeout=30)
        assert r2.status_code == 403, f"expected 403, got {r2.status_code}"

    def test_join_then_message(self, api_base, user2):
        gid = pytest.group_id
        r = user2["client"].post(f"{api_base}/groups/{gid}/join", timeout=30)
        assert r.status_code == 200, r.text[:300]
        d = user2["client"].get(f"{api_base}/groups/{gid}", timeout=30).json()
        assert d["is_member"] is True
        assert d["member_count"] == 2
        m = user2["client"].post(f"{api_base}/groups/{gid}/messages", json={"content": "TEST hello group"}, timeout=30)
        assert m.status_code == 200, m.text[:300]
        msg = m.json()
        assert msg["content"] == "TEST hello group"
        assert msg["from_user_id"] == user2["user_id"]
        assert "_id" not in msg
        lst = user2["client"].get(f"{api_base}/groups/{gid}/messages", timeout=30)
        assert lst.status_code == 200
        assert any(x["message_id"] == msg["message_id"] for x in lst.json())

    def test_leave_group(self, api_base, user2):
        gid = pytest.group_id
        r = user2["client"].post(f"{api_base}/groups/{gid}/leave", timeout=30)
        assert r.status_code == 200
        d = user2["client"].get(f"{api_base}/groups/{gid}", timeout=30).json()
        assert d["is_member"] is False
        assert d["member_count"] == 1

    def test_unknown_group_404(self, api_base, user1):
        r = user1["client"].get(f"{api_base}/groups/grp_doesnotexist", timeout=30)
        assert r.status_code == 404
        r2 = user1["client"].post(f"{api_base}/groups/grp_doesnotexist/join", timeout=30)
        assert r2.status_code == 404


# ============ Module: Events (create/list/rsvp) ============
class TestEvents:
    def test_create_event(self, api_base, user1):
        payload = {
            "title": f"TEST Reuni {uuid.uuid4().hex[:6]}",
            "description": "TEST desc",
            "event_date": "2030-12-01T10:00:00",
            "location": "Jakarta",
            "school_name": "TEST SMA Negeri QA",
            "is_online": False,
        }
        r = user1["client"].post(f"{api_base}/events", json=payload, timeout=30)
        assert r.status_code == 200, r.text[:400]
        e = r.json()
        assert "_id" not in e
        assert e["title"] == payload["title"]
        assert e["is_online"] is False
        assert e["host_id"] == user1["user_id"]
        assert e["rsvps"] == {}
        pytest.event_id = e["event_id"]

    def test_list_events(self, api_base, user1):
        r = user1["client"].get(f"{api_base}/events", timeout=30)
        assert r.status_code == 200
        assert any(e["event_id"] == pytest.event_id for e in r.json())

    def test_list_events_upcoming_only(self, api_base, user1):
        r = user1["client"].get(f"{api_base}/events", params={"upcoming_only": "true"}, timeout=30)
        assert r.status_code == 200
        assert any(e["event_id"] == pytest.event_id for e in r.json())

    def test_get_event_detail(self, api_base, user1):
        r = user1["client"].get(f"{api_base}/events/{pytest.event_id}", timeout=30)
        assert r.status_code == 200
        assert r.json()["event_id"] == pytest.event_id

    def test_rsvp_flow(self, api_base, user2):
        eid = pytest.event_id
        for status in ["going", "maybe", "not_going"]:
            r = user2["client"].post(f"{api_base}/events/{eid}/rsvp", json={"status": status}, timeout=30)
            assert r.status_code == 200, r.text[:300]
            updated = r.json()
            assert updated["rsvps"][user2["user_id"]]["status"] == status
        # persistence check
        g = user2["client"].get(f"{api_base}/events/{eid}", timeout=30).json()
        assert g["rsvps"][user2["user_id"]]["status"] == "not_going"

    def test_rsvp_invalid_status(self, api_base, user2):
        r = user2["client"].post(f"{api_base}/events/{pytest.event_id}/rsvp", json={"status": "bogus"}, timeout=30)
        assert r.status_code == 400, r.status_code

    def test_rsvp_unknown_event_404(self, api_base, user2):
        r = user2["client"].post(f"{api_base}/events/evt_nope/rsvp", json={"status": "going"}, timeout=30)
        assert r.status_code == 404

    def test_rsvp_creates_host_notification(self, api_base, user1, user2):
        time.sleep(1)
        r = user1["client"].get(f"{api_base}/notifications", timeout=30)
        assert r.status_code == 200
        notifs = r.json()["notifications"]
        assert any(n["type"] == "rsvp" and n["target_id"] == pytest.event_id for n in notifs), \
            "host should get rsvp notification"


# ============ Module: Notifications (like/comment/message) ============
class TestNotifications:
    def test_like_creates_notification(self, api_base, user1, user2):
        p = user1["client"].post(f"{api_base}/posts", json={"content": "TEST post for notif"}, timeout=30)
        assert p.status_code == 200, p.text[:300]
        post_id = p.json()["post_id"]
        pytest.post_id = post_id
        r = user2["client"].post(f"{api_base}/posts/{post_id}/like", timeout=30)
        assert r.status_code == 200, r.text[:300]
        time.sleep(1)
        n = user1["client"].get(f"{api_base}/notifications", timeout=30).json()
        assert n["unread_count"] >= 1
        assert any(x["type"] == "like" and x["target_id"] == post_id for x in n["notifications"])

    def test_comment_creates_notification(self, api_base, user1, user2):
        post_id = pytest.post_id
        r = user2["client"].post(f"{api_base}/posts/{post_id}/comment", json={"content": "TEST comment"}, timeout=30)
        assert r.status_code == 200, r.text[:300]
        time.sleep(1)
        n = user1["client"].get(f"{api_base}/notifications", timeout=30).json()
        assert any(x["type"] == "comment" and x["target_id"] == post_id for x in n["notifications"])

    def test_self_like_creates_no_notification(self, api_base, user1):
        p = user1["client"].post(f"{api_base}/posts", json={"content": "TEST self like"}, timeout=30)
        pid = p.json()["post_id"]
        user1["client"].post(f"{api_base}/posts/{pid}/like", timeout=30)
        time.sleep(1)
        n = user1["client"].get(f"{api_base}/notifications", timeout=30).json()
        assert not any(x["target_id"] == pid for x in n["notifications"]), "self actions must not notify"

    def test_chat_message_creates_notification(self, api_base, user1, user2):
        r = user1["client"].post(f"{api_base}/chat/send", json={
            "to_user_id": user2["user_id"], "content": "TEST dm"
        }, timeout=30)
        assert r.status_code == 200, r.text[:300]
        time.sleep(1)
        n = user2["client"].get(f"{api_base}/notifications", timeout=30).json()
        assert any(x["type"] == "message" for x in n["notifications"]), n

    def test_mark_single_read(self, api_base, user1):
        n = user1["client"].get(f"{api_base}/notifications", timeout=30).json()
        unread = [x for x in n["notifications"] if not x["read"]]
        assert unread, "expected some unread notifications"
        before = n["unread_count"]
        nid = unread[0]["notif_id"]
        r = user1["client"].post(f"{api_base}/notifications/{nid}/read", timeout=30)
        assert r.status_code == 200
        after = user1["client"].get(f"{api_base}/notifications", timeout=30).json()
        assert after["unread_count"] == before - 1
        assert next(x for x in after["notifications"] if x["notif_id"] == nid)["read"] is True

    def test_mark_all_read(self, api_base, user1):
        r = user1["client"].post(f"{api_base}/notifications/mark-all-read", timeout=30)
        assert r.status_code == 200
        after = user1["client"].get(f"{api_base}/notifications", timeout=30).json()
        assert after["unread_count"] == 0
        assert all(x["read"] for x in after["notifications"])

    def test_notifications_requires_auth(self, api_base):
        r = requests.get(f"{api_base}/notifications", timeout=30)
        assert r.status_code in (401, 403)

    def test_notifications_no_mongo_id(self, api_base, user1):
        n = user1["client"].get(f"{api_base}/notifications", timeout=30).json()
        assert all("_id" not in x for x in n["notifications"])
