import sys
from PIL import Image,ImageDraw
n=int(sys.argv[1]);C=3;W,H=330,215;R=(n+C-1)//C;o=Image.new('RGB',(W*2*C,H*R));d=ImageDraw.Draw(o)
for i in range(n):
    for k in(0,1):o.paste(Image.open(f'/tmp/hv{i:02d}{k}.png').convert('RGB').resize((W,H)),((i%C)*2*W+k*W,i//C*H))
    d.text(((i%C)*2*W+4,i//C*H+4),str(i),fill=(255,255,0),font_size=26)
o.save(sys.argv[2],quality=85)
