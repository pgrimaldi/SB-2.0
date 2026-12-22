"""Immagini del catalogo caricate con le API da systemadmin del backend.

Tre gruppi di immagini preparate dal frontend, nella cartella `Modifiche per il backend` della
documentazione condivisa del repository:

- `Icone mappa`: sfondi e icone della mappa scelti per nome in Configura mappa. Il nome del file
  (senza estensione) e' il nome fisso della voce del catalogo (`code`, es. `Umbrella1`); la voce si
  crea con `POST /api/catalog/admin/map-icons` o, se c'e' gia', le si cambia l'immagine;
- `Icone elementi spiaggia`: il nome del file e' il `code` dell'elemento spiaggia;
- `Icone bar e servizi`: `Services_Bar<code>.png` va sull'icona dei bar con quel codice,
  `Services_Standard<code>.png` sulle icone dei servizi e dei servizi orari con quel codice.

La destinazione e' il backend locale (indirizzo in configurazione) o quello dell'ambiente scelto
(output `ApiUrl` dello stack). L'accesso e' quello di un utente systemadmin: email e password, piu'
il codice della verifica in due passaggi se l'account la chiede. La password non si salva mai.

Il piano dice cosa si farebbe senza scrivere niente; il caricamento lo esegue e la verifica rilegge
gli elenchi e apre gli indirizzi delle immagini.
"""
from __future__ import annotations

import json
import logging
import mimetypes
import threading
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

from app.env.awsutil import OperationError, Progress, check_cancel, no_progress
from app.logging_setup import LOGGER_NAME

log = logging.getLogger(LOGGER_NAME)

MAP_ICONS_DIR = "Icone mappa"
BEACH_ELEMENTS_DIR = "Icone elementi spiaggia"
SERVICE_ICONS_DIR = "Icone bar e servizi"
IMAGE_TYPES = {".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg"}

# Azioni del piano
CREATE, REPLACE, SKIP, MISSING = "crea", "sostituisci", "salta", "manca"

# Prefissi dei nomi della mappa: categoria del catalogo, stato e nome descrittivo per il pannello systemadmin.
_MAP_PREFIXES = (
    ("BackgroundBeach", "template", "free", "Sfondo spiaggia"),
    ("BackgroundBoardwalk", "template", "free", "Sfondo passerella"),
    ("Umbrella", "umbrella", "free", "Ombrellone {n}"),
    ("MixedSpot", "umbrella", "free", "Postazione mista {n}"),
    ("FreeSpot", "umbrella", "free", "Postazione libera {n}"),
    ("OccupiedSpot", "umbrella", "occupied", "Postazione occupata {n}"),
)
# MixedSpot1 e' l'ombrellone occupato: nel catalogo sta fra le icone occupate (lo stato non vincola la scelta per nome).
_OCCUPIED_MIXED = "MixedSpot1"

_SERVICE_PREFIXES = (("Services_Bar", ("bar",)), ("Services_Standard", ("normal", "hourly")))


@dataclass
class Item:
    group: str                  # mappa, elementi, servizi
    key: str                    # nome della voce (code, o tipo/code per le icone dei servizi)
    file: Path
    action: str
    target_id: str | None = None
    note: str = ""
    form: dict[str, str] = field(default_factory=dict)   # campi della creazione di una voce della mappa


@dataclass
class Plan:
    base_url: str
    items: list[Item] = field(default_factory=list)

    def count(self, action: str) -> int:
        return sum(1 for i in self.items if i.action == action)

    def summary(self) -> str:
        return (f"{len(self.items)} voci: {self.count(CREATE)} da creare, {self.count(REPLACE)} da caricare, "
                f"{self.count(SKIP)} gia' caricate, {self.count(MISSING)} senza destinazione")


