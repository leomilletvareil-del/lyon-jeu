"""Range les monuments revenus de la ferme : contrôle chaque modèle, puis le met en place d'un coup ; ensuite rangement.py. python3 recolte.py <dossier>"""
import sys, os, glob, shutil, subprocess, numpy as np
from fabrique import ETAPES, DEST, ICI
R = sys.argv[1]; ok, ko = [], []
for f in sorted(glob.glob(R + '/npz/*.npz')):
    c = os.path.basename(f)[:-4]; g = f'{R}/glb/{c}.glb'
    try:
        z = np.load(f); assert 'format' in z.files and len(z['m_idx']) and len(z['l_idx']) and os.path.getsize(g) > 2000 and open(g, 'rb').read(4) == b'glTF'
        for a, b in ((g, DEST + c + '.glb'), (f, ETAPES + c + '.npz')): shutil.copy(a, b + '.part'); os.replace(b + '.part', b)
        ok.append(c)
    except Exception as e: ko.append((c, str(e)[:80]))
print(len(ok), 'mis en place :', *ok); print('refusés :', *ko) if ko else None
for f in glob.glob(R + '/npz/*.npz') + glob.glob(R + '/glb/*.glb'): os.remove(f)
subprocess.run([sys.executable, os.path.join(ICI, 'rangement.py')])
