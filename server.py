#!/usr/bin/env python3
"""
Storyforge - a tiny zero-dependency server for the Storyforge community site.

Why does this exist?
--------------------
The site itself is plain HTML, CSS and JavaScript. Browsers are not allowed to
write files to a folder on their own, so this small server does the one job the
browser cannot: it stores accounts and posts in plain .txt files inside ./data
and serves the static site.

Run:
    python server.py

Then open:
    http://localhost:8000

Data files created on first run:
    data/users.txt        one JSON object per line: username, salt, hash, createdAt
    data/poetry.txt       one JSON post per line
    data/fanfiction.txt
    data/stories.txt
    data/ideas.txt

This server is the optional offline backend. The public, hosted site uses
Firebase Authentication + Cloud Firestore instead (see README.md and cloud.js),
because GitHub Pages can serve files but cannot store accounts or posts.

If neither Firebase nor this server is available, the page shows setup
instructions. It never fakes saving data in the browser.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
import sys
import threading
import time
import traceback
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(ROOT, "data")
USERS_FILE = os.path.join(DATA_DIR, "users.txt")

SECTIONS = ("poetry", "fanfiction", "stories", "ideas")
SECTION_FILES = {sid: os.path.join(DATA_DIR, sid + ".txt") for sid in SECTIONS}

USERNAME_RE = re.compile(r"^[A-Za-z0-9_-]{3,24}$")
INSTAGRAM_RE = re.compile(r"^[A-Za-z0-9._]{1,30}$")
LINKEDIN_RE = re.compile(r"^[A-Za-z0-9_-]{3,100}$")
OWNER_USERNAME = "MeAryanXD"
MAX_BODY_BYTES = 2 * 1024 * 1024
SESSION_TTL = 7 * 24 * 60 * 60  # a week

LOCKS = {sid: threading.Lock() for sid in SECTIONS}
USERS_LOCK = threading.Lock()
SESSIONS: dict[str, dict] = {}
SESSIONS_LOCK = threading.Lock()


# ---------------------------------------------------------------------------
# Seed content (shown the first time the site runs)
# ---------------------------------------------------------------------------

SEEDS = {
    "poetry": [
        {
            "id": "seed_poem_save_screen",
            "title": "the save screen still glows",
            "author": "midnight_savepoint",
            "createdAt": "2026-11-30T21:14:00Z",
            "body": (
                "They say a game ends when the credits roll,\n"
                "but my thumb still hovers over \"continue\",\n"
                "like a prayer I forgot the words to.\n\n"
                "Somewhere in that file the character sleeps\n"
                "on a bed I chose, in a room I built,\n"
                "waiting for a version of me\n"
                "who never learned how to leave.\n\n"
                "I keep the console on.\n"
                "I keep the world warm."
            ),
            "votes": {"inkling_ivy": 1, "verse_and_vine": 1, "plotthread": 1, "cmdr_ash": 1},
        },
        {
            "id": "seed_poem_hollow_knight",
            "title": "inventory of a hollow knight",
            "author": "grubby_quill",
            "createdAt": "2026-11-27T18:42:00Z",
            "body": (
                "One nail, chipped.\n"
                "Two hundred geo, unspent.\n"
                "Three benches I remember by the sound of rain.\n\n"
                "A map with a corner missing.\n"
                "A charm I wore for courage.\n"
                "A friend who asked me to remember.\n\n"
                "The world is quiet here.\n"
                "The world is quiet here.\n"
                "I keep saying it until it becomes true."
            ),
            "votes": {"inkling_ivy": 1, "plotthread": 1},
        },
    ],
    "fanfiction": [
        {
            "id": "seed_ff_mass_effect",
            "title": "Mass Effect 3 - The Ending Where She Stays",
            "author": "cmdr_ash",
            "createdAt": "2026-11-29T19:05:00Z",
            "body": (
                "The Crucible fires, and the galaxy holds its breath.\n\n"
                "Shepard wakes on the Citadel with ash in her lungs and a countdown in her ears. "
                "The Catalyst offers three doors, but she has spent three games learning that the only "
                "choices that matter are the ones you refuse to make alone.\n\n"
                "So she does the impossible: she calls the Normandy down. She chooses the people over the premise.\n\n"
                "Hackett calls it desertion. Garrus calls it Tuesday. Liara just holds the door open.\n\n"
                "This is a story about refusing the ending you were handed, and the long, messy, beautiful "
                "work of building one instead."
            ),
            "votes": {"midnight_savepoint": 1, "plotthread": 1, "verse_and_vine": 1},
        },
        {
            "id": "seed_ff_undertale",
            "title": "Undertale - The Route Where Nobody Is Alone",
            "author": "verse_and_vine",
            "createdAt": "2026-11-24T10:30:00Z",
            "body": (
                "What if the game noticed when you put the controller down?\n\n"
                "In this route, Frisk stops at the door to the Ruins and simply... waits. Flowey assumes it's a trick. "
                "Toriel assumes it's fear. But the pause grows roots, and soon the Underground is full of monsters "
                "who have never been given the chance to be patient.\n\n"
                "Every character gets one chapter. Every chapter is someone choosing to stay.\n\n"
                "No EXP. No LV. Just a long, careful walk home with company."
            ),
            "votes": {"cmdr_ash": 1, "midnight_savepoint": 1, "grubby_quill": 1},
        },
    ],
    "stories": [
        {
            "id": "seed_story_cartographer",
            "title": "The Cartographer of Forgotten Doors",
            "author": "inkling_ivy",
            "createdAt": "2026-11-28T16:20:00Z",
            "body": (
                "Every city keeps a door it has forgotten. Mira maps them.\n\n"
                "Armed with a brass compass that points toward unfinished stories, she catalogs entrances that "
                "appear only in the corner of your eye: a green door in a laundromat, a cathedral door underwater, "
                "the front door of a house that was demolished in 1987.\n\n"
                "The city council wants her to stop. The doors want her to keep going. And somewhere behind door "
                "number ninety-nine is the childhood she told herself she'd imagined.\n\n"
                "A slow-burn magical realism serial about memory, maps, and the rooms we refuse to leave."
            ),
            "votes": {"cmdr_ash": 1, "midnight_savepoint": 1, "grubby_quill": 1},
        }
    ],
    "ideas": [
        {
            "id": "seed_idea_final_boss",
            "title": "A JRPG where the final boss is your first save file",
            "author": "plotthread",
            "createdAt": "2026-11-26T13:10:00Z",
            "body": (
                "You boot the game and the title screen is corrupted. Your old party - level 99, best gear, all "
                "sidequests done - is standing on the other side of the final gate, and they remember every choice "
                "you ever made.\n\n"
                "They aren't evil. They're just done being replayed.\n\n"
                "Combat is a conversation: every skill you use reveals a memory, and the only way to win is to "
                "convince your past self that this new run is worth finishing. Lose, and the save file overwrites you.\n\n"
                "Would love collaborators for the battle system - thinking something between Undertale's mercy and "
                "Persona's social links."
            ),
            "votes": {"inkling_ivy": 1, "verse_and_vine": 1},
        }
    ],
}


# ---------------------------------------------------------------------------
# Storage helpers
# ---------------------------------------------------------------------------


class ApiError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def ensure_data_files() -> None:
    os.makedirs(DATA_DIR, exist_ok=True)
    for sid, path in SECTION_FILES.items():
        if not os.path.exists(path):
            with open(path, "a", encoding="utf-8") as handle:
                for post in SEEDS.get(sid, []):
                    handle.write(json.dumps(post, ensure_ascii=False) + "\n")
    if not os.path.exists(USERS_FILE):
        open(USERS_FILE, "a", encoding="utf-8").close()


def read_json_lines(path: str) -> list[dict]:
    records: list[dict] = []
    try:
        with open(path, "r", encoding="utf-8") as handle:
            for line in handle:
                line = line.strip()
                if not line:
                    continue
                try:
                    value = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if isinstance(value, dict):
                    records.append(value)
    except FileNotFoundError:
        return []
    return records


def write_json_lines(path: str, records: list[dict]) -> None:
    temp = path + ".tmp"
    with open(temp, "w", encoding="utf-8") as handle:
        for record in records:
            handle.write(json.dumps(record, ensure_ascii=False) + "\n")
    os.replace(temp, path)


def append_json_line(path: str, record: dict) -> None:
    with open(path, "a", encoding="utf-8") as handle:
        handle.write(json.dumps(record, ensure_ascii=False) + "\n")
        handle.flush()


def read_users() -> list[dict]:
    return read_json_lines(USERS_FILE)


def hash_password(password: str, salt_hex: str) -> str:
    return hashlib.scrypt(
        password.encode("utf-8"),
        salt=bytes.fromhex(salt_hex),
        n=2**14,
        r=8,
        p=1,
        dklen=64,
    ).hex()


def read_posts(section: str) -> list[dict]:
    return read_json_lines(SECTION_FILES[section])


def with_section(post: dict, section: str) -> dict:
    return {**post, "section": section}


def all_posts() -> list[dict]:
    posts: list[dict] = []
    for sid in SECTIONS:
        with LOCKS[sid]:
            posts.extend(with_section(post, sid) for post in read_posts(sid))
    return posts


def find_post(section: str, post_id: str) -> dict | None:
    for post in read_posts(section):
        if post.get("id") == post_id:
            return post
    return None


def create_session(username: str) -> str:
    token = secrets.token_urlsafe(32)
    with SESSIONS_LOCK:
        SESSIONS[token] = {"username": username, "created": time.time()}
    return token


def clean_text(value) -> str:
    if not isinstance(value, str):
        return ""
    return value.replace("\r\n", "\n").replace("\r", "\n").strip()


def is_owner(username: str) -> bool:
    return username.strip().casefold() == OWNER_USERNAME.casefold()


def normalize_instagram(value) -> str:
    text = clean_text(value)
    if not text:
        return ""
    text = re.sub(r"^(?:https?://)?(?:www\.)?instagram\.com/", "", text, flags=re.IGNORECASE)
    text = text.lstrip("@")
    text = re.split(r"[/?#]", text, maxsplit=1)[0].strip()
    if (
        not INSTAGRAM_RE.match(text)
        or text.startswith(".")
        or text.endswith(".")
    ):
        raise ApiError(400, "That Instagram handle does not look right.")
    return text


def normalize_linkedin(value) -> str:
    text = clean_text(value)
    if not text:
        return ""
    text = re.sub(
        r"^(?:https?://)?(?:[a-z]{2,3}\.)?(?:www\.)?linkedin\.com/(?:in/)?",
        "",
        text,
        flags=re.IGNORECASE,
    )
    text = text.lstrip("@")
    text = re.split(r"[/?#]", text, maxsplit=1)[0].strip()
    if not LINKEDIN_RE.match(text):
        raise ApiError(400, "That LinkedIn name does not look right.")
    return text


# ---------------------------------------------------------------------------
# HTTP handler
# ---------------------------------------------------------------------------


class Handler(SimpleHTTPRequestHandler):
    server_version = "Storyforge/1.0"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    # -- plumbing ---------------------------------------------------------

    def translate_path(self, path: str) -> str:
        """Resolve static paths, but never inside ./data or this source file.

        SimpleHTTPRequestHandler unquotes and normalises the URL, so checks on
        the raw request path can be bypassed with %2F, mixed case on Windows,
        or dot segments. This resolves the real target and rejects it instead.
        """
        target = super().translate_path(path)
        root = os.path.realpath(ROOT)
        resolved = os.path.realpath(target)

        root_key = os.path.normcase(root)
        target_key = os.path.normcase(resolved)
        data_key = os.path.normcase(os.path.realpath(DATA_DIR))
        source_key = os.path.normcase(os.path.join(root_key, "server.py"))

        outside_root = not (target_key == root_key or target_key.startswith(root_key + os.sep))
        inside_data = target_key == data_key or target_key.startswith(data_key + os.sep)
        is_source = target_key == source_key
        if outside_root or inside_data or is_source:
            return os.path.join(root, ".__not_found__")
        return target

    def send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self) -> dict:
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except (TypeError, ValueError):
            length = 0
        if length <= 0:
            return {}
        if length > MAX_BODY_BYTES:
            raise ApiError(413, "That post is too large. Keep it under 2 MB.")
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise ApiError(400, "Invalid JSON body.")
        if not isinstance(data, dict):
            raise ApiError(400, "Expected a JSON object.")
        return data

    def auth_user(self) -> str | None:
        header = self.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            return None
        token = header[7:].strip()
        with SESSIONS_LOCK:
            record = SESSIONS.get(token)
            if not record:
                return None
            if time.time() - record["created"] > SESSION_TTL:
                SESSIONS.pop(token, None)
                return None
            return record["username"]

    def require_user(self) -> str:
        user = self.auth_user()
        if not user:
            raise ApiError(401, "Please sign in first.")
        return user

    def route(self, method: str) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/api/"):
            try:
                self.handle_api(method, path)
            except ApiError as exc:
                self.send_json(exc.status, {"error": exc.message})
            except Exception:
                self.log_error("internal error:\n%s", traceback.format_exc())
                self.send_json(500, {"error": "Something went wrong on the server."})
            return

        # Never serve the raw data files or this server's source.
        if path == "/data" or path.startswith("/data/") or path == "/server.py":
            self.send_error(404, "Not found")
            return

        if method == "GET":
            super().do_GET()
        else:
            self.send_error(405, "Method not allowed")

    def do_GET(self) -> None:  # noqa: N802
        self.route("GET")

    def do_POST(self) -> None:  # noqa: N802
        self.route("POST")

    def do_DELETE(self) -> None:  # noqa: N802
        self.route("DELETE")

    # -- API --------------------------------------------------------------

    def handle_api(self, method: str, path: str) -> None:
        if path == "/api/health" and method == "GET":
            self.send_json(200, {"ok": True, "sections": list(SECTIONS)})
            return

        if path == "/api/signup" and method == "POST":
            self.handle_signup()
            return

        if path == "/api/login" and method == "POST":
            self.handle_login()
            return

        if path == "/api/session" and method == "GET":
            self.send_json(200, {"username": self.require_user()})
            return

        if path == "/api/logout" and method == "POST":
            header = self.headers.get("Authorization", "")
            if header.startswith("Bearer "):
                with SESSIONS_LOCK:
                    SESSIONS.pop(header[7:].strip(), None)
            self.send_json(200, {"ok": True})
            return

        if path == "/api/posts":
            if method == "GET":
                self.send_json(200, {"posts": all_posts()})
                return
            if method == "POST":
                self.handle_create_post()
                return
            if method == "DELETE":
                self.handle_delete_post()
                return

        if path == "/api/vote" and method == "POST":
            self.handle_vote()
            return

        raise ApiError(404, "Not found.")

    def handle_signup(self) -> None:
        data = self.read_json()
        username = clean_text(data.get("username"))
        password = data.get("password") if isinstance(data.get("password"), str) else ""

        if not USERNAME_RE.match(username):
            raise ApiError(400, "Username must be 3-24 characters using letters, numbers, _ or -.")
        if len(password) < 8:
            raise ApiError(400, "Password must be at least 8 characters.")
        if len(password) > 128:
            raise ApiError(400, "Password is too long (128 characters max).")

        with USERS_LOCK:
            users = read_users()
            if any(str(u.get("username", "")).lower() == username.lower() for u in users):
                raise ApiError(409, "That username is already taken. Try another one.")
            salt = secrets.token_hex(16)
            record = {
                "username": username,
                "salt": salt,
                "hash": hash_password(password, salt),
                "createdAt": now_iso(),
            }
            append_json_line(USERS_FILE, record)

        token = create_session(username)
        self.send_json(201, {"token": token, "username": username})

    def handle_login(self) -> None:
        data = self.read_json()
        username = clean_text(data.get("username"))
        password = data.get("password") if isinstance(data.get("password"), str) else ""

        with USERS_LOCK:
            users = read_users()

        record = next(
            (u for u in users if str(u.get("username", "")).lower() == username.lower()),
            None,
        )
        valid = False
        if record:
            try:
                expected = str(record.get("hash", ""))
                actual = hash_password(password, str(record.get("salt", "")))
                valid = hmac.compare_digest(expected, actual)
            except (ValueError, TypeError):
                valid = False

        if not record or not valid:
            raise ApiError(401, "Incorrect username or password.")

        token = create_session(str(record["username"]))
        self.send_json(200, {"token": token, "username": record["username"]})

    def handle_create_post(self) -> None:
        username = self.require_user()
        data = self.read_json()

        section = clean_text(data.get("section"))
        title = clean_text(data.get("title"))
        body = clean_text(data.get("body"))
        game = clean_text(data.get("game"))[:60]
        instagram = normalize_instagram(data.get("instagram"))
        linkedin = normalize_linkedin(data.get("linkedin"))

        if section not in SECTIONS:
            raise ApiError(400, "Choose a valid section.")
        if not (3 <= len(title) <= 120):
            raise ApiError(400, "Titles need to be between 3 and 120 characters.")
        if not (10 <= len(body) <= 20000):
            raise ApiError(400, "Posts need to be between 10 and 20,000 characters.")

        post = {
            "id": "p_" + secrets.token_hex(8),
            "title": title,
            "author": username,
            "createdAt": now_iso(),
            "body": body,
            "game": game,
            "instagram": instagram,
            "linkedin": linkedin,
            "votes": {},
        }

        with LOCKS[section]:
            append_json_line(SECTION_FILES[section], post)

        self.send_json(201, {"post": with_section(post, section)})

    def handle_vote(self) -> None:
        username = self.require_user()
        data = self.read_json()

        section = clean_text(data.get("section"))
        post_id = clean_text(data.get("id"))
        try:
            value = int(data.get("value", 0))
        except (TypeError, ValueError):
            raise ApiError(400, "Invalid vote value.")

        if section not in SECTIONS:
            raise ApiError(400, "Unknown section.")
        if value not in (-1, 0, 1):
            raise ApiError(400, "Invalid vote value.")

        with LOCKS[section]:
            posts = read_posts(section)
            target = next((p for p in posts if p.get("id") == post_id), None)
            if not target:
                raise ApiError(404, "That post no longer exists.")

            votes = target.get("votes")
            if not isinstance(votes, dict):
                votes = {}
            if value == 0:
                votes.pop(username, None)
            else:
                votes[username] = value
            target["votes"] = votes
            write_json_lines(SECTION_FILES[section], posts)

        self.send_json(200, {"post": with_section(target, section)})

    def handle_delete_post(self) -> None:
        username = self.require_user()
        data = self.read_json()

        section = clean_text(data.get("section"))
        post_id = clean_text(data.get("id"))

        if section not in SECTIONS:
            raise ApiError(400, "Unknown section.")

        with LOCKS[section]:
            posts = read_posts(section)
            target = next((p for p in posts if p.get("id") == post_id), None)
            if not target:
                raise ApiError(404, "That post no longer exists.")
            if not is_owner(username) and str(target.get("author", "")).casefold() != username.casefold():
                raise ApiError(403, "You can only delete your own posts.")
            posts = [p for p in posts if p.get("id") != post_id]
            write_json_lines(SECTION_FILES[section], posts)

        self.send_json(200, {"ok": True})


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------


def main() -> None:
    ensure_data_files()

    host = os.environ.get("HOST", "127.0.0.1")
    port = 8000
    if len(sys.argv) > 1:
        try:
            port = int(sys.argv[1])
        except ValueError:
            port = 8000
    else:
        try:
            port = int(os.environ.get("PORT", "8000"))
        except ValueError:
            port = 8000

    httpd = ThreadingHTTPServer((host, port), Handler)
    display_host = "localhost" if host in ("127.0.0.1", "0.0.0.0") else host
    print("")
    print("  Storyforge is running")
    print("  ----------------------")
    print(f"  Site:  http://{display_host}:{port}")
    print(f"  Data:  {DATA_DIR}")
    print("  Stop:  Ctrl+C")
    print("")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n  Shutting down. Your stories are safe in ./data.\n")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