class Api:
    """Chiamate al backend con il token di un systemadmin."""

    def __init__(self, base_url: str, token: str, timeout: int = 60):
        self.base_url = base_url.rstrip("/")
        self.token = token
        self.timeout = timeout

    def get(self, path: str):
        return self._send("GET", path)

    def put_file(self, path: str, file: Path):
        body, ctype = _multipart({}, file)
        return self._send("PUT", path, body, ctype)

    def post_form(self, path: str, fields: dict[str, str], file: Path):
        body, ctype = _multipart(fields, file)
        return self._send("POST", path, body, ctype)

    def _send(self, method: str, path: str, body: bytes | None = None, ctype: str | None = None):
        req = urllib.request.Request(self.base_url + path, data=body, method=method)
        req.add_header("Authorization", f"Bearer {self.token}")
        req.add_header("Accept", "application/json")
        req.add_header("User-Agent", "utility22")
        if ctype:
            req.add_header("Content-Type", ctype)
        return _json(req, self.timeout)


def login(base_url: str, email: str, password: str, ask_code: Callable[[str], str | None]) -> str:
    """Token di accesso di un systemadmin (app `admin`), con la verifica in due passaggi se l'account la chiede."""
    base = base_url.rstrip("/")
    payload = {"email": email, "password": password, "remember": False, "app": "admin"}
    resp = _post_json(base + "/api/identity/auth/login", payload)
    if resp.get("twoFactorRequired"):
        code = ask_code(f"Codice inviato per email a {email}")
        if not code:
            raise OperationError("Accesso annullato: manca il codice della verifica in due passaggi")
        resp = _post_json(base + "/api/identity/auth/login/verify-otp", {"mfaToken": resp["mfaToken"], "code": code.strip()})
    token = resp.get("accessToken")
    if not token:
        raise OperationError("Accesso non riuscito: il backend non ha restituito un token")
    return token


def source_folder(root: str | Path) -> Path:
    """Cartella con le tre sottocartelle delle immagini; errore chiaro se manca qualcosa."""
    path = Path(root)
    missing = [d for d in (MAP_ICONS_DIR, BEACH_ELEMENTS_DIR, SERVICE_ICONS_DIR) if not (path / d).is_dir()]
    if missing:
        raise OperationError(f"Nella cartella {path} mancano: {', '.join(missing)}")
    return path


def build_plan(api: Api, root: Path, only_missing: bool = False, progress: Progress = no_progress) -> Plan:
    """Cosa si caricherebbe, voce per voce, senza scrivere niente.

    only_missing: salta le voci che hanno gia' un'immagine; altrimenti ogni immagine si carica, cosi'
    anche quelle arrivate da altre strade (per esempio dal vecchio gestionale) diventano quelle dei file.
    """
    plan = Plan(api.base_url)
    progress("piano", 0, 3, "icone della mappa")
    plan.items += _map_items(api, root / MAP_ICONS_DIR, only_missing)
    progress("piano", 1, 3, "elementi spiaggia")
    plan.items += _beach_items(api, root / BEACH_ELEMENTS_DIR, only_missing)
    progress("piano", 2, 3, "icone dei servizi")
    plan.items += _service_items(api, root / SERVICE_ICONS_DIR, only_missing)
    progress("piano", 3, 3, plan.summary())
    return plan


def apply_plan(api: Api, plan: Plan, cancel: threading.Event | None = None, progress: Progress = no_progress) -> tuple[int, list[str]]:
    """Esegue il piano. Restituisce (voci caricate, errori). Le voci senza destinazione sono errori."""
    todo = [i for i in plan.items if i.action in (CREATE, REPLACE)]
    errors = [f"{i.group} {i.key}: {i.note}" for i in plan.items if i.action == MISSING]
    done = 0
    for n, item in enumerate(todo, 1):
        check_cancel(cancel)
        progress("caricamento", n - 1, len(todo), f"{item.group} {item.key}")
        try:
            if item.action == CREATE:
                api.post_form("/api/catalog/admin/map-icons", item.form, item.file)
            elif item.group == "mappa":
                api.put_file(f"/api/catalog/admin/map-icons/{item.target_id}/image", item.file)
            elif item.group == "elementi":
                api.put_file(f"/api/catalog/admin/beach-elements/{item.target_id}/image", item.file)
            else:
                api.put_file(f"/api/catalog/admin/service-icons/{item.target_id}/image", item.file)
            done += 1
            log.info("Immagine caricata: %s %s (%s)", item.group, item.key, item.file.name)
        except OperationError as exc:
            errors.append(f"{item.group} {item.key}: {exc}")
            log.error("Immagine non caricata: %s %s - %s", item.group, item.key, exc)
    progress("caricamento", len(todo), len(todo), f"{done} caricate, {len(errors)} errori")
    return done, errors


