"""Build the data a writer needs for one article or one of its sections."""
from __future__ import annotations

from . import seo_profile


def draft_scope(draft: dict, profile: dict | None, section_id: str | None) -> dict:
    outline = draft.get("outline") or draft.get("sections") or []
    version = None
    direction = None
    if profile is not None:
        approved = seo_profile.current_approved_outline(profile)
        if approved is None:
            return {"error": "approve an SEO outline before writing this draft",
                    "reason": "seo_outline_not_approved"}
        if seo_profile.pending_outline(profile) is not None:
            return {"error": "an SEO outline proposal awaits approval",
                    "reason": "outline_pending"}
        outline = approved["sections"]
        version = approved["version"]
        current_direction = profile.get("direction") or {}
        if current_direction.get("status") == "approved":
            direction = current_direction

    section = None
    previous = None
    if section_id is not None:
        index = next((i for i, item in enumerate(outline)
                      if item.get("id") == section_id), None)
        if index is None:
            return {"error": f"section {section_id!r} is not in the writing outline",
                    "reason": "section_not_found"}
        current = outline[index]
        section = {
            "id": section_id,
            "heading": _excerpt(current.get("heading"), 240),
            "intent": _excerpt(current.get("intent"), 300),
            "target_words": current.get("target_words"),
        }
        if current.get("reader_question"):
            section["reader_question"] = _excerpt(current["reader_question"], 300)
        if current.get("research_claim_ids"):
            section["research_claim_ids"] = current["research_claim_ids"]
        saved = {item["id"]: item for item in draft.get("sections", [])}
        for earlier in reversed(outline[:index]):
            text = str(saved.get(earlier.get("id"), {}).get("text") or "").strip()
            if text:
                ending = ("…" if len(text) > 480 else "") + text[-480:]
                previous = {"heading": _excerpt(earlier.get("heading"), 140), "ending": ending}
                break

    brief = draft["brief"]
    scope = {"draft_id": draft["draft_id"], "section_id": section_id,
             "outline_version": version}
    data = {
        "topic": _excerpt(brief.get("topic"), 240),
        "title": _excerpt(brief.get("title"), 240),
        "keyword": _excerpt(profile["keyword"] if profile is not None else brief.get("keyword"), 200),
        "approved_search_intent": _excerpt(direction["primary_intent"], 300) if direction else None,
        "section": section,
        "previous_section": previous,
    }
    if direction is not None:
        linked_claims = set((section or {}).get("research_claim_ids") or [])
        data["market_notes"] = _market_notes(profile, direction, linked_claims)
    data["outline"] = [{"id": item.get("id"), "heading": _excerpt(item.get("heading"), 140)}
                       for item in outline[:12]]
    data["total_sections"] = len(outline)
    return {"scope": scope, "data": data}


def _excerpt(value: object, limit: int) -> str:
    text = str(value or "")
    return text if len(text) <= limit else text[:limit - 1] + "…"


def _market_notes(profile: dict, direction: dict, linked_claims: set[str]) -> list[dict]:
    analysis = profile.get("analysis") or {}
    if analysis.get("version") != direction.get("analysis_version"):
        return []
    rationale = set(direction.get("rationale_claim_ids") or [])
    selected = rationale | linked_claims
    readable = {source["source_id"]: source["read_status"] for source in profile["sources"]
                if source.get("read_status") in ("read", "partial")}
    notes = []
    claims = sorted(analysis.get("claims", []),
                    key=lambda claim: (claim.get("id") not in linked_claims,
                                       claim.get("id") not in rationale))
    for claim in claims:
        sources = claim.get("source_ids") or []
        if claim.get("flags") or any(source not in readable for source in sources):
            continue
        # Keep conjecture labelled and limited to the approved
        # direction or the approved section's research links.
        if claim["kind"] == "inference" and claim.get("id") not in selected:
            continue
        notes.append({
            "id": claim["id"],
            "kind": claim["kind"],
            "sources": [{"id": source, "read_status": readable[source]} for source in sources],
            "text": _excerpt(claim.get("text"), 300),
        })
        if len(notes) == 4:
            break
    return notes
