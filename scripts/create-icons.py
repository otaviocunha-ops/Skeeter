"""Original PNG icon masters, vectorized with potrace. No stock icon library."""
from PIL import Image,ImageDraw,ImageFilter,ImageChops,ImageOps
from pathlib import Path
import subprocess
out=Path(__file__).resolve().parents[1]/'public/icons';out.mkdir(exist_ok=True)
S=16
icons={
'queue':[[(5,6),(20,6)],[(5,12),(16,12)],[(5,18),(12,18)]],
'library':[[(4,5),(4,20),(9,20),(9,5),(4,5)],[(13,4),(17,3),(21,19),(17,20),(13,4)]],
'settings':[[(4,7),(20,7)],[(4,17),(20,17)]],
'plus':[[(5,12),(19,12)],[(12,5),(12,19)]],
'upload':[[(12,16),(12,3)],[(7,8),(12,3),(17,8)],[(4,15),(4,20),(20,20),(20,15)]],
'arrow':[[(4,12),(20,12)],[(14,6),(20,12),(14,18)]],
'search':[[(16,16),(21,21)]],
'grid':[],
'list':[[(8,6),(20,6)],[(8,12),(20,12)],[(8,18),(20,18)]],
'download':[[(12,3),(12,16)],[(7,11),(12,16),(17,11)],[(4,17),(4,21),(20,21),(20,17)]],
'trash':[[(3,6),(21,6)],[(8,6),(8,3),(16,3),(16,6)],[(5,6),(6,21),(18,21),(19,6)],[(10,10),(10,17)],[(14,10),(14,17)]],
'check':[[(4,12),(9,17),(20,6)]],
'close':[[(6,6),(18,18)],[(18,6),(6,18)]],
'back':[[(20,12),(4,12)],[(10,6),(4,12),(10,18)]],
'link':[[(8,16),(16,8)]],
'play':[[(8,5),(19,12),(8,19),(8,5)]],
'retry':[[(18,4),(20,9),(15,9)]],
'sun':[[(12,2),(12,4)],[(12,20),(12,22)],[(2,12),(4,12)],[(20,12),(22,12)],[(5,5),(6,6)],[(18,18),(19,19)],[(5,19),(6,18)],[(18,6),(19,5)]],
'moon':[],
'system':[[(9,21),(15,21)],[(12,17),(12,21)]],
'file':[[(5,3),(14,3),(20,9),(20,21),(5,21),(5,3)],[(14,3),(14,9),(20,9)],[(9,13),(16,13)],[(9,17),(15,17)]],
'shield':[[(12,2),(21,6),(20,14),(17,19),(12,22),(7,19),(4,14),(3,6),(12,2)],[(8,12),(11,15),(16,9)]],
'copy':[[(8,7),(8,21),(20,21),(20,7),(8,7)],[(16,3),(4,3),(4,17)]]}
for name,lines in icons.items():
 im=Image.new('RGB',(384,384),'white');d=ImageDraw.Draw(im)
 def line(pts):
  coords=[(int(x*S),int(y*S)) for x,y in pts];d.line(coords,fill='black',width=26,joint='curve')
  for x,y in [coords[0],coords[-1]]:d.ellipse((x-13,y-13,x+13,y+13),fill='black')
 def ellipse(box):d.ellipse(tuple(int(v*S) for v in box),outline='black',width=26)
 def rect(box,r=2):d.rounded_rectangle(tuple(int(v*S) for v in box),radius=r*S,outline='black',width=26)
 for points in lines:line(points)
 if name=='settings':ellipse((7,4,13,10));ellipse((13,14,19,20))
 if name=='search':ellipse((3,3,18,18))
 if name=='grid':
  for x,y in [(3,3),(14,3),(3,14),(14,14)]:rect((x,y,x+7,y+7),1)
 if name=='list':
  for y in [6,12,18]:d.ellipse((3*S,(y-1)*S,5*S,(y+1)*S),fill='black')
 if name=='link':
  d.arc((3*S,9*S,15*S,21*S),40,230,fill='black',width=26);d.arc((9*S,3*S,21*S,15*S),220,410,fill='black',width=26)
 if name=='retry':d.arc((3*S,3*S,21*S,21*S),35,310,fill='black',width=26)
 if name=='sun':ellipse((7,7,17,17))
 if name=='moon':
  mask=Image.new('L',(384,384),0);md=ImageDraw.Draw(mask);md.ellipse((3*S,3*S,21*S,21*S),fill=255);md.ellipse((9*S,0,24*S,15*S),fill=0);im=ImageOps.invert(ImageChops.subtract(mask,mask.filter(ImageFilter.MinFilter(25)))).convert('RGB')
 if name=='system':rect((2,3,22,17))
 im.save(out/f'{name}.png');im.convert('1').save(out/f'{name}.pbm');subprocess.run(['potrace',str(out/f'{name}.pbm'),'-s','-o',str(out/f'{name}.svg'),'--turdsize','8','--opttolerance','0.3'],check=True);(out/f'{name}.pbm').unlink()
print(f'{len(icons)} original PNG and SVG icons')
