"""Assemble the full Markdown report and export its complete editable DOCX."""
import argparse,json,re
from datetime import datetime
from pathlib import Path
from docx import Document
from docx.shared import Inches,Pt,RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]
REPO='https://github.com/GraduationGroup101/EduFusion-AI/blob/'
AR=re.compile('[؀-ۿ]')
W=6.27
def parts(m):
 """Numbered chapters followed by lettered appendices: (heading label, file)."""
 return [(str(i),f) for i,f in enumerate(m['chapters'],1)]+[('Appendix '+chr(65+i)+':',f) for i,f in enumerate(m['appendices'])]
def assemble():
 m=json.loads((ROOT/'scripts/documentation/manifest.json').read_text(encoding='utf-8'));files=[f for _,f in parts(m)];index={};blocks=[]
 def ref(match,source,sources):
  label,target=match[1],match[2]
  if target.startswith(('http:','https:','#')):return match[0]
  rel=(source.parent/target.split('#')[0]).resolve().relative_to(ROOT).as_posix()
  if rel in files:return '['+label+'](../../'+rel+')'
  if rel not in sources:sources.append(rel)
  return '['+label+']('+REPO+m['baseline']+'/'+rel+')'
 for label,f in parts(m):
  p=ROOT/f;t=p.read_text(encoding='utf-8');t=re.sub(r'\n\[Documentation index\].*\n?','\n',t)
  ls=t.splitlines();title=ls[0][2:];sources=[];body=[]
  for line in ls[1:]:
   if line.startswith('Sources: '):
    for z in re.finditer(r'\[([^\]]+)\]\(([^)]+)\)',line):ref(z,p,sources)
    continue
   body.append(line)
  t=re.sub(r'(?<!!)\[([^\]]+)\]\(([^)]+)\)',lambda z:ref(z,p,sources),'\n'.join(body).strip())
  # Chapter sections become numbered level-2/level-3 headings (1.2, 1.2.3; A.1 for appendices).
  num=label.split()[-1].rstrip(':');n=[0,0]
  def head(z):
   level=len(z[1])
   if level==2:n[0]+=1;n[1]=0;return '### '+num+'.'+str(n[0])+' '+z[2]
   if level==3:n[1]+=1;return '#### '+num+'.'+str(n[0])+'.'+str(n[1])+' '+z[2]
   return '#'+z[1]+' '+z[2]
  t=re.sub(r'^(#{2,5}) (.+)$',head,t,flags=re.M)
  blocks.append('## '+label+' '+title+'\n\n'+t)
  if sources:index[label+' '+title]=sources
 version,team,supervisor=m['version'],m['team'],m['supervisor'];names=', '.join(x[0] for x in team)
 pre='# '+m['title']+' '+m['document']+'''

## Document information

|  |  |
| --- | --- |
| **Document title** | '''+m['title']+' – '+m['document']+'''|
| **Version** | '''+version+'''|
| **Date of issue** | 29 October 2026 |
| **Status** | Final – submitted for committee evaluation |
| **Prepared by** | '''+names+'''|
| **Supervised by** | '''+supervisor+'''|
| **Issuing organization** | Computer Engineering Department, Faculty of Engineering, Islamic University of Gaza |
| **Distribution** | Graduation Project committee and Computer Engineering Department |
| **Source baseline** | Commit '''+m['baseline'][:7]+''' of GraduationGroup101/EduFusion-AI (Appendix M) |

## Revision history

| Version | Date | Author(s) | Description of change |
| --- | --- | --- | --- |
| '''+version+''' | 29 October 2026 | EduFusion AI team | First issued version, submitted to the Graduation Project committee |

## Abstract

University students track their academic standing, review recorded lectures and prepare for exams with separate, disconnected tools. EduFusion AI combines these tasks in one authenticated, bilingual (Arabic and English) web platform. EduPredict estimates a student's academic risk from submissions and scores, and lets the student test what-if plans without changing academic records. LectureScribe transcribes YouTube lectures and turns a full lecture video into visual study notes: the lecturer's explanation placed beside the slides being explained, lettered to match the text, with key takeaways, review questions and a downloadable PDF. The Quiz Generator builds multiple-choice, true/false and essay questions from an uploaded document; students choose a difficulty level (Easy, Medium or Hard) and the question language, and answer the questions in an interactive practice view. Lecture Study adds grounded lecture chat and quizzes, the Academic Chatbot answers university and course questions, and the Oral Exam provides adaptive ten-minute voice practice with criterion-based feedback. The platform uses a React frontend, an Express gateway that enforces sessions, ownership and usage limits, and PostgreSQL, with the AI modules deployed as separate EduFusion services. Chapter 21 reports the automated test results at the documented baseline and the live functional evaluations of the Quiz Generator and the Oral Exam. Prediction accuracy and educational impact have not yet been evaluated with students; Chapter 4 describes the planned evaluation.

**Keywords:** academic risk prediction, lecture transcription, visual study notes, question generation, oral assessment, bilingual e-learning

## الملخص

يتابع طلاب الجامعات وضعهم الأكاديمي ويراجعون المحاضرات المسجّلة ويستعدّون للاختبارات بأدوات متفرّقة لا يربط بينها شيء. تجمع منصة EduFusion AI هذه المهام في منصة ويب واحدة ثنائية اللغة (العربية والإنجليزية) تتطلب تسجيل الدخول. تقدّر أداة EduPredict مستوى الخطر الأكاديمي للطالب من تسليماته ودرجاته، وتتيح له تجربة خطط «ماذا لو» دون تغيير سجلّه الأكاديمي. وتحوّل أداة LectureScribe محاضرات YouTube إلى نص مكتوب، وتحوّل فيديو المحاضرة كاملًا إلى ملاحظات دراسية مرئية: شرح المحاضِر بجانب الشرائح التي يشرحها، مع أحرف تربط كل نقطة بالنص المقابل، وأهم الخلاصات، وأسئلة مراجعة، وملف PDF قابل للتنزيل. ويولّد «مولّد الاختبارات» أسئلة اختيار من متعدد وصح وخطأ وأسئلة مقالية من ملف يرفعه الطالب، ويختار الطالب مستوى الصعوبة (سهل أو متوسط أو صعب) ولغة الأسئلة، ثم يجيب عنها في وضع تدريب تفاعلي. وتضيف أداة Lecture Study محادثة واختبارات مبنية على نص المحاضرة، ويجيب المساعد الأكاديمي عن أسئلة الجامعة والمقررات، ويوفّر الامتحان الشفوي تدريبًا صوتيًا تكيّفيًا مدته عشر دقائق مع تقييم مبني على معايير. يعرض الفصل 21 نتائج الاختبارات الآلية والتقييم الوظيفي الحي لمولّد الاختبارات والامتحان الشفوي، ويصف الفصل 4 خطة تقييم الأثر التعليمي مع الطلاب.

## Contents

'''
 toc='\n'.join('- ['+b.splitlines()[0][3:]+'](#'+re.sub(r'[^\w\s-]','',b.splitlines()[0][3:].lower()).replace(' ','-')+')' for b in blocks)
 main=[b for b in blocks if not b.startswith('## Appendix')];appx=[b for b in blocks if b.startswith('## Appendix')];last=str(len(m['chapters'])+1)
 end='## '+last+' Conclusion and future work\n\n### '+last+'''.1 Achievements against the objectives

EduFusion AI brings six learning modules into one authenticated, bilingual workspace: EduPredict, LectureScribe with visual study notes, the Quiz Generator, Lecture Study, the Academic Chatbot and the Oral Exam. Students move from a risk explanation to lecture transcripts and illustrated lecture notes, then practise with generated questions at a chosen difficulty and with adaptive oral questioning on the same material. The gateway enforces sessions, per-account ownership and usage limits for every module, and the automated test suites reported in Chapter 21 pass at the documented baseline.

### '''+last+'''.2 Challenges and lessons learned

Integrating several independently deployed AI services behind one gateway required strict contracts for identity, timeouts and failure handling. Long-running work such as lecture processing and visual notes needed durable job state, so that students keep their results when a service restarts. Voice practice required careful connection management to keep one active session per student.

### '''+last+'''.3 Future work

Future work includes running the planned educational evaluation with students (Chapter 4), measuring EduPredict calibration and fairness, evaluating how well generated questions match each difficulty level, adding dedicated advisor dashboards, completing a formal WCAG 2.2 accessibility audit and load testing the deployed services.

## References

This report follows these documentation and engineering frameworks. Academic references for the related work are listed in Chapter 2.

- [Diataxis](https://diataxis.fr/): documentation types (tutorials, how-to guides, reference and explanation).
- [arc42](https://arc42.org/): architecture documentation structure.
- [C4 model](https://c4model.com/): context, container and component views.
- [OpenAPI 3.1.0](https://spec.openapis.org/oas/v3.1.0.html): HTTP reference format.
- [OWASP ASVS 5.0](https://asvs.owasp.org/): security review categories.
- [NIST AI RMF](https://www.nist.gov/itl/ai-risk-management-framework): AI evaluation and risk framing.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): accessibility criteria.
- [Model Cards for Model Reporting](https://arxiv.org/abs/1810.03993): model transparency reporting.

'''
 tail='## Appendix '+chr(65+len(m['appendices']))+': Source file index and build record\n\n### '+chr(65+len(m['appendices']))+'''.1 Build record

| Item | Value |
| --- | --- |
| Repository | GraduationGroup101/EduFusion-AI |
| Source commit | '''+m['baseline']+''' |
| Documentation branch | docs/edufusion-comprehensive-documentation |
| Build | scripts/documentation/build_documentation.py from the chapter list in scripts/documentation/manifest.json |

### '''+chr(65+len(m['appendices']))+'''.2 Source files by chapter

Each chapter was written from the following source and test files at the source commit.

'''
 for chapter,sources in index.items():tail+='**'+chapter+'**\n\n'+'\n'.join('- ['+s+']('+REPO+m['baseline']+'/'+s+')' for s in sources)+'\n\n'
 report=pre+toc+'\n\n'+'\n\n'.join(main)+'\n\n'+end+'\n\n'.join(appx)+'\n\n'+tail
 out=ROOT/'docs/official/EDUFUSION_PROJECT_DOCUMENTATION.md';out.parent.mkdir(parents=True,exist_ok=True);out.write_text(report,encoding='utf-8');return report,m

