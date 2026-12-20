from docx import Document
from docx.table import Table as DT
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph,Table,TableStyle
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.colors import HexColor
from xml.sax.saxutils import escape
doc=Document('docs/Inkwell-React.docx')
c=Canvas('docs/Inkwell-React.pdf',pagesize=(612,792))
c.setTitle('Inkwell project guide')
def text(s,size=12,b=False):
 return Paragraph(escape(s).replace('\n','<br/>'),ParagraphStyle('a',fontName='Times-Bold' if b else 'Times-Roman',fontSize=size,leading=size*1.16))
n=0
for x in doc.iter_inner_content():
 if isinstance(x,DT):
  w=x.columns[0].width/12700
  item=Table([[text(a.text,11,i==0 or j==0) for j,a in enumerate(r.cells)] for i,r in enumerate(x.rows)],colWidths=[w,468-w])
  item.setStyle(TableStyle([('ROWBACKGROUNDS',(0,0),(-1,-1),[HexColor('#eff5ff'),HexColor('#fafafa')]),('BACKGROUND',(0,0),(-1,0),HexColor('#d2e3fa')),('VALIGN',(0,0),(-1,-1),'TOP')]))
 else:
  k=x.style.name
  if k in ('Title','Heading 1'):
   if n:print(n,y);c.showPage()
   n+=1;y=720;c.setFont('Times-Roman',10);c.drawString(72,750,'INKWELL     /     PROJECT DOCUMENTATION');c.drawRightString(540,40,'Inkwell    •    '+str(n))
  if not x.text:
   c.drawImage('react-preview1440.png',72,y-307,460,307);y-=314;continue
  if k=='Heading 2':y-=6
  a=x.text
  if k=='List Number':
   if not 'count' in globals():count=0
   count+=1;a=str(count)+'.  '+a
  item=text(a,{'Heading 1':16,'Title':19,'Heading 2':13,'Caption':10}.get(k,12),k.startswith('Heading') or k=='Title' or bool(x.runs[0].bold))
 _,height=item.wrap(468,720)
 y-=height;item.drawOn(c,72,y);y-=6
print(n,y)
c.save()