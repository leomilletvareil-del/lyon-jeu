import sys; sys.path.insert(0,'/home/claude/lyon-jeu/tools/gens')
from commun import *; from apercu import rendu; from PIL import Image
def coul(i,b):
    C=np.full((len(b['P']),3),.5)
    for pg,n in ((0,'body'),(1,'head'),(2,'opacity')):
        f=BRUT+f'tex/{i}_{n}_c.webp'
        if not os.path.exists(f): continue
        im=np.array(Image.open(f).convert('RGB').resize((1024,1024)))/255.; m=b['page']==pg; u=np.clip((b['uv'][m]*1023).astype(int),0,1023); C[m]=im[u[:,1],u[:,0]]
    for pg,c in ((3,(.7,.15,.15)),(4,(.35,.3,.25)),(5,(.2,.25,.35)),(6,(.35,.38,.28))): C[b['page']==pg]=c
    return C
def montre(ids,out,opts=None,vues=(0.5,1.6,3.6),**k):
    R=[]
    for i in ids:
        b=dict(np.load(BRUT+f'etape/{i}.npz')); C=coul(i,b); t=b['tri']; o=b['opt'][t[:,0]]; ca=b['cache'][t].min(1)
        op=opts if opts is not None else set(range(8))
        keep=np.isin(o,list({0}|set(op))); 
        for bit,opn in ((1,1),(2,3)):
            if opn in op: keep&=~((ca&bit)>0)
        R.append(np.vstack([rendu(b['P'],b['N'],t[keep],C,v,**k) for v in vues]) if k.get('S',420)<300 else np.hstack([rendu(b['P'],b['N'],t[keep],C,v,**k) for v in vues]))
    Image.fromarray(np.hstack(R) if len(R)<4 else np.vstack([np.hstack(R[:len(R)//2]),np.hstack(R[len(R)//2:len(R)//2*2])])).save(out,quality=90)
if __name__=='__main__': montre(sys.argv[2].split(','),sys.argv[1],set(map(int,sys.argv[3].split(','))) if len(sys.argv)>3 and sys.argv[3] else set())
