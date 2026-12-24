"""Read-back test: Sign-Speak's avatar signs each message, IRIS reads it back into English.

    SIGNSPEAK_API_KEY=... python3 run.py            # every message in questions.txt
    SIGNSPEAK_API_KEY=... python3 run.py 6 7 11     # only these lines

Python 3.9 or later, nothing to install. Prints each pair and saves them to results.json.
"""
import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor

API = "https://api.sign-speak.com/v1"
KEY = os.environ["SIGNSPEAK_API_KEY"]
HERE = pathlib.Path(__file__).parent
HINTS = {
    "shop": "A customer's question to a small shop, about an order, delivery, returns, sizes or a product.",
    "health": "A patient's question to a clinic or pharmacy, about an appointment, a prescription, a dose or opening hours.",
    "housing": "A tenant's message to a landlord or housing office, about a repair, rent, a lease or access to the building.",
    "school": "A message to a school from a parent or student, about a class, an absence, a meeting or a form.",
}


def call(path, body=None, content_type="application/json", method=None):
    data = json.dumps(body).encode() if isinstance(body, dict) else body
    headers = {"Authorization": f"Bearer {KEY}", "User-Agent": "read-back-test/1.0"}
    if data is not None:
        headers |= {"Content-Type": content_type, "Idempotency-Key": str(uuid.uuid4())}
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, data, headers, method=method), timeout=90) as r:
                return json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503) or attempt == 5:
                raise RuntimeError(f"{path}: {e.code} {e.read()[:300]!r}") from e
            time.sleep(4 * (attempt + 1))


def finished(path):
    for _ in range(100):
        job = call(path)
        if job["status"] in ("completed", "ready"):
            return job
        if job["status"] in ("failed", "canceled", "rejected"):
            raise RuntimeError(f"{path}: {job['status']}")
        time.sleep(3)
    raise TimeoutError(path)


def upload(video):
    b = uuid.uuid4().hex
    head = (
        f'--{b}\r\nContent-Disposition: form-data; name="purpose"\r\n\r\ninput\r\n'
        f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="message.mp4"\r\nContent-Type: video/mp4\r\n\r\n'
    )
    return call("/files", head.encode() + video + f"\r\n--{b}--\r\n".encode(), f"multipart/form-data; boundary={b}")


def read_back(line):
    kind, text = line.split("|", 1)
    made = call("/sign/generations", {"model": "slg.3.md", "input": {"text": text}})
    url = finished(f"/sign/generations/{made['id']}")["output"]["url"]
    with urllib.request.urlopen(url, timeout=120) as r:
        file_id = upload(r.read())["id"]
    finished(f"/files/{file_id}")
    job = call("/sign/translations", {"model": "iris.5.glance", "input": {"file_id": file_id}, "hint": HINTS[kind]})
    done = finished(f"/sign/translations/{job['id']}")
    call(f"/files/{file_id}", method="DELETE")
    return {"kind": kind, "signed": text, "came_back": done["text"], "confidence": done.get("confidence")}


if __name__ == "__main__":
    lines = (HERE / "questions.txt").read_text().strip().splitlines()
    picked = [lines[int(n) - 1] for n in sys.argv[1:]] or lines
    results = []
    with ThreadPoolExecutor(8) as pool:
        for r in pool.map(read_back, picked):
            results.append(r)
            print(f"{r['signed']}\n  {r['confidence']:.2f}  {r['came_back']}\n", flush=True)
    (HERE / "results.json").write_text(json.dumps(results, indent=2, ensure_ascii=False) + "\n")
