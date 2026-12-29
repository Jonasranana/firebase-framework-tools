# Film « 2027 » : plans, lumières, caméras. Usage : film.py <v|s> <mode> <plan> [échelle] [images...]
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from decor import *
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); FPS = 30
PL = {'A': (0, 3), 'B': (3, 6), 'C': (6, 9), 'D': (9, 12), 'E': (12, 15.75), 'F': (15.75, 20)}
io = lambda p: 4*p**3 if p < .5 else 1-(-2*p+2)**3/2
cl = lambda v: max(0, min(1, v)); pr = lambda t, a, d: cl((t-a)/d); lp = lambda a, b, p: a+(b-a)*p
v3 = lambda a, b, p: tuple(lp(x, y, p) for x, y in zip(a, b))
def scene():
    reset(); M = materiaux(); maison(M); sc = bpy.context.scene
    # sol satiné qui se fond dans la nuit (pas d'horizon visible)
    sol = obj('sol', [(-120, -120, -1.0), (120, -120, -1.0), (120, 120, -1.0), (-120, 120, -1.0)], [(0, 1, 2, 3)], M['sol']); nt = M['sol'].node_tree; b = nt.nodes[M['sol']['b']]
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); tc = nt.nodes.new('ShaderNodeTexCoord'); le = nt.nodes.new('ShaderNodeVectorMath'); le.operation = 'LENGTH'; mr = nt.nodes.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs[1].default_value = 10; mr.inputs[2].default_value = 34
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(tc.outputs['Object'], le.inputs[0]); nt.links.new(le.outputs['Value'], mr.inputs[0]); nt.links.new(mr.outputs[0], mx.inputs[0]); nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])
    # « 2027 » en volume, debout derrière la maison
    cu = D.curves.new('an', 'FONT'); cu.font = D.fonts.load(ICI+'/poppins800.ttf'); cu.body = '2027'; cu.size = 7.4; cu.extrude = .45; cu.bevel_depth = .05; cu.bevel_resolution = 3; cu.align_x = 'CENTER'; cu.space_character = .96
    an = D.objects.new('an', cu); sc.collection.objects.link(an); an.rotation_euler = (math.pi/2, 0, 0); an.location = (.4, 7.4, 4.7); ma = mat('an', '#ff9d1c', .3, coat=.4, emi='#ff7300', force=0); cu.materials.append(ma); LUM['an'] = (an, ma)
    # téléphone
    ph = D.objects.new('tel', None); sc.collection.objects.link(ph); w, h, e = .78, 1.62, .085
    def plaque(w, h, r, y0, y1, m, b):
        o = arrondi(-w/2, -h/2, w/2, h/2, r, 0, y1-y0, m, b, 16); o.rotation_euler = (math.pi/2, 0, 0); o.location = (0, y1, 0); o.parent = ph; return o
    ti = mat('titane', '#8f98a3', .28, metal=1); plaque(w, h, .125, -e/2, e/2, ti, .022); ec = mat('ecran', '#030406', .04, spec=.5, coat=.6); plaque(w-.03, h-.03, .112, -e/2-.003, -e/2+.01, ec, .003)
    for z_, l_ in ((.32, .10), (.14, .10)): o = boite(-w/2-.008, -.014, z_-l_, -w/2+.01, .014, z_+l_*.4, ti, .005); o.parent = ph
    LUM['tel'] = ph
    monde('#0a1a2c', '#1d4a74', 1)
    cr = LUM['ciel'][0].color_ramp; cr.elements[0].position = .10; cr.elements[1].position = 1; cr.elements.new(.225); cr.elements.new(.40)
    LUM['l'] = {'cle': lampe('cle', 'AREA', (-13, -13, 9.5), (0, 0, 1), 0, '#ffa65a', 4), 'lune': lampe('lune', 'AREA', (13, 13, 14), (0, 0, 2), 0, '#7db4ff', 7), 'face': lampe('face', 'AREA', (8, -20, 11), (0, 0, 1), 0, '#a9ceff', 9), 'an': lampe('lan', 'AREA', (0, 3.4, 12.5), (0, 7.4, 7), 0, '#ffd08a', 10, 2), 'pac': lampe('lpac', 'AREA', (4.6, -5.6, 2.6), (1.9, -3.2, .7), 0, '#ffd9a8', 1.0), 'tel': lampe('ltel', 'AREA', (0, 0, 5), (0, 0, 0), 0, '#cfe3ff', 1.2, 2.6)}
    for l in LUM['l'].values(): l.visible_glossy = False
    LUM['l']['pac'].visible_glossy = LUM['l']['tel'].visible_glossy = True
    camera(); return M
