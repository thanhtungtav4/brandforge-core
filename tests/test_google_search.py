import json
import urllib.error

import mcp_server as srv
from content_core import google_search
from test_seo_five_source_round3 import BRIEF, CONTEXT, stores


class Response:
    def __init__(self, data):
        self.data = data

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def read(self, limit):
        return json.dumps(self.data).encode()[:limit]


def test_search_records_organic_results_and_actual_context(stores, monkeypatch):
    monkeypatch.setenv("SERPAPI_API_KEY", "test-key")
    seen = []

    def fetch(request, timeout):
        seen.append((request.full_url, timeout))
        return Response({
            "search_metadata": {"status": "Success"},
            "ads": [{"position": 1, "link": "https://ads.example"}],
            "organic_results": [
                {"position": n, "title": f"Result {n}",
                 "link": f"https://example-{n}.test/a"} for n in range(1, 7)
            ],
        })

    monkeypatch.setattr(google_search.urllib.request, "urlopen", fetch)
    draft = srv.start_draft(BRIEF)["draft_id"]
    result = srv.search_google_for_draft(draft, location="Ho Chi Minh City,Vietnam")
    assert result["result_count"] == 5
    assert all(item["entry_source"] == "serpapi" and item["read_status"] == "pending"
               for item in result["sources"])
    assert result["sufficiency"]["read_count"] == 0
    assert result["search_context"]["location"] == "Ho Chi Minh City,Vietnam"
    assert "gl=vn" in seen[0][0] and "hl=vi" in seen[0][0]
    assert "test-key" not in json.dumps(result)
    assert "error" in srv.search_google_for_draft(draft)
    assert len(seen) == 1


def test_search_fails_without_key_and_keeps_profile_unmodified(stores, monkeypatch):
    monkeypatch.delenv("SERPAPI_API_KEY", raising=False)
    draft = srv.start_draft(BRIEF)["draft_id"]
    srv.create_seo_profile(draft, BRIEF["keyword"], CONTEXT)
    before = srv.get_seo_profile(draft)
    assert "SERPAPI_API_KEY" in srv.search_google_for_draft(draft)["error"]
    assert srv.get_seo_profile(draft) == before


def test_search_failure_does_not_leak_key(stores, monkeypatch):
    monkeypatch.setenv("SERPAPI_API_KEY", "secret-key")
    def fail(request, timeout):
        raise urllib.error.URLError(request.full_url)
    monkeypatch.setattr(google_search.urllib.request, "urlopen", fail)
    draft = srv.start_draft(BRIEF)["draft_id"]
    result = srv.search_google_for_draft(draft)
    assert "error" in result
    assert "secret-key" not in str(result)
    assert "seo profile not found" in srv.get_seo_profile(draft)["error"]


def test_search_does_not_overwrite_concurrent_observation(stores, monkeypatch):
    draft = srv.start_draft(BRIEF)["draft_id"]
    srv.create_seo_profile(draft, BRIEF["keyword"], CONTEXT)
    def search(*args):
        srv.add_seo_source(draft, "https://manual.test/a", 1)
        return [{"url": "https://other.test/a", "observed_rank": 1, "title": ""}]
    monkeypatch.setattr(google_search, "search", search)
    assert "changed during search" in srv.search_google_for_draft(draft)["error"]
    assert srv.get_seo_profile(draft)["sources"][0]["url"] == "https://manual.test/a"


def test_partial_result_and_provider_errors(stores, monkeypatch):
    monkeypatch.setenv("SERPAPI_API_KEY", "test-key")
    monkeypatch.setattr(google_search.urllib.request, "urlopen", lambda *args, **kwargs: Response({
        "search_metadata": {"status": "Success"},
        "organic_results": [{"position": 1, "link": "https://example.test/a"}],
    }))
    draft = srv.start_draft(BRIEF)["draft_id"]
    result = srv.search_google_for_draft(draft)
    assert result["result_count"] == 1 and result["sufficiency"]["shortfall"]
    monkeypatch.setattr(google_search.urllib.request, "urlopen", lambda *args, **kwargs: Response({
        "error": "api_key=test-key",
    }))
    another = srv.start_draft(BRIEF)["draft_id"]
    assert "test-key" not in str(srv.search_google_for_draft(another))
