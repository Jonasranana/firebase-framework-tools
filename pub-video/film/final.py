# Assemblage : image 3D + écran du téléphone + lumière + textes + grain. Usage : final.py <v|s> [images...] (aperçu) ou sans image (vidéo)
import cv2, numpy as np, json, sys, os, subprocess
from multiprocessing import Pool
ICI = os.path.dirname(os.path.abspath(__file__)); F = sys.argv[1]; W, H = (1080, 1920) if F == 'v' else (1080, 1080); COINS = json.load(open(f'{ICI}/coins_{F}.json'))
r = np.random.default_rng(3); PO = [(r.uniform(0, 1), r.uniform(0, 1), r.uniform(5, 24), r.uniform(.05, .22), r.uniform(-.02, .02), r.uniform(-.045, -.012), r.uniform(0, 6)) for _ in range(34)]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); VIG = 1-.34*np.clip(np.hypot((xx/W-.5)*1.15, (yy/H-.5)*1.25)-.28, 0, 1)[..., None]
cl = lambda v: max(0., min(1., v))
def masque(h, w, ray): m = np.zeros((h*2, w*2), np.uint8); R = ray*2; cv2.rectangle(m, (R, 0), (w*2-R, h*2), 255, -1); cv2.rectangle(m, (0, R), (w*2, h*2-R), 255, -1); [cv2.circle(m, c, R, 255, -1) for c in ((R, R), (w*2-R, R), (R, h*2-R), (w*2-R, h*2-R))]; return cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA)
ME = masque(1570, 730, 92)
def image(n):
    cv2.setNumThreads(1); t = n/30
    b = cv2.imread(f'{ICI}/{"pr" if n < 90 else "im"}/{F}_{n:04d}.png', cv2.IMREAD_UNCHANGED)[..., :3].astype(np.float32)/65535
    if b.shape[1] != W: b = np.clip(cv2.resize(b, (W, H), interpolation=cv2.INTER_LANCZOS4), 0, 1)
    if 360 <= n < 472:
        c = np.array(COINS[str(n)], np.float32); M = cv2.getPerspectiveTransform(np.array([[0, 0], [730, 0], [730, 1570], [0, 1570]], np.float32), c); e = cv2.imread(f'{ICI}/tx/e_{n:04d}.png').astype(np.float32)/255
        k = max(1, 730/np.linalg.norm(c[0]-c[1])); e = cv2.GaussianBlur(e, (0, 0), .42*k) if k > 1.1 else e
        a = cv2.warpPerspective(ME.astype(np.float32)/255, M, (W, H), flags=cv2.INTER_LINEAR)[..., None]; e = cv2.warpPerspective(e, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); al = cl((t-11.98)/.25); e = np.clip(e*.96, 0, 1); b = b*(1-a*al)+(1-(1-e)*(1-np.clip(b-.02, 0, 1)*.5))*a*al
    # halo de lumière autour des zones claires
    p = cv2.resize(b, (W//4, H//4), interpolation=cv2.INTER_AREA); s = np.clip((p-.62)/.38, 0, 1)*p; g = .55*cv2.GaussianBlur(s, (0, 0), 7)+.45*cv2.GaussianBlur(s, (0, 0), 26); g = cv2.resize(g, (W, H), interpolation=cv2.INTER_CUBIC)*np.array([.72, .92, 1.1], np.float32); b = 1-(1-np.clip(b, 0, 1))*(1-np.clip(g*(.18 if 360 <= n < 472 else .42), 0, 1))
    # poussières dorées
    f = cl((t-4.5)/.8) if t < 9 else 1
    if f > 0 and n >= 90:
        c = np.zeros((H//2, W//2), np.float32)
        for x, y, q, i, vx, vy, ph in PO:
            X = (x+vx*t+.012*np.sin(t*.9+ph)) % 1.1-.05; Y = (y+vy*t) % 1.1-.05; d = np.zeros_like(c); cv2.circle(d, (int(X*W/2*16), int(Y*H/2*16)), int(q/2*16), 1, -1, cv2.LINE_AA, 4) if q > 5 else 0; c += d*i*(.6+.4*np.sin(t*2.1+ph*3))
        c = cv2.resize(cv2.GaussianBlur(c, (0, 0), 1.3), (W, H))[..., None]*np.array([.35, .72, 1.], np.float32)*f*.62; b = 1-(1-b)*(1-np.clip(c, 0, 1))
    b = b*VIG
    # voile sombre derrière les textes du plan de la pompe à chaleur
    if 270 <= n < 360: k = cl((t-9)/.3); b *= 1-k*.62*np.clip(1-yy/(H*(.42 if F == 'v' else .40)), 0, 1)[..., None]**.75
    if n >= 472 or 360 <= n: b *= 1-.30*np.clip(1-yy/(H*.5), 0, 1)[..., None]
    if F == 's' and n >= 270: b *= 1-.5*np.clip((yy/H-.90)/.10, 0, 1)[..., None]
    # contraste doux, tons froids dans l'ombre
    b = np.clip(b, 0, 1); b = b+.10*(b*b*(3-2*b)-b)
    if n < 4: b *= .55+.15*n
    if 86 <= n < 90: b *= (90-n)/4.5
    if 90 <= n < 97: b *= (n-89)/8
    if n >= 97 and n in (180, 270, 360, 472): b = np.clip(b*1.12, 0, 1)
    x = cv2.imread(f'{ICI}/tx/{F}_{n:04d}.png', cv2.IMREAD_UNCHANGED).astype(np.float32)/255; a = x[..., 3:]
    if a.max() > 0: o = cv2.resize(cv2.GaussianBlur(cv2.resize(a[..., 0], (W//4, H//4), interpolation=cv2.INTER_AREA), (0, 0), 7), (W, H))[..., None]; b *= 1-.42*np.clip(o*1.25, 0, 1); b = b*(1-a)+x[..., :3]*a
    z = np.random.default_rng(n); gr = z.standard_normal((H, W, 1)).astype(np.float32); b = b+gr*.0085*(1-.55*a)*(1.15-b.mean(2, keepdims=True))
    return (np.clip(b, 0, 1)*255+z.random((H, W, 1), np.float32)).clip(0, 255).astype(np.uint8).tobytes()
if __name__ == '__main__':
    os.makedirs(ICI+'/ap', exist_ok=True)
    if len(sys.argv) > 2:
        for n in map(int, sys.argv[2:]): cv2.imwrite(f'{ICI}/ap/{F}_{n:04d}.jpg', np.frombuffer(image(n), np.uint8).reshape(H, W, 3), [1, 95])
    else:
        p = subprocess.Popen(f'ffmpeg -loglevel error -y -f rawvideo -pix_fmt bgr24 -s {W}x{H} -r 30 -i - -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf scale=out_color_matrix=bt709 -movflags +faststart {ICI}/muet_{F}.mp4'.split(), stdin=subprocess.PIPE)
        with Pool(4) as q:
            for i in q.imap(image, range(600), chunksize=4): p.stdin.write(i)
        p.stdin.close(); print(F, 'vidéo', p.wait())
