# Musique et bruitages du film (synthèse, aucun son extérieur). 80 à la minute, 20 s.
import numpy as np, wave, os
SR = 44100; DUR = 20.0; N = int(SR*DUR); rng = np.random.default_rng(4); ICI = os.path.dirname(os.path.abspath(__file__))
sec = {k: np.zeros((N+SR*4, 2)) for k in ('m', 'mr', 's', 'sr')}
f_ = lambda m: 440*2**((m-69)/12)
def pose(b, t0, x, g=1, pan=0, rev=0):
    i = int(t0*SR)
    if i < 0: x = x[-i:]; i = 0
    st = x if x.ndim == 2 else np.stack([x*np.cos((pan+1)*np.pi/4), x*np.sin((pan+1)*np.pi/4)], 1)*1.3
    sec[b][i:i+len(st)] += st[:len(sec[b])-i]*g
    if rev: sec[b+'r'][i:i+len(st)] += st[:len(sec[b])-i]*g*rev
T = lambda d: np.arange(int(d*SR))/SR
def filtre(x, fc, typ='lp', o=2):
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1/SR); h = 1/np.sqrt(1+(f/fc)**(2*o)) if typ == 'lp' else 1/np.sqrt(1+(fc/np.maximum(f, 1e-3))**(2*o)); return np.fft.irfft(X*(h if x.ndim == 1 else h[:, None]), len(x), axis=0)
def bruit(d): return rng.standard_normal(int(d*SR))
def cordes(t0, notes, d, g=1, att=.5, rel=.9, clair=2200):  # section de cordes : 7 voix désaccordées par note
    t = T(d+rel); env = np.minimum(1, t/att)**1.3*np.where(t > d, np.exp(-(t-d)*3.2/rel), 1); 
    for j, m in enumerate(notes):
        L = np.zeros((len(t), 2))
        for v in range(7):
            df = 1+rng.uniform(-.0045, .0045); vib = .0028*np.sin(2*np.pi*rng.uniform(4.6, 5.8)*t+rng.uniform(0, 6))*np.minimum(1, t/.6); ph = 2*np.pi*np.cumsum(f_(m)*df*(1+vib))/SR+rng.uniform(0, 6); x = sum(np.sin(h*ph)/h**1.15 for h in range(1, 13) if h*f_(m) < 9000); p = rng.uniform(-.8, .8); L += np.stack([x*(1-p), x*(1+p)], 1)
        L = filtre(L, clair, o=1); pose('m', t0, L*env[:, None], .0095*g, rev=.55)
def pique(t0, m, g=1, pan=0):  # cordes courtes (ostinato)
    t = T(.42); x = sum(np.sin(2*np.pi*f_(m)*h*(1+q)*t+h)/h**.95 for h in range(1, 14) for q in (-.0025, .0025) if h*f_(m) < 9500); e = np.minimum(1, t/.012)*np.exp(-t*9); pose('m', t0+rng.uniform(-.004, .004), filtre(x*e+filtre(bruit(.42), 2500, 'hp')*.05*np.exp(-t*60), 3200, o=1), .040*g, pan, .45)
def piano(t0, m, g=1, d=2.6, pan=0):  # piano feutré
    t = T(d); f = f_(m); x = sum(np.sin(2*np.pi*f*h*np.sqrt(1+.00035*h*h)*t)*h**-1.7*np.exp(-t*(.9+h*.75)*(f/300)**.35) for h in range(1, 10)); x += filtre(bruit(d), 900)*np.exp(-t*70)*.35; x *= np.minimum(1, t/.006)*np.minimum(1, (d-t)/.2); pose('m', t0, x, .125*g, pan, .6)
def basse(t0, m, d, g=1):
    t = T(d+.3); x = np.sin(2*np.pi*f_(m)*t)+.35*np.sin(4*np.pi*f_(m)*t)+.12*np.sin(6*np.pi*f_(m)*t); pose('m', t0, np.tanh(x*1.2)*np.minimum(1, t/.03)*np.where(t > d, np.exp(-(t-d)*16), 1), .15*g)
