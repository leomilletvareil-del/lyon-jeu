"""Fabrique les réseaux libres utilisés (SegFormer façade, Real-ESRGAN compact) en ONNX à partir des poids publiés, sans installer torch.
  python3 tools/facades/reseaux.py   -> /home/claude/raw/eq_photo/modeles/{cmp,b0,esr}.onnx"""
import sys, zipfile, pickle, struct, json, collections, numpy as np
M = '/home/claude/raw/eq_photo/modeles/'
sys.path.append('/home/claude/raw/eq_photo/py')

# ---------- lecture des poids (dépicklage restreint : seuls les tenseurs sont acceptés)
def lit_pth(p):
    z = zipfile.ZipFile(p); base = [n for n in z.namelist() if n.endswith('data.pkl')][0][:-8]
    T = dict(FloatStorage=np.float32, LongStorage=np.int64, HalfStorage=np.float16, IntStorage=np.int32, BoolStorage=np.bool_)
    def rebuild(st, off, taille, pas, *a):
        d = np.frombuffer(z.read(base + 'data/' + st[1]), T[st[0]])
        return np.ascontiguousarray(np.lib.stride_tricks.as_strided(d[off:], taille, [s * d.itemsize for s in pas])).copy() if taille else d[off:off + 1].copy()
    class U(pickle.Unpickler):
        def find_class(s, m, n):
            if n == '_rebuild_tensor_v2': return rebuild
            if m == 'torch' and n in T: return n
            if n == 'OrderedDict': return collections.OrderedDict
            if n == '_rebuild_parameter': return lambda d, *a: d
            raise pickle.UnpicklingError(f'{m}.{n} refusé')
        def persistent_load(s, i): return (i[1], i[2])
    return U(z.open(base + 'data.pkl')).load()
def lit_safe(p):
    b = open(p, 'rb').read(); n = struct.unpack('<Q', b[:8])[0]; h = json.loads(b[8:8 + n]); D = {'F32': np.float32, 'I64': np.int64}
    return {k: np.frombuffer(b[8 + n + v['data_offsets'][0]:8 + n + v['data_offsets'][1]], D[v['dtype']]).reshape(v['shape']) for k, v in h.items() if k != '__metadata__'}

import onnx
from onnx import helper as H, numpy_helper as N, TensorProto as TP
class G:
    def __init__(s): s.n, s.i, s.k = [], {}, 0
    def c(s, a, nom=None):
        nom = nom or f'c{len(s.i)}'; s.i[nom] = N.from_array(np.asarray(a), nom); return nom
    def o(s, op, *e, **a): s.k += 1; r = f't{s.k}'; s.n.append(H.make_node(op, [x if isinstance(x, str) else s.c(x) for x in e], [r], **a)); return r
    def ecrit(s, sortie, p, entree=('N', 3, 'H', 'W')):
        g = H.make_graph(s.n, 'g', [H.make_tensor_value_info('x', TP.FLOAT, entree)], [H.make_tensor_value_info(sortie, TP.FLOAT, None)], list(s.i.values()))
        onnx.save(H.make_model(g, opset_imports=[H.make_opsetid('', 20)], ir_version=9), p)
I = lambda *a: np.array(a, np.int64)

