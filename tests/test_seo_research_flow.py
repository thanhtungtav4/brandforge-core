import mcp_server as srv

from test_seo_five_source_round3 import BRIEF, CONTEXT, _to_writing, stores


RESULTS = [
    {"url": f"https://example-{rank}.test/article", "observed_rank": rank,
     "title": f"Bài tham khảo {rank}"}
    for rank in range(1, 6)
]


def test_one_call_records_the_five_observed_results_without_counting_them_read(stores):
    draft_id = srv.start_draft(BRIEF)["draft_id"]
    profile = srv.create_seo_profile(draft_id, BRIEF["keyword"], CONTEXT,
                                     observed_results=RESULTS)
    assert [source["observed_rank"] for source in profile["sources"]] == [1, 2, 3, 4, 5]
    assert all(source["read_status"] == "pending" for source in profile["sources"])
    assert profile["sufficiency"]["read_count"] == 0
    action = srv.get_draft_workflow(draft_id)
    assert action["suggested_tool"] == "record_source_read"
    assert action["source_to_read"]["url"] == RESULTS[0]["url"]

    for index, source in enumerate(profile["sources"]):
        outcome = "failed" if index == 0 else "read"
        srv.record_source_read(draft_id, source["source_id"], outcome,
                               reason="Trang không tải" if index == 0 else "")
    action = srv.get_draft_workflow(draft_id)
    assert action["suggested_tool"] == "add_replacement_source"
    assert action["source_to_replace"]["observed_rank"] == 1
    replaced = srv.add_replacement_source(
        draft_id, action["source_to_replace"]["source_id"], "https://example-6.test/article",
        6, "Trang số 1 không tải")
    srv.record_source_read(draft_id, replaced["source_id"], "read")
    assert srv.get_draft_workflow(draft_id)["suggested_tool"] == "save_seo_analysis"


def test_invalid_observed_batch_does_not_leave_a_partial_profile(stores):
    draft_id = srv.start_draft(BRIEF)["draft_id"]
    duplicate_rank = {**RESULTS[1], "observed_rank": 1}
    refused = srv.create_seo_profile(draft_id, BRIEF["keyword"], CONTEXT,
                                     observed_results=[RESULTS[0], duplicate_rank])
    assert "error" in refused
    assert "seo profile not found" in srv.get_seo_profile(draft_id)["error"]


def test_section_keeps_research_claim_links_from_proposal_to_writing(stores):
    draft_id = _to_writing(stores)
    claim = srv.get_seo_profile(draft_id)["analysis"]["claims"][0]
    refused = srv.propose_seo_outline(draft_id, [
        {"heading": "Quy cách", "research_claim_ids": ["unknown"]},
    ])
    assert "error" in refused

    outline = srv.propose_seo_outline(draft_id, [{
        "heading": "Quy cách",
        "reader_question": "Một gói có đủ dùng cho cả tuần không?",
        "research_claim_ids": [claim["id"]],
    }])
    assert "error" not in outline, outline
    srv.approve_seo_outline(draft_id, outline["version"])
    result = srv.assemble_context(draft_id=draft_id, section_id="s1")
    assert "Một gói có đủ dùng cho cả tuần không?" in result["context_text"]
    assert claim["id"] in result["context_text"]
    assert "Bài 1 mở bằng giá" in result["context_text"]