def emi(m, f): m.node_tree.nodes[m['b']].inputs['Emission Strength'].default_value = f
def etat(t, F):
    """Place caméra et lumières à l'instant t (secondes du film)."""
    V = F == 'v'; k = next((n for n, (a, b) in PL.items() if a <= t < b), 'F'); a, b = PL[k]; u = (t-a)/(b-a); s = io(u)*.55+u*.45; cam = bpy.context.scene.camera; L = LUM['l']
    ch = {'B': io(pr(t, 3.75, 1.3))}.get(k, 1); an = io(pr(t, 4.3, .9)) if k == 'B' else 0
    n = len(LUM['fen'])
    for i, m in enumerate(LUM['fen']): emi(m, 2.3*(io(pr(t, 3.55+i*.13, .5)) if k == 'B' else 1))
    emi(D.materials['rideau'], .55*ch); emi(LUM['led'], 6*ch)
    L['cle'].data.energy = 3600*ch*(.75 if k == 'D' else 1); L['lune'].data.energy = lp(2600, 2300, ch); L['face'].data.energy = lp(900, 1000, ch); L['pac'].data.energy = 95 if k == 'D' else 0
    r, bg = LUM['ciel']; [setattr(e, 'color', tuple(lp(x, y, ch) for x, y in zip(lin(c0), lin(c1)))) for e, (c0, c1) in zip(r.color_ramp.elements, (('#0a2238', '#14304c'), ('#143f66', '#b06a48'), ('#0f3557', '#3a5f86'), ('#050f1c', '#0a2440')))]; bg.inputs[1].default_value = .8
    o, m = LUM['an']; o.hide_render = k != 'B'; emi(m, .55*an); L['an'].data.energy = 420*an
    ph = LUM['tel']; ph.hide_render = k != 'E'
    for c in ph.children: c.hide_render = k != 'E'
    L['tel'].data.energy = 0; cam.data.shift_x = cam.data.shift_y = 0
    if k == 'B': vise(cam, v3((8.5, -26, 5.6), (5.6, -24, 4.2), s) if V else v3((8.5, -27, 5.6), (5.6, -25, 4.2), s), (0, 0, 2.2), 47 if V else 49, 3.2, (0, -3, 1)); cam.data.shift_y = .10 if V else .115
    if k == 'C': vise(cam, v3((-7.8, -15.4, 1.25), (-4.6, -14.6, 1.5), s), (-.3 if V else .1, -1, 2.0), 33 if V else 34, 1.8, (-1.6, -2.5, 1)); cam.data.shift_y = .16 if V else .12
    if k == 'D': vise(cam, v3((-.5, -8.2, 1.5), (.75, -7.3, 1.15), s), (1.82, -3.2, .78), 47 if V else 46, .55, (1.75, -3.55, .75)); cam.data.shift_y = .10 if V else .20
    if k == 'E':
        ph.location = (.2, -11.2, 2.35); ph.rotation_euler = (0, 0, 0); q = lp(math.radians(-24), math.radians(-7), s); d = lp(3.5, 3.15, s) if V else lp(3.75, 3.4, s)
        c = Vector(ph.location); p = c+Vector((math.sin(q)*d, -math.cos(q)*d, lp(-.25, .1, s))); L['tel'].location = c+Vector((2.6, -1.6, 1.2)); L['tel'].rotation_euler = (c-L['tel'].location).to_track_quat('-Z', 'Y').to_euler(); L['tel'].data.energy = 120
        vise(cam, p, c, 62 if V else 56, .42, c); cam.data.shift_y = .10 if V else 0; cam.data.shift_x = 0 if V else -.235
    if k == 'F': vise(cam, v3((-6.4, -26, 4.4), (-8.6, -30, 5.8), 1-(1-u)**2.2), (0, 0, 1.6), 43 if V else 50, 4, (0, -3, 1)); cam.data.shift_y = .33 if V else .285
    return k
def helice(t):
    f = LUM['helice']; f.rotation_mode = 'XYZ'; sc = bpy.context.scene; f.animation_data_clear(); a = lambda x: math.radians(-300*x)
    for i, d in ((0, -1), (2, 1)): f.rotation_euler = (0, a(t+d/FPS), 0); f.keyframe_insert('rotation_euler', frame=i)
    sc.frame_set(1); f.rotation_euler = (0, a(t), 0)
    try:
        for fc in f.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
            for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
    except Exception as e: print('interp', e)
    sc.frame_set(1)
def matrices(w, h):
    cam = bpy.context.scene.camera; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); return np.array(cam.calc_matrix_camera(dg, x=w, y=h) @ cam.matrix_world.inverted())
def silence(f, *a, **k):  # coupe le bavardage de Blender
    sys.stdout.flush(); o = os.dup(1); n = os.open(os.devnull, os.O_WRONLY); os.dup2(n, 1)
    try: return f(*a, **k)
    finally: sys.stdout.flush(); os.dup2(o, 1); os.close(o); os.close(n)
