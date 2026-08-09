"""Backend API tests for Fenix Tactical (Able Company) - Node/Express/TS + SQLite."""
import io
import os
import pytest
import requests
from PIL import Image

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # Fall back to frontend/.env
    try:
        with open("/app/frontend/.env") as f:
            for line in f:
                if line.startswith("REACT_APP_BACKEND_URL="):
                    BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
    except Exception:
        pass

OWNER = ("owner", "OwnerArma3_2026!")
OFICIAL = ("oficial1", "OficialArma3_2026!")


def _png_bytes():
    buf = io.BytesIO()
    Image.new("RGB", (32, 32), (200, 150, 50)).save(buf, "PNG")
    buf.seek(0)
    return buf.getvalue()


@pytest.fixture(scope="module")
def s():
    return requests.Session()


@pytest.fixture(scope="module")
def owner_token(s):
    r = s.post(f"{BASE_URL}/api/login", json={"usuario": OWNER[0], "password": OWNER[1]})
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["rol"] == "owner"
    return data["token"]


@pytest.fixture(scope="module")
def oficial_token(s):
    r = s.post(f"{BASE_URL}/api/login", json={"usuario": OFICIAL[0], "password": OFICIAL[1]})
    assert r.status_code == 200, r.text
    return r.json()["token"]


# --- Health ---
def test_health(s):
    r = s.get(f"{BASE_URL}/api/health")
    assert r.status_code == 200
    d = r.json()
    assert d["status"] == "ok"
    assert d["engine"] == "node-express-ts"


# --- Public roster ---
def test_miembros_list(s):
    r = s.get(f"{BASE_URL}/api/miembros", params={"limit": 60})
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    assert len(data) >= 1
    sample = data[0]
    for k in ("id", "nombre", "total_medallas"):
        assert k in sample, f"missing {k} in {sample.keys()}"
    assert "medalla_rara" in sample


def test_miembros_query(s):
    r = s.get(f"{BASE_URL}/api/miembros", params={"q": "VORTEX"})
    assert r.status_code == 200
    data = r.json()
    assert any("VORTEX" in (m.get("nombre") or "") for m in data)


def test_medallas_catalog(s):
    r = s.get(f"{BASE_URL}/api/medallas")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list) and len(data) >= 1
    assert {"nombre", "tier", "imagen_thumb"} <= set(data[0].keys())


def test_member_medallas(s):
    members = s.get(f"{BASE_URL}/api/miembros").json()
    # find member with medals
    m = next((x for x in members if int(x.get("total_medallas") or 0) > 0), None)
    assert m is not None, "expected at least one member with medals from seed"
    r = s.get(f"{BASE_URL}/api/miembros/{m['id']}/medallas")
    assert r.status_code == 200
    ms = r.json()
    assert len(ms) >= 1
    assert {"logro_id", "motivo", "fecha"} <= set(ms[0].keys())


# --- Auth ---
def test_login_wrong_password(s):
    r = s.post(f"{BASE_URL}/api/login", json={"usuario": "owner", "password": "wrong"})
    assert r.status_code == 401


def test_me_requires_token(s):
    r = s.get(f"{BASE_URL}/api/me")
    assert r.status_code == 401


def test_me_ok(s, owner_token):
    r = s.get(f"{BASE_URL}/api/me", headers={"Authorization": f"Bearer {owner_token}"})
    assert r.status_code == 200
    d = r.json()
    assert d["rol"] == "owner"
    assert d["usuario"] == "owner"


# --- Owner-only forja: medal ---
def test_forge_medal_owner(s, owner_token):
    files = {"imagen": ("m.png", _png_bytes(), "image/png")}
    data = {"nombre": "TEST_Medalla", "categoria": "TEST", "marco": "Oro", "efecto": "Brillo", "tier": "2"}
    r = s.post(f"{BASE_URL}/api/medallas", data=data, files=files,
               headers={"Authorization": f"Bearer {owner_token}"})
    assert r.status_code == 200, r.text
    mid = r.json()["id"]
    # verify catalog
    lst = s.get(f"{BASE_URL}/api/medallas").json()
    assert any(m["id"] == mid for m in lst)
    pytest.medal_id = mid


