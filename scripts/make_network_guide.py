"""Build the shareable guide and an accessible, branded invitation card (no member data)."""
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageOps
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import pypdfium2 as pdfium

root=Path(__file__).resolve().parents[1]
out=root/'output/pdf'
out.mkdir(parents=True,exist_ok=True)
for face,f in [('Work','work-sans-regular'),('WorkBold','work-sans-bold'),('Archivo','archivo-black')]:
    pdfmetrics.registerFont(TTFont(face,str(root/'public/fonts/campaign-5000'/f'{f}.ttf')))
W,H=432,650
navy='#101d44'; ink='#192949'; soft='#475775'; gold='#ffcf55'; paper='#fffdf7'
site='https://www.somosmisioncolombia.com'
path=out/'Guia-Red-5000-Amigos.pdf'
c=canvas.Canvas(str(path),pagesize=(W,H),pageCompression=1)
c.setTitle('Red de los 5000 Amigos | Guía de participación');c.setAuthor('Somos Misión Colombia')
def color(x):return HexColor(x)
def rect(x,y,w,h,fill):
    c.setFillColor(color(fill));c.rect(x,H-y-h,w,h,stroke=0,fill=1)
def text(x,y,t,size=13,face='Work',fill=ink):
    c.setFillColor(color(fill));c.setFont(face,size);c.drawString(x,H-y-size,t)
def para(x,y,t,width=364,size=13,leading=18,fill=soft,face='Work'):
    obj=Paragraph(t,ParagraphStyle('copy',fontName=face,fontSize=size,leading=leading,textColor=color(fill),spaceAfter=0))
    _,h=obj.wrap(width,H);obj.drawOn(c,x,H-y-h);return y+h
def line(x,y,w):
    rect(x,y,w,.7,'#c8d1dc')
def base(pg,label):
    rect(0,0,W,H,paper)
    text(30,22,'SOMOS MISIÓN COLOMBIA',10,'WorkBold')
    c.setFillColor(color(soft));c.setFont('Work',10);c.drawRightString(W-30,H-32,label)
    line(30,46,W-60);line(30,608,W-60)
    text(30,620,'somosmisioncolombia.com',10,'WorkBold')
    c.linkURL(site,(30,14,210,36),relative=0)
    text(369,620,f'{pg} / 3',10,fill=soft)
def entry(n,y,title,body):
    c.setFillColor(color(navy));c.circle(43,H-y-13,13,fill=1,stroke=0)
    c.setFillColor(color(gold));c.setFont('WorkBold',12);c.drawCentredString(43,H-y-17,str(n))
    text(67,y-1,title,16,'WorkBold')
    return para(67,y+23,body,333,12.5,16.5)
def metric(y,number,title,body):
    line(30,y,372)
    text(30,y+13,number,27,'Archivo',navy)
    text(32,y+46,'XP',11,'WorkBold',soft)
    text(124,y+12,title,15,'WorkBold')
    return para(124,y+36,body,276,12.4,16.5)

# 1: Brand artwork and the real search-to-seat path.
base(1,'Guía de participación')
bg=Image.open(root/'public/media/campaign-5000/blue-world.jpg').convert('RGB')
hero=ImageOps.fit(bg,(864,346),centering=(.5,.24))
hero=Image.blend(hero,Image.new('RGB',hero.size,'#0a1536'),.32)
c.drawImage(ImageReader(hero),0,H-229,W,173)
text(30,73,'RED DE LOS',14,'WorkBold',gold)
text(28,91,'5000 Amigos',41,'Archivo','#ffffff')
text(30,155,'Tu iglesia, tu voz y una red que comparte',15,'WorkBold','#ffffff')
text(30,176,'las noticias de Misiones Nacionales.',15,'Work','#ffffff')
text(30,248,'Cómo entrar',25,'Archivo')
assert entry(1,301,'Crea tu cuenta','Entra a somosmisioncolombia.com, toca «Unirme ahora» y registra tu nombre, correo, WhatsApp y contraseña.')<378
assert entry(2,386,'Busca tu congregación','Escribe parte del nombre o del municipio. Compara la ciudad y el distrito antes de elegir: dos sedes pueden llamarse igual.')<467
assert entry(3,474,'Elige cómo participas','Como multiplicador puedes entrar a Noticias. Si eres pastor, solicita la verificación al terminar el registro (ver página 2).')<555
line(30,563,372)
para(30,574,'¿Ya tenías cuenta? Revisa tu iglesia en Mi perfil. Si no coincide, elige la sede correcta del directorio.',372,11,14)
c.showPage()