def verify(api: Api, root: Path, open_urls: bool = True, progress: Progress = no_progress) -> tuple[list[str], list[str]]:
    """Rilegge gli elenchi: ogni immagine dei file ha la sua voce con un indirizzo. Restituisce (errori, avvisi).

    open_urls: apre anche ogni indirizzo; un indirizzo che non si apre e' un avviso (in locale lo storage
    di sviluppo puo' non essere raggiungibile con l'indirizzo pubblico).
    """
    errors: list[str] = []
    urls: list[tuple[str, str]] = []
    icons = {i.get("code"): i for i in api.get("/api/catalog/admin/map-icons") if i.get("code")}
    for file in _images(root / MAP_ICONS_DIR):
        icon = icons.get(file.stem)
        if not icon or not icon.get("url"):
            errors.append(f"mappa {file.stem}: nessuna voce con immagine")
        else:
            urls.append((f"mappa {file.stem}", icon["url"]))
    elements = {e.get("code"): e for e in api.get("/api/catalog/admin/beach-elements") if e.get("code")}
    for file in _images(root / BEACH_ELEMENTS_DIR):
        element = elements.get(file.stem)
        if not element or not element.get("iconUrl"):
            errors.append(f"elementi {file.stem}: senza immagine")
        else:
            urls.append((f"elementi {file.stem}", element["iconUrl"]))
    services = {(s.get("type"), s.get("code")): s for s in api.get("/api/catalog/admin/service-icons") if s.get("code")}
    for file in _images(root / SERVICE_ICONS_DIR):
        for kind, code in _service_targets(file):
            row = services.get((kind, code))
            if not row or not row.get("iconUrl"):
                errors.append(f"servizi {kind}/{code}: senza immagine")
            else:
                urls.append((f"servizi {kind}/{code}", row["iconUrl"]))

    warnings: list[str] = []
    if open_urls:
        for n, (label, url) in enumerate(urls, 1):
            progress("verifica", n - 1, len(urls), label)
            status = _head(url)
            if status != 200:
                warnings.append(f"{label}: {url} -> {status or 'non raggiungibile'}")
        progress("verifica", len(urls), len(urls), f"{len(urls)} indirizzi, {len(warnings)} non aperti")
    return errors, warnings


# ---------------------------------------------------------------- voci del piano

def _map_items(api: Api, folder: Path, only_missing: bool) -> list[Item]:
    existing = {i.get("code"): i for i in api.get("/api/catalog/admin/map-icons") if i.get("code")}
    items = []
    for file in _images(folder):
        code = file.stem
        form = _map_form(code)
        if form is None:
            items.append(Item("mappa", code, file, MISSING, note="nome non previsto dal catalogo della mappa"))
            continue
        icon = existing.get(code)
        if icon is None:
            items.append(Item("mappa", code, file, CREATE, form=form))
        elif only_missing and icon.get("url"):
            items.append(Item("mappa", code, file, SKIP, icon["id"]))
        else:
            items.append(Item("mappa", code, file, REPLACE, icon["id"]))
    return items


def _beach_items(api: Api, folder: Path, only_missing: bool) -> list[Item]:
    elements = {e.get("code"): e for e in api.get("/api/catalog/admin/beach-elements") if e.get("code")}
    items = []
    for file in _images(folder):
        element = elements.get(file.stem)
        if element is None:
            items.append(Item("elementi", file.stem, file, MISSING, note="nessun elemento spiaggia con questo codice"))
        elif only_missing and element.get("iconUrl"):
            items.append(Item("elementi", file.stem, file, SKIP, element["id"]))
        else:
            items.append(Item("elementi", file.stem, file, REPLACE, element["id"]))
    return items


