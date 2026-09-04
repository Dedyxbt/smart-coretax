"""Iteration 3 backend tests: WebSocket chat/group, event photos, jobs board, career profile."""
import asyncio
import json
import uuid

import pytest
import requests
import websockets
from conftest import API, BASE_URL

WS_BASE = BASE_URL.replace("https://", "wss://").replace("http://", "ws://") + "/api/ws"


# ---------------- Jobs / Career board ----------------
class TestJobs:
    def test_create_job_all_fields_and_get(self, user1):
        payload = {
            "title": "TEST_Senior Product Designer",
            "company": "TEST_Acme Corp",
            "description": "Kami mencari designer berpengalaman untuk produk kami.",
            "location": "Jakarta",
            "is_remote": True,
            "employment_type": "Contract",
            "salary_range": "Rp 20-30jt",
            "apply_url": "https://example.com/apply",
            "contact_email": "hr@example.com",
        }
        r = user1["client"].post(f"{API}/jobs", json=payload, timeout=30)
        assert r.status_code in (200, 201), r.text[:300]
        j = r.json()
        assert "_id" not in j
        for k, v in payload.items():
            assert j[k] == v, f"field {k} mismatch: {j.get(k)}"
        assert j["job_id"].startswith("job_")
        assert j["posted_by"] == user1["user_id"]
        assert j["poster_name"]

        g = user1["client"].get(f"{API}/jobs/{j['job_id']}", timeout=30)
        assert g.status_code == 200
        assert g.json()["title"] == payload["title"]
        TestJobs.job_id = j["job_id"]

    def test_list_jobs_newest_first(self, user1):
        ids = []
        for i in range(2):
            r = user1["client"].post(f"{API}/jobs", json={
                "title": f"TEST_Order Job {i}", "company": "TEST_Order Co",
                "description": "ordering test", "is_remote": False,
            }, timeout=30)
            assert r.status_code in (200, 201)
            ids.append(r.json()["job_id"])
        r = user1["client"].get(f"{API}/jobs", timeout=30)
        assert r.status_code == 200
        jobs = r.json()
        assert isinstance(jobs, list) and len(jobs) >= 2
        dates = [x["created_at"] for x in jobs]
        assert dates == sorted(dates, reverse=True), "jobs not sorted newest first"
        for i in ids:
            user1["client"].delete(f"{API}/jobs/{i}", timeout=30)

    def test_search_filter_q(self, user1):
        r = user1["client"].post(f"{API}/jobs", json={
            "title": "TEST_UX Designer Wanted", "company": "TEST_Pixel",
            "description": "designer role", "is_remote": True,
        }, timeout=30)
        jid = r.json()["job_id"]
        r = user1["client"].get(f"{API}/jobs", params={"q": "designer"}, timeout=30)
        assert r.status_code == 200
        res = r.json()
        assert any(x["job_id"] == jid for x in res)
        for x in res:
            blob = (x["title"] + x["company"] + x["description"]).lower()
            assert "designer" in blob
        # non matching query
        r2 = user1["client"].get(f"{API}/jobs", params={"q": f"zzz{uuid.uuid4().hex}"}, timeout=30)
        assert r2.status_code == 200 and r2.json() == []
        user1["client"].delete(f"{API}/jobs/{jid}", timeout=30)

    def test_remote_only_filter(self, user1):
        rr = user1["client"].post(f"{API}/jobs", json={
            "title": "TEST_Remote Only", "company": "TEST_RC", "description": "remote", "is_remote": True}, timeout=30)
        ro = rr.json()["job_id"]
        ro2 = user1["client"].post(f"{API}/jobs", json={
            "title": "TEST_Onsite Only", "company": "TEST_OC", "description": "onsite", "is_remote": False}, timeout=30).json()["job_id"]
        r = user1["client"].get(f"{API}/jobs", params={"remote_only": "true"}, timeout=30)
        assert r.status_code == 200
        res = r.json()
        assert all(x["is_remote"] is True for x in res)
        assert any(x["job_id"] == ro for x in res)
        assert not any(x["job_id"] == ro2 for x in res)
        user1["client"].delete(f"{API}/jobs/{ro}", timeout=30)
        user1["client"].delete(f"{API}/jobs/{ro2}", timeout=30)

    def test_delete_only_by_poster(self, user1, user2):
        jid = user1["client"].post(f"{API}/jobs", json={
            "title": "TEST_Perm Job", "company": "TEST_P", "description": "perm"}, timeout=30).json()["job_id"]
        r = user2["client"].delete(f"{API}/jobs/{jid}", timeout=30)
        assert r.status_code == 403, f"expected 403 for non-poster, got {r.status_code}"
        r = user1["client"].delete(f"{API}/jobs/{jid}", timeout=30)
        assert r.status_code in (200, 204)
        assert user1["client"].get(f"{API}/jobs/{jid}", timeout=30).status_code == 404

    def test_job_requires_auth_and_validation(self, user1):
        assert requests.get(f"{API}/jobs", timeout=30).status_code in (401, 403)
        r = user1["client"].post(f"{API}/jobs", json={"title": "only title"}, timeout=30)
        assert r.status_code == 422, f"expected 422 validation, got {r.status_code}"

    def test_get_missing_job_404(self, user1):
        assert user1["client"].get(f"{API}/jobs/job_doesnotexist", timeout=30).status_code == 404

    def test_cleanup_first_job(self, user1):
        jid = getattr(TestJobs, "job_id", None)
        if jid:
            assert user1["client"].delete(f"{API}/jobs/{jid}", timeout=30).status_code in (200, 204)


