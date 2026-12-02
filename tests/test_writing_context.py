import mcp_server as srv

from test_seo_five_source_round3 import BRIEF, CONTEXT, _to_writing, stores


def test_section_context_uses_the_approved_draft_and_previous_section(stores):
    draft_id = _to_writing(stores)
    result = srv.assemble_context(draft_id=draft_id, section_id="s2")
    assert result["writing_scope"] == {
        "draft_id": draft_id, "section_id": "s2", "outline_version": 1,
    }
    text = result["context_text"]
    assert "Hương vị" in text and "mua hàng" in text
    assert "Một gói 250g có giá 185.000đ." in text
    assert "Bài 1 mở bằng giá" in text
    assert "Chỉ viết mục" in text
    assert text.count("[NEEDS SOURCE]") == 1


def test_draft_context_rejects_an_unapproved_seo_outline(stores):
    draft_id = srv.start_draft(BRIEF)["draft_id"]
    srv.create_seo_profile(draft_id, BRIEF["keyword"], CONTEXT)
    result = srv.assemble_context(draft_id=draft_id)
    assert result["reason"] == "seo_outline_not_approved"
    assert "context_text" not in result


def test_draft_context_rejects_a_section_outside_the_plan(stores):
    draft_id = _to_writing(stores)
    result = srv.assemble_context(draft_id=draft_id, section_id="s9")
    assert result["reason"] == "section_not_found"


def test_workflow_points_the_writer_to_the_next_unfinished_section(stores):
    draft_id = _to_writing(stores)
    srv.save_section(draft_id, "s2", "Hương vị", "")
    action = srv.get_draft_workflow(draft_id)
    assert action["suggested_tool"] == "assemble_context"
    assert action["suggested_arguments"] == {"draft_id": draft_id, "section_id": "s2"}
    result = srv.assemble_context(**action["suggested_arguments"])
    assert result["writing_scope"]["section_id"] == "s2"


def test_writing_context_omits_analysis_claim_from_unread_source(stores):
    draft_id = _to_writing(stores)
    srv.reopen_seo_analysis(draft_id, "Đối chiếu nguồn lỗi")
    sources = srv.get_seo_profile(draft_id)["sources"]
    failed = sources[0]["source_id"]
    good = sources[1]["source_id"]
    srv.record_source_read(draft_id, failed, "failed", reason="Trang không tải")
    srv.record_shortfall_exception(draft_id, "Còn bốn nguồn đọc đủ")
    srv.save_seo_analysis(draft_id, [
        {"kind": "sourced", "source_ids": [failed], "text": "Nhận định từ trang không đọc được."},
        {"kind": "sourced", "source_ids": [good], "text": "Người đọc cần biết quy cách gói."},
    ])
    srv.save_seo_direction(draft_id, "Cách chọn mua")
    srv.record_direction_decision(draft_id, "approved")
    outline = srv.propose_seo_outline(draft_id, [{"heading": "Quy cách gói"}])
    srv.approve_seo_outline(draft_id, outline["version"])

    text = srv.assemble_context(draft_id=draft_id)["context_text"]
    assert "Người đọc cần biết quy cách gói." in text
    assert "Nhận định từ trang không đọc được." not in text


def test_draft_context_prioritizes_local_facts_and_honors_brief_style(stores, monkeypatch):
    monkeypatch.delenv("CONTENT_CORE_STYLE_PROFILES_DIR")
    brief = {**BRIEF, "style_profile_id": "default"}
    draft_id = srv.start_draft(brief)["draft_id"]
    srv.make_outline(brief, [{"heading": "Quy cách gói", "intent": "khối lượng"}], draft_id)
    facts = srv.get_facts()
    facts["entries"] = [
        {"id": f"generic-{i}", "keys": ["văn phòng"], "content": f"Dữ kiện chung số {i}."}
        for i in range(16)
    ] + [{"id": "pack-specific", "keys": ["quy cách gói"], "content": "Chi tiết quy cách riêng."}]
    saved = srv.save_facts(BRIEF["brand_id"], facts)
    assert "error" not in saved, saved

    result = srv.assemble_context(draft_id=draft_id, section_id="s1")
    assert result["style_profile_source"] == "brief"
    assert "Chi tiết quy cách riêng." in result["context_text"]
    assert "price_vnd_per_250g" in result["context_text"]
    assert result["truncated_parts"] == []
