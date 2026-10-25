#!/usr/bin/env python3
"""Update only the existing staging image pin; never deploy or change guards.

Use after the guarded live-image promotion. All runtime settings remain in
Dokploy; all secret-bearing rows are captured only in private root backups.
"""
import hashlib,json,os,pathlib,re,subprocess,sys,time
import stat

TARGETS={
 'backend':('VRVTKJPiLkvhc5loh_vQG','edufusion-stagingbackend-gubtpa'),
 'frontend':('sznriZE2JctTFPmyt_km2','edufusion-stagingfrontend-ub3d4f'),
 'edupredict':('DwY_bA3N2Bat2rXerMesI','edufusion-stagingpredict-iuhd4g'),
 'quiz':('XvZTM2kfdkeA3oHe4eNSu','edufusion-stagingquiz-h7jimj'),
 'lecture':('hGPOj93qkHqg5Rr2HQif8','edufusion-staginglecture-o3not2'),
 'chatbot':('jBXk-hWJ9sow4xszaY6-7','compose-input-back-end-panel-8hwwp1'),
}
ENV='ylmrCXOUvkbitlrxXyxv3'

def platform_pin_payload(name,image):
 if name not in ('backend','frontend') or not re.fullmatch(r'sha256:[0-9a-f]{64}',image):
  raise RuntimeError('unsupported_platform_pin')
 return {'applicationId':TARGETS[name][0],'dockerImage':image,'applicationStatus':'done'}

def update_platform_pin_via_api(name,image):
 # Root-private controller credential, never passed as a command argument or
 # supplied to application images. No SQL mutation of Dokploy's database.
 path=pathlib.Path('/etc/edufusion-staging-cicd/dokploy-pin-api-key')
 info=path.lstat()
 if not stat.S_ISREG(info.st_mode) or info.st_uid!=0 or info.st_mode & 0o077:
  raise RuntimeError('unsafe_dokploy_controller_api_key')
 key=path.read_text().strip()
 if not key or len(key)>1024:raise RuntimeError('invalid_dokploy_controller_api_key')
 container=run(['docker','ps','-q','--filter','label=com.docker.swarm.service.name=dokploy'])
 if not re.fullmatch(r'[a-f0-9]{12,64}',container):raise RuntimeError('dokploy_container_not_unique')
 code=r'''const fs=require('node:fs');const input=JSON.parse(fs.readFileSync(0,'utf8'));
 fetch('http://127.0.0.1:3000/api/application.update',{method:'POST',redirect:'error',
 headers:{'Content-Type':'application/json','x-api-key':input.key},body:JSON.stringify(input.payload),
 signal:AbortSignal.timeout(10000)}).then(async r=>{await r.arrayBuffer();if(!r.ok)throw Error();
 process.stdout.write('supported_dokploy_pin_update',()=>process.exit(0));}).catch(()=>process.exit(1));'''
 output=run(['docker','exec','-i',container,'node','-e',code],json.dumps({'key':key,'payload':platform_pin_payload(name,image)}))
 if output!='supported_dokploy_pin_update':raise RuntimeError('dokploy_pin_api_update_failed')

def run(args,input=None):
 r=subprocess.run(args,input=input,text=True,capture_output=True,timeout=20)
 if r.returncode:raise RuntimeError('private_pin_command_failed')
 return r.stdout.strip()

def validate_staging_identity(name,row):
 identity,app=TARGETS[name]
 key='composeId' if name=='chatbot' else 'applicationId'
 if (row.get(key)!=identity or row.get('appName')!=app
     or row.get('environmentId')!=ENV or row.get('autoDeploy') is not False):
  raise RuntimeError('dokploy_staging_identity_or_guard_changed')

def main():
 os.umask(0o077)
 name,image=sys.argv[1:]
 if name not in TARGETS or not re.fullmatch(r'sha256:[0-9a-f]{64}',image):raise RuntimeError('invalid_pin')
 identity,_=TARGETS[name]
 db=run(['docker','ps','-q','--filter','label=com.docker.swarm.service.name=dokploy-postgres'])
 if not re.fullmatch(r'[a-f0-9]{12,64}',db):raise RuntimeError('database_not_unique')
 table='compose' if name=='chatbot' else 'application';key='composeId' if name=='chatbot' else 'applicationId'
 sql='SELECT row_to_json(a) FROM '+table+' a WHERE "'+key+'"=\''+identity+'\';'
 shell='exec psql -X -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "${POSTGRES_DB:-dokploy}"'
 def query(text):return run(['docker','exec','-i',db,'sh','-c',shell],text)
 before=json.loads(query(sql))
 validate_staging_identity(name,before)
 root=pathlib.Path('/var/backups/edufusion-staging-releases/pins');root.mkdir(parents=True,mode=0o700,exist_ok=True)
 digest=hashlib.sha256(json.dumps(before,sort_keys=True).encode()).hexdigest()
 backup=root/(name+'-'+str(time.time_ns())+'-'+digest[:12]+'.json')
 fd=os.open(backup,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
 with os.fdopen(fd,'w') as f:json.dump(before,f)
 if name=='chatbot':
  text=pathlib.Path('/var/backups/edufusion-chatbot-20261023/compose.yaml').read_text()
  # Exact approved root-owned file, no dynamic Compose transforms or env output.
  current=before['composeFile']
  desired=text
  if desired.count(image)!=1:raise RuntimeError('compose_new_pin_missing')
  # The Mongo/Qdrant lines must match; only chatbot image is allowed to differ.
  normalized=lambda value:re.sub(r'(?m)^(\s+image:\s*)sha256:[0-9a-f]{64}(\s*)$',r'\1<image>\2',value)
  if normalized(current)!=normalized(desired):raise RuntimeError('compose_non_image_drift')
  new=desired.replace("'","''")
  setters='"composeFile"=\''+new+'\',"composeStatus"=\'done\''
 else:
  setters='"dockerImage"=\''+image+'\',"applicationStatus"=\'done\''
 # Compare-and-swap the whole row, not just the image. Never overwrite a
 # concurrent environment/network/operator change between inspection and save.
 snapshot=json.dumps(before).replace("'","''")
 update='UPDATE '+table+' a SET '+setters+' WHERE "'+key+'"=\''+identity+'\' AND to_jsonb(a)=\''+snapshot+'\'::jsonb RETURNING "'+key+'";'
 if name in ('backend','frontend'):
  # Only the requested image/status fields reach the supported API; unrelated
  # configuration cannot be overwritten even if another operator edits it.
  if json.loads(query(sql))!=before:raise RuntimeError('dokploy_metadata_changed_before_api_update')
  update_platform_pin_via_api(name,image)
 elif query('BEGIN; SET LOCAL lock_timeout=\'3s\'; SET LOCAL statement_timeout=\'10s\'; '+update+' COMMIT;')!=identity:
  raise RuntimeError('dokploy_metadata_compare_and_swap_failed')
 after=json.loads(query(sql));compare=dict(after)
 for field in (['composeFile','composeStatus'] if name=='chatbot' else ['dockerImage','applicationStatus']):compare[field]=before[field]
 if compare!=before:raise RuntimeError('unrelated_dokploy_metadata_changed')
 print('dokploy_staging_pin_saved')

if __name__=='__main__':
 try:main()
 except Exception:raise SystemExit('dokploy_staging_pin_failed_details_suppressed')