def x(tag,**attrs):
 e=OxmlElement('w:'+tag)
 for k,v in attrs.items():e.set(qn('w:'+k),str(v))
 return e

def rtl(p):
 p._p.get_or_add_pPr().append(x('bidi'));p.alignment=WD_ALIGN_PARAGRAPH.RIGHT
 for r in p.runs:r._r.get_or_add_rPr().append(x('rtl'));r.font.name='Arial';r.font.size=Pt(11)

def inline(p,text):
 for m in re.finditer(r'\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|([^\[*`]+|.)',text):
  if m[1]:
   h=OxmlElement('w:hyperlink');target=m[2]
   if target.startswith('#'):h.set(qn('w:anchor'),target[1])
   else:
    from docx.opc.constants import RELATIONSHIP_TYPE as RT
    if target.startswith('../../docs/'):target=REPO+'docs/edufusion-comprehensive-documentation/'+target[6:]
    h.set(qn('r:id'),p.part.relate_to(target,RT.HYPERLINK,is_external=True))
   r=x('r');pr=x('rPr');pr.append(x('color',val='087F75'));pr.append(x('u',val='single'));r.append(pr);t=x('t');t.text=m[1].replace(chr(96),'');t.set(qn('xml:space'),'preserve');r.append(t);h.append(r);p._p.append(h)
  elif m[4]:r=p.add_run(m[4]);r.font.name='Consolas';r.font.size=Pt(9.5)
  else:
   r=p.add_run(m[3] or m[5] or '');r.bold=bool(m[3])
 if AR.search(text):rtl(p)