# ---------------- Event photos ----------------
class TestEventPhotos:
    @pytest.fixture(scope="class")
    def event(self, user1):
        r = user1["client"].post(f"{API}/events", json={
            "title": "TEST_Reuni Foto", "description": "gallery test",
            "event_date": "2030-01-01T10:00:00+00:00", "location": "Bandung", "is_online": False,
        }, timeout=30)
        assert r.status_code in (200, 201), r.text[:300]
        return r.json()

    def test_add_and_list_photo(self, user1, event):
        r = user1["client"].post(f"{API}/events/{event['event_id']}/photos", json={
            "image_url": "https://example.com/p1.jpg", "caption": "TEST_Foto bersama"}, timeout=30)
        assert r.status_code in (200, 201), r.text[:300]
        p = r.json()
        assert "_id" not in p
        assert p["photo_id"].startswith("pho_")
        assert p["image_url"] == "https://example.com/p1.jpg"
        assert p["caption"] == "TEST_Foto bersama"
        assert p["user_id"] == user1["user_id"]
        assert p["event_id"] == event["event_id"]

        lr = user1["client"].get(f"{API}/events/{event['event_id']}/photos", timeout=30)
        assert lr.status_code == 200
        photos = lr.json()
        assert any(x["photo_id"] == p["photo_id"] for x in photos)
        TestEventPhotos.photo_id = p["photo_id"]

    def test_photo_on_missing_event_404(self, user1):
        r = user1["client"].post(f"{API}/events/evt_nope/photos", json={"image_url": "x"}, timeout=30)
        assert r.status_code == 404

    def test_delete_forbidden_for_other_user(self, user1, user2, event):
        pid = user1["client"].post(f"{API}/events/{event['event_id']}/photos", json={
            "image_url": "https://example.com/p2.jpg", "caption": "TEST_own"}, timeout=30).json()["photo_id"]
        r = user2["client"].delete(f"{API}/events/{event['event_id']}/photos/{pid}", timeout=30)
        assert r.status_code == 403, f"expected 403, got {r.status_code}: {r.text[:200]}"
        # owner can delete
        r = user1["client"].delete(f"{API}/events/{event['event_id']}/photos/{pid}", timeout=30)
        assert r.status_code in (200, 204)
        remaining = user1["client"].get(f"{API}/events/{event['event_id']}/photos", timeout=30).json()
        assert not any(x["photo_id"] == pid for x in remaining)

    def test_host_can_delete_other_users_photo(self, user1, user2, event):
        pid = user2["client"].post(f"{API}/events/{event['event_id']}/photos", json={
            "image_url": "https://example.com/p3.jpg", "caption": "TEST_by user2"}, timeout=30).json()["photo_id"]
        # user1 is host
        r = user1["client"].delete(f"{API}/events/{event['event_id']}/photos/{pid}", timeout=30)
        assert r.status_code in (200, 204), f"host delete failed: {r.status_code} {r.text[:200]}"

    def test_delete_missing_photo_404(self, user1, event):
        r = user1["client"].delete(f"{API}/events/{event['event_id']}/photos/pho_missing", timeout=30)
        assert r.status_code == 404

    def test_cleanup(self, user1, event):
        pid = getattr(TestEventPhotos, "photo_id", None)
        if pid:
            user1["client"].delete(f"{API}/events/{event['event_id']}/photos/{pid}", timeout=30)