def segformer(w, p, tetes=(1, 2, 5, 8), sr=(8, 4, 2, 1), prof=(2, 2, 2, 2)):
    g = G(); f = lambda n: w[n].astype(np.float32); E = 'segformer.encoder.'
    lin = lambda x, n: g.o('Add', g.o('MatMul', x, f(n + '.weight').T.copy()), f(n + '.bias'))
    ln = lambda x, n, e=1e-6: g.o('LayerNormalization', x, f(n + '.weight'), f(n + '.bias'), axis=-1, epsilon=e)
    x = 'x'; sorties = []
    for i in range(4):
        P = f'{E}patch_embeddings.{i}.'; W = f(P + 'proj.weight'); k = W.shape[2]; C = W.shape[0]; st = 4 if i == 0 else 2
        x = g.o('Conv', x, W, f(P + 'proj.bias'), strides=[st, st], pads=[k // 2] * 4, kernel_shape=[k, k]); forme = g.o('Shape', x)
        plat = lambda x: g.o('Transpose', g.o('Reshape', x, I(0, C, -1)), perm=[0, 2, 1])
        carre = lambda x: g.o('Reshape', g.o('Transpose', x, perm=[0, 2, 1]), forme)
        x = ln(plat(x), P + 'layer_norm')
        for j in range(prof[i]):
            Q = f'{E}block.{i}.{j}.'; t = tetes[i]; d = C // t; y = ln(x, Q + 'layer_norm_1'); z = y
            if sr[i] > 1:
                z = g.o('Conv', carre(y), f(Q + 'attention.self.sr.weight'), f(Q + 'attention.self.sr.bias'), strides=[sr[i]] * 2, kernel_shape=[sr[i]] * 2); z = ln(plat(z), Q + 'attention.self.layer_norm')
            v = lambda a, n, perm: g.o('Transpose', g.o('Reshape', lin(a, Q + 'attention.self.' + n), I(0, -1, t, d)), perm=perm)
            q, k_, va = v(y, 'query', [0, 2, 1, 3]), v(z, 'key', [0, 2, 3, 1]), v(z, 'value', [0, 2, 1, 3])
            a = g.o('Softmax', g.o('Mul', g.o('MatMul', q, k_), np.float32(d ** -.5)), axis=-1)
            y = g.o('Reshape', g.o('Transpose', g.o('MatMul', a, va), perm=[0, 2, 1, 3]), I(0, -1, C))
            x = g.o('Add', x, lin(y, Q + 'attention.output.dense'))
            # bloc convolutif : les deux couches denses en convolutions 1x1, tout reste rangé en images (mêmes calculs, quatre fois moins de transpositions)
            cv = lambda x, n: g.o('Conv', x, f(n + '.weight')[:, :, None, None].copy(), f(n + '.bias'), kernel_shape=[1, 1]); W = f(Q + 'mlp.dwconv.dwconv.weight'); e = W.shape[0]
            y = g.o('Conv', cv(carre(ln(x, Q + 'layer_norm_2')), Q + 'mlp.dense1'), W, f(Q + 'mlp.dwconv.dwconv.bias'), group=e, pads=[1] * 4, kernel_shape=[3, 3])
            x = g.o('Add', x, plat(cv(g.o('Gelu', y), Q + 'mlp.dense2')))
        x = ln(x, f'{E}layer_norm.{i}'); x = carre(x); sorties.append((x, C, forme))
    # tête : la convolution 1x1 qui mélange les 4 niveaux est linéaire, comme l'agrandissement ; on la passe avant l'agrandissement, à la résolution de chaque niveau, normalisation comprise (même résultat, un tiers de temps en moins)
    B = 'decode_head.batch_norm.'; ech = f(B + 'weight') / np.sqrt(f(B + 'running_var') + 1e-5); Fu = f('decode_head.linear_fuse.weight')[:, :, 0, 0]; biais = f(B + 'bias') - f(B + 'running_mean') * ech; niv = []
    for i, (x, C, forme) in enumerate(sorties):
        k = 3 - i; Fi = Fu[:, k * 256:(k + 1) * 256] * ech[:, None]; biais = biais + Fi @ f(f'decode_head.linear_c.{i}.proj.bias'); niv.append(Fi @ f(f'decode_head.linear_c.{i}.proj.weight'))
    y = None
    for i in (3, 2, 1, 0):                                       # du plus grossier au plus fin, un doublement à la fois
        x, C, forme = sorties[i]; z = g.o('Conv', x, niv[i][:, :, None, None].copy(), kernel_shape=[1, 1]) if i else g.o('Conv', x, niv[i][:, :, None, None].copy(), biais.astype(np.float32), kernel_shape=[1, 1])
        if y is not None: y = g.o('Resize', y, '', '', g.o('Concat', g.o('Slice', g.o('Shape', y), I(0), I(2)), g.o('Slice', forme, I(2), I(4)), axis=0), mode='linear', coordinate_transformation_mode='half_pixel'); z = g.o('Add', z, y)
        y = z
    y = g.o('Relu', y); trait = y; y = g.o('Conv', y, f('decode_head.classifier.weight'), f('decode_head.classifier.bias'))
    g.ecrit(y, p); return trait

def esrgan(w, p):
    """Real-ESRGAN « general x4v3 » : 34 convolutions, agrandissement ×4 (BSD-3)"""
    w = w.get('params', w); g = G(); x = 'x'; n = sorted({int(k.split('.')[1]) for k in w})
    for i in n:
        a = w[f'body.{i}.weight'].astype(np.float32)
        x = g.o('Conv', x, a, w[f'body.{i}.bias'].astype(np.float32), pads=[1] * 4, kernel_shape=[3, 3]) if a.ndim == 4 else g.o('PRelu', x, a.reshape(-1, 1, 1))
    x = g.o('DepthToSpace', x, blocksize=4, mode='CRD')
    g.ecrit(g.o('Add', x, g.o('Resize', 'x', '', np.array([1, 1, 4, 4], np.float32), mode='nearest', coordinate_transformation_mode='asymmetric', nearest_mode='floor')), p)

if __name__ == '__main__':
    segformer(lit_pth(M + 'cmp/pytorch_model.bin'), M + 'cmp3.onnx')
    import onnxruntime as ort, time
    for n, t in (('cmp2', 512), ('cmp3', 512)):
        s = ort.InferenceSession(M + n + '.onnx', providers=['CPUExecutionProvider']); t0 = time.time(); r = s.run(None, {'x': np.zeros((1, 3, t, t), np.float32)})[0]; print(n, r.shape, round(time.time() - t0, 2), 's')
