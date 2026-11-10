"""Real canonical FastAPI/Providers; only OpenRouter IO and Mongo are test fakes."""
import os, sys, socket, ipaddress, json
from pathlib import Path
sys.path.insert(0, os.environ['CHATBOT_SOURCE'])
real_connect = socket.socket.connect
def local_connect(sock, address):
    if isinstance(address, tuple):
        try: allowed = ipaddress.ip_address(address[0]).is_loopback
        except ValueError: allowed = address[0] == 'localhost'
        if not allowed:
            Path(os.environ['PY_EGRESS_LOG']).write_text('BLOCKED ' + str(address))
            raise RuntimeError('Real provider connection forbidden')
    return real_connect(sock, address)
socket.socket.connect = local_connect
import mongomock, httpx, uvicorn
from unittest.mock import Mock
from app.settings import Settings
from app.storage import MongoStore
from app.api import create_app
from app import providers, beta_finance
from app.reliability import context
settings = Settings(issuer=os.environ['CHATBOT_JWT_ISSUER'], audience='rehearsal-chatbot',
    public_key=Path(os.environ['CHATBOT_PUBLIC_KEY_FILE']).read_text(),
    chat_url='https://openrouter.ai/api/v1/chat/completions',chat_key='synthetic-unused-legacy',
    chat_model='openai/gpt-oss-120b',allowed_hosts=('openrouter.ai',))
store = MongoStore.__new__(MongoStore)
store.client = mongomock.MongoClient(); store.db = store.client[settings.mongo_db]
vectors = Mock()
def mock_post(url, key, payload):
    assert url == beta_finance.ENDPOINT and key == os.environ['BETA_CHAT_API_KEY']
    with httpx.Client(trust_env=False,timeout=10) as client:
        response=client.post('http://127.0.0.1:4184/completions',json=payload,
            headers={'X-Request-ID':context.get().request_id})
        response.raise_for_status(); return response.json()
def mock_catalog():
    with httpx.Client(trust_env=False,timeout=5) as client:
        return client.get('http://127.0.0.1:4184/catalog').json()
providers.post_json=mock_post
beta_finance.get_catalog=mock_catalog
app=create_app(settings,store,vectors,providers.Providers(settings))
uvicorn.run(app,host='127.0.0.1',port=4180,log_level='warning')
