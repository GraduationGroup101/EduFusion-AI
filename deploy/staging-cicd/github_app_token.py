#!/usr/bin/env python3
"""Mint only a short-lived, one-repository, read-only installation token.

The controller captures stdout in memory. Never invoke without capture in an
interactive terminal. --check prints only safe permission/availability metadata.
No GitHub private key or reusable personal access token is persisted or logged.
"""
import json
import re
import subprocess
import sys
import urllib.request
import urllib.error

STAGE='input'
SAFE_FLAGS={}

APP = {
    'GraduationGroup101/EduFusion-AI': 'VRVTKJPiLkvhc5loh_vQG',
    'nezarYousef/EduPredict': 'DwY_bA3N2Bat2rXerMesI',
    'nezarYousef/question-generator-ai': 'XvZTM2kfdkeA3oHe4eNSu',
    'GraduationGroup101/LectureScribe-AI': 'hGPOj93qkHqg5Rr2HQif8',
    # Same organization installation; GitHub itself rejects unselected repos.
    'GraduationGroup101/EduFusion-Chatbot': 'VRVTKJPiLkvhc5loh_vQG',
}


def run(args, input=None):
    result = subprocess.run(args, input=input, text=True, capture_output=True, timeout=20)
    if result.returncode:
        raise RuntimeError('private_broker_command_failed')
    return result.stdout.strip()


def singleton(service):
    rows = run(['docker','ps','-q','--filter','label=com.docker.swarm.service.name='+service]).splitlines()
    if len(rows)!=1:
        raise RuntimeError('control_plane_container_not_unique')
    return rows[0]


