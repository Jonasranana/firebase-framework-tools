# Décor 3D du film « 2027 » : tout est modélisé ici, aucun modèle extérieur.
import bpy, math, random, os
from mathutils import Vector, Matrix, noise
R = random.Random(7)
D = bpy.data
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c) + (1,)
def mat(nom, col, rough=.5, metal=0, bump=None, var=None, coat=0, spec=.5, emi=None, force=0, sss=0, trans=0):
    m = D.materials.new(nom); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Specular IOR Level'].default_value = spec; b.inputs['Transmission Weight'].default_value = trans
    if emi: b.inputs['Emission Color'].default_value = lin(emi); b.inputs['Emission Strength'].default_value = force
    tc = nt.nodes.new('ShaderNodeTexCoord')
    if var:  # deux teintes mêlées par un bruit
        c2, sc = var; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = 5
        r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .35; r.inputs[2].default_value = .65
        x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = lin(col); x.inputs[7].default_value = lin(c2)
        nt.links.new(tc.outputs['Object'], n.inputs['Vector']); nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], x.inputs[0]); nt.links.new(x.outputs[2], b.inputs['Base Color'])
    if bump:
        sc, f, dist = bump; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = 4
        k = nt.nodes.new('ShaderNodeBump'); k.inputs['Strength'].default_value = f; k.inputs['Distance'].default_value = dist
        nt.links.new(tc.outputs['Object'], n.inputs['Vector']); nt.links.new(n.outputs[0], k.inputs['Height']); nt.links.new(k.outputs[0], b.inputs['Normal'])
    m['b'] = b.name; return m
def alea(m, c1, c2):  # teinte au hasard par objet (feuilles, tuiles)
    nt = m.node_tree; b = nt.nodes[m['b']]; o = nt.nodes.new('ShaderNodeObjectInfo'); x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'
    x.inputs[6].default_value = lin(c1); x.inputs[7].default_value = lin(c2); nt.links.new(o.outputs['Random'], x.inputs[0]); nt.links.new(x.outputs[2], b.inputs['Base Color']); return m
def obj(nom, verts, faces, m=None, lisse=False, col=None, uv=None):
    me = D.meshes.new(nom); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    if m: me.materials.append(m)
    if lisse: me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    o = D.objects.new(nom, me); (col or bpy.context.scene.collection).objects.link(o); return o
def biseau(o, w, s=3):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = s; b.limit_method = 'ANGLE'; b.harden_normals = False
    o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons)); n = o.modifiers.new('n', 'WEIGHTED_NORMAL'); n.keep_sharp = True; return o
