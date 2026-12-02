import json
import os
import subprocess
import sys

import mcp_server as server
from content_core import google_search, loaders, wordpress


def test_serpapi_credential_lifecycle(tmp_path, monkeypatch):
    monkeypatch.setattr(loaders, 'DATA_DIR', tmp_path)
    monkeypatch.delenv('SERPAPI_API_KEY', raising=False)
    saved = server.save_integration_credential('serpapi', 'private-key')
    assert saved['configured'] is True
    assert 'private-key' not in json.dumps(saved)
    assert google_search.load_api_key() == 'private-key'
    path = tmp_path / 'integration_secrets.json'
    assert path.stat().st_mode & 0o777 == 0o600
    assert server.integration_credential_status('serpapi')['configured'] is True
    assert server.delete_integration_credential('serpapi')['configured'] is False


def test_wordpress_credential_is_separate_per_brand(tmp_path, monkeypatch):
    monkeypatch.setenv('CONTENT_CORE_WP_SECRETS_FILE', str(tmp_path / 'wordpress_secrets.json'))
    monkeypatch.delenv('BRANDFORGE_WP_PASSWORD_BRAND_A', raising=False)
    server.save_integration_credential('wordpress', 'secret a', 'brand-a')
    server.save_integration_credential('wordpress', 'secret b', 'brand-b')
    assert wordpress.load_app_password('brand-a') == 'secret a'
    assert wordpress.load_app_password('brand-b') == 'secret b'
    server.delete_integration_credential('wordpress', 'brand-a')
    assert wordpress.load_app_password('brand-a') is None
    assert wordpress.load_app_password('brand-b') == 'secret b'


def test_environment_override_and_invalid_credentials(tmp_path, monkeypatch):
    monkeypatch.setattr(loaders, 'DATA_DIR', tmp_path)
    monkeypatch.setenv('SERPAPI_API_KEY', 'external')
    assert server.integration_credential_status('serpapi')['source'] == 'environment'
    assert 'error' in server.save_integration_credential('serpapi', 'new-key')
    assert 'error' in server.delete_integration_credential('serpapi')
    assert 'error' in server.save_integration_credential('wordpress', 'secret', '../invalid')
    assert 'error' in server.save_integration_credential('serpapi', '')


def test_local_helper_never_returns_the_secret_and_checks_core_identity(tmp_path, monkeypatch):
    path = tmp_path / 'wordpress_secrets.json'
    monkeypatch.setenv('CONTENT_CORE_WP_SECRETS_FILE', str(path))
    env = dict(os.environ)
    identity = server.integration_credential_status('wordpress', 'brand-a')['storage_identity']
    request = {'kind': 'wordpress', 'brand_id': 'brand-a', 'action': 'save',
               'value': 'private-helper-secret', 'storage_identity': identity}
    run = subprocess.run([sys.executable, str(server.PROJECT_DIR / 'integration_admin.py')],
                         input=json.dumps(request), text=True, capture_output=True, env=env, check=True)
    assert json.loads(run.stdout)['configured']
    assert 'private-helper-secret' not in run.stdout + run.stderr
    assert json.loads(path.read_text())['brand-a'] == 'private-helper-secret'
    request['storage_identity'] = 'wrong-path'
    request['value'] = 'replacement'
    run = subprocess.run([sys.executable, str(server.PROJECT_DIR / 'integration_admin.py')],
                         input=json.dumps(request), text=True, capture_output=True, env=env, check=True)
    assert 'error' in json.loads(run.stdout)
    assert json.loads(path.read_text())['brand-a'] == 'private-helper-secret'
