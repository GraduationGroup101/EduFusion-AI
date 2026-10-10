from pathlib import Path
import importlib.util, importlib.metadata, json, sys
from tempfile import TemporaryDirectory

repo=Path(sys.argv[1])
sys.path.insert(0,str(repo))
spec=importlib.util.spec_from_file_location('vn_review',repo/'tests/test_visual_notes_review_fixes.py')
test=importlib.util.module_from_spec(spec); spec.loader.exec_module(test)
vx=test.vx; cv2=test.cv2
base=test.text_slide('Delay = 10 ms')
other=test.text_slide('Total = 25 ms',extra='Queue length = 4')
def halo(img,x,y):
    out=cv2.resize(img,(640,360)).copy(); overlay=out.copy()
    cv2.circle(overlay,(x,y),17,(0,230,255),4)
    return test.with_cursor(cv2.addWeighted(overlay,0.7,out,0.3,0),x-3,y-6)

def package_version(name):
    try: return importlib.metadata.version(name)
    except importlib.metadata.PackageNotFoundError: return 'not installed'
result={'versions':{k:package_version(k) for k in ['fastapi','starlette','opencv-python-headless','numpy','Pillow']},'cases':{}}
for name,frames in [('slide_return',[cv2.resize(base,(640,360))]*6+[cv2.resize(other,(640,360))]*6+[cv2.resize(base,(640,360))]*6),('parked_halo',[cv2.resize(base,(640,360))]*6+[cv2.resize(other,(640,360))]*6+[halo(base,200,105)]*150)]:
    with TemporaryDirectory() as tmp:
        proxy=test.write_video(frames,Path(tmp)/'synthetic.mp4')
        holds,trail,_=vx.scan_proxy(proxy)
        states=vx.build_states(holds,trail,proxy)
    nonblank=[x for x in states if x.kind!='blank']; figures=vx.group_figures(nonblank)
    result['cases'][name]={'holds':[(h.start,h.end,h.split_reason) for h in holds],'states':len(nonblank),'figures':len(figures),'variants':[[(v.start,v.end,reason) for v,reason,boxes in f.variants] for f in figures],'appearances':[[h.start for h in f.holds] for f in figures],'pair_relation':vx.relation(nonblank[0].canon,nonblank[1].canon,vx._state_cursor(nonblank[0])+vx._state_cursor(nonblank[1]),(nonblank[0].crop_px,nonblank[1].crop_px))[0]}

import api
from fastapi.testclient import TestClient
import os
os.environ['GATEWAY_KEYS']='local-operational-lecture-verification-key-000'
client=TestClient(api.app)
paths=set(api.app.openapi()['paths'])
paths={p for p in paths if not p.startswith('/visual-notes')}
mounts={r.path for r in api.app.routes if hasattr(r,'path') and r.__class__.__name__=='Mount'}
result['route_inspection']={'route_class_names':sorted({r.__class__.__name__ for r in api.app.routes}),'old_paths_from_openapi_and_mounts':sorted(paths|mounts),'health':client.get('/health').status_code,'anonymous_jobs':client.get('/jobs').status_code,'authenticated_jobs':client.get('/jobs',headers={'X-Gateway-Key':os.environ['GATEWAY_KEYS']}).status_code}
print(json.dumps(result,indent=2))
