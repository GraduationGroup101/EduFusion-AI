import json,re,sys,zipfile,xml.etree.ElementTree as ET
from pathlib import Path
from pypdf import PdfReader
r,o,q=map(Path,sys.argv[1:]);text=(r/'docs/official/EDUFUSION_PROJECT_DOCUMENTATION.md').read_text(encoding='utf-8');text=text[text.index('## Document control'):];text=re.sub(r'## Contents\n.*?(?=\n## )','',text,flags=re.S)
with zipfile.ZipFile(o/'EduFusion_AI_Complete_Project_Documentation.docx') as z:
 root=ET.fromstring(z.read('word/document.xml'));dx=' '.join(t.text or '' for t in root.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t'))
pdf=' '.join(re.sub(r'Version\s+\d+\.\d+\s*\|\s*\d+\s*/\s*\d+','',re.sub(r'EduFusion AI\s*\|\s*Complete Project Documentation','',p.extract_text() or '')) for p in PdfReader(o/'EduFusion_AI_Complete_Project_Documentation.pdf').pages)
normalize=lambda t:re.sub(r'\W+','',t).lower();dn,pn=normalize(dx),normalize(pdf);expected=[]
for block in re.split(r'\n\s*\n',text):
 for line in block.splitlines() if block.lstrip().startswith('|') else [' '.join(block.splitlines())]:
  if re.match(r'^\|[\s:|\-]+\|$',line):continue
  line=re.sub(r'!?\[([^\]]+)\]\(([^)]+)\)',r'\1',line);line=re.sub(r'^#{1,6}\s+|^-\s+','',line).replace('**','')
  if line.startswith('|'):expected.extend(c.strip() for c in re.split(r'(?<!\\)\|',line.strip('|')) if c.strip())
  else:expected.append(line)
missingD=[x for x in expected if normalize(x) not in dn];missingP=[x for x in expected if not re.search('[\u0600-\u06ff]',x) and normalize(x) not in pn]
result={'expected_text_units':len(expected),'docx_missing_units':len(missingD),'pdf_missing_units':len(missingP),'docx_samples':missingD[:10],'pdf_samples':missingP[:10],'arabic_pdf_comparison':'Visual inspection plus DOCX text check; excluded from strict PDF ordering comparison'}
(q/'all-text-check.json').write_text(json.dumps(result,indent=2,ensure_ascii=False),encoding='utf-8');print(json.dumps(result,ensure_ascii=True))
sys.exit(bool(missingD or missingP))
