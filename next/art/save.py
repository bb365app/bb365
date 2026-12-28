"""python save.py <out folder> : trims the rendered poses and saves them for the app (transparent webp)"""
import sys,glob,os; from PIL import Image
D=sys.argv[1]; MAXH=dict(squat=1000,cross=900)
def put(im,n,h=1100):
    a=im.getchannel('A').point(lambda v:255 if v>10 else 0); im=im.crop(a.getbbox()); im=im.resize((round(im.width*h/im.height),h),Image.LANCZOS) if im.height>h else im; im.save(f'{D}/{n}.webp',quality=84,method=6,alpha_quality=90); print(n,im.size,os.path.getsize(f'{D}/{n}.webp')//1024,'KB')
for n in 'open side lat abs blat d212 tri most classic cross physique phyb wheelchair curl squat'.split():
    if os.path.exists(f'out/{n}.png'): put(Image.open(f'out/{n}.png'),n,MAXH.get(n,1100))
if os.path.exists('out/set/80_0_0.png'): put(Image.open('out/set/80_0_0.png'),'film')
