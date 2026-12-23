import sys; sys.path.insert(0,'/home/claude/lyon-jeu/tools/gens')
from commun import *
from PIL import Image
S=512; COL=np.array([[230,25,75],[60,180,75],[255,225,25],[0,130,200],[245,130,48],[145,30,180],[70,240,240],[240,50,230],[210,245,60],[250,190,190]],np.uint8)
def part_img(i,S=S):
    n,R,p=lit_brut(i); b=next(q for q in p if q['mat']=='body')
    G=[]
    for x in n:
        x=x.replace('Bip01 ',''); 
        G.append(5 if 'Finger' in x or 'Hand' in x else 1 if any(k in x for k in('Clavicle','Spine1','Spine2','Neck')) or x=='Head' else 2 if 'Arm' in x or 'Forearm' in x else 3 if x in('Pelvis','Spine') else 4)
    G=np.array(G); W=np.zeros((len(b['P']),6)); 
    for k in range(4): np.add.at(W,(np.arange(len(W)),G[b['J'][:,k]]),b['w'][:,k])
    t=W[b['tri']].sum(1).argmax(1); return dessine_uv(b['uv'],b['tri'],t,S),b
if __name__=='__main__':
    ids=sys.argv[2:] or CHOISIS      # _grappes.py [page] [id…]
    for pg in ([int(sys.argv[1])*6] if len(sys.argv)>1 else range(0,len(ids),6)):
        A=np.zeros((2*S,6*S//1,3),np.uint8)
        for c,i in enumerate(ids[pg:pg+6]):
            part,b=part_img(i); im=np.array(Image.open(BRUT+f'tex/{i}_body_c.webp').convert('RGB').resize((S,S),Image.BOX))
            lab=cv2.cvtColor(im,cv2.COLOR_RGB2LAB).astype(np.float32); X=lab*np.array([.55,1.3,1.3],np.float32); m=(part>0)&(part<6)
            cv2.setRNGSeed(7); _,l,ctr=cv2.kmeans(X[m][::3],9,None,(3,40,.5),4,cv2.KMEANS_PP_CENTERS)
            ctr=ctr[np.argsort(ctr[:,0])]; L=((X[:,:,None]-ctr[None,None])**2).sum(3).argmin(2)
            np.save(BRUT+f'tex/{i}_ctr.npy',ctr); v=COL[L]; v[~m]=0; v=(v*.75).astype(np.uint8)
            for k in range(9):
                mm=((L==k)&m).astype(np.uint8); 
                if mm.sum()<150: continue
                nn,cc,st,ce=cv2.connectedComponentsWithStats(cv2.morphologyEx(mm,cv2.MORPH_OPEN,np.ones((3,3))))
                for z in np.argsort(-st[1:,4])[:3]+1:
                    if st[z,4]>250: 
                        d=cv2.distanceTransform((cc==z).astype(np.uint8),cv2.DIST_L2,3); y,x=np.unravel_index(d.argmax(),d.shape); cv2.putText(v,str(k),(x-7,y+7),0,.6,(255,255,255),2)
            cv2.putText(im,i,(4,14),0,.45,(255,255,255),1); A[:S,c*S:(c+1)*S]=im; A[S:,c*S:(c+1)*S]=v
        Image.fromarray(A).resize((6*340,2*340),Image.LANCZOS).save(f'/home/claude/raw/eq_gens/gr_{pg//6}.jpg',quality=88)
