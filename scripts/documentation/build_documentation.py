"""Assemble the full Markdown report and export its complete editable DOCX."""
import argparse,json,re
from pathlib import Path
from docx import Document
from docx.shared import Inches,Pt,RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]
def assemble():
 m=json.loads((ROOT/'scripts/documentation/manifest.json').read_text(encoding='utf-8'));refs={};blocks=[]
 def ref(match,source):
  label,target=match[1],match[2]
  if target.startswith(('http:','https:','#')):return match[0]
  rel=(source.parent/target.split('#')[0]).resolve().relative_to(ROOT).as_posix()
  if rel in m['chapters']:return '['+label+'](../../'+rel+')'
  if rel not in refs:refs[rel]='S'+str(len(refs)+1).zfill(3)
  return '['+refs[rel]+'](https://github.com/GraduationGroup101/EduFusion-AI/blob/'+m['baseline']+'/'+rel+')'+(' '+rel if source.name in ['test-inventory.md','REPOSITORY_INVENTORY.md'] and label==rel else '')
 for i,f in enumerate(m['chapters'],1):
  p=ROOT/f;t=p.read_text(encoding='utf-8');t=re.sub(r'\n\[Documentation index\].*\n?','\n',t)
  ls=t.splitlines();title=ls[0][2:];t='\n'.join(ls[1:]).strip()
  t=re.sub(r'(?<!!)\[([^\]]+)\]\(([^)]+)\)',lambda z:ref(z,p),t)
  t=re.sub(r'^(#{2,5}) ',lambda z:'#'+z[1]+' ',t,flags=re.M)
  blocks.append('## '+str(i)+' '+title+'\n\n'+t)
 pre='''# EduFusion AI Complete Project Documentation

Version 1.1
Prepared 29 October 2026
Baseline 14d0063ec6696f6f83d692abda06131ffc3abf28

## Document control

This official report describes EduFusion AI as implemented at the recorded source baseline. It supports technical evaluation, academic review, onboarding and maintenance. The principal conclusion is that the platform implements integrated educational workflows with tested gateway ownership and persistence boundaries; external model quality, live deployment state and educational effectiveness require separate evidence.

| Field | Value |
| --- | --- |
| Version | 1.1 |
| Preparation date | 29 October 2026 |
| Source baseline | 14d0063ec6696f6f83d692abda06131ffc3abf28 |
| Repository | GraduationGroup101/EduFusion-AI |
| Documentation branch | docs/edufusion-comprehensive-documentation |
| Status | Prepared for project owner and technical review |
| Classification | Internal technical documentation; sharing classification requires project-owner approval |
| Project ownership | Repository organization GraduationGroup101; individual authorship and academic institution not verified |
| Revision | 1.1 Comprehensive report aligned with current upstream learner, email verification, visual notes and quiz updates; initial 1.0 draft superseded |

## Executive summary

EduFusion AI combines academic risk prediction, university and academic assistance, lecture transcription and study, document question generation and adaptive oral practice. Students use their own academic enrollments; administrators inspect aggregate risk, control academic clocks and manage shared knowledge. The current Google onboarding flow creates a public learner without academic records. Optional email-verified student-ID registration creates a student enrollment. Dedicated advisor dashboards are not implemented.

A React frontend communicates with an Express gateway through same-origin HTTP and an Oral Exam WebSocket. PostgreSQL stores academic and gateway state; a separate learning database and leased worker support local Python retrieval and generation. External providers supply predictive inference, university chatbot behavior, transcription, independent quiz generation, language-model reasoning and voice processing. Local code owns validation, state, access boundaries and substantial learning/oral orchestration.

The documentation records current offline test outcomes, full route and migration inventories, schema constraints, architecture and runtime diagrams, user guidance and operational procedures. It does not equate mock-provider tests or historical staging acceptance with present provider availability or scientific validation. The focused literature review verifies five external university cases and compares their methods and limitations with the implemented modules. Published outcomes remain separate from EduFusion engineering results and proposed evaluation. No application, database schema, credential, deployment target or model behavior was changed for documentation.

## Contents

'''
 toc='\n'.join('- ['+b.splitlines()[0][3:]+'](#'+re.sub(r'[^\w\s-]','',b.splitlines()[0][3:].lower()).replace(' ','-')+')' for b in blocks)
 end='''## Conclusion and outstanding evidence

The inspected implementation provides coherent educational workflows with explicit account, academic, content and worker boundaries. Current offline checks establish tested engineering behavior within their stated scope. The document and its appendices expose the implementation rather than promising unverified production or educational outcomes.

Outstanding evidence includes external model/dataset provenance, predictive calibration and fairness, generative answer quality, human-grader agreement, live provider availability, effective host/database configuration, full backup recoverability, provider retention, formal accessibility and validated learner quota/access behavior in the installed environment. Recommendations are proposed engineering/evaluation work and do not constitute an approved roadmap.

The assembled Markdown is the authoritative complete export source. Chapters and source inventories are version controlled. Binary exports and rendering intermediates are local deliverables excluded from the documentation commit.

## References and source appendix

Primary methodology references were consulted on 29 October 2026. They guide organization and assessment; no standards certification is claimed.

- [Diataxis](https://diataxis.fr/) for tutorials, how-to guides, reference and explanation.
- [arc42](https://arc42.org/) for architecture coverage.
- [C4 model](https://c4model.com/) for context, container and component views.
- [OpenAPI 3.1.0](https://spec.openapis.org/oas/v3.1.0.html) for the HTTP reference format.
- [OWASP ASVS 5.0](https://asvs.owasp.org/) for security review categories.
- [NIST AI RMF](https://www.nist.gov/itl/ai-risk-management-framework) for AI evaluation and risk framing.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/) for accessibility assessment.
- [Model Cards for Model Reporting](https://arxiv.org/abs/1810.03993) for proposed external-model transparency.

### Pinned implementation evidence

'''
 for p,s in refs.items():end+='- ['+s+'](https://github.com/GraduationGroup101/EduFusion-AI/blob/'+m['baseline']+'/'+p+') '+p+'\n'
 report=pre+toc+'\n\n'+'\n\n'.join(blocks)+'\n\n'+end
 out=ROOT/'docs/official/EDUFUSION_PROJECT_DOCUMENTATION.md';out.parent.mkdir(parents=True,exist_ok=True);out.write_text(report,encoding='utf-8');return report,m

