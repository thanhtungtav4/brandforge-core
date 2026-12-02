"""Fetch observed Google organic results through SerpApi."""
from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from . import loaders

ENDPOINT = "https://serpapi.com/search.json"
MAX_RESPONSE_BYTES = 2_000_000


def load_api_key() -> str | None:
    key = os.environ.get("SERPAPI_API_KEY", "").strip()
    if key:
        return key
    try:
        data = json.loads((loaders.DATA_DIR / "integration_secrets.json").read_text(encoding="utf-8"))
        key = data.get("serpapi") if isinstance(data, dict) else None
        return key.strip() if isinstance(key, str) and key.strip() else None
    except (OSError, ValueError):
        return None


def search(keyword: str, country: str, language: str, location: str,
           device: str) -> list[dict]:
    key = load_api_key()
    if not key:
        raise ValueError("Set SERPAPI_API_KEY in the core environment to enable Google search")
    if not isinstance(keyword, str) or not keyword.strip() or len(keyword) > 512:
        raise ValueError("keyword must be a non-empty string of at most 512 characters")
    if not isinstance(country, str) or not re.fullmatch(r"[a-z]{2}", country):
        raise ValueError("country must be a two-letter lowercase country code, for example vn")
    if not isinstance(language, str) or not re.fullmatch(r"[a-z]{2}", language):
        raise ValueError("language must be a two-letter lowercase language code, for example vi")
    if not isinstance(location, str) or not location.strip() or len(location) > 160:
        raise ValueError("location must be a non-empty search location")
    if device not in ("desktop", "mobile", "tablet"):
        raise ValueError("device must be desktop, mobile or tablet")

    params = urllib.parse.urlencode({
        "engine": "google", "q": keyword.strip(), "gl": country,
        "hl": language, "location": location.strip(), "device": device,
        "google_domain": "google.com", "num": "10", "api_key": key,
    })
    request = urllib.request.Request(
        f"{ENDPOINT}?{params}", headers={"Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            body = response.read(MAX_RESPONSE_BYTES + 1)
    except urllib.error.HTTPError as exc:
        raise ValueError(f"Google search provider returned HTTP {exc.code}") from None
    except (urllib.error.URLError, TimeoutError, OSError):
        raise ValueError("Google search provider could not be reached; try again") from None
    if len(body) > MAX_RESPONSE_BYTES:
        raise ValueError("Google search provider response was too large")
    try:
        payload = json.loads(body)
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise ValueError("Google search provider returned invalid JSON") from None
    if not isinstance(payload, dict) or payload.get("error"):
        raise ValueError("Google search provider returned an error; check the key and account quota")
    metadata = payload.get("search_metadata")
    if not isinstance(metadata, dict) or metadata.get("status") != "Success":
        raise ValueError("Google search provider did not return a completed search")
    organic = payload.get("organic_results")
    if not isinstance(organic, list):
        raise ValueError("Google search provider returned no organic results")
    results = []
    for entry in organic:
        if not isinstance(entry, dict):
            continue
        rank, url = entry.get("position"), entry.get("link")
        if isinstance(rank, bool) or not isinstance(rank, int) or not 1 <= rank <= 5:
            continue
        if not isinstance(url, str):
            continue
        try:
            parsed = urllib.parse.urlsplit(url)
            if parsed.scheme not in ("http", "https") or not parsed.hostname:
                continue
        except ValueError:
            continue
        title = entry.get("title")
        results.append({"url": url, "observed_rank": rank,
                        "title": title if isinstance(title, str) else ""})
    results.sort(key=lambda item: item["observed_rank"])
    if not results:
        raise ValueError("Google search returned no usable organic results in positions 1–5")
    return results
