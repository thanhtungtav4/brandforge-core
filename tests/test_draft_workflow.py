import json

import mcp_server as srv

from test_seo_five_source_round3 import (
    BRIEF, CONTEXT, OK_ITEMS, SECTIONS, _to_writing, stores,
)


def test_new_draft_pins_effective_brand_persona(stores):
    brand = json.loads(json.dumps(srv.get_brand(), default=str))
    brand["brand"] = {**brand["brand"], "id": "writer-test", "name": "Writer Test"}
    assert 'error' not in srv.create_brand_draft(brand)
    assert 'error' not in srv.save_facts('writer-test', srv.get_facts())
    for name in ('An Test', 'Mai Test'):
        card = srv.get_persona()
        card['data'] = {**card['data'], 'name': name}
        assert 'error' not in srv.save_persona(card)
    brief = {**BRIEF, 'brand_id': 'writer-test'}

    srv.start_draft({**brief, 'persona_id': 'An Test'})
    assert srv.get_persona('writer-test')['data']['name'] == 'An Test'
    assert srv.validate_brief(brief)['persona_id'] == 'An Test'
    inherited = srv.start_draft(brief)
    assert inherited['brief']['persona_id'] == 'An Test'

    changed = srv.update_brand_draft('writer-test', {'brand': {'default_persona_id': 'Mai Test'}})
    assert 'error' not in changed, changed
    assert srv.start_draft(brief)['brief']['persona_id'] == 'Mai Test'
    assert srv.assemble_context(inherited['brief'])['persona_id'] == 'An Test'
    assert srv.assemble_context({**brief, 'persona_id': 'An Test'})['persona_id'] == 'An Test'


def test_writing_body_after_outline_approval_does_not_require_reapproval(stores):
    draft_id = _to_writing(stores)
    section = SECTIONS[0]
    srv.save_section(draft_id, section['id'], section['heading'],
                     section['text'] + ' Mình ghi ngày rang trên từng gói.')
    assert srv.final_gate(draft_id)['passed']
    assert srv.record_seo_review(draft_id, OK_ITEMS, 'approved')['review_status']['current']
    assert srv.get_seo_export_readiness(draft_id)['ready']


def test_generic_outline_cannot_overwrite_seo_outline(stores):
    draft_id = _to_writing(stores)
    original = srv.get_draft(draft_id)['outline']
    result = srv.make_outline(BRIEF, [{'heading': 'Dàn ý khác'}], draft_id)
    assert not result['ok']
    assert srv.get_draft(draft_id)['outline'] == original
    proposal = srv.propose_seo_outline(draft_id, [{'heading': 'Dàn ý khác'}])
    assert srv.get_draft(draft_id)['outline'] == original
    assert srv.get_draft_workflow(draft_id)['step'] == 'approve_outline'
    srv.approve_seo_outline(draft_id, proposal['version'])
    assert srv.get_draft(draft_id)['outline'][0]['heading'] == 'Dàn ý khác'
    readiness = srv.get_seo_export_readiness(draft_id)
    assert 'outline_structure_changed' in [item['code'] for item in readiness['reasons']]


def test_review_requires_existing_mandatory_items_and_expert(stores):
    draft_id = _to_writing(stores)
    srv.record_seo_review(draft_id, OK_ITEMS, 'approved',
                          expert_review={'required': True, 'status': 'pending'})
    review = srv.record_seo_review(draft_id, [OK_ITEMS[0]], 'approved')
    assert 'error' in review
    review = srv.record_seo_review(draft_id, OK_ITEMS, 'approved')
    assert review['review_status']['expert_blocking']


def test_geo_reports_and_judgements_apply_to_matching_content(stores):
    draft_id = _to_writing(stores)
    srv.check_geo(draft_id)
    grades = {'citability': 0, 'answer_clarity': 0, 'self_contained': 0}
    srv.record_geo_judgement(draft_id, grades)
    srv.save_section(draft_id, 's3', 'Hỏi đáp', 'Cà phê Mộc Brew rang vào thứ Ba.')
    assert srv.check_draft_all(draft_id)['geo']['report_current'] is False
    assert 'error' in srv.record_geo_judgement(draft_id, grades)
    srv.check_geo(draft_id)
    geo = srv.check_draft_all(draft_id)['geo']
    assert geo['report_current'] is True
    assert geo['judgement_score'] is None
    assert geo['hard_flags'] == []


def test_workflow_guides_a_new_article_and_rejects_stale_review(stores):
    fresh = srv.start_draft(BRIEF)['draft_id']
    assert srv.get_draft_workflow(fresh)['step'] == 'create_seo_profile'
    srv.create_seo_profile(fresh, BRIEF['keyword'], CONTEXT)
    assert srv.get_draft_workflow(fresh)['step'] == 'collect_sources'

    draft_id = _to_writing(stores)
    assert srv.get_draft_workflow(draft_id)['step'] == 'run_quality_gate'
    assert srv.final_gate(draft_id)['passed']
    action = srv.get_draft_workflow(draft_id)
    assert (action['step'], action['actor']) == ('review_article', 'human')
    sha = srv.get_seo_profile(draft_id)['content_sha']
    section = SECTIONS[0]
    srv.save_section(draft_id, section['id'], section['heading'],
                     section['text'] + ' Mình ghi ngày rang trên từng gói.')
    refused = srv.record_seo_review(draft_id, OK_ITEMS, 'approved',
                                    expected_content_sha=sha)
    assert refused['reason'] == 'review_stale_content'
    assert not srv.get_seo_profile(draft_id)['reviews']
