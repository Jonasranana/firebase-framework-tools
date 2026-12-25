# Refait client/src/lib/carteFrance.ts (carte du simulateur) depuis client/public/data/departements.json.
# Besoin : pip install "shapely>=2.1". Lancer depuis la racine du projet.
import json, math
import shapely
from shapely.geometry import shape
from shapely.ops import unary_union
from shapely.affinity import affine_transform

W = 1000  # largeur de la carte, en points
d = json.load(open('client/public/data/departements.json'))['features']
K = math.cos(math.radians(46.5))
codes = [x['properties']['c'] for x in d]
G = [shape(x['geometry']).buffer(0) for x in d]
x0 = min(g.bounds[0] for g in G) * K
k = W / (max(g.bounds[2] for g in G) * K - x0)
y1 = max(g.bounds[3] for g in G)
G = [affine_transform(g, [K * k, 0, 0, -k, -x0 * k, y1 * k]) for g in G]
H = round(max(g.bounds[3] for g in G))
# Contours adoucis tous ensemble : les départements voisins gardent exactement la même frontière.
L = shapely.coverage_simplify(shapely.set_precision(G, 0.01), 13)

def anneau(c):
    o = []
    for p in c:
        p = (round(p[0]), round(p[1]))
        if not o or o[-1] != p: o.append(p)
    if o[0] == o[-1]: o.pop()
    return o
def chemin(g, mini):
    ps = sorted(getattr(g, 'geoms', [g]), key=lambda p: -p.area)
    r = ''; n = 0
    for i, p in enumerate(ps):
        if i and p.area < mini: continue
        o = anneau(p.exterior.coords); n += len(o)
        r += 'M%d %d' % o[0] + 'l' + ' '.join('%d %d' % (b[0] - a[0], b[1] - a[1]) for a, b in zip(o, o[1:])) + 'z'
    return r.replace(' -', '-'), n
D = {}; N = 0
for c, g, brut in sorted(zip(codes, L, G)):
    b = brut.bounds; t = max(b[2] - b[0], b[3] - b[1])
    r, n = chemin(brut.simplify(1.2) if t < 50 else g, 300); N += n
    D[c] = [r, round((b[0] + b[2]) / 2), round((b[1] + b[3]) / 2), round(t)]
contour, n2 = chemin(unary_union([g.buffer(.5) for g in L]).simplify(1), 300)
open('client/src/lib/carteFrance.ts', 'w').write('''// Carte de France du simulateur, faite par scripts/carte-france.py.
// Chargée à part, un peu avant la question du département.
export const LARGEUR = %d;
export const HAUTEUR = %d;
export const CONTOUR = "%s";
// numéro → [tracé, milieu x, milieu y, taille]
export const DEPARTEMENTS: Record<string, [string, number, number, number]> = %s;
''' % (W, H, contour, json.dumps(D, separators=(',', ':'))))
print(N, n2, H)