def boite(x0, y0, z0, x1, y1, z1, m, b=.012, nom='b', col=None):
    c = Vector(((x0+x1)/2, (y0+y1)/2, (z0+z1)/2)); h = Vector((abs(x1-x0)/2, abs(y1-y0)/2, abs(z1-z0)/2))
    v = [(sx*h.x, sy*h.y, sz*h.z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    o = obj(nom, v, [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)], m, col=col); o.location = c
    return biseau(o, min(b, min(h)*.9)) if b else o
def cyl(p, r, h, m, n=48, axe='z', nom='c', r2=None, b=0):
    r2 = r if r2 is None else r2; v = []; f = []
    for i in range(n):
        a = 2*math.pi*i/n; v += [(r*math.cos(a), r*math.sin(a), 0), (r2*math.cos(a), r2*math.sin(a), h)]
    for i in range(n): j = (i+1) % n; f.append((2*i, 2*j, 2*j+1, 2*i+1))
    f.append(tuple(2*i for i in reversed(range(n)))); f.append(tuple(2*i+1 for i in range(n)))
    o = obj(nom, v, f, m); o.location = p
    if axe == 'y': o.rotation_euler = (math.pi/2, 0, 0)
    if axe == 'x': o.rotation_euler = (0, math.pi/2, 0)
    return biseau(o, b or min(r, h)*.12, 2)
def tore(p, R0, r, m, axe='y', n=64, k=10, par=None):
    v = []; f = []
    for i in range(n):
        a = 2*math.pi*i/n
        for j in range(k):
            t = 2*math.pi*j/k; v.append(((R0+r*math.cos(t))*math.cos(a), r*math.sin(t), (R0+r*math.cos(t))*math.sin(a)))
    for i in range(n):
        for j in range(k): f.append((i*k+j, ((i+1) % n)*k+j, ((i+1) % n)*k+(j+1) % k, i*k+(j+1) % k))
    o = obj('t', v, f, m, True); o.location = p; return o

LUM = {}   # ce que l'animation pilote : fenêtres, lampes, ventilateur
def materiaux():
    M = {}
    M['crepi'] = mat('crepi', '#efe9de', .88, bump=(38, .35, .02), var=('#e6dece', 1.3))
    M['soubas'] = mat('soubas', '#b9b2a6', .9, bump=(20, .5, .02), var=('#a39b8e', 2))
    M['tuile'] = alea(mat('tuile', '#33475f', .55, bump=(25, .25, .01)), '#2a3b52', '#43597a')
    M['bois'] = mat('bois', '#8b5e3c', .45, var=('#6f472b', 3), bump=(12, .2, .01), coat=.2)
    M['volet'] = mat('volet', '#5b7f9e', .45, coat=.15)
    M['blanc'] = mat('blanc', '#f4f4f2', .35, coat=.2)
    M['alu'] = mat('alu', '#c9ced4', .35, metal=.9)
    M['brique'] = mat('brique', '#a8583e', .85, bump=(18, .5, .02), var=('#8c452f', 4))
    M['pierre'] = alea(mat('pierre', '#c9c2b4', .8, bump=(9, .5, .03)), '#bdb5a5', '#d9d3c7')
    M['terre'] = mat('terre', '#3f4a2c', .95, bump=(8, .6, .05), var=('#56633a', 2))
    M['herbe'] = alea(mat('herbe', '#5f8a3a', .6), '#4c7a30', '#86a84a')
    M['feuille'] = alea(mat('feuille', '#4d7a3a', .5), '#3d6a30', '#73994a')
    M['tronc'] = mat('tronc', '#5a4636', .9, bump=(12, .8, .05))
    M['socle'] = mat('socle', '#f1f3f6', .32, coat=.35)
    M['sol'] = mat('sol', '#16324f', .32, spec=.5)
    M['pac'] = mat('pac', '#f3f3f0', .33, coat=.4)
    M['pacgris'] = mat('pacgris', '#3a4149', .45)
    M['noir'] = mat('noir', '#0d1116', .5)
    M['pale'] = mat('pale', '#6d7a88', .3, coat=.5)
    M['orange'] = mat('orange', '#ff8a00', .35, coat=.4)
    g = mat('verre', '#ffffff', .03, trans=0, spec=.6); nt = g.node_tree; b = nt.nodes[g['b']]
    t = nt.nodes.new('ShaderNodeBsdfTransparent'); x = nt.nodes.new('ShaderNodeMixShader'); l = nt.nodes.new('ShaderNodeFresnel'); l.inputs[0].default_value = 1.45
    gl = nt.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .02
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); nt.links.new(l.outputs[0], x.inputs[0]); nt.links.new(t.outputs[0], x.inputs[1]); nt.links.new(gl.outputs[0], x.inputs[2]); nt.links.new(x.outputs[0], out.inputs[0]); M['verre'] = g
    return M