def _service_items(api: Api, folder: Path, only_missing: bool) -> list[Item]:
    rows = {(s.get("type"), s.get("code")): s for s in api.get("/api/catalog/admin/service-icons") if s.get("code")}
    items = []
    for file in _images(folder):
        targets = _service_targets(file)
        if not targets:
            items.append(Item("servizi", file.stem, file, MISSING, note="nome del file non riconosciuto"))
        for kind, code in targets:
            row = rows.get((kind, code))
            key = f"{kind}/{code}"
            if row is None:
                items.append(Item("servizi", key, file, MISSING, note="nessuna icona dei servizi con questo tipo e codice"))
            elif only_missing and row.get("iconUrl"):
                items.append(Item("servizi", key, file, SKIP, row["id"]))
            else:
                items.append(Item("servizi", key, file, REPLACE, row["id"]))
    return items


def _map_form(code: str) -> dict[str, str] | None:
    for prefix, category, state, label in _MAP_PREFIXES:
        if code == prefix or (code.startswith(prefix) and code[len(prefix):].isdigit()):
            number = code[len(prefix):]
            if code == _OCCUPIED_MIXED:
                state = "occupied"
            return {"category": category, "state": state, "name": label.format(n=number), "code": code}
    return None


def _service_targets(file: Path) -> list[tuple[str, str]]:
    for prefix, kinds in _SERVICE_PREFIXES:
        if file.stem.startswith(prefix) and len(file.stem) > len(prefix):
            code = file.stem[len(prefix):]
            return [(kind, code) for kind in kinds]
    return []


def _images(folder: Path) -> list[Path]:
    return sorted(p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in IMAGE_TYPES)


# ---------------------------------------------------------------- HTTP

def _multipart(fields: dict[str, str], file: Path) -> tuple[bytes, str]:
    boundary = uuid.uuid4().hex
    parts = []
    for name, value in fields.items():
        parts.append(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n{value}\r\n".encode())
    ctype = IMAGE_TYPES.get(file.suffix.lower()) or mimetypes.guess_type(file.name)[0] or "application/octet-stream"
    parts.append(f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{file.name}\"\r\n"
                 f"Content-Type: {ctype}\r\n\r\n".encode() + file.read_bytes() + b"\r\n")
    parts.append(f"--{boundary}--\r\n".encode())
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


def _post_json(url: str, payload: dict):
    req = urllib.request.Request(url, data=json.dumps(payload).encode(), method="POST")
    req.add_header("Content-Type", "application/json")
    req.add_header("Accept", "application/json")
    req.add_header("User-Agent", "utility22")
    return _json(req, 30)


def _json(req: urllib.request.Request, timeout: int):
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310 - indirizzo del backend configurato
            raw = resp.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as exc:
        raw = exc.read()
        try:
            problem = json.loads(raw) if raw else {}
        except ValueError:
            problem = {}
        detail = problem.get("code") or raw[:200].decode("utf-8", "replace") or exc.reason
        if problem.get("errors"):
            detail += " " + ", ".join(f"{e.get('field')}={e.get('code')}" for e in problem["errors"])
        raise OperationError(f"{req.get_method()} {req.full_url} -> {exc.code} {detail}") from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise OperationError(f"{req.get_method()} {req.full_url}: backend non raggiungibile ({exc})") from exc


def _head(url: str) -> int:
    try:
        req = urllib.request.Request(url, method="GET", headers={"User-Agent": "utility22", "Range": "bytes=0-0"})
        with urllib.request.urlopen(req, timeout=15) as resp:  # noqa: S310 - indirizzo restituito dal backend
            return 200 if resp.status in (200, 206) else resp.status
    except urllib.error.HTTPError as exc:
        return exc.code
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return 0
