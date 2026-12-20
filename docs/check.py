import pypdfium2 as pdf
from PIL import Image
d=pdf.PdfDocument('docs/Inkwell-React.pdf')
out=Image.new('RGB',(918,396*((len(d)+2)//3)),'white')
for i,a in enumerate(d):
 t=a.get_textpage().get_text_range()
 print(i+1,t[30:70],t[-45:])
 out.paste(a.render(scale=.5).to_pil(),(306*(i%3),396*(i//3)))
out.save('docs/check.png')
