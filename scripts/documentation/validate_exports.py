import re,sys,json,zipfile,xml.etree.ElementTree as ET
from pathlib import Path
from pypdf import PdfReader
root,out,qa=map(Path,sys.argv[1:]);md=(root/'docs/official/EDUFUSION_PROJECT_DOCUMENTATION.md').read_text(encoding='utf-8');manifest=json.loads((root/'scripts/documentation/manifest.json').read_text());routes=json.loads((root/'docs/audit/route-inventory.json').read_text());catalog=json.loads((root/'docs/audit/schema-catalog.json').read_text())
with zipfile.ZipFile(out/'EduFusion_AI_Complete_Project_Documentation.docx') as z:
 tree=ET.fromstring(z.read('word/document.xml'));ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'};docx='\n'.join(''.join(t.text or '' for t in p.findall('.//w:t',ns)) for p in tree.findall('.//w:p',ns));tables=len(tree.findall('.//w:tbl',ns));figures=len(tree.findall('.//w:drawing',ns))
pdf=PdfReader(out/'EduFusion_AI_Complete_Project_Documentation.pdf');pdft='\n'.join(p.extract_text() or '' for p in pdf.pages);norm=lambda x:re.sub(r'\s+','',x).lower();dn,pn=norm(docx),norm(pdft);errors=[]
for i,f in enumerate(manifest['chapters'],1):
 title=(root/f).read_text(encoding='utf-8').splitlines()[0][2:];key=norm(str(i)+' '+title)
 if key not in dn:errors.append('DOCX chapter '+title)
 if key not in pn:errors.append('PDF chapter '+title)
for i,f in enumerate(manifest['appendices']):
 title=(root/f).read_text(encoding='utf-8').splitlines()[0][2:];key=norm('Appendix '+chr(65+i)+': '+title)
 if key not in dn:errors.append('DOCX appendix '+title)
 if key not in pn and not re.search('[؀-ۿ]',title):errors.append('PDF appendix '+title)
for r in routes:
 key=norm(r['method']+' '+r['path'])
 if key not in dn:errors.append('DOCX route '+r['path'])
 if key not in pn:errors.append('PDF route '+r['path'])
for domain,c in catalog.items():
 for t in {x['table_name'] for x in c['columns']}:
  if norm(t) not in dn or norm(t) not in pn:errors.append('Missing table '+t)
for s in ['StudentAnalyse','ClassTranscribe','Pounce','Al-Najafi','Ipeirotis','not an EduFusion measurement','Academic references']:
 if s=='not an EduFusion measurement':s='No external effect size'
 if norm(s) not in dn or norm(s) not in pn:errors.append('Missing literature evidence '+s)
result={'chapters_verified':len(manifest['chapters']),'http_operations_verified':len(routes),'sql_tables_verified':sum(len({x['table_name'] for x in c['columns']}) for c in catalog.values()),'tables':tables,'embedded_images':figures,'pdf_pages':len(pdf.pages),'pdf_bookmark_groups':len(pdf.outline),'pdf_link_annotations':sum(len(p.get('/Annots',[])) for p in pdf.pages),'errors':errors}
(qa/'completeness.json').write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2));sys.exit(bool(errors))
