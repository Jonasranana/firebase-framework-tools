import json,math
from shapely.geometry import shape,Polygon
from shapely.ops import unary_union
d=json.load(open('client/public/data/departements.json'))['features']
K=math.cos(math.radians(46.5));W=170
G={x['properties']['c']:shape(x['geometry']).buffer(0) for x in d}
x0=min(g.bounds[0] for g in G.values())*K;x1=max(g.bounds[2] for g in G.values())*K;y1=max(g.bounds[3] for g in G.values());y0=min(g.bounds[1] for g in G.values())
k=W/(x1-x0);H=(y1-y0)*k
Z=1
q=lambda p:(round((p[0]*K-x0)*k*Z),round((y1-p[1])*k*Z))
def anneau(c):
    o=[]
    for p in map(q,c):
        if not o or o[-1]!=p:o.append(p)
    if o and o[0]==o[-1]:o.pop()
    # retire les points alignés
    ch=True
    while ch:
        ch=False
        for i in range(len(o)):
            a,b,c2=o[i-1],o[i],o[(i+1)%len(o)]
            if len(o)>3 and ((b[0]-a[0])*(c2[1]-b[1])==(b[1]-a[1])*(c2[0]-b[0])):o.pop(i);ch=True;break
    return o
def aire(o):return abs(sum(o[i-1][0]*o[i][1]-o[i][0]*o[i-1][1] for i in range(len(o))))/2
def chemin(g,mini):
    ps=list(g.geoms) if g.geom_type=='MultiPolygon' else [g];r='';n=0
    L=sorted([anneau(p.exterior.coords) for p in ps],key=lambda o:-aire(o) if len(o)>2 else 0)
    for i,o in enumerate(L):
        if len(o)<3 or (i and aire(o)<mini):continue
        n+=len(o);r+='M%d %d'%o[0]+'l'+' '.join('%d %d'%(o[j][0]-o[j-1][0],o[j][1]-o[j-1][1]) for j in range(1,len(o)))+'z'
    return r.replace(' -','-'),n
D={};N=0
for c,g in sorted(G.items()):
    r,n=chemin(g,3);N+=n;a=q((g.representative_point().x,g.representative_point().y));b=[*q((g.bounds[0],g.bounds[3])),*q((g.bounds[2],g.bounds[1]))]
    D[c]=[r,(b[0]+b[2])/2,(b[1]+b[3])/2,0]
    b=[g.bounds[0]*K,y1-g.bounds[3],g.bounds[2]*K,y1-g.bounds[1]];D[c][1:]=[round(((b[0]+b[2])/2-x0)*k,1),round((b[1]+b[3])/2*k,1),round(max(b[2]-b[0],b[3]-b[1])*k,1)]
    if D[c][3]<9:
        Z=8;D[c].append(chemin(g,30)[0]);Z=1
u=unary_union([g.buffer(.01) for g in G.values()]);t,n2=chemin(u,3)
open('client/src/lib/carteFrance.ts','w').write("// Carte de France du simulateur, faite à partir de client/public/data/departements.json (points arrondis).\n// Chargée à part, un peu avant la question du département.\nexport const LARGEUR = %d;\nexport const HAUTEUR = %d;\nexport const CONTOUR = \"%s\";\n// numéro → [tracé, milieu x, milieu y, taille, tracé détaillé à l'échelle 8 pour les très petits]\nexport const DEPARTEMENTS: Record<string, [string, number, number, number, string?]> = %s;\n"%(W,round(H),t,json.dumps(D,separators=(',',':'))))
print(N,n2,H)
