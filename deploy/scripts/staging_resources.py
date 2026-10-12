"""Read-only explicit-container samples. No environment/log/credential inspection."""
import argparse,json,shutil,subprocess
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--container',action='append',required=True);a=p.parse_args()
result={'scope':'instant samples + lifetime cgroup peak if available, not load-test certification','containers':[]}
for name in a.container:
    if not name or name.startswith('-'): p.error('Explicit valid container name required')
    fmt='{{json .State.OOMKilled}}|{{json .HostConfig.Memory}}|{{json .HostConfig.MemorySwap}}|{{json .HostConfig.NanoCpus}}'
    r=subprocess.run(['docker','inspect','--format',fmt,name],capture_output=True,text=True,timeout=15)
    if r.returncode: result['containers'].append({'container':name,'inspect':'UNVERIFIED'});continue
    oom,memory,swap,cpus=r.stdout.strip().split('|')
    item={'container':name,'oom_killed':json.loads(oom),'limit_bytes':json.loads(memory),'memory_swap_bytes':json.loads(swap),'cpu_nanos':json.loads(cpus)}
    s=subprocess.run(['docker','stats','--no-stream','--format','{{json .}}',name],capture_output=True,text=True,timeout=20)
    if not s.returncode:
        stat=json.loads(s.stdout); item['sample']={k:stat.get(k) for k in ('CPUPerc','MemUsage','MemPerc','PIDs')}
    command='for f in memory.current memory.peak memory.events; do if [ -r /sys/fs/cgroup/$f ]; then echo $f; cat /sys/fs/cgroup/$f; fi; done'
    c=subprocess.run(['docker','exec',name,'sh','-c',command],capture_output=True,text=True,timeout=15)
    item['cgroup_v2_counters']=c.stdout.strip() if c.returncode==0 else 'UNVERIFIED'
    result['containers'].append(item)
if Path('/proc/meminfo').exists():
    result['host_memory_kib']={k:int(v.split()[0]) for k,v in (line.split(':',1) for line in Path('/proc/meminfo').read_text().splitlines()) if k in {'MemTotal','MemAvailable','SwapTotal','SwapFree'}}
disk=shutil.disk_usage('/')
result['root_filesystem_bytes']={'total':disk.total,'free':disk.free}
print(json.dumps(result,indent=2))