if __name__ == '__main__':
    F, mode, plans = sys.argv[1:4]; W, H = (1080, 1920) if F == 'v' else (1080, 1080); sc_ = float(sys.argv[4]) if len(sys.argv) > 4 else 1
    M = scene(); sc = bpy.context.scene
    if mode == 'vue':  # aperçu rapide
        reglages(W, H, 12, int(100*sc_))
        for t in sys.argv[5:]: etat(float(t), F); sc.render.filepath = f'{ICI}/vue/{F}_{t}.jpg'; x = time.time(); silence(bpy.ops.render.render, write_still=True); print(t, round(time.time()-x, 1), flush=True)

    ims = lambda n0, n1, pas: sorted({*range(n0, n1, pas), n1})
    bornes = {k: (round(a*FPS), round(b*FPS)-1) for k, (a, b) in PL.items()}
    reg = (int(sys.argv[5]), int(sys.argv[6])) if len(sys.argv) > 6 else (0, 1)   # part à calculer
    if mode == 'cle':    # images clés, calcul complet de la lumière
        reglages(W, H, int(os.environ.get('SPP', 20)), int(100*sc_)); sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.compression = 15
        for k in plans:
            for n in ims(*bornes[k], 15):
                f = f'{ICI}/cle/{F}_{n:04d}.png'
                if os.path.exists(f): continue
                etat(n/FPS, F); helice(n/FPS); sc.render.use_motion_blur = False; sc.render.filepath = f; x = time.time(); silence(bpy.ops.render.render, write_still=True); print('cle', F, n, round(time.time()-x, 1), flush=True)
    if mode == 'pos':    # position 3D de chaque point, pour toutes les images
        reglages(W, H, 1, 100); c = sc.cycles; c.use_denoising = False; c.use_adaptive_sampling = False; c.max_bounces = 0; c.pixel_filter_type = 'BOX'; sc.view_settings.view_transform = 'Raw'; sc.view_settings.look = 'None'; c.filter_width = .01
        sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.image_settings.exr_codec = 'ZIP'
        p = D.materials.new('pos'); p.use_nodes = True; nt = p.node_tree; nt.nodes.clear(); g = nt.nodes.new('ShaderNodeNewGeometry'); a = nt.nodes.new('ShaderNodeVectorMath'); a.inputs[1].default_value = (200, 200, 200); e = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(g.outputs['Position'], a.inputs[0]); nt.links.new(a.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0]); bpy.context.view_layer.material_override = p
        for k in plans:
            for n in range(bornes[k][0], bornes[k][1]+1):
                f = f'{ICI}/pos/{F}_{n:04d}'
                if os.path.exists(f+'.exr') and os.path.exists(f+'.npy'): continue
                etat(n/FPS, F); LUM['ciel'][1].inputs[1].default_value = 0; sc.camera.data.dof.use_dof = False; sc.render.filepath = f+'.exr'; x = time.time(); silence(bpy.ops.render.render, write_still=True); np.save(f+'.npy', matrices(W, H)); print('pos', F, n, round(time.time()-x, 1), flush=True) if n % 15 == 0 else 0
    if mode == 'fan':    # l'hélice, calculée à chaque image avec son flou de mouvement
        reglages(W, H, int(os.environ.get('SPP', 20)), 100); sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_depth = '16'; sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = .5; sc.render.use_border = True; sc.render.use_crop_to_border = True
        for k in plans:
            for n in range(bornes[k][0], bornes[k][1]+1):
                f = f'{ICI}/fan/{F}_{n:04d}.png'
                if os.path.exists(f): continue
                etat(n/FPS, F); helice(n/FPS); m = matrices(W, H); c = np.array(LUM['PAC'].matrix_world); q = []
                for i in range(24): t_ = i*math.pi/12; p = m @ (c @ np.array([-.14+.42*math.cos(t_), -.01, .55+.42*math.sin(t_), 1])); q.append((p[0]/p[3]*.5+.5, p[1]/p[3]*.5+.5))
                q = np.array(q); x0, y0 = q.min(0); x1, y1 = q.max(0); r = sc.render; x0, y0 = math.floor(x0*W), math.floor(y0*H); x1, y1 = math.ceil(x1*W), math.ceil(y1*H)
                r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (x0+.01)/W, (x1+.01)/W, (y0+.01)/H, (y1+.01)/H
                r.filepath = f; x = time.time(); silence(bpy.ops.render.render, write_still=True); json.dump([x0, H-y1, x1, H-y0], open(f[:-3]+'json', 'w')); print('fan', F, n, round(time.time()-x, 1), flush=True) if n % 15 == 0 else 0
    if mode == 'coins':  # coins de l'écran du téléphone, pour y poser le vrai simulateur
        reglages(W, H, 1); res = {}
        for n in range(bornes['E'][0], bornes['E'][1]+1):
            etat(n/FPS, F); m = matrices(W, H); c = np.array(LUM['tel'].matrix_world); w, h = .78-.05, 1.62-.05; res[n] = [[(p[0]/p[3]*.5+.5)*W, (.5-p[1]/p[3]*.5)*H] for p in (m @ (c @ np.array([x*w/2, -.0456, z*h/2, 1])) for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1)))]
        json.dump(res, open(f'{ICI}/coins_{F}.json', 'w'))