def field(p,instruction,display=''):
 p.add_run()._r.append(x('fldChar',fldCharType='begin'));r=p.add_run();e=x('instrText');e.set(qn('xml:space'),'preserve');e.text=' '+instruction+' ';r._r.append(e)
 p.add_run()._r.append(x('fldChar',fldCharType='separate'));p.add_run(display);p.add_run()._r.append(x('fldChar',fldCharType='end'))

def numbering(section,fmt):
 pg=section._sectPr.find(qn('w:pgNumType'))
 if pg is None:pg=x('pgNumType');section._sectPr.append(pg)
 pg.set(qn('w:fmt'),fmt);pg.set(qn('w:start'),'1')

def chrome(section,header):
 section.header.is_linked_to_previous=False;section.footer.is_linked_to_previous=False
 h=section.header.paragraphs[0];h.text=header;h.style='Header'
 f=section.footer.paragraphs[0];f.text='';f.alignment=1;field(f,'PAGE')

def plain(d,text,size=None,bold=False,space=6):
 p=d.add_paragraph();p.alignment=1;p.paragraph_format.space_after=Pt(space);r=p.add_run(text);r.bold=bold
 if size:r.font.size=Pt(size)
 return p

def cover(d,m):
 p=d.add_paragraph();p.alignment=1
 for i,logo in enumerate(['iug-logo.jpg','iug-engineering-logo.jpg']):
  if i:p.add_run('\t\t\t\t\t')
  r=p.add_run();r.add_picture(str(ROOT/'docs/official/assets'/logo),width=Inches(1.05))
 for shape,alt in zip(p._p.xpath('.//wp:docPr'),['Islamic University of Gaza logo','Faculty of Engineering logo']):shape.set('descr',alt)
 plain(d,'Islamic University of Gaza',13,True,0);plain(d,'Faculty of Engineering',12,False,0);plain(d,'Computer Engineering Department',12,False,18)
 p=d.add_paragraph();p.alignment=1;p.add_run().add_picture(str(ROOT/'frontend/public/brand/edufusion-mark-alpha.png'),width=Inches(1.25))
 p._p.xpath('.//wp:docPr')[0].set('descr','EduFusion AI logo')
 p=d.add_paragraph(m['title'],'Title');p.alignment=1
 p=d.add_paragraph(m['subtitle'],'Subtitle');p.alignment=1
 plain(d,m['document'],15,True,18)
 plain(d,'Prepared by',11,True,4)
 t=d.add_table(rows=0,cols=2);t.alignment=1
 for name,sid in m['team']:
  c=t.add_row().cells;c[0].width=Inches(2.9);c[1].width=Inches(1.3)
  for cell,v,a in [(c[0],name,0),(c[1],sid,2)]:
   q=cell.paragraphs[0];q.alignment=a;q.paragraph_format.space_after=Pt(1);q.add_run(v).font.size=Pt(11)
 plain(d,'',None,False,4);plain(d,'Supervised by',11,True,2);plain(d,m['supervisor'],11,False,16)
 plain(d,'Technical documentation accompanying the graduation project submitted to the Faculty of Engineering at the Islamic University of Gaza in partial fulfillment of the requirements for the Bachelor of Science degree in Computer Engineering',10,False,16)
 plain(d,'Gaza, Palestine – October 2026',11,False,0)

