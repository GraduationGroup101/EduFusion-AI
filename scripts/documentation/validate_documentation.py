"""Offline documentation checks. Optional OpenAPI validator can be installed outside the repository."""
import json,re,sys
from pathlib import Path
from urllib.parse import unquote
ROOT=Path(__file__).resolve().parents[2]
if len(sys.argv)>1:sys.path.insert(0,sys.argv[1])
manifest=json.loads((ROOT/'scripts/documentation/manifest.json').read_text(encoding='utf-8'))
files=[ROOT/'README.md',ROOT/'docs/README.md',ROOT/'docs/diagrams/README.md',ROOT/'docs/official/EXECUTIVE_SUMMARY.md',ROOT/'docs/official/PROJECT_FACT_SHEET.md',ROOT/'docs/official/EDUFUSION_PROJECT_DOCUMENTATION.md']+[ROOT/f for f in manifest['chapters']+manifest['appendices']]
errors=[];links=0
for file in files:
 text=file.read_text(encoding='utf-8')
 if len(text.strip())<80:errors.append('Empty or placeholder '+str(file))
 for m in re.finditer(r'!?\[([^\]]*)\]\(([^)]+)\)',text):
  target=m[2]
  if target.startswith(('http:','https:','mailto:','#')):continue
  target=unquote(target.split('#')[0]);links+=1
  if not (file.parent/target).resolve().exists():errors.append('Broken link '+str(file.relative_to(ROOT))+': '+target)
routes=json.loads((ROOT/'docs/audit/route-inventory.json').read_text(encoding='utf-8'));api=json.loads((ROOT/'docs/api/openapi.yaml').read_text(encoding='utf-8'))
actual={(r['method'].lower(),re.sub(r':(\w+)',r'{\1}',r['path'])) for r in routes};declared={(method,p) for p,v in api['paths'].items() for method in v}
if actual!=declared:errors.append('OpenAPI route inventory mismatch')
for r in routes:
 source=(ROOT/r['source']).read_text(encoding='utf-8');path=r['path'].split('/api/')[1].split('/',1)[1] if r['path'].count('/')>2 else r['path']
 if r['path'].startswith('/api/lecture-scribe/visual/'):
  path='/'+r['path'].split('/api/lecture-scribe/visual/')[1]
 elif r['path'].startswith('/api/auth/google/'):path='/'+r['path'].split('/api/auth/google/')[1]
 elif r['path'] not in ['/api/ready','/api/health']:path='/'+path
 if r.get('expressPattern') or r.get('dynamic'):continue
 if path not in source:errors.append('Missing registered path '+r['path'])
cat=json.loads((ROOT/'docs/audit/schema-catalog.json').read_text(encoding='utf-8'));schema=(ROOT/'docs/database/schema-reference.md').read_text(encoding='utf-8');tables=0
for domain,data in cat.items():
 for table in {c['table_name'] for c in data['columns']}:
  tables+=1
  if '### '+table not in schema:errors.append('Missing schema table '+table)
 for c in data['columns']:
  if '| '+c['column_name']+' |' not in schema:errors.append('Missing schema column '+c['column_name'])
 for c in data['constraints']:
  if not c['definition'].startswith('NOT NULL') and c['definition'] not in schema:errors.append('Missing constraint '+c['conname'])
 for c in data['indexes']:
  if not any(k['conname']==c['indexname'] for k in data['constraints']) and c['indexdef'] not in schema:errors.append('Missing index '+c['indexname'])
report=(ROOT/'docs/official/EDUFUSION_PROJECT_DOCUMENTATION.md').read_text(encoding='utf-8')
for i,f in enumerate(manifest['chapters'],1):
 title=(ROOT/f).read_text(encoding='utf-8').splitlines()[0][2:]
 if '## '+str(i)+' '+title not in report:errors.append('Omitted chapter '+f)
for i,f in enumerate(manifest['appendices']):
 title=(ROOT/f).read_text(encoding='utf-8').splitlines()[0][2:]
 if '## Appendix '+chr(65+i)+': '+title not in report:errors.append('Omitted appendix '+f)
try:
 from openapi_spec_validator import validate
 validate(api);openapi='passed'
except ImportError:openapi='validator not installed; inventory/JSON checks passed only'
result={'primary_files':len(files),'checked_local_links':links,'http_operations':len(actual),'sql_owned_tables':tables,'included_chapters':len(manifest['chapters']),'included_appendices':len(manifest['appendices']),'openapi_schema_validation':openapi,'errors':errors}
print(json.dumps(result,indent=2));sys.exit(bool(errors))
