"""Offline packaging invariants; no network, database or deployment operations."""
import argparse
import copy
import json
from pathlib import Path
import re
import yaml


def violations(document):
    errors=[]
    for name, service in document.get('services', {}).items():
        if service.get('ports'):
            errors.append(name+': published host port')
        if service.get('privileged') or service.get('network_mode')=='host':
            errors.append(name+': host privilege/network')
        if 'latest' in service.get('image',''):
            errors.append(name+': mutable latest image')
        if not service.get('mem_limit') or not service.get('cpus'):
            errors.append(name+': missing resource ceiling')
        if service.get('restart')!='unless-stopped':
            errors.append(name+': restart policy missing')
        command=json.dumps(service.get('command',[]))+json.dumps(service.get('entrypoint',[]))
        if re.search(r'migrate|seed|migratePins',command,re.I):
            errors.append(name+': automatic database mutation')
        env=service.get('environment',{})
        for key,value in env.items():
            if re.search(r'PASSWORD|SECRET|SERVICE_KEY|GATEWAY_KEY|API_KEY|DATABASE_URL|MONGO_URI',key):
                if key=='ADMIN_BOOTSTRAP_PASSWORD' and value=='':
                    continue
                if not isinstance(value,str) or not value.startswith(chr(36)+'{'):
                    errors.append(name+': literal credential in '+key)
        if name=='backend' and env.get('TRUST_PROXY')!='2':
            errors.append('backend: forwarding topology mismatch')
        if name=='frontend' and any('KEY' in key or 'SECRET' in key for key in env):
            errors.append('frontend: secret environment')
        for mount in service.get('volumes',[]):
            source=mount.split(':')[0] if isinstance(mount,str) else mount.get('source','')
            if source not in document.get('volumes',{}):
                errors.append(name+': unreviewed bind mount')
    for name,config in document.get('volumes',{}).items():
        if config.get('external') is not True or not config.get('name'):
            errors.append(name+': auto-created/unnamed persistent state')
    for name,config in document.get('networks',{}).items():
        if config.get('external') is not True:
            errors.append(name+': network ownership not explicit')
    return errors


def validate_tree(root):
    failures=[]
    files=list((root/'deploy'/'dokploy').rglob('*.compose.yaml'))
    for file in files:
        failures.extend(str(file.relative_to(root))+': '+x for x in violations(yaml.safe_load(file.read_text())))
        template=file.with_name(file.name.replace('.compose.yaml','.env.example'))
        required=set(re.findall(r'\$\{([A-Z0-9_]+)',file.read_text()))
        lines=template.read_text().splitlines()
        actual={line.split('=',1)[0] for line in lines if line and not line.startswith('#')}
        if actual!=required:
            failures.append(file.name+': template variable mismatch')
        if any(line and not line.startswith('#') and not re.fullmatch(r'[A-Z0-9_]+=__SET_[A-Z0-9_]+__',line) for line in lines):
            failures.append(file.name+': non-placeholder template')
    return files,failures

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('roots',nargs='+',type=Path)
    args=parser.parse_args()
    failed=[];count=0
    for root in args.roots:
        files,errors=validate_tree(root);count+=len(files);failed.extend(errors)
    print(json.dumps({'compose_files':count,'errors':failed,'scope':'offline packaging only','runtime_readiness':'UNVERIFIED'},indent=2))
    raise SystemExit(bool(failed))