def fenetre(M, cx, z, w, h, y, n=2, volets=True, i=0, axe='y', x=None):
    """Fenêtre sur une façade tournée vers -y (axe y) ou vers +x (axe x)."""
    grp = D.objects.new('fen', None); bpy.context.scene.collection.objects.link(grp)
    P = []
    a = P.append; e = .07; pr = .16
    a(boite(-w/2-.02, -.03, -.10, w/2+.02, .1, 0, M['pierre'], .015))                        # appui
    for s in (-1, 1): a(boite(s*w/2-(e if s > 0 else 0), .06, 0, s*w/2+(0 if s > 0 else e), .13, h, M['blanc'], .01))
    a(boite(-w/2+e, .063, .001, w/2-e, .127, e, M['blanc'], .01)); a(boite(-w/2+e, .063, h-e, w/2-e, .127, h-.001, M['blanc'], .01))
    for k in range(1, n): xx = -w/2+w*k/n; a(boite(xx-.045, .05, 0, xx+.045, .13, h, M['blanc'], .01))
    for k in range(n):
        xx = -w/2+w*(k+.5)/n; a(boite(xx-.014, .08, 0, xx+.014, .115, h, M['blanc'], .004)) if w/n > .75 else None
    a(boite(-w/2, .08, h*.62-.014, w/2, .115, h*.62+.014, M['blanc'], .004))
    a(obj('vitre', [(-w/2, .1, 0), (w/2, .1, 0), (w/2, .1, h), (-w/2, .1, h)], [(0, 1, 2, 3)], M['verre']))
    # pièce derrière la vitre : dégradé chaud, plus clair en haut (lampe), rideaux
    m = mat('lum%d' % len(LUM.setdefault('fen', [])), '#0b1220', .9, emi='#ffb45a', force=0); nt = m.node_tree; b = nt.nodes[m['b']]
    tc = nt.nodes.new('ShaderNodeTexCoord'); gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'; mp = nt.nodes.new('ShaderNodeMapping'); mp.vector_type = 'POINT'
    mp.inputs['Location'].default_value = (.1*w, 0, -h*.72); sc = 1/(max(w, h)*1.05); mp2 = nt.nodes.new('ShaderNodeVectorMath'); mp2.operation = 'SCALE'; mp2.inputs[3].default_value = sc
    ra = nt.nodes.new('ShaderNodeValToRGB'); ra.color_ramp.elements[0].color = lin('#b4480c'); ra.color_ramp.elements[1].color = lin('#ffc672'); ra.color_ramp.elements[1].position = .85
    nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], mp2.inputs[0]); nt.links.new(mp2.outputs[0], gr.inputs[0]); nt.links.new(gr.outputs[0], ra.inputs[0]); nt.links.new(ra.outputs[0], b.inputs['Emission Color'])
    a(obj('piece', [(-w/2, .42, 0), (w/2, .42, 0), (w/2, .42, h), (-w/2, .42, h)], [(0, 1, 2, 3)], m)); LUM['fen'].append(m)
    rid = M.setdefault('rideau', mat('rideau', '#f3e6d2', .9, emi='#ffb765', force=0))
    for s in (-1, 1):  # rideaux plissés
        v = []; f = []; nn = 26; lw = w*.2
        for q in range(nn+1):
            t = q/nn; xx = s*(w/2-lw*t); yy = .22+.025*math.sin(t*math.pi*7); v += [(xx, yy, 0), (xx, yy, h)]
        for q in range(nn): f.append((2*q, 2*q+2, 2*q+3, 2*q+1))
        a(obj('rid', v, f, rid, True))
    if volets:
        lw = w/2*.98
        for s in (-1, 1):
            x0 = s*(w/2+.03+lw/2); a(boite(x0-lw/2, -.05, -.02, x0+lw/2, -.01, h+.02, M['volet'], .008))
            for zz in (.18, h-.18): a(boite(x0-lw/2+.02, -.075, zz-.045, x0+lw/2-.02, -.05, zz+.045, M['volet'], .008))
            for q in range(1, 5): a(boite(x0-lw/2+lw*q/5-.004, -.053, 0, x0-lw/2+lw*q/5+.004, -.049, h, M['pacgris'], 0))
    for o in P: o.parent = grp
    grp.location = (cx, y, z)
    if axe == 'x': grp.rotation_euler = (0, 0, math.pi/2); grp.location = (x, cx, z)
    return grp

def mur(x0, x1, z0, z1, y, trous, m, ep=.3, axe='y', x=None):
    """Mur percé : découpe en bandes autour des ouvertures (x0,z0,x1,z1)."""
    xs = sorted({x0, x1, *[t[0] for t in trous], *[t[2] for t in trous]}); zs = sorted({z0, z1, *[t[1] for t in trous], *[t[3] for t in trous]})
    v = []; f = []
    def q(a, b, c, d): n = len(v); v.extend([a, b, c, d]); f.append((n, n+1, n+2, n+3))
    plein = lambda a, b: not any(t[0] <= a < t[2] and t[1] <= b < t[3] for t in trous)
    for i in range(len(xs)-1):
        for j in range(len(zs)-1):
            a, b, c, d = xs[i], xs[i+1], zs[j], zs[j+1]
            if plein((a+b)/2, (c+d)/2): q((a, 0, c), (b, 0, c), (b, 0, d), (a, 0, d))
    for a, c, b, d in trous:  # tableaux
        q((a, 0, c), (a, 0, d), (a, ep, d), (a, ep, c)); q((b, 0, c), (b, ep, c), (b, ep, d), (b, 0, d)); q((a, 0, d), (b, 0, d), (b, ep, d), (a, ep, d)); q((a, 0, c), (a, ep, c), (b, ep, c), (b, 0, c))
    o = obj('mur', v, f, m); o.location = (0, y, 0)
    if axe == 'x': o.rotation_euler = (0, 0, math.pi/2); o.location = (x, 0, 0)
    return o

