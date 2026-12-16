"""Google sign-in for the grading scripts on a teacher's computer (standard library only).

The first time, a browser window opens and the teacher signs in with their SI Google account.
The renewable sign-in is saved in grader/google_token.json (git-ignored, never shared) and
refreshed automatically after that. Delete that file to sign out.

Uses an OAuth client of type "Desktop app" from the SI Video Lessons Google Cloud project
(google_client_id and google_client_secret in settings.json; Google says a desktop
client's "secret" is not confidential).
"""
import base64, hashlib, http.server, json, os, pathlib, secrets, threading, time, urllib.error, urllib.parse, urllib.request, webbrowser

HERE = pathlib.Path(__file__).resolve().parent
TOKEN_FILE = HERE / "google_token.json"
AUTH_URL = os.environ.get("PFA_AUTH_URL", "https://accounts.google.com/o/oauth2/v2/auth")
TOKEN_URL = os.environ.get("PFA_TOKEN_URL", "https://oauth2.googleapis.com/token")

class SignInError(Exception):
    pass

def _post(url, fields):
    data = urllib.parse.urlencode(fields).encode()
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/x-www-form-urlencoded"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        try: detail = json.loads(e.read().decode())
        except Exception: detail = {}
        raise SignInError(f"Google refused the sign-in ({e.code}: {detail.get('error_description') or detail.get('error') or 'no detail'}).")
    except urllib.error.URLError as e:
        raise SignInError(f"Couldn't reach Google to sign in ({e.reason}). Check your internet connection.")

def _save(tok):
    TOKEN_FILE.write_text(json.dumps(tok), encoding="utf-8")
    try: os.chmod(TOKEN_FILE, 0o600)
    except OSError: pass

def _browser_sign_in(client_id, client_secret, scopes, domain_hint=None, open_browser=None):
    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    state = secrets.token_urlsafe(16)
    result = {}

    class H(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def do_GET(self):
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            if "code" in q or "error" in q:
                result.update({k: v[0] for k, v in q.items()})
            msg = "Signed in. You can close this tab and return to the terminal." if "code" in q else "Sign-in didn't finish. You can close this tab."
            body = f"<!doctype html><meta charset=utf-8><p style='font:16px system-ui;margin:40px'>{msg}</p>".encode()
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.end_headers(); self.wfile.write(body)

    srv = http.server.HTTPServer(("127.0.0.1", 0), H)
    redirect = f"http://127.0.0.1:{srv.server_address[1]}"
    params = {"client_id": client_id, "redirect_uri": redirect, "response_type": "code", "scope": " ".join(scopes),
              "code_challenge": challenge, "code_challenge_method": "S256", "state": state,
              "access_type": "offline", "prompt": "consent"}
    if domain_hint: params["hd"] = domain_hint
    url = AUTH_URL + "?" + urllib.parse.urlencode(params)
    t = threading.Thread(target=srv.serve_forever, daemon=True); t.start()
    print("Opening your browser to sign in with your SI Google account…\nIf it doesn't open, paste this address into a browser:\n" + url)
    (open_browser or webbrowser.open)(url)
    deadline = time.time() + 300
    while not result and time.time() < deadline: time.sleep(0.2)
    srv.shutdown()
    if not result: raise SignInError("Sign-in timed out after 5 minutes.")
    if result.get("state") != state: raise SignInError("Sign-in reply didn't match this request. Try again.")
    if "error" in result: raise SignInError(f"Sign-in was cancelled or refused ({result['error']}).")
    tok = _post(TOKEN_URL, {"code": result["code"], "client_id": client_id, "client_secret": client_secret,
                            "redirect_uri": redirect, "grant_type": "authorization_code", "code_verifier": verifier})
    tok["expires_at"] = time.time() + int(tok.get("expires_in", 3600)) - 60
    tok["scopes"] = sorted(scopes)
    _save(tok)
    return tok

def access_token(settings, open_browser=None):
    """Return a valid access token, signing in or refreshing as needed."""
    cid, csec = settings.get("google_client_id", ""), settings.get("google_client_secret", "")
    scopes = settings.get("google_scopes") or ["openid", "email"]
    if not cid or "PASTE" in cid:
        raise SignInError("settings.json: fill in google_client_id and google_client_secret (the Desktop app OAuth client).")
    tok = None
    if TOKEN_FILE.exists():
        try: tok = json.loads(TOKEN_FILE.read_text(encoding="utf-8"))
        except Exception: tok = None
    if tok and sorted(tok.get("scopes", [])) != sorted(scopes):
        tok = None  # scopes changed in settings: sign in again
    if tok and time.time() < tok.get("expires_at", 0):
        return tok["access_token"]
    if tok and tok.get("refresh_token"):
        try:
            new = _post(TOKEN_URL, {"refresh_token": tok["refresh_token"], "client_id": cid, "client_secret": csec, "grant_type": "refresh_token"})
            tok.update(new); tok["expires_at"] = time.time() + int(new.get("expires_in", 3600)) - 60
            _save(tok)
            return tok["access_token"]
        except SignInError:
            pass  # refresh token revoked or expired: sign in again
    return _browser_sign_in(cid, csec, scopes, settings.get("google_domain"), open_browser)["access_token"]

def sign_out():
    if TOKEN_FILE.exists(): TOKEN_FILE.unlink()