# ---------------- Career in profile ----------------
class TestCareerProfile:
    def test_put_profile_career_persists(self, user1):
        career = {"title": "TEST_Engineering Manager", "company": "TEST_Alumnesia",
                  "industry": "Teknologi", "linkedin": "https://linkedin.com/in/test"}
        r = user1["client"].put(f"{API}/profile", json={"career": career}, timeout=30)
        assert r.status_code == 200, r.text[:300]
        body = r.json()
        assert '"_id"' not in json.dumps(body)
        g = user1["client"].get(f"{API}/profile/{user1['user_id']}", timeout=30)
        assert g.status_code == 200
        prof = g.json()
        got = prof.get("career") or (prof.get("user") or {}).get("career")
        assert got, f"career missing in profile response: {list(prof.keys())}"
        for k, v in career.items():
            assert got[k] == v, f"career.{k} mismatch {got.get(k)}"

    def test_career_visible_to_other_user(self, user1, user2):
        g = user2["client"].get(f"{API}/profile/{user1['user_id']}", timeout=30)
        assert g.status_code == 200
        prof = g.json()
        got = prof.get("career") or (prof.get("user") or {}).get("career")
        assert got and got["company"] == "TEST_Alumnesia"

    def test_profile_update_does_not_leak_password(self, user1):
        g = user1["client"].get(f"{API}/profile/{user1['user_id']}", timeout=30)
        assert "password_hash" not in g.text


# ---------------- WebSocket 1-1 chat ----------------
class TestWebSocketChat:
    def test_ws_message_delivery_and_persistence(self, user1, user2):
        u1, u2 = user1["user_id"], user2["user_id"]
        content = f"TEST_ws hello {uuid.uuid4().hex[:6]}"

        async def flow():
            async with websockets.connect(f"{WS_BASE}/chat/{u1}", open_timeout=20) as ws1, \
                       websockets.connect(f"{WS_BASE}/chat/{u2}", open_timeout=20) as ws2:
                await ws1.send(json.dumps({"to_user_id": u2, "content": content}))
                recv2 = json.loads(await asyncio.wait_for(ws2.recv(), timeout=20))
                recv1 = json.loads(await asyncio.wait_for(ws1.recv(), timeout=20))
                return recv1, recv2

        recv1, recv2 = asyncio.run(flow())
        assert recv2["content"] == content and recv2["from_user_id"] == u1
        assert recv2["to_user_id"] == u2
        assert recv2["message_id"].startswith("msg_")
        assert recv1["content"] == content, "sender echo missing"

        # persistence
        r = user2["client"].get(f"{API}/chat/messages/{u1}", timeout=30)
        assert r.status_code == 200
        msgs = r.json()
        assert any(m["content"] == content for m in msgs), "ws message not persisted"
        assert '"_id"' not in r.text

        # conversations reflect latest
        c = user2["client"].get(f"{API}/chat/conversations", timeout=30)
        assert c.status_code == 200
        convs = c.json()
        mine = [x for x in convs if x.get("user_id") == u1 or (x.get("user") or {}).get("user_id") == u1]
        assert mine, f"conversation with sender missing: {convs}"
        blob = json.dumps(mine)
        assert content in blob, "latest ws message not in conversation preview"

    def test_ws_creates_notification_for_recipient(self, user1, user2):
        u1, u2 = user1["user_id"], user2["user_id"]
        content = f"TEST_ws notif {uuid.uuid4().hex[:6]}"

        async def flow():
            async with websockets.connect(f"{WS_BASE}/chat/{u1}", open_timeout=20) as ws1:
                await ws1.send(json.dumps({"to_user_id": u2, "content": content}))
                await asyncio.wait_for(ws1.recv(), timeout=20)

        asyncio.run(flow())
        r = user2["client"].get(f"{API}/notifications", timeout=30)
        assert r.status_code == 200
        assert content[:30] in r.text, "no message notification created for recipient"

    def test_ws_ignores_payload_without_to_user(self, user1):
        u1 = user1["user_id"]

        async def flow():
            async with websockets.connect(f"{WS_BASE}/chat/{u1}", open_timeout=20) as ws:
                await ws.send(json.dumps({"content": "no target"}))
                try:
                    await asyncio.wait_for(ws.recv(), timeout=3)
                    return "got_message"
                except asyncio.TimeoutError:
                    return "ignored"

        assert asyncio.run(flow()) == "ignored"