def mint(repository, *, contents_only=False, app_info=False, checks_only=False):
    global STAGE
    if repository not in APP:
        raise RuntimeError('unreviewed_repository')
    STAGE='locate_dokploy_database'
    db = singleton('dokploy-postgres')
    application_id = APP[repository]
    # Only a hard-coded application ID enters SQL. Capture all secret output.
    sql = '''SELECT json_build_object('appId',g."githubAppId",'key',g."githubPrivateKey",
       'installationId',g."githubInstallationId",'url',g."githubUrl")
       FROM application a JOIN github g ON g."githubId"=a."githubId"
       WHERE a."applicationId"=''' + "'" + application_id + "';"
    shell='exec psql -X -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "${POSTGRES_DB:-dokploy}"'
    STAGE='read_existing_github_provider'
    provider=json.loads(run(['docker','exec','-i',db,'sh','-c',shell],sql))
    SAFE_FLAGS.update(provider_found=bool(provider),app_id_present=bool(provider and provider.get('appId')),
        installation_present=bool(provider and provider.get('installationId')),
        key_present=bool(provider and provider.get('key')),
        key_pem_shape=bool(provider and isinstance(provider.get('key'),str) and provider['key'].lstrip().startswith('-----BEGIN')))
    STAGE='validate_provider_shape'
    if provider.get('url') not in (None,'','https://github.com') or not all(provider.get(k) for k in ('appId','key','installationId')):
        raise RuntimeError('github_app_not_configured')
    if not re.fullmatch(r'[0-9]+',str(provider['installationId'])):
        raise RuntimeError('invalid_installation')
    js=r'''
const fs=require('node:fs'),crypto=require('node:crypto');
let raw='';process.stdin.setEncoding('utf8');process.stdin.on('data',c=>raw+=c);
process.stdin.on('end',()=>{try{
 const c=JSON.parse(raw),now=Math.floor(Date.now()/1000);
 const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const message=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iat:now-60,exp:now+540,iss:String(c.appId)});
 const signature=crypto.sign('RSA-SHA256',Buffer.from(message),c.key).toString('base64url');
 process.stdout.write(message+'.'+signature);
}catch{process.exitCode=1;}});
'''
    STAGE='sign_app_jwt_inside_dokploy'
    app_jwt=run(['docker','exec','-i',singleton('dokploy'),'node','-e',js],json.dumps(provider))
    if app_info:
        STAGE='read_app_permission_manifest'
        request=urllib.request.Request('https://api.github.com/app',headers={
            'Authorization':'Bearer '+app_jwt,'Accept':'application/vnd.github+json',
            'User-Agent':'EduFusion-Staging-Controller'})
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self,*args,**kwargs):return None
        with urllib.request.build_opener(NoRedirect()).open(request,timeout=15) as response:
            result=json.loads(response.read(1024*1024))
        return {'permissions':result.get('permissions',{}),'html_url':result.get('html_url'),
            'owner_type':result.get('owner',{}).get('type'),'owner_login':result.get('owner',{}).get('login')}
    permissions={'contents':'read','metadata':'read'}
    if checks_only:permissions['checks']='read'
    elif not contents_only:permissions['actions']='read'
    STAGE='mint_contents_and_checks_token' if checks_only else 'mint_contents_only_token' if contents_only else 'mint_contents_and_actions_token'
    request=urllib.request.Request('https://api.github.com/app/installations/'+str(provider['installationId'])+'/access_tokens',
        method='POST',data=json.dumps({'repositories':[repository.split('/')[1]],
            'permissions':permissions}).encode(),
        headers={'Authorization':'Bearer '+app_jwt,'Accept':'application/vnd.github+json',
            'Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28',
            'User-Agent':'EduFusion-Staging-Controller'})
    # No redirects allowed for the app JWT.
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,*args,**kwargs):return None
    with urllib.request.build_opener(NoRedirect()).open(request,timeout=20) as response:
        result=json.loads(response.read(65536))
    if any(value!='read' for value in result.get('permissions',{}).values()):
        raise RuntimeError('installation_token_permissions_not_read_only')
    if not result.get('token') or (not contents_only and not checks_only and result.get('permissions',{}).get('actions')!='read'):
        raise RuntimeError('actions_read_permission_unavailable')
    if contents_only:
        STAGE='probe_actions_read_access'
        probe=urllib.request.Request('https://api.github.com/repos/'+repository+'/actions/runs?per_page=1',
            headers={'Authorization':'Bearer '+result['token'],'Accept':'application/vnd.github+json','User-Agent':'EduFusion-Staging-Controller'})
        try:
            with urllib.request.build_opener(NoRedirect()).open(probe,timeout=15) as response:
                SAFE_FLAGS['actions_probe_status']=response.status
        except urllib.error.HTTPError as error:SAFE_FLAGS['actions_probe_status']=error.code
    return result


if __name__=='__main__':
    try:
        check=len(sys.argv)==3 and sys.argv[1] in ('--check','--check-contents','--check-app','--check-checks')
        repository=sys.argv[2] if check else sys.argv[1]
        result=mint(repository,contents_only=check and sys.argv[1]=='--check-contents',
                    app_info=check and sys.argv[1]=='--check-app',checks_only=check and sys.argv[1]=='--check-checks')
        if check:
            print(json.dumps({'repository':repository,'short_lived_token_available':sys.argv[1]!='--check-app',
                'app_manifest_read':sys.argv[1]=='--check-app',
                **{k:v for k,v in result.items() if k in ('permissions','expires_at','html_url','owner_type','owner_login')},
                'secrets_disclosed':False,**SAFE_FLAGS}))
        else:
            sys.stdout.write(result['token'])
    except Exception as error:
        # API bodies can include app/install identifiers; never print them.
        if len(sys.argv)>1 and sys.argv[1] in ('--check','--check-contents','--check-app','--check-checks'):
            print(json.dumps({'ok':False,'stage':STAGE,'error_class':type(error).__name__,
                'http_status':error.code if isinstance(error,urllib.error.HTTPError) else None,
                **SAFE_FLAGS,'secrets_disclosed':False}))
        else:print('github_app_read_only_token_unavailable',file=sys.stderr)
        raise SystemExit(1)
