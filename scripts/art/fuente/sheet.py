from PIL import Image, ImageDraw, ImageFont
def sheet(items,path,cell=64,cols=5,scale=5,title=None,bg=(142,196,86),txt=(40,70,40)):
    F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
    B=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',22)
    cw=cell*scale; ch=cell*scale+22; rows=(len(items)+cols-1)//cols; top=44 if title else 0
    im=Image.new('RGB',(cw*cols,ch*rows+top),bg); d=ImageDraw.Draw(im)
    if title: d.text((14,10),title,font=B,fill=txt)
    for i,(n,s) in enumerate(items):
        x=i%cols*cw; y=i//cols*ch+top
        big=s.resize((s.width*scale,s.height*scale),Image.NEAREST)
        im.paste(big,(x+(cw-big.width)//2,y+(cell*scale-big.height)),big)
        d.text((x+cw//2,y+cell*scale+4),n.replace('_',' '),font=F,fill=txt,anchor='ma')
    im.save(path)