def toit(M, x0, x1, y0, y1, z, pente, deb=.45, nom='toit'):
    """Toit à deux pans, faîtage le long de x, tuiles posées une à une."""
    ym = (y0+y1)/2; larg = (y1-y0)/2+deb; L = larg/math.cos(pente); h = (y1-y0)/2*math.tan(pente)
    col = D.collections.new(nom)
    base = D.meshes.new('tuile'); tw, tl, te = .30, .42, .032
    prof = [(0, 0), (.04, .018), (.09, .022), (.14, .006), (.24, .004), (.30, .012)]
    v = []; f = []
    for (px, pz) in prof: v += [(px, 0, pz), (px, tl, pz), (px, 0, pz+te), (px, tl, pz+te)]
    for i in range(len(prof)-1):
        a = 4*i; b = 4*i+4; f += [(a+2, b+2, b+3, a+3), (a, a+1, b+1, b), (a, b, b+2, a+2), (a+1, a+3, b+3, b+1)]
    e = 4*(len(prof)-1); f += [(0, 2, 3, 1), (e, e+1, e+3, e+2)]
    base.from_pydata(v, [], f); base.materials.append(M['tuile']); base.polygons.foreach_set('use_smooth', [False]*len(f))
    X0, X1 = x0-deb*.7, x1+deb*.7; nx = round((X1-X0)/tw); pas = (X1-X0)/nx; ny = math.ceil(L/.34)
    for cote in (0, 1):
        piv = Matrix.Translation((0, ym, z+h)) @ (Matrix.Rotation(math.pi, 4, 'Z') if cote else Matrix()) @ Matrix.Rotation(pente, 4, 'X')
        for j in range(ny):
            for i in range(nx):
                o = D.objects.new('tu', base); col.objects.link(o)
                X = X0+i*pas if not cote else -(X0+(i+1)*pas)
                o.matrix_world = piv @ Matrix.Translation((X, -L+j*L/ny, .06+R.uniform(-.004, .004))) @ Matrix.Rotation(-.055+R.uniform(-.012, .012), 4, 'X') @ Matrix.Rotation(R.uniform(-.01, .01), 4, 'Z') @ Matrix.Scale(pas/tw, 4, (1, 0, 0))
        # voliges et rive
        v = [piv @ Vector(p) for p in ((X0 if not cote else -X1, -L, 0), (X1 if not cote else -X0, -L, 0), (X1 if not cote else -X0, 0, 0), (X0 if not cote else -X1, 0, 0))]
        v += [p+Vector((0, 0, .06)) for p in v]; obj('volige', v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], M['blanc'])
        g = piv @ Vector((0, -L, 0)); c = cyl((X0, g.y+(-.06 if not cote else .06), g.z+.0), .065, X1-X0, M['alu'], 20, 'x')
    bpy.context.scene.collection.children.link(col)
    f0 = cyl((X0, ym, z+h+.09), .10, X1-X0, M['tuile'], 20, 'x')
    return h

def feuillage(M, centre, ray, n, taille=.16, nom='haie', cle=0, carre=False):
    """Nuage de petites feuilles pliées sur une forme bosselée."""
    r = random.Random(cle); v = []; f = []
    for _ in range(n):
        d = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized()
        if carre: d = Vector([math.copysign(abs(c)**.45, c) for c in d]); d /= max(1, d.length/1.25)
        b = 1+.22*noise.noise(d*2.2+Vector((cle, 0, 0)))+.10*noise.noise(d*6+Vector((cle, 3, 0)))
        p = Vector((d.x*ray[0], d.y*ray[1], d.z*ray[2]))*b*r.uniform(.82, 1.02)
        nrm = (d+Vector((r.uniform(-.8, .8), r.uniform(-.8, .8), r.uniform(-.3, .9)))).normalized(); t = nrm.orthogonal().normalized(); t.rotate(Matrix.Rotation(r.uniform(0, 6.28), 3, nrm)); s = nrm.cross(t)
        T = taille*r.uniform(.65, 1.25); k = len(v)
        v += [p-t*T*.5, p+s*T*.28+nrm*T*.06, p+t*T*.6, p-s*T*.28+nrm*T*.06]; f += [(k, k+1, k+2), (k, k+2, k+3)]
    m = M.get('f%d' % (cle % 3))
    if not m:
        cs = [('#3c6a2f', '#7ea552'), ('#335f35', '#6a9450'), ('#4f7530', '#93ae55')][cle % 3]; m = mat('f%d' % (cle % 3), cs[0], .5); nt = m.node_tree; b = nt.nodes[m['b']]
        g = nt.nodes.new('ShaderNodeNewGeometry'); x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = lin(cs[0]); x.inputs[7].default_value = lin(cs[1])
        nt.links.new(g.outputs['Random Per Island'], x.inputs[0]); nt.links.new(x.outputs[2], b.inputs['Base Color']); M['f%d' % (cle % 3)] = m
    o = obj(nom, v, f, m); o.location = centre
    # cœur sombre pour ne pas voir au travers
    return o