def table(d,rows):
 plainhead=all(not c for c in rows[0])
 if plainhead:rows=rows[1:]
 n=max(len(r) for r in rows);t=d.add_table(rows=0,cols=n);t.autofit=False;ratios={2:[.30,.70],3:[.35,.24,.41],4:[.25,.36,.15,.24],5:[.15,.22,.20,.22,.21]}.get(n,[1/n]*n)
 head=rows[0][0]
 if head=='Method and path':ratios=[.65,.16,.19]
 elif head=='ID':ratios=[.13,.37,.50]
 elif head=='Column':ratios=[.38,.25,.37]
 elif head=='Variable':ratios=[.29,.42,.13,.16]
 elif head=='Version':ratios=[.12,.20,.26,.42]
 for col,r in zip(t.columns,ratios):col.width=Inches(W*r)
 borders=x('tblBorders')
 for edge in ['top','left','bottom','right','insideH','insideV']:borders.append(x(edge,val='single',sz=4,color='D9D9D9'))
 t._tbl.tblPr.append(borders)
 if any(AR.search(c) for c in rows[0]):t._tbl.tblPr.append(x('bidiVisual'))
 for ri,row in enumerate(rows):
  cells=t.add_row().cells;tr=t.rows[-1]._tr.get_or_add_trPr();tr.append(x('cantSplit'))
  header=ri==0 and not plainhead
  if header:tr.append(x('tblHeader'))
  for ci,cell in enumerate(cells):
   cell.width=Inches(W*ratios[ci]);cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER;tc=cell._tc.get_or_add_tcPr();mar=x('tcMar')
   for edge in ['top','left','bottom','right']:mar.append(x(edge,w=85,type='dxa'))
   tc.append(mar)
   if header or (ri%2==0 and not plainhead) or (plainhead and ci==0):tc.append(x('shd',fill='E2EAE8' if header or plainhead else 'F5F7F6'))
   p=cell.paragraphs[0];p.paragraph_format.space_after=Pt(3);p.paragraph_format.space_before=Pt(3);p.paragraph_format.line_spacing=1.05;inline(p,row[ci] if ci<len(row) else '')
   for run in p.runs:
    run.font.size=Pt(9);run.bold=header or run.bold
 d.add_paragraph().paragraph_format.space_after=Pt(2)