# ---------------- WebSocket group chat ----------------
class TestWebSocketGroup:
    @pytest.fixture(scope="class")
    def group(self, user1):
        r = user1["client"].post(f"{API}/groups", json={
            "name": f"TEST_WS Group {uuid.uuid4().hex[:5]}", "school_name": "TEST_SMA 1",
            "level": "SMA", "year_graduated": 2010, "description": "ws test"}, timeout=30)
        assert r.status_code in (200, 201), r.text[:300]
        return r.json()

    def test_non_member_rejected(self, group, user2):
        async def flow():
            try:
                async with websockets.connect(f"{WS_BASE}/group/{group['group_id']}/{user2['user_id']}", open_timeout=20):
                    return None
            except websockets.exceptions.InvalidStatus as e:
                return ("http", e.response.status_code)
            except Exception as e:
                code = getattr(e, "code", None) or getattr(e, "rcvd", None)
                return ("close", getattr(code, "code", code))

        res = asyncio.run(flow())
        assert res is not None, "non-member was allowed to connect to group WS"
        print("non-member rejection:", res)

    def test_member_broadcast_and_persistence(self, user1, user2, group):
        gid = group["group_id"]
        # add user2 as member
        r = user2["client"].post(f"{API}/groups/{gid}/join", timeout=30)
        assert r.status_code in (200, 201), r.text[:200]
        content = f"TEST_gws {uuid.uuid4().hex[:6]}"

        async def flow():
            async with websockets.connect(f"{WS_BASE}/group/{gid}/{user1['user_id']}", open_timeout=20) as w1, \
                       websockets.connect(f"{WS_BASE}/group/{gid}/{user2['user_id']}", open_timeout=20) as w2:
                await asyncio.sleep(0.5)
                await w1.send(json.dumps({"content": content}))
                a = json.loads(await asyncio.wait_for(w1.recv(), timeout=20))
                b = json.loads(await asyncio.wait_for(w2.recv(), timeout=20))
                return a, b

        a, b = asyncio.run(flow())
        assert a["content"] == content and b["content"] == content
        assert b["group_id"] == gid and b["message_id"].startswith("gmsg_")

        m = user2["client"].get(f"{API}/groups/{gid}/messages", timeout=30)
        assert m.status_code == 200
        assert any(x["content"] == content for x in m.json()), "group ws message not persisted"

        n = user2["client"].get(f"{API}/notifications", timeout=30)
        assert n.status_code == 200
        assert content[:20] in n.text, "no group notification created for other member"

    def test_missing_group_rejected(self, user1):
        async def flow():
            try:
                async with websockets.connect(f"{WS_BASE}/group/grp_nope/{user1['user_id']}", open_timeout=20):
                    return None
            except Exception as e:
                return repr(e)[:120]

        assert asyncio.run(flow()) is not None