def pelouse(M, zone, trous, n=70000, ray=1.0):
    v = []; f = []; r = random.Random(3); x0, y0, x1, y1 = zone
    m = M['herbe']; nt = m.node_tree; b = nt.nodes[m['b']]; g = nt.nodes.new('ShaderNodeNewGeometry')
    for l in list(b.inputs['Base Color'].links): 
        x = l.from_node; [nt.links.remove(q) for q in list(x.inputs[0].links)]; nt.links.new(g.outputs['Random Per Island'], x.inputs[0])
    for _ in range(n):
        X, Y = r.uniform(x0, x1), r.uniform(y0, y1)
        if any(a-.02 < X < c+.02 and b_-.02 < Y < d+.02 for a, b_, c, d in trous): continue
        # coins arrondis du socle
        cx = min(max(X, x0+ray), x1-ray); cy = min(max(Y, y0+ray), y1-ray)
        if (X-cx)**2+(Y-cy)**2 > (ray-.05)**2: continue
        h = r.uniform(.07, .15)*(1+.5*noise.noise(Vector((X*.7, Y*.7, 0)))); a = r.uniform(0, 6.28); w = r.uniform(.010, .018); dx, dy = math.cos(a), math.sin(a); l = h*r.uniform(.2, .75); q = r.uniform(0, 6.28); lx, ly = math.cos(q)*l, math.sin(q)*l; k = len(v)
        v += [(X-dx*w, Y-dy*w, 0), (X+dx*w, Y+dy*w, 0), (X+dx*w*.7+lx*.4, Y+dy*w*.7+ly*.4, h*.6), (X-dx*w*.7+lx*.4, Y-dy*w*.7+ly*.4, h*.6), (X+lx, Y+ly, h)]
        f += [(k, k+1, k+2, k+3), (k+3, k+2, k+4)]
    return obj('herbe', v, f, m)

def arrondi(x0, y0, x1, y1, r, z0, z1, m, b=.12, n=14):
    pts = []
    for cx, cy, a0 in ((x1-r, y1-r, 0), (x0+r, y1-r, 90), (x0+r, y0+r, 180), (x1-r, y0+r, 270)):
        pts += [(cx+r*math.cos(math.radians(a0+90*i/n)), cy+r*math.sin(math.radians(a0+90*i/n))) for i in range(n+1)]
    N = len(pts); o = obj('plat', [(x, y, z0) for x, y in pts]+[(x, y, z1) for x, y in pts], [tuple(reversed(range(N))), tuple(range(N, 2*N))]+[(i, (i+1) % N, N+(i+1) % N, N+i) for i in range(N)], m)
    return biseau(o, b, 4) if b else o