# 2: Clear authority boundaries and a short introduction to the social feed.
base(2,'Registro y comunidad')
text(30,67,'Si eres pastor',26,'Archivo')
para(30,111,'Ya no necesitas una llave pastoral. Tu contraseña personal sigue protegiendo el acceso a tu cuenta.')
assert entry(1,175,'Solicita la verificación','Elige «Soy pastor» y confirma «Sí, solicito la verificación». Si eliges «No», te registras como multiplicador.')<253
assert entry(2,264,'Participa mientras esperas','Tu solicitud queda pendiente. Puedes compartir publicaciones y participar en misiones sin esperar la aprobación.')<342
assert entry(3,352,'El equipo revisa tu solicitud','Un superadmin contrasta tu identidad y congregación. Si aprueba, tu rol cambia a pastor. Si no, sigues como multiplicador.')<432
rect(0,450,W,144,navy)
text(30,465,'Dentro de la red',17,'Archivo','#ffffff')
para(30,497,'En Noticias puedes reaccionar, comentar, responder y compartir. En Mi perfil puedes subir tu foto y consultar tus logros. El contador de la portada incluye a pastores y multiplicadores activos, una sola vez por persona.',372,12.7,17,'#f6f8ff')
text(30,570,'Ser pastor no da permiso para editar publicaciones.',11,'WorkBold',gold)
c.showPage()

# 3: Three ways of earning points, with exactly-once conditions.
base(3,'Puntos y reconocimientos')
text(30,65,'¿Qué suma XP?',25,'Archivo')
para(30,107,'Los XP miden tu participación. Tu total determina tu puesto en el ranking y te permite subir de nivel.')
assert metric(168,'50','Compartir una publicación','Es la base habitual. La recompensa puede variar por publicación y por bonos. Comparte desde la red y confirma la acción; repetir la misma publicación no vuelve a dar XP.')<280
assert metric(288,'140','Cumplir la misión semanal','Comparte un contenido de la coordinación indicada. Se premia una vez por misión y semana. La nueva semana empieza el lunes, hora de Colombia.')<399
assert metric(406,'400','Invitar con «Uno trae uno»','Comparte el enlace de Mi perfil. Cuando la persona se registra por ese enlace y comparte su primera publicación, tú recibes 400 XP una sola vez por invitado.')<516
line(30,523,372)
para(30,536,'En Mi perfil verás las insignias ganadas y las que faltan. Para recibir avisos y convocatorias, abre WhatsApp desde la portada; puedes silenciar el recordatorio sin perder el enlace.',372,12,16)
c.showPage();c.save()

# A separate portrait card for WhatsApp rather than an illegible screenshot of a guide page.
buf=BytesIO();c=canvas.Canvas(buf,pagesize=(W,540))
c.drawImage(ImageReader(ImageOps.fit(bg,(864,1080))),0,0,W,540)
def cardtext(y,t,size,face='WorkBold',fill='#ffffff'):
    c.setFillColor(color(fill));c.setFont(face,size);c.drawString(33,540-y,t)
cardtext(51,'SOMOS MISIÓN COLOMBIA',12,fill=gold)
cardtext(156,'Red de los',33,'Archivo')
cardtext(220,'5000 Amigos',47,'Archivo')
cardtext(281,'Encuentra tu iglesia. Comparte una',17)
cardtext(305,'publicación. Invita a alguien más.',17)
c.setFillColor(color(gold));c.roundRect(33,120,365,53,10,fill=1,stroke=0)
c.setFillColor(color(navy));c.setFont('WorkBold',17);c.drawCentredString(215,141,'somosmisioncolombia.com')
c.save();doc=pdfium.PdfDocument(buf.getvalue());doc[0].render(scale=2.5).to_pil().save(out/'Invitacion-5000-Amigos.png')