def taiko(t0, g=1, f=52, b='m'):
    t = T(1.6); x = np.sin(2*np.pi*(f*t+60*(1-np.exp(-t*26))/26))*np.exp(-t*4.2)+.5*np.sin(2*np.pi*(f*1.6*t))*np.exp(-t*8)+filtre(bruit(1.6), 1400)*np.exp(-t*34)*.9; pose(b, t0, np.tanh(x*1.3), .42*g, 0, .30)
def sub(t0, g=1, d=2.4): t = T(d); pose('m', t0, np.sin(2*np.pi*(34*t+28*(1-np.exp(-t*6))/6))*np.exp(-t*1.7)*np.minimum(1, t/.004), .5*g)
def cloche(t0, m, g=1, pan=0): t = T(3); f = f_(m); x = np.sin(2*np.pi*f*t)*np.exp(-t*1.6)+.35*np.sin(2*np.pi*f*2.756*t)*np.exp(-t*4)+.15*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*8); pose('m', t0, x*np.minimum(1, t/.003), .045*g, pan, .9)
def montee(t0, d, g=1):
    t = T(d); p = t/d; x = filtre(bruit(d), 5200)*.55*p**2.6; x += np.sin(2*np.pi*np.cumsum(180+700*p**2)/SR)*.10*p**2; pose('m', t0, np.stack([x, np.roll(x, 300)], 1), .20*g, rev=.6)
def cymb(t0, g=1): t = T(3.2); x = filtre(bruit(3.2), 3800, 'hp')*np.exp(-t*1.5)*np.minimum(1, t/.02); pose('m', t0, np.stack([x, np.roll(x, 777)], 1), .045*g, rev=.5)
B = .75
# A : ouverture grave
sub(0, .9); taiko(.0, .75, 46); cordes(0, [38, 45, 50], 2.7, 1.1, .7, .6, 900); piano(.02, 38, 1); piano(.02, 26, .9); piano(.75, 57, .55); piano(1.16, 34, 1); taiko(1.16, .8, 44); sub(1.16, .6); piano(1.9, 53, .5); piano(2.25, 52, .55); montee(2.1, .9, .6)
# B : froid, puis tout s'allume à 4,5 s
taiko(3.0, .6, 48); sub(3.0, .7); piano(3.0, 62, .7, pan=.2); piano(3.0, 38, .8); piano(3.375, 69, .5, pan=-.2); piano(3.75, 65, .55); cordes(3.0, [38, 57, 62], 1.4, .7, .5, .5, 1100); montee(3.3, 1.2, 1.1)
taiko(4.5, 1.05); sub(4.5, 1); cymb(4.5, 1.2); cordes(4.5, [46, 58, 62, 65, 69, 74], 1.5, 1.25, .12, .5, 3400); basse(4.5, 34, 1.4); [piano(4.5+i*.02, m, .7) for i, m in enumerate((46, 58, 65, 70, 74))]; [cloche(4.5+i*.1875, m, .7, (-1)**i*.4) for i, m in enumerate((82, 86, 89, 93))]
# C, D, E : l'élan
ac = [(6.0, 2, [50, 57, 62, 65], 38), (7.5, 2, [46, 58, 62, 65], 34), (9.0, 2, [53, 60, 65, 69], 41), (10.5, 2, [48, 60, 64, 67], 36), (12.0, 2, [50, 57, 62, 69], 38), (13.5, 2, [46, 58, 65, 70], 34), (15.0, 1, [48, 60, 65, 67], 36)]
for i, (t0, nb, ch, ba) in enumerate(ac):
    k = .75+.08*i; cordes(t0, [x+(12 if i > 1 else 0) if j else x for j, x in enumerate(ch)], nb*B-.05, .85*k, .18, .4, 2000+350*i); basse(t0, ba, nb*B-.08, .95)
    arp = [ch[1], ch[2], ch[3], ch[2], ch[1]+12, ch[3], ch[2]+0, ch[3]]
    for q in range(nb*4): pique(t0+q*B/4, arp[q % 8]+(12 if i > 3 and q % 2 else 0), (1.0 if q % 4 == 0 else .62)*k, .35 if q % 2 else -.35)
    for q in range(nb): taiko(t0+q*B, (.8 if q == 0 else .42)*k, 50); taiko(t0+q*B+B*.75, .20*k, 70)
    [piano(t0+j*.015, x, .62) for j, x in enumerate([ba, *ch])]