def pac(M, pos, ech=1.0):
    """Unité extérieure : caisson, grille ronde, hélice à 3 pales, pieds, liaison. Face vers -y."""
    g = D.objects.new('PAC', None); bpy.context.scene.collection.objects.link(g); P = []; a = P.append
    W, H, Q = 1.12, .98, .44; cx, cz, r = -.14, .55, .375
    # façade percée d'un rond
    n = 72; v = []; f = []; rect = []
    for i in range(n):
        t = 2*math.pi*i/n; c, s = math.cos(t), math.sin(t); k = min((W/2-cx if c > 0 else W/2+cx)/max(abs(c), 1e-6), (H+.08-cz if s > 0 else cz-.08)/max(abs(s), 1e-6))
        rect.append((cx+c*k, cz+s*k)); v += [(cx+c*r, 0, cz+s*r), (cx+c*k, 0, cz+s*k), (cx+c*(r-.012), .05, cz+s*(r-.012)), (cx+c*(r-.03), .20, cz+s*(r-.03))]
    for i in range(n): j = (i+1) % n; f += [(4*i, 4*i+1, 4*j+1, 4*j), (4*i, 4*j, 4*j+2, 4*i+2), (4*i+2, 4*j+2, 4*j+3, 4*i+3)]
    o = obj('facade', v, f, M['pac'], True); a(o)
    caisse = boite(-W/2, .006, .08, W/2, Q, H+.08, M['pac'], .03); caisse.hide_render = False
    # la caisse est creusée derrière la grille
    cut = cyl((cx, .30, cz), r-.004, .40, M['noir'], 72, 'y'); cut.modifiers.clear(); cut.hide_render = True; cut.display_type = 'WIRE'
    bo = caisse.modifiers.new('trou', 'BOOLEAN'); bo.object = cut; bo.operation = 'DIFFERENCE'; bo.solver = 'EXACT'; P += [caisse, cut]
    P.remove(o); D.objects.remove(o)
    a(cyl((cx, .299, cz), r, .01, M['noir'], 48, 'y'))
    a(tore((cx, .004, cz), r+.006, .017, M['pacgris'], n=96))
    for q in range(1, 9): a(tore((cx, -.012+.004*math.cos(q), cz), r*q/9+.01, .0042, M['pacgris'], n=72, k=6))
    for q in range(10):
        t = math.pi*2*q/10; b = boite(.055, -.018, -.004, r+.005, -.008, .004, M['pacgris'], .002); b.location = (0, 0, 0)
        h_ = D.objects.new('rayon', None); bpy.context.scene.collection.objects.link(h_); b.parent = h_; b.location = ((.055+r)/2, -.013, 0); h_.rotation_euler = (0, -t, 0); h_.location = (cx, 0, cz); a(h_)
    a(cyl((cx, -.010, cz), .062, .014, M['pac'], 40, 'y'))
    # hélice : pales galbées
    fan = D.objects.new('helice', None); bpy.context.scene.collection.objects.link(fan); fan.location = (cx, .14, cz); a(fan)
    mo = cyl((0, .05, 0), .085, .10, M['pale'], 40, 'y'); mo.parent = fan
    for q in range(3):
        v = []; f = []; nr, nt_ = 14, 12
        for i in range(nr+1):
            u = i/nr; rr = .07+u*.265; larg_ = math.radians(62-14*u); a0 = math.radians(120*q)+.55*u**1.4
            for j in range(nt_+1):
                w = j/nt_-.5; t = a0+w*larg_*(1-.25*(max(0, u-.8)/.2)**2); v.append((rr*math.cos(t), .055*w*2+.012*math.cos(w*math.pi), rr*math.sin(t)))
        for i in range(nr):
            for j in range(nt_): k = i*(nt_+1)+j; f.append((k, k+1, k+nt_+2, k+nt_+1))
        pa = obj('pale', v, f, M['pale'], True); so = pa.modifiers.new('s', 'SOLIDIFY'); so.thickness = .006; pa.parent = fan
    LUM['helice'] = fan
    for q in range(9): a(boite(W/2-.215, -.006, .24+q*.034, W/2-.06, .01, .252+q*.034, M['pacgris'], .003))     # ouïes
    a(boite(W/2-.215, -.004, .80, W/2-.06, .01, .805, M['pacgris'], .001))
    led = mat('led', '#00ff33', .3, emi='#38ff7a', force=0); LUM['led'] = led; a(cyl((W/2-.085, .004, .92), .011, .012, led, 20, 'y'))
    for s in (-1, 1): a(boite(s*.40-.06, .0, 0, s*.40+.06, Q, .08, M['noir'], .015))
    a(boite(W/2, .22, .16, W/2+.07, .34, .42, M['pac'], .02)); a(boite(W/2+.005, .30, .02, W/2+.075, Q+.12, .10, M['blanc'], .02)); a(boite(W/2+.005, Q+.05, .02, W/2+.075, Q+.14, 1.5, M['blanc'], .02))
    for o in P: o.parent = g
    g.location = pos; g.scale = (ech,)*3; LUM['PAC'] = g; return g

