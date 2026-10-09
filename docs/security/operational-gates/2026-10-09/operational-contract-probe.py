"""Offline cross-repository guard probes using real EduFusion-generated headers.
Only synthetic fixtures, mocked provider/DB edges and local TestClient requests.
No production settings or external providers are contacted.
"""
from pathlib import Path
import sys, json, os, subprocess, importlib.util, tempfile
from unittest.mock import patch

name,repo_arg,root_arg=sys.argv[1:4]; repo=Path(repo_arg).resolve(); root=Path(root_arg).resolve()
os.chdir(repo)  # Providers resolve local assets relative to their repository root.
keys={k:'local-operational-'+k.lower()+'-verification-only-000' for k in ['EDUPREDICT_SERVICE_KEY','QUESTION_GENERATOR_SERVICE_KEY','CHATBOT_SERVICE_KEY','LECTURESCRIBE_GATEWAY_KEY']}
code="""const fs=require('fs'); const env=JSON.parse(fs.readFileSync(0,'utf8'));
const {providerHeaders}=require('./backend/src/lib/providerAuth');
const {gatewayHeaders}=require('./backend/src/lib/lectureScribe');
const user={role:'student',id_student:123};
console.log(JSON.stringify({edupredict:providerHeaders('edupredict',user,env),quiz:providerHeaders('quiz',user,env),chat:providerHeaders('chatbot',user,env),lecture:gatewayHeaders(user,env)}));"""
headers=json.loads(subprocess.check_output(['node','-e',code],cwd=root,input=json.dumps(keys),text=True))
os.environ.update(keys)
sys.path.insert(0,str(repo))
result={'component':name,'headers_from_actual_edufusion_helper':True,'header_names':list(headers[name]),'network':'local TestClient only','results':{}}

if name=='quiz':
    os.environ['QUIZ_ALLOWED_HOSTS']='question-generator'
    sys.path.insert(0,str(repo/'api'))
    import api_main as api
    from fastapi.testclient import TestClient
    client=TestClient(api.app,base_url='http://localhost')
    data={'num_mcq':5,'num_tf':2,'num_essay':2}; file={'file':('fixture.txt',b'synthetic course facts')}
    with tempfile.TemporaryDirectory() as tmp, patch.object(api,'UPLOAD_DIR',tmp),patch.object(api,'extract_text',return_value='synthetic facts'),patch.object(api,'generate_all_questions',return_value='fixture generated questions') as work:
        good=client.post('/generate',headers=headers[name],files=file,data=data)
        assert good.status_code==200 and good.json()['questions']=='fixture generated questions'
        result['results']['matching_headers']=good.status_code
        for label,h in [('missing',{}),('wrong',{'X-Service-Key':'wrong'}),('forged_actor',{'X-EduFusion-Role':'admin'})]:
            assert client.post('/generate',headers=h,files=file,data=data).status_code==401
            result['results'][label]=401
        assert work.call_count==1
        internal=client.post('/generate',headers={**headers[name],'Host':'question-generator:8000'},files=file,data=data)
        public=client.get('/health',headers={'Host':'quiz.example.test'})
        result['results']['internal_dns_host']=internal.status_code; result['results']['public_proxy_host']=public.status_code
        assert internal.status_code==200 and public.status_code==400
        assert not list(Path(tmp).iterdir())
        del os.environ['QUESTION_GENERATOR_SERVICE_KEY']; assert client.post('/generate',files=file,data=data).status_code==503
        result['results']['unconfigured']=503
elif name=='edupredict':
    sys.path.insert(0,str(repo/'deliverable/api')); sys.path.insert(0,str(repo/'deliverable/tests'))
    import main
    from fastapi.testclient import TestClient
    from test_api import FakePredictor
    client=TestClient(main.app); writes=[]; reads=[]
    with patch.object(main,'predictor',FakePredictor()),patch.object(main,'build_student_prediction_request',side_effect=lambda **kw:(reads.append(kw) or (1,kw))),patch.object(main,'save_prediction',side_effect=lambda *args:writes.append(args)):
        path='/students/123/prediction?code_module=BBB&code_presentation=2014J'
        get=client.get(path,headers=headers[name]); post=client.post(path,headers=headers[name])
        assert get.status_code==post.status_code==200 and get.json()==post.json() and len(writes)==1 and len(reads)==2
        result['results'].update(matching_get=200,matching_post=200,get_writes=0,post_writes=1,response_equality=True)
        for label,h in [('missing',{}),('wrong',{'X-Service-Key':'wrong'}),('forged_actor',{'X-EduFusion-Role':'admin','X-EduFusion-Student-Id':'123'})]:
            assert client.get(path,headers=h).status_code==401;result['results'][label]=401
        assert client.get('/students/456/prediction',headers=headers[name]).status_code==403
        result['results']['foreign_student']=403
        del os.environ['EDUPREDICT_SERVICE_KEY'];assert client.get(path,headers=headers[name]).status_code==503
        result['results']['unconfigured']=503
