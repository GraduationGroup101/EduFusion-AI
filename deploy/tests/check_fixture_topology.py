"""Observe only named disposable CI containers/networks; never hosting APIs."""
import json,subprocess

def inspect(kind,name):
    return json.loads(subprocess.check_output(['docker',kind,'inspect',name],text=True))[0]
network=inspect('network','edufusion-ci-fixture')
assert network['Internal'] is True
for name in ('backend-fixture','frontend-fixture','postgres-fixture'):
    container=inspect('container',name)
    assert set(container['NetworkSettings']['Networks'])=={'edufusion-ci-fixture'}
    assert not container['HostConfig']['PortBindings']
    assert container['HostConfig']['Memory']>0
postgres=inspect('container','postgres-fixture')
assert any(m['Type']=='volume' and m['Name']=='edufusion-ci-pg-fixture' and m['Destination']=='/var/lib/postgresql' for m in postgres['Mounts'])
print('PASS: actual Compose network is internal; no published ports; PG18 named volume and ceilings verified')