def maison(M):
    # socle, sol du jardin
    arrondi(-8.2, -7.2, 8.2, 6.2, 2.0, -1.0, -.06, M['socle'], .16); arrondi(-8.0, -7.0, 8.0, 6.0, 1.85, -.08, 0, M['terre'], .03)
    # murs : corps principal x -5..3.4, y -2.4..3.6 ; aile droite plus basse
    H = 3.0; Y0, Y1 = -2.2, 3.6; X0, X1 = -5.2, 2.6
    F = [(-3.75, .95, 1.5, 1.35), (.85, .95, 1.5, 1.35)]; porte = (-2.15, 0, -1.05, 2.25)
    mur(X0, X1, 0, H, Y0, [porte]+[(c-w/2, z, c+w/2, z+h) for c, z, w, h in F], M['crepi']); mur(X0, X1, 0, H, Y1, [], M['crepi'])
    p = math.radians(36); h = (Y1-Y0)/2*math.tan(p); ym = (Y0+Y1)/2
    for x in (X0, X1): obj('pignon', [(x, Y0, 0), (x, Y1, 0), (x, Y1, H), (x, ym, H+h), (x, Y0, H)], [(0, 1, 2, 3, 4)], M['crepi'])
    for c, z, w, hh in F: fenetre(M, c, z, w, hh, Y0)
    boite(X0-.03, Y0-.03, 0, porte[0], Y0+.02, .38, M['soubas'], .01); boite(porte[2], Y0-.03, 0, X1+.03, Y0+.02, .38, M['soubas'], .01)
    # porte bois, marche, marquise, lanterne
    a, _, b, d = porte; boite(a, Y0+.10, 0, b, Y0+.17, d, M['bois'], .01); boite(a-.0, Y0+.06, 0, a+.08, Y0+.2, d, M['blanc'], .01); boite(b-.08, Y0+.06, 0, b, Y0+.2, d, M['blanc'], .01); boite(a, Y0+.06, d-.08, b, Y0+.2, d, M['blanc'], .01)
    for q in range(1, 6): boite(a+.08+(b-a-.16)*q/6-.004, Y0+.092, .05, a+.08+(b-a-.16)*q/6+.004, Y0+.102, d-.1, M['noir'], 0)
    vp = mat('vporte', '#0b1220', .3, emi='#ffc274', force=0); LUM['fen'].append(vp); boite(a+.36, Y0+.085, 1.45, b-.36, Y0+.1, 1.95, vp, .005)
    cyl((b-.2, Y0+.08, 1.02), .035, .06, M['alu'], 20, 'y'); boite(a-.35, Y0-.85, 0, b+.35, Y0, .14, M['pierre'], .03); boite(a-.6, Y0-1.25, 0, b+.6, Y0-.85, .07, M['pierre'], .03)
    lan = mat('lan', '#fff2d8', .4, emi='#ffc070', force=0); LUM['fen'].append(lan); boite(b+.22, Y0-.16, 1.75, b+.36, Y0-.02, 2.02, lan, .02); boite(b+.20, Y0-.18, 2.02, b+.38, Y0, 2.06, M['noir'], .01)
    toit(M, X0, X1, Y0, Y1, H, p)
    # cheminée
    boite(-3.9, 1.5, 4.2, -3.1, 2.1, 6.0, M['brique'], .02); boite(-4.0, 1.4, 6.0, -3.0, 2.2, 6.12, M['pierre'], .02); cyl((-3.5, 1.8, 6.1), .14, .35, M['brique'], 24)
    # fenêtre de toit
    # aile droite, plus basse et en retrait
    AX0, AX1, AY0, AY1, AH = 2.6, 6.4, -.9, 3.2, 2.55; baie = (3.35, 0, 5.75, 2.12)
    mur(AX0, AX1, 0, AH, AY0, [baie], M['crepi']); mur(AX0, AX1, 0, AH, AY1, [], M['crepi']); hq = (AY1-AY0)/2*math.tan(p*.82); yq = (AY0+AY1)/2
    obj('pignon', [(AX1, AY0, 0), (AX1, AY1, 0), (AX1, AY1, AH), (AX1, yq, AH+hq), (AX1, AY0, AH)], [(0, 1, 2, 3, 4)], M['crepi'])
    fenetre(M, 4.55, .02, 2.4, 2.1, AY0, 2, False); toit(M, AX0+.35, AX1, AY0, AY1, AH, p*.82, nom='toit2')
    # terrasse en bois devant la baie
    for q in range(13): boite(2.95, AY0-.16-q*.2, .02, 6.6, AY0+.02-q*.2, .13, M['bois'], .012)
    # allée de dalles
    al = [(-1.62, -3.95), (-1.55, -4.75), (-1.66, -5.55), (-1.58, -6.35)]
    for i, (x, y) in enumerate(al): o = arrondi(x-.62, y-.33, x+.62, y+.33, .1, 0, .055, M['pierre'], .02, 5); o.rotation_euler[2] = R.uniform(-.012, .012)
    tr = [(X0-.05, Y0-.1, X1+.05, Y1), (a-.6, Y0-1.25, b+.6, Y0), (2.9, -3.55, 6.65, AY0), (2.5, AY0, 6.5, 3.3), (1.0, -3.75, 2.75, -2.1)]+[(x-.62, y-.33, x+.62, y+.33) for x, y in al]
    pelouse(M, (-7.95, -6.95, 7.95, 5.95), tr, ray=1.85)
    # lit de graviers et dalle de la pompe à chaleur
    v = []; gr = random.Random(9)
    base = D.meshes.new('gravier'); import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=.05); bm.to_mesh(base); bm.free(); base.materials.append(M['pierre'])
    for _ in range(900):
        o = D.objects.new('gr', base); bpy.context.scene.collection.objects.link(o); o.location = (gr.uniform(1.0, 2.75), gr.uniform(-3.72, -2.25), gr.uniform(0, .02)); o.scale = [gr.uniform(.5, 1.05) for _ in '123']; o.rotation_euler = [gr.uniform(0, 6) for _ in '123']
    boite(1.12, -3.42, 0, 2.62, -2.58, .09, M['pierre'], .02)
    pac(M, (1.86, -3.22, .09), 1.18)
    # végétation
    feuillage(M, (-5.0, -2.95, .42), (.62, .48, .5), 5200, .12, cle=1); feuillage(M, (-3.1, -2.9, .34), (.5, .42, .42), 4200, .11, cle=2); feuillage(M, (-.25, -2.85, .34), (.55, .4, .42), 4200, .11, cle=4)
    for i, (x, y, s) in enumerate([(-7.0, -2.2, .8), (-7.1, -.4, .95), (-7.0, 1.6, 1.0), (-6.6, 3.8, 1.05), (7.1, 1.6, .85), (7.15, 3.6, .95)]): feuillage(M, (x, y, .62*s), (.62*s, .95*s, .78*s), 6500, .14, cle=5+i)
    for x, y, h_, s, k in ((-6.2, 4.3, 2.6, 2.0, 21), (6.4, 4.6, 2.2, 1.6, 22)):
        cyl((x, y, 0), .16, h_+.6, M['tronc'], 16, r2=.08)
        for q in range(6):
            t = q*1.05+k; feuillage(M, (x+math.cos(t)*s*.42*(q > 0), y+math.sin(t)*s*.42*(q > 0), h_+s*(.45+.32*math.sin(q*2.3))), (s*.62,)*2+(s*.55,), 5200, .17, cle=k+q)