def export(text,out,images,m):
 d=Document();s=d.sections[0];s.page_width=Inches(8.27);s.page_height=Inches(11.69);s.top_margin=s.bottom_margin=Inches(1);s.left_margin=s.right_margin=Inches(1);s.header_distance=s.footer_distance=Inches(.45);s.different_first_page_header_footer=True
 for name,size in [('Normal',11),('Title',30),('Subtitle',14),('Heading 1',18),('Heading 2',14),('Heading 3',12),('Heading 4',11),('Header',9),('Footer',9),('Caption',9.5)]:
  st=d.styles[name];st.font.name='Arial';st.font.size=Pt(size);st.font.color.rgb=RGBColor(0,0,0);st.font.italic=name=='Caption';st.paragraph_format.space_after=Pt(6);st.paragraph_format.line_spacing=1.15
  fonts=st.element.get_or_add_rPr().get_or_add_rFonts()
  for a in ['asciiTheme','hAnsiTheme','eastAsiaTheme','cstheme']:fonts.attrib.pop(qn('w:'+a),None)
  for a in ['ascii','hAnsi','eastAsia','cs']:fonts.set(qn('w:'+a),'Arial')
  if name.startswith('Heading'):st.paragraph_format.keep_with_next=True;st.paragraph_format.space_before=Pt(14);st.font.bold=True
 d.styles['Normal'].element.get_or_add_rPr().append(x('lang',val='en-US',bidi='ar-SA'))
 # Remove inherited title and subtitle rules and theme overrides.
 for style in d.styles:
  for border in list(style.element.xpath('.//w:pBdr')):border.getparent().remove(border)
 c=d.core_properties;c.title=m['title']+' – '+m['document'];c.subject='Graduation Project – Computer Engineering Department, Islamic University of Gaza';c.author='; '.join(x[0] for x in m['team']);c.last_modified_by=c.author;c.comments='';c.keywords='EduFusion AI; graduation project; technical documentation';c.version=m['version'];c.created=c.modified=datetime(2026,10,29);c.revision=1
 cover(d,m)
 s=d.add_section(WD_SECTION.NEW_PAGE);s.different_first_page_header_footer=False;numbering(s,'lowerRoman');header=m['title']+' – '+m['document'];chrome(s,header)
 lines=text.splitlines();i=lines.index('## Document information');figure=0;front=True;appendix=False
 while i<len(lines):
  line=lines[i].strip()
  if not line:i+=1;continue
  if line=='## Contents':
   for title,code in [('Contents','TOC \\o "1-2" \\h \\z \\u'),('List of figures','TOC \\h \\z \\c "Figure"')]:
    d.add_page_break();p=d.add_paragraph();p.paragraph_format.space_after=Pt(12);r=p.add_run(title);r.bold=True;r.font.size=Pt(18);field(d.add_paragraph(),code,title)
   i+=1
   while i<len(lines) and not lines[i].startswith('## '):i+=1
   continue
  hm=re.match(r'^(#{2,5})\s+(.+)',line)
  if hm:
   level=len(hm[1])-1
   # Appendix sections sit one level lower so the contents list stays at chapter depth there.
   if level==1:appendix=hm[2].startswith('Appendix ')
   elif appendix:level=min(level+1,4)
   if level==1 and front and re.match(r'\d+ ',hm[2]):
    front=False;s=d.add_section(WD_SECTION.NEW_PAGE);numbering(s,'decimal');chrome(s,header)
   elif level==1 and not front:d.add_page_break()
   elif level==1 and hm[2] in ['Abstract']:d.add_page_break()
   h=d.add_heading(hm[2],level)
   if AR.search(hm[2]) and not hm[2].startswith("Appendix "):rtl(h)
   i+=1;continue
  im=re.match(r'!\[([^\]]*)\]\(([^)]+)\)',line)
  if im:
   figure+=1;source=images/(Path(im[2]).stem+'.png');w,h=Image.open(source).size;p=d.add_paragraph();p.alignment=1;p.paragraph_format.keep_with_next=True;p.add_run().add_picture(str(source),width=Inches(min(W,7.3*w/h)))
   for shape in p._p.xpath('.//wp:docPr'):shape.set('descr',im[1])
   p=d.add_paragraph(style='Caption');p.alignment=1;p.add_run('Figure ');field(p,'SEQ Figure \\* ARABIC',str(figure));p.add_run(': '+im[1]);i+=1;continue
  if line.startswith('|'):
   rows=[]
   while i<len(lines) and lines[i].strip().startswith('|'):
    row=[c.strip().replace('\\|','|') for c in re.split(r'(?<!\\)\|',lines[i].strip().strip('|'))]
    if not all(re.fullmatch(r':?-+:?',c or '') for c in row):rows.append(row)
    i+=1
   table(d,rows);continue
  if line.startswith('- '):p=d.add_paragraph(style='List Bullet');inline(p,line[2:]);i+=1;continue
  if re.match(r'^\d+\. ',line):p=d.add_paragraph();p.paragraph_format.left_indent=Inches(.25);inline(p,line);i+=1;continue
  paragraph=[line];i+=1
  while i<len(lines) and lines[i].strip() and not re.match(r'^(#|\||!\[|- |\d+\. )',lines[i]):paragraph.append(lines[i].strip());i+=1
  inline(d.add_paragraph(),' '.join(paragraph))
 d.settings.element.append(x('updateFields',val='true'));d.save(out);return {'paragraphs':len(d.paragraphs),'tables':len(d.tables),'images':len(d.inline_shapes),'figures':figure}
if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('--output-dir',type=Path,default=ROOT/'output/documentation');ap.add_argument('--images',type=Path);ap.add_argument('--markdown-only',action='store_true');a=ap.parse_args();text,manifest=assemble();a.output_dir.mkdir(parents=True,exist_ok=True)
 if not a.markdown_only:print(json.dumps(export(text,a.output_dir/'EduFusion_AI_Complete_Project_Documentation.docx',a.images or ROOT/'output/documentation/qa/diagrams',manifest)))
 print(json.dumps({'chapters':len(manifest['chapters']),'appendices':len(manifest['appendices']),'words':len(text.split()),'markdown_bytes':len(text.encode())}))