def test_forge_medal_oficial_forbidden(s, oficial_token):
    files = {"imagen": ("m.png", _png_bytes(), "image/png")}
    data = {"nombre": "TEST_denied", "categoria": "TEST", "marco": "Oro", "efecto": "Brillo", "tier": "2"}
    r = s.post(f"{BASE_URL}/api/medallas", data=data, files=files,
               headers={"Authorization": f"Bearer {oficial_token}"})
    assert r.status_code == 403


# --- Owner-only enroll member ---
def test_enroll_member_owner(s, owner_token):
    files = {"foto": ("f.png", _png_bytes(), "image/png")}
    data = {"nombre": "TEST_MEMBER-9", "rango": "Cabo (E-4)", "unidad": "TestSquad"}
    r = s.post(f"{BASE_URL}/api/miembros", data=data, files=files,
               headers={"Authorization": f"Bearer {owner_token}"})
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["nombre"] == "TEST_MEMBER-9"
    assert j["foto_url"].startswith("/api/uploads/")
    pytest.member_id = j["id"]
    pytest.foto_url = j["foto_url"]


def test_static_upload_served(s):
    url = f"{BASE_URL}{pytest.foto_url}"
    r = s.get(url)
    assert r.status_code == 200, url
    assert r.headers.get("content-type", "").startswith("image/")


def test_enroll_member_oficial_forbidden(s, oficial_token):
    files = {"foto": ("f.png", _png_bytes(), "image/png")}
    data = {"nombre": "TEST_deny", "rango": "x", "unidad": "y"}
    r = s.post(f"{BASE_URL}/api/miembros", data=data, files=files,
               headers={"Authorization": f"Bearer {oficial_token}"})
    assert r.status_code == 403


# --- Award flow ---
def test_award_medal(s, owner_token):
    r = s.post(f"{BASE_URL}/api/otorgar-medalla",
               json={"miembro_id": pytest.member_id, "medalla_id": pytest.medal_id, "motivo": "TEST razon"},
               headers={"Authorization": f"Bearer {owner_token}"})
    assert r.status_code == 200
    # verify via GET
    lst = s.get(f"{BASE_URL}/api/miembros/{pytest.member_id}/medallas").json()
    hit = next((x for x in lst if x["id"] == pytest.medal_id), None)
    assert hit is not None
    assert hit["motivo"] == "TEST razon"
    pytest.logro_id = hit["logro_id"]


def test_update_motivo(s, oficial_token):
    r = s.put(f"{BASE_URL}/api/logros/{pytest.logro_id}/motivo",
              json={"motivo": "TEST razon actualizada"},
              headers={"Authorization": f"Bearer {oficial_token}"})
    assert r.status_code == 200
    lst = s.get(f"{BASE_URL}/api/miembros/{pytest.member_id}/medallas").json()
    hit = next(x for x in lst if x["logro_id"] == pytest.logro_id)
    assert hit["motivo"] == "TEST razon actualizada"


def test_edit_member(s, oficial_token):
    r = s.put(f"{BASE_URL}/api/miembros/{pytest.member_id}",
              json={"nombre": "TEST_MEMBER-9b", "rango": "Sargento (E-5)", "unidad": "Delta"},
              headers={"Authorization": f"Bearer {oficial_token}"})
    assert r.status_code == 200
    lst = s.get(f"{BASE_URL}/api/miembros", params={"q": "TEST_MEMBER-9b"}).json()
    assert any(m["id"] == pytest.member_id and m["nombre"] == "TEST_MEMBER-9b" for m in lst)


def test_delete_logro(s, oficial_token):
    r = s.delete(f"{BASE_URL}/api/logros/{pytest.logro_id}",
                 headers={"Authorization": f"Bearer {oficial_token}"})
    assert r.status_code == 200
    lst = s.get(f"{BASE_URL}/api/miembros/{pytest.member_id}/medallas").json()
    assert not any(x["logro_id"] == pytest.logro_id for x in lst)