def lampe(nom, typ, pos, cible, e, col, taille=1, ty=None):
    l = D.lights.new(nom, typ); l.energy = e; l.color = lin(col)[:3]
    if typ == 'AREA': l.size = taille; l.shape = 'RECTANGLE' if ty else 'SQUARE'; l.size_y = ty or taille
    if typ == 'SUN': l.angle = taille
    o = D.objects.new(nom, l); bpy.context.scene.collection.objects.link(o); o.location = pos; o.rotation_euler = (Vector(cible)-Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); return o
def camera():
    c = D.cameras.new('cam'); o = D.objects.new('cam', c); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o; c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; return o
def vise(cam, pos, cible, foc, f=None, mise=None, roulis=0):
    pos, cible = Vector(pos), Vector(cible); cam.location = pos; q = (cible-pos).to_track_quat('-Z', 'Y'); cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = q @ Matrix.Rotation(roulis, 3, 'Z').to_quaternion(); cam.data.lens = foc
    cam.data.dof.use_dof = bool(f)
    if f: cam.data.dof.aperture_fstop = f; cam.data.dof.focus_distance = (Vector(mise or cible)-pos).length; cam.data.dof.aperture_blades = 7
def reglages(w, h, spp=48, pc=100):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.max_bounces = 5; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transparent_max_bounces = 6; c.sample_clamp_indirect = 3; c.caustics_reflective = c.caustics_refractive = False
    s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = pc; s.render.use_persistent_data = True; s.render.fps = 30
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 96
def monde(haut, bas, force=1):
    s = bpy.context.scene; w = s.world or D.worlds.new('w'); s.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputWorld'); b = nt.nodes.new('ShaderNodeBackground'); tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB')
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -.15; mr.inputs[2].default_value = .55
    nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], mr.inputs[0]); nt.links.new(mr.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs[0]); nt.links.new(b.outputs[0], o.inputs[0])
    r.color_ramp.elements[0].color = lin(bas); r.color_ramp.elements[1].color = lin(haut); b.inputs[1].default_value = force; LUM['ciel'] = (r, b)
