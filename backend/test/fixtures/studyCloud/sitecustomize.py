"""Test-only interception of the fixed hosted URL; never imported in deployment."""
import os
import urllib.request
from urllib.parse import urlsplit

_original_open = urllib.request.OpenerDirector.open

def _open(self, request, data=None, timeout=60):
    if os.environ.get('NODE_ENV') != 'test':
        raise RuntimeError('Synthetic Study transport requires test mode')
    if not isinstance(request, urllib.request.Request) or request.full_url != 'https://openrouter.ai/api/v1/chat/completions':
        raise RuntimeError('Unexpected network request in Study fixture')
    if request.get_header('Authorization') != 'Bearer synthetic-study-cloud-key':
        raise RuntimeError('Only synthetic credentials are permitted')
    target = os.environ['EDUFUSION_TEST_OPENROUTER_URL']
    url = urlsplit(target)
    if url.scheme != 'http' or url.hostname != '127.0.0.1' or url.username or url.password or url.query or url.fragment:
        raise RuntimeError('A loopback test server is required')
    forwarded = urllib.request.Request(target, data=request.data, headers=dict(request.header_items()))
    return _original_open(self, forwarded, data, timeout)

urllib.request.OpenerDirector.open = _open