# --- Owner-only delete ---
def test_delete_medal_oficial_forbidden(s, oficial_token):
    r = s.delete(f"{BASE_URL}/api/medallas/{pytest.medal_id}",
                 headers={"Authorization": f"Bearer {oficial_token}"})
    assert r.status_code == 403


def test_delete_member_oficial_forbidden(s, oficial_token):
    r = s.delete(f"{BASE_URL}/api/miembros/{pytest.member_id}",
                 headers={"Authorization": f"Bearer {oficial_token}"})
    assert r.status_code == 403


def test_zzz_cleanup_owner_deletes(s, owner_token):
    h = {"Authorization": f"Bearer {owner_token}"}
    r1 = s.delete(f"{BASE_URL}/api/miembros/{pytest.member_id}", headers=h)
    assert r1.status_code == 200
    r2 = s.delete(f"{BASE_URL}/api/medallas/{pytest.medal_id}", headers=h)
    assert r2.status_code == 200


# --- NEW: PUT /api/miembros/:id/foto (edit photo, authenticated) ---
def test_edit_photo_oficial(s, oficial_token):
    # pick any existing member
    members = s.get(f"{BASE_URL}/api/miembros").json()
    assert len(members) >= 1
    mid = members[0]["id"]
    files = {"foto": ("f.png", _png_bytes(), "image/png")}
    r = s.put(f"{BASE_URL}/api/miembros/{mid}/foto", files=files,
              headers={"Authorization": f"Bearer {oficial_token}"})
    assert r.status_code == 200, r.text
    j = r.json()
    assert "foto_url" in j
    assert j["foto_url"].startswith("/api/uploads/")
    # object-storage-backed URL should serve HTTP 200 image/png
    r2 = s.get(f"{BASE_URL}{j['foto_url']}")
    assert r2.status_code == 200
    assert r2.headers.get("content-type", "").startswith("image/")
    # persisted?
    lst = s.get(f"{BASE_URL}/api/miembros").json()
    hit = next(x for x in lst if x["id"] == mid)
    assert hit["foto_url"] == j["foto_url"]


def test_edit_photo_requires_auth(s):
    members = s.get(f"{BASE_URL}/api/miembros").json()
    mid = members[0]["id"]
    files = {"foto": ("f.png", _png_bytes(), "image/png")}
    r = s.put(f"{BASE_URL}/api/miembros/{mid}/foto", files=files)
    assert r.status_code == 401


# --- NEW: Object storage medal image also served ---
def test_medal_image_served(s, owner_token):
    files = {"imagen": ("m.png", _png_bytes(), "image/png")}
    data = {"nombre": "TEST_MedallaImg", "categoria": "TEST", "marco": "Oro", "efecto": "Brillo", "tier": "1"}
    r = s.post(f"{BASE_URL}/api/medallas", data=data, files=files,
               headers={"Authorization": f"Bearer {owner_token}"})
    assert r.status_code == 200, r.text
    mid = r.json()["id"]
    lst = s.get(f"{BASE_URL}/api/medallas").json()
    med = next(m for m in lst if m["id"] == mid)
    assert med["imagen_thumb"].startswith("/api/uploads/")
    assert med["imagen_full"].startswith("/api/uploads/")
    for u in (med["imagen_thumb"], med["imagen_full"]):
        rr = s.get(f"{BASE_URL}{u}")
        assert rr.status_code == 200, u
        assert rr.headers.get("content-type", "").startswith("image/")
    # cleanup
    s.delete(f"{BASE_URL}/api/medallas/{mid}", headers={"Authorization": f"Bearer {owner_token}"})


def test_auditoria_owner_only(s, owner_token, oficial_token):
    r = s.get(f"{BASE_URL}/api/auditoria", headers={"Authorization": f"Bearer {oficial_token}"})
    assert r.status_code == 403
    r = s.get(f"{BASE_URL}/api/auditoria", headers={"Authorization": f"Bearer {owner_token}"})
    assert r.status_code == 200
    assert isinstance(r.json(), list)