def x(tag,**attrs):
 e=OxmlElement('w:'+tag)
 for k,v in attrs.items():e.set(qn('w:'+k),str(v))
 return e

def inline(p,text):
 text=text.replace(chr(96),'')
 for m in re.finditer(r'\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|([^\[*]+|.)',text):
  if m[1]:
   h=OxmlElement('w:hyperlink');target=m[2]
   if target.startswith('#'):h.set(qn('w:anchor'),target[1])
   else:
    from docx.opc.constants import RELATIONSHIP_TYPE as RT
    if target.startswith('../../docs/'):target='https://github.com/GraduationGroup101/EduFusion-AI/blob/docs/edufusion-comprehensive-documentation/'+target[6:]
    h.set(qn('r:id'),p.part.relate_to(target,RT.HYPERLINK,is_external=True))
   r=x('r');pr=x('rPr');pr.append(x('color',val='087F75'));pr.append(x('u',val='single'));r.append(pr);t=x('t');t.text=m[1];r.append(t);h.append(r);p._p.append(h)
  else:
   r=p.add_run(m[3] or m[4] or '');r.bold=bool(m[3])
 if re.search('[\u0600-\u06ff]',text):
  p._p.get_or_add_pPr().append(x('bidi'));p.alignment=WD_ALIGN_PARAGRAPH.RIGHT
  for r in p.runs:r._r.get_or_add_rPr().append(x('rtl'));r.font.name='Arial';r.font.size=Pt(11)

