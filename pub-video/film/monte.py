# Reconstruit toutes les images d'un plan à partir des images clés et de la géométrie exacte. Usage : monte.py <v|s> <plans>
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import OpenEXR, cv2, numpy as np, json, sys, time
from multiprocessing import Pool
ICI = os.path.dirname(os.path.abspath(__file__)); PL = {'B': (3, 6), 'C': (6, 9), 'D': (9, 12), 'E': (12, 15.75), 'F': (15.75, 20)}
def pos(F, n):
    p = OpenEXR.File(f'{ICI}/pos/{F}_{n:04d}.exr').parts[0].channels; p = (next(iter(p.values())).pixels[..., :3] if len(p) == 1 else np.stack([p[c].pixels for c in 'RGB'], -1)).astype(np.float32); vide = p[..., 0] < 1; return p-200, vide, np.load(f'{ICI}/pos/{F}_{n:04d}.npy')
def loin(p, vide, m, W, H):
    if vide.any():
        i = np.linalg.inv(m); y, x = np.nonzero(vide); a = np.stack([(x+.5)/W*2-1, 1-(y+.5)/H*2], 1)
        g = lambda z: (lambda q: q[:, :3]/q[:, 3:])(np.c_[a, np.full(len(a), z), np.ones(len(a))] @ i.T)
        n, f = g(-1.), g(.5); d = f-n; d /= np.linalg.norm(d, axis=1, keepdims=True); p[vide] = n+d*4000
    return p
CLE = {}
def cle(F, k):
    if (F, k) not in CLE:
        if len(CLE) > 2: CLE.pop(next(iter(CLE)))
        im = cv2.imread(f'{ICI}/cle/{F}_{k:04d}.png', cv2.IMREAD_UNCHANGED)[..., :3].astype(np.float32)/65535; p, v, m = pos(F, k); H, W = v.shape; p = loin(p, v, m, W, H); c = np.linalg.inv(m); CLE[F, k] = (im, p, m)
    return CLE[F, k]
def image(a):
    F, n, k0, k1 = a; cv2.setNumThreads(1); sortie = f'{ICI}/im/{F}_{n:04d}.png'
    p, v, m = pos(F, n); H, W = v.shape; p = loin(p, v, m, W, H); w = 0 if k1 == k0 else (n-k0)/(k1-k0); R = []; Q = []
    for k, poids in ((k0, 1-w), (k1, w)):
        if poids <= 0: continue
        im, pk, mk = cle(F, k); h = np.einsum('ij,yxj->yxi', mk[:, :3], p)+mk[:, 3]; z = h[..., 3]; x = ((h[..., 0]/z*.5+.5)*W-.5).astype(np.float32); y = ((.5-h[..., 1]/z*.5)*H-.5).astype(np.float32)
        c = cv2.remap(im, x, y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); r = cv2.remap(pk, x, y, cv2.INTER_NEAREST, borderMode=cv2.BORDER_CONSTANT, borderValue=(9e5,)*3)
        zr = np.einsum('j,yxj->yx', mk[3, :3], r)+mk[3, 3]; e = np.abs(zr-z)/np.maximum(np.abs(z), .1); ok = np.clip(1-(e-.012)/.02, 0, 1).astype(np.float32); dedans = ((x > -2) & (x < W+1) & (y > -2) & (y < H+1)).astype(np.float32)
        ok = cv2.GaussianBlur(cv2.erode(ok*dedans, np.ones((3, 3))), (0, 0), 1.6); R.append(c); Q.append(poids*(ok+.004*dedans+1e-5))
    s = sum(Q); o = sum(r*(q/s)[..., None] for r, q in zip(R, Q)); o = np.clip(o, 0, 1)
    f = f'{ICI}/fan/{F}_{n:04d}'
    if os.path.exists(f+'.json'):
        x0, y0, x1, y1 = json.load(open(f+'.json')); g = cv2.imread(f+'.png', cv2.IMREAD_UNCHANGED)[..., :3].astype(np.float32)/65535; hh, ww = g.shape[:2]
        yy, xx = np.mgrid[0:hh, 0:ww]; d = np.hypot((xx+.5)/ww*2-1, (yy+.5)/hh*2-1); al = np.clip((.985-d)/.10, 0, 1)[..., None].astype(np.float32); X0, Y0 = max(0, x0), max(0, y0)
        o[Y0:Y0+hh, X0:X0+ww] = o[Y0:Y0+hh, X0:X0+ww]*(1-al)+g*al
    cv2.imwrite(sortie, (o*65535).astype(np.uint16), [cv2.IMWRITE_PNG_COMPRESSION, 1])
if __name__ == '__main__':
    F, plans = sys.argv[1:3]; os.makedirs(ICI+'/im', exist_ok=True); T = []; seul = set(map(int, sys.argv[3:]))
    for k in plans:
        a, b = round(PL[k][0]*30), round(PL[k][1]*30)-1; ks = sorted({*range(a, b, 15), b})
        for n in range(a, b+1):
            if seul and n not in seul: continue
            k0 = max(q for q in ks if q <= n); k1 = min(q for q in ks if q >= n); T.append((F, n, k0, k1))
    t = time.time()
    with Pool(int(os.environ.get('NP', 3))) as p: list(p.imap(image, T, chunksize=5))
    print(len(T), 'images', round(time.time()-t))
