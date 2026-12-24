import sys,glob;from PIL import Image
d,c=sys.argv[1],int(sys.argv[2]);w=int(sys.argv[3]) if len(sys.argv)>3 else 360;f=sorted(glob.glob(d+'/[tf]*.jpg'));c=min(c,len(f));h=w*16//9;s=Image.new('RGB',(c*(w+4),((len(f)-1)//c+1)*(h+4)),'white')
for i,x in enumerate(f): s.paste(Image.open(x).resize((w,h),Image.LANCZOS),((i%c)*(w+4),(i//c)*(h+4)))
s.save(d+'/_sheet.jpg',quality=92);print(len(f),'Bilder ->',d+'/_sheet.jpg',[x.split('/')[-1][1:-4] for x in f] if len(f)<25 else '')