mel = [(6.0, 69), (6.75, 72), (7.5, 74), (8.625, 72), (9.0, 77), (10.125, 76), (10.5, 72), (11.25, 74), (12.0, 81), (12.75, 77), (13.5, 82), (14.25, 81), (15.0, 79), (15.375, 76)]
for i, (t0, m) in enumerate(mel): d = (mel[i+1][0] if i+1 < len(mel) else 15.75)-t0; piano(t0, m, .95, 2.2, .1); cordes(t0, [m], d*.92, 1.15, .10, .35, 4200)
montee(14.4, 1.35, 1.2); [taiko(15.0+i*.09375, .16+.06*i, 60) for i in range(8)]
# F : final
taiko(15.75, 1.25); sub(15.75, 1.2, 3); cymb(15.75, 1.6); cordes(15.75, [41, 53, 60, 65, 69, 72, 77, 81], 2.9, 1.25, .08, 1.3, 4600); basse(15.75, 29, 2.8, 1.1); [piano(15.75+i*.018, m, .8, 4) for i, m in enumerate((29, 41, 53, 60, 65, 69, 77))]
for i, m in enumerate((89, 93, 96, 101)): cloche(15.75+i*.1875, m, .8, (-1)**i*.5)
for t0, m in ((17.25, 72), (17.625, 77), (18.0, 81), (18.375, 84)): piano(t0, m, .6, 3, .15); cloche(t0, m+12, .35)
taiko(17.25, .5); taiko(18.0, .35)
# bruitages
def papier(t0, d, g, fc=2600): t = T(d); e = np.sin(np.pi*np.minimum(1, t/d))**1.4; pose('s', t0, filtre(filtre(bruit(d), fc), 500, 'hp')*e*(1+.5*filtre(bruit(d), 40)*4), g, rev=.25)
def tac(t0, f, g): t = T(.09); pose('s', t0, np.sin(2*np.pi*f*t)*np.exp(-t*75)+filtre(bruit(.09), 3000)*np.exp(-t*160)*.5, g, rev=.25)
papier(.25, .40, .10, 5200); papier(.78, .42, .30, 1500); taiko(1.15, .35, 80, 's'); papier(1.12, .18, .28); papier(1.45, .40, .10, 5200)
for i in range(7): tac(3.55+i*.13+.12, 1500-60*i, .045)
t = T(3.2); pose('s', 8.95, filtre(filtre(bruit(3.2), 520), 90, 'hp')*np.minimum(1, t/.5)*np.minimum(1, (3.2-t)/.4)*(1+.18*np.sin(2*np.pi*2.5*t)), .16)
tac(12.98, 1250, .10); tac(13.83, 1250, .10); [cloche(14.35+i*.07, m, .55) for i, m in enumerate((84, 88, 91))]
# réverbération : grande salle (réponse synthétique), puis écriture
n = int(SR*2.6); t = np.arange(n)/SR; ir = np.stack([filtre(rng.standard_normal(n), 4200)*np.exp(-t*2.5)*np.minimum(1, t/.015) for _ in '12'], 1); ir /= np.sqrt((ir**2).sum(0))
def rev(x): L = len(x)+n; return np.fft.irfft(np.fft.rfft(x, L, axis=0)*np.fft.rfft(ir, L, axis=0), L, axis=0)[:len(x)]
def ecrit(nom, x):
    x = x[:N].copy(); x *= np.minimum(1, (N-np.arange(N))/(SR*.9))[:, None]; x = filtre(x, 26, 'hp'); x = np.tanh(x/np.percentile(np.abs(x), 99.93)*.95)/np.tanh(1.3)*.9; x = np.clip(x, -1, 1)
    w = wave.open(f'{ICI}/{nom}.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32000).astype('<i2').tobytes()); w.close()
M = sec['m']+.62*rev(sec['mr']); S = sec['s']+.5*rev(sec['sr'])
ecrit('mix', M+S*1.0); ecrit('bruit', S)
