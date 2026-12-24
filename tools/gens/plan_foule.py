# plan vu de dessus : murs, obstacles, tronçons, gens (rouge = devant et en vue)
import json,sys
from PIL import Image, ImageDraw
D=json.load(open(sys.argv[1])); out=sys.argv[2]; K=9; N=len(D); W=760
im=Image.new('RGB',(W*min(4,N),(W+24)*((N+3)//4)),(20,20,20)); 
for i,d in enumerate(D):
    t=Image.new('RGB',(W,W+24),(236,234,228)); g=ImageDraw.Draw(t); cx,cz=d['cam'][0]+d['cam'][2]*22,d['cam'][1]+d['cam'][3]*22
    P=lambda x,z:(W/2+(x-cx)*K,W/2+(z-cz)*K)
    for e in d['aretes']:
        g.line([P(*p) for p in e['p']],fill={'pietonne':(190,215,190),'place':(190,200,230),'passage':(235,200,150)}.get(e['t'],(210,210,205)),width=max(1,int(e['l']*2*K)))
    for a in d['murs']: g.line([P(a[0],a[1]),P(a[2],a[3])],fill=(60,60,60),width=2)
    for o in d['obst']: x,z=P(o[0],o[1]); r=o[2]*K; g.ellipse((x-r,z-r,x+r,z+r),fill=(120,150,110))
    for q in d['gens']:
        x,z=P(q[0],q[1]); r=0.28*K; c={'assis':(40,90,220),'cercle':(150,60,190),'attend':(230,140,30)}.get(q[3],(200,40,40) if q[4] else (150,150,150)); g.ellipse((x-r,z-r,x+r,z+r),fill=c)
        import math; g.line((x,z,x+math.sin(q[2])*0.6*K,z+math.cos(q[2])*0.6*K),fill=c,width=2)
    x,z=P(d['cam'][0],d['cam'][1]); g.polygon([(x,z),(x+(d['cam'][2]+d['cam'][3]*0.5)*60,z+(d['cam'][3]-d['cam'][2]*0.5)*60),(x+(d['cam'][2]-d['cam'][3]*0.5)*60,z+(d['cam'][3]+d['cam'][2]*0.5)*60)],outline=(0,0,0)); x,z=P(*d['j']); g.ellipse((x-4,z-4,x+4,z+4),fill=(0,0,0))
    g.rectangle((0,W,W,W+24),fill=(0,0,0)); g.text((6,W+5),d['txt'],fill=(255,255,255)); im.paste(t,(W*(i%4),(W+24)*(i//4)))
im.save(out,quality=88)
