import numpy as np, numba as nb, cv2, glob, sys
X0,Z0,NX,NZ=-1280,-2176,2433,3073
@nb.njit
def raster(T,x0,z0,nx,nz,hmax,hmin,pas,mx):
    for t in range(len(T)):
        ax,ay,az=T[t,0]; bx,by,bz=T[t,1]; cx,cy,cz=T[t,2]
        if min(ay,by,cy)<100: continue
        d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz)
        if abs(d)<1e-6: continue
        i0=max(0,int(np.ceil((min(ax,bx,cx)-x0)/pas))); i1=min(nx-1,int(np.floor((max(ax,bx,cx)-x0)/pas)))
        j0=max(0,int(np.ceil((min(az,bz,cz)-z0)/pas))); j1=min(nz-1,int(np.floor((max(az,bz,cz)-z0)/pas)))
        for j in range(j0,j1+1):
            z=z0+j*pas
            for i in range(i0,i1+1):
                x=x0+i*pas
                u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d; v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d; w=1-u-v
                if u>=-1e-4 and v>=-1e-4 and w>=-1e-4:
                    y=u*ay+v*by+w*cy
                    if y>hmax[j,i]: hmax[j,i]=y
                    if y<hmin[j,i]: hmin[j,i]=y
if __name__=='__main__':
    for f in sorted(glob.glob('/home/claude/raw/eq_rues/tin_?.npz')):
        a=f[-5]; T=np.load(f)['t'].astype(np.float64)
        M=np.full((NZ,NX),-1e9); m=np.full((NZ,NX),1e9)
        raster(T,X0,Z0,NX,NZ,M,m,1.0,0)
        ok=M>0; print(a,ok.mean().round(3),(M[ok]-m[ok]).max(),((M-m)[ok]>0.5).sum())
        np.savez('/tmp/r%s.npz'%a,M=M.astype(np.float32),m=m.astype(np.float32))