elif name=='chat':
    os.environ.update(API_ENV='testing',SESSION_BACKEND='memory',INDEX_BACKEND='disk',CACHE_ENABLED='false',JWT_SECRET='local-operational-test-secret-only-000000')
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from app.api.routers import chat
    from app.api.deps import get_bot,guest_chat_rate_limit
    from app.rbac import Role
    calls=[]
    class Bot:
        def get_uploaded_files_list(self):return [{'collection':'public'},{'collection':'private'}]
        def chat_as_principal(self,question,principal,**kw):
            calls.append((principal,kw));return {'answer':'public fixture answer','source':'knowledge_base'}
    def allowed(principal,available):
        assert principal.role==Role.GUEST;return {'public'}
    app=FastAPI();app.include_router(chat.router,prefix='/api');app.dependency_overrides[get_bot]=lambda:Bot();app.dependency_overrides[guest_chat_rate_limit]=lambda:None
    client=TestClient(app)
    body={'question':'synthetic campus question','conversation_id':'synthetic-owner-hash','history':[{'user':'public q','assistant':'public a'}]}
    with patch.object(chat.file_catalog,'allowed_collections',side_effect=allowed):
        good=client.post('/api/chat/gateway',headers=headers[name],json=body);assert good.status_code==200
        assert calls[0][0].role==Role.GUEST and calls[0][1]['allowed_collections']=={'public'}
        forwarded=calls[0][1]['client_history']
        assert [{k:t[k] for k in ['user','assistant']} for t in forwarded]==body['history']
        result['results'].update(matching_headers=200,public_only=True,history_contract=True)
        for label,h in [('missing',{}),('wrong',{'X-Service-Key':'wrong'}),('forged_actor',{'X-EduFusion-Role':'admin'})]:
            assert client.post('/api/chat/gateway',headers=h,json=body).status_code==401;result['results'][label]=401
        assert len(calls)==1
        del os.environ['CHATBOT_SERVICE_KEY'];assert client.post('/api/chat/gateway',headers=headers[name],json=body).status_code==503;result['results']['unconfigured']=503
elif name=='lecture':
    sys.path.insert(0,str(repo/'tests'))
    from test_api_contract import ApiTestCase,lecture
    import api
    case=ApiTestCase();case.setUp()
    try:
        os.environ['GATEWAY_KEYS']=keys['LECTURESCRIBE_GATEWAY_KEY']
        good=case.client.post('/jobs',json=lecture(),headers=headers[name]);assert good.status_code==202
        job_id=good.json()['job_id'];assert case.client.get('/jobs/'+job_id,headers=headers[name]).status_code==200
        result['results'].update(matching_create=202,matching_detail=200)
        from fastapi.testclient import TestClient
        client=TestClient(api.app)
        for label,h in [('missing',{}),('wrong',{'X-Gateway-Key':'wrong'}),('forged_actor',{'X-Gateway-User':'forged-browser'})]:
            assert client.get('/jobs/'+job_id,headers=h).status_code==401;result['results'][label]=401
        old=keys['LECTURESCRIBE_GATEWAY_KEY'];new=old+'-new'
        os.environ['GATEWAY_KEYS']=old+','+new
        assert client.get('/jobs',headers={'X-Gateway-Key':old}).status_code==client.get('/jobs',headers={'X-Gateway-Key':new}).status_code==200
        result['results']['provider_rotation_overlap']=True
        os.environ['GATEWAY_KEYS']='';assert client.get('/jobs',headers=headers[name]).status_code==503;result['results']['unconfigured']=503
    finally:case.doCleanups()
else:raise ValueError(name)

print(json.dumps(result,indent=2))