def field(p,instruction,display=''):
 p.add_run()._r.append(x('fldChar',fldCharType='begin'));r=p.add_run();e=x('instrText');e.set(qn('xml:space'),'preserve');e.text=' '+instruction+' ';r._r.append(e)
 p.add_run()._r.append(x('fldChar',fldCharType='separate'));p.add_run(display);p.add_run()._r.append(x('fldChar',fldCharType='end'))

def export(text,out,images):
 d=Document();s=d.sections[0];s.page_width=Inches(8.27);s.page_height=Inches(11.69);s.top_margin=s.bottom_margin=Inches(.72);s.left_margin=s.right_margin=Inches(.7);s.header_distance=s.footer_distance=Inches(.3);s.different_first_page_header_footer=True
 for name,size in [('Normal',10.5),('Title',29),('Subtitle',14),('Heading 1',19),('Heading 2',14),('Heading 3',11.5),('Heading 4',11),('Header',9),('Footer',9)]:
  st=d.styles[name];st.font.name='Arial';st.font.size=Pt(size);st.font.color.rgb=RGBColor(0,0,0);st.paragraph_format.space_after=Pt(6);st.paragraph_format.line_spacing=1.1
  if name.startswith('Heading'):st.paragraph_format.keep_with_next=True;st.paragraph_format.space_before=Pt(13);st.font.bold=True
 # Remove inherited title and subtitle rules and theme overrides.
 for style in d.styles:
  for border in list(style.element.xpath('.//w:pBdr')):border.getparent().remove(border)
 d.core_properties.title='EduFusion AI Complete Project Documentation';d.core_properties.author='';d.core_properties.version='1.1'
 p=d.add_paragraph();p.alignment=1;p.paragraph_format.space_before=Pt(30);p.add_run().add_picture(str(ROOT/'frontend/public/brand/edufusion-mark-alpha.png'),width=Inches(2.1))
 p=d.add_paragraph();p.alignment=1;p.add_run().add_picture(str(ROOT/'frontend/public/brand/edufusion-wordmark-alpha.png'),width=Inches(3.5))
 p=d.add_paragraph('Complete Project Documentation','Title');p.alignment=1
 p=d.add_paragraph('Architecture implementation operations and evaluation','Subtitle');p.alignment=1
 for line in ['Version 1.1','Prepared 29 October 2026','Repository GraduationGroup101/EduFusion-AI','Baseline 14d0063ec6696f6f83d692abda06131ffc3abf28','Prepared for academic and technical evaluation']:
  p=d.add_paragraph(line);p.alignment=1
  if line.startswith('Baseline'):p.runs[0].font.size=Pt(8)
 d.add_page_break();h=s.header.paragraphs[0];h.text='EduFusion AI  |  Complete Project Documentation';h.style='Header'
 p=s.footer.paragraphs[0];p.alignment=2;p.add_run('Version 1.1  |  ');field(p,'PAGE');p.add_run(' / ');field(p,'NUMPAGES')
 lines=text.splitlines();i=lines.index('## Document control')
 while i<len(lines):
  line=lines[i].strip()
  if not line:i+=1;continue
  if line=='## Contents':
   d.add_page_break();d.add_heading('Contents',1);field(d.add_paragraph(),'TOC \\o "1-2" \\h \\z \\u','Contents');d.add_page_break();i+=1
   while i<len(lines) and not lines[i].startswith('## '):i+=1
   continue
  hm=re.match(r'^(#{2,5})\s+(.+)',line)
  if hm:d.add_heading(hm[2],len(hm[1])-1);i+=1;continue
  im=re.match(r'!\[([^\]]*)\]\(([^)]+)\)',line)
  if im:
   source=images/(Path(im[2]).stem+'.png');w,h=Image.open(source).size;p=d.add_paragraph();p.alignment=1;p.paragraph_format.keep_with_next=True;p.add_run().add_picture(str(source),width=Inches(min(6.65,7.3*w/h)))
   for shape in p._p.xpath('.//wp:docPr'):shape.set('descr',im[1])
   p=d.add_paragraph(im[1]);p.alignment=1;p.runs[0].italic=True;p.runs[0].font.size=Pt(9);i+=1;continue
  if line.startswith('|'):
   rows=[]
   while i<len(lines) and lines[i].strip().startswith('|'):
    row=[c.strip().replace('\\|','|') for c in re.split(r'(?<!\\)\|',lines[i].strip().strip('|'))]
    if not all(re.fullmatch(r':?-+:?',c or '') for c in row):rows.append(row)
    i+=1
   n=len(rows[0]);table=d.add_table(rows=0,cols=n);table.autofit=False;ratios={2:[.30,.70],3:[.35,.24,.41],4:[.25,.36,.15,.24],5:[.15,.22,.20,.22,.21]}.get(n,[1/n]*n)
   headers=rows[0]
   if headers[0]=='Method and path':ratios=[.65,.16,.19]
   elif headers[0]=='ID':ratios=[.13,.37,.50]
   elif headers[0]=='Column':ratios=[.38,.25,.37]
   elif headers[0]=='Variable':ratios=[.29,.42,.13,.16]
   for col,r in zip(table.columns,ratios):col.width=Inches(6.85*r)
   borders=x('tblBorders')
   for edge in ['top','left','bottom','right','insideH','insideV']:borders.append(x(edge,val='single',sz=4,color='D9D9D9'))
   table._tbl.tblPr.append(borders)
   for ri,row in enumerate(rows):
    cells=table.add_row().cells;tr=table.rows[-1]._tr.get_or_add_trPr();tr.append(x('cantSplit'))
    if ri==0:tr.append(x('tblHeader'))
    for ci,cell in enumerate(cells):
     cell.width=Inches(6.85*ratios[ci]);cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER;tc=cell._tc.get_or_add_tcPr();mar=x('tcMar')
     for edge in ['top','left','bottom','right']:mar.append(x(edge,w=85,type='dxa'))
     tc.append(mar)
     if ri==0 or ri%2==0:tc.append(x('shd',fill='E2EAE8' if ri==0 else 'F5F7F6'))
     p=cell.paragraphs[0];p.paragraph_format.space_after=Pt(3);p.paragraph_format.space_before=Pt(3);p.paragraph_format.line_spacing=1.05;inline(p,row[ci] if ci<len(row) else '')
     for run in p.runs:run.font.size=Pt(9);run.bold=ri==0
   d.add_paragraph().paragraph_format.space_after=Pt(2);continue
  if line.startswith('- '):p=d.add_paragraph(style='List Bullet');inline(p,line[2:]);i+=1;continue
  if re.match(r'^\d+\. ',line):p=d.add_paragraph();inline(p,line);i+=1;continue
  paragraph=[line];i+=1
  while i<len(lines) and lines[i].strip() and not re.match(r'^(#|\||!\[|- |\d+\. )',lines[i]):paragraph.append(lines[i].strip());i+=1
  inline(d.add_paragraph(),' '.join(paragraph))
 d.settings.element.append(x('updateFields',val='true'));d.save(out);return {'paragraphs':len(d.paragraphs),'tables':len(d.tables),'images':len(d.inline_shapes)}
if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('--output-dir',type=Path,default=ROOT/'output/documentation');ap.add_argument('--images',type=Path);ap.add_argument('--markdown-only',action='store_true');a=ap.parse_args();text,manifest=assemble();a.output_dir.mkdir(parents=True,exist_ok=True)
 if not a.markdown_only:print(json.dumps(export(text,a.output_dir/'EduFusion_AI_Complete_Project_Documentation.docx',a.images or ROOT/'output/documentation/qa/diagrams')))
 print(json.dumps({'chapters':len(manifest['chapters']),'words':len(text.split()),'markdown_bytes':len(text.encode())}))
