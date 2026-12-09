"""Loopback hotel-booking fixture for repeatable Case 44 QA."""
import argparse
from contextlib import closing
from datetime import date
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import sqlite3
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

from qa_evidence import REPORTS, load_evidence

ROOT = Path(__file__).resolve().parent
ROOMS = {
    "courtyard": {"name": "Courtyard Studio", "capacity": 2, "nightly": 95},
    "harbor": {"name": "Harbor Loft", "capacity": 4, "nightly": 148},
}

def stay(payload):
    room = payload.get("room")
    if not isinstance(room, str) or room not in ROOMS:
        raise ValueError("Choose a room.")
    try:
        arrive, depart = (date.fromisoformat(payload.get(key, "")) for key in ("arrive", "depart"))
    except (ValueError, TypeError):
        raise ValueError("Enter both stay dates.") from None
    if arrive < date.today():
        raise ValueError("Arrival must be today or later.")
    if depart <= arrive:
        raise ValueError("Departure must be after arrival.")
    if (depart - arrive).days > 30:
        raise ValueError("The maximum stay is 30 nights.")
    guests = payload.get("guests")
    if type(guests) is not int or not 1 <= guests <= ROOMS[room]["capacity"]:
        raise ValueError(f"This room allows 1 to {ROOMS[room]['capacity']} guests.")
    return room, arrive.isoformat(), depart.isoformat(), guests

def available(connection, room, arrive, depart):
    return connection.execute(
        "SELECT 1 FROM booking WHERE room=? AND arrive < ? AND depart > ? LIMIT 1",
        (room, depart, arrive),
    ).fetchone() is None

class HotelHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "public"), **kwargs)

    def reply(self, code, payload):
        body = json.dumps(payload).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == "/api/qa":
            try:
                return self.reply(200, load_evidence())
            except (OSError, ValueError, SyntaxError):
                return self.reply(503, {"error": "The bundled QA reports could not be read."})
        if url.path.startswith("/qa-report/"):
            report = REPORTS.get(url.path.removeprefix("/qa-report/"))
            if report is None:
                return self.reply(404, {"error": "Report not found."})
            relative_path, mime = report
            try:
                body = (ROOT / relative_path).read_bytes()
            except OSError:
                return self.reply(404, {"error": "Report not found."})
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(body)
            return
        if url.path == "/api/rooms":
            return self.reply(200, ROOMS)
        if url.path == "/api/availability":
            params = {key: values[0] for key, values in parse_qs(url.query).items()}
            try:
                guests = int(params.get("guests", "1"))
                room, arrive, depart, _ = stay({**params, "guests": guests})
                with closing(sqlite3.connect(self.server.database)) as db:
                    return self.reply(200, {"available": available(db, room, arrive, depart)})
            except ValueError as error:
                return self.reply(422, {"error": str(error)})
        if url.path.startswith("/api/"):
            return self.reply(404, {"error": "Route not found."})
        super().do_GET()

    def do_POST(self):
        path = urlsplit(self.path).path
        if path not in ("/api/validate", "/api/bookings"):
            return self.reply(404, {"error": "Route not found."})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 1 <= size <= 8192:
                raise ValueError("Enter valid booking details.")
            payload = json.loads(self.rfile.read(size))
            if not isinstance(payload, dict):
                raise ValueError("Enter valid booking details.")
            room, arrive, depart, guests = stay(payload)
            name, email = payload.get("name"), payload.get("email")
            if not isinstance(name, str) or not 2 <= len(name.strip()) <= 90:
                raise ValueError("Enter a guest name between 2 and 90 characters.")
            if not isinstance(email, str) or len(email) > 160 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
                raise ValueError("Enter a valid email address.")
        except (ValueError, UnicodeError) as error:
            message = "Enter valid booking details." if isinstance(error, (json.JSONDecodeError, UnicodeError)) else str(error)
            return self.reply(422, {"error": message})
        nights = (date.fromisoformat(depart) - date.fromisoformat(arrive)).days
        price = nights * ROOMS[room]["nightly"]
        if path == "/api/validate":
            return self.reply(200, {"valid": True, "nights": nights, "total": price})
        with closing(sqlite3.connect(self.server.database)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            if not available(db, room, arrive, depart):
                return self.reply(409, {"error": "This room is already booked for those dates."})
            code = "BH-" + uuid4().hex[:10].upper()
            db.execute("INSERT INTO booking VALUES (?, ?, ?, ?, ?)", (code, room, arrive, depart, guests))
        self.reply(201, {"reference": code, "room": ROOMS[room]["name"], "nights": nights, "total": price})

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8766)
    parser.add_argument("--db", default="inncheck.sqlite3")
    options = parser.parse_args()
    with closing(sqlite3.connect(options.db)) as database, database:
        database.execute("CREATE TABLE IF NOT EXISTS booking (reference TEXT PRIMARY KEY, room TEXT, arrive TEXT, depart TEXT, guests INTEGER)")
        database.execute("CREATE INDEX IF NOT EXISTS booking_dates ON booking (room, arrive, depart)")
    with ThreadingHTTPServer(("127.0.0.1", options.port), HotelHandler) as server:
        server.database = options.db
        print(f"Breakwater House at http://127.0.0.1:{options.port}", flush=True)
        server.serve_forever()
