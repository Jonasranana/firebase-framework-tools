# Plan A : deux coupures de presse sur une table sombre. Usage : presse.py <v|s> <échelle> <spp> [images...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from film import *
F, ech, spp = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); V = F == 'v'; W, H = (1080, 1920) if V else (1080, 1080)
reset(); sc = bpy.context.scene; r = random.Random(5)
table = mat('table', '#0d2136', .42, var=('#0a1a2b', 1.5), bump=(140, .12, .002), coat=.1); obj('table', [(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [(0, 1, 2, 3)], table)
def papier(i, u0, u1, cle):
    """Feuille déchirée, légèrement gondolée. Le surligneur avance entre u0 et u1."""
    L, l = 2.0, 1.15; nx, ny = 150, 90; v = []; f = []; uv = []; rr = random.Random(cle); ph = [rr.uniform(0, 9) for _ in range(4)]
    bord = lambda s: .010*noise.noise(Vector((s*9, cle, 0)))+.012*noise.noise(Vector((s*31, cle, 2)))+.006*noise.noise(Vector((s*90, cle, 5)))
    for j in range(ny+1):
        for i_ in range(nx+1):
            a, b = i_/nx, j/ny; ea = bord(b*2+10)*(a < .5)*max(0, 1-a*20)+bord(b*2+20)*max(0, 1-(1-a)*20); eb = 1.9*bord(a*3+30)*max(0, 1-b*14)+1.9*bord(a*3+40)*max(0, 1-(1-b)*14)
            x, y = (a-.5)*L+ea, (b-.5)*l+eb
            z = .012+.030*(abs(a-.5)*2)**3*(1+.6*math.sin(b*3+ph[0]))+.05*max(0, (a-.8)*(b-.55)*9)**1.6+.007*math.sin(a*7+ph[1])*math.sin(b*5+ph[2])
            v.append((x, y, z)); uv.append((x/L+.5, y/l+.5))
    for j in range(ny):
        for i_ in range(nx): k = j*(nx+1)+i_; f.append((k, k+1, k+nx+2, k+nx+1))
    m = mat('pap%d' % i, '#ffffff', .85, spec=.2); nt = m.node_tree; b = nt.nodes[m['b']]
    o = obj('papier', v, f, m, True); ul = o.data.uv_layers.new(name='uv')
    for lo in o.data.loops: ul.data[lo.index].uv = uv[lo.vertex_index]
    im = []
    for s in ('', 'h'): n = nt.nodes.new('ShaderNodeTexImage'); n.image = D.images.load(f'{ICI}/c{i}{s}.png'); n.extension = 'EXTEND'; n.interpolation = 'Cubic'; im.append(n)
    tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value = 1; mr.inputs[4].default_value = 0; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    nt.links.new(tc.outputs['UV'], sp.inputs[0]); nt.links.new(sp.outputs[0], mr.inputs[0]); nt.links.new(mr.outputs[0], mx.inputs[0]); nt.links.new(im[0].outputs[0], mx.inputs[6]); nt.links.new(im[1].outputs[0], mx.inputs[7])
    # fibres du papier
    fi = nt.nodes.new('ShaderNodeTexNoise'); fi.inputs['Scale'].default_value = 160; fi.inputs['Detail'].default_value = 6; bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .22; bu.inputs['Distance'].default_value = .004
    nt.links.new(tc.outputs['UV'], fi.inputs['Vector']); nt.links.new(fi.outputs[0], bu.inputs['Height']); nt.links.new(bu.outputs[0], b.inputs['Normal']); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
    so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .006; o['u'] = (u0, u1); o['mr'] = mr.name; return o
def surligne(o, p): u0, u1 = o['u']; x = lp(u0-.03, u1+.03, p); n = o.data.materials[0].node_tree.nodes[o['mr']]; n.inputs[1].default_value = x-.012; n.inputs[2].default_value = x+.012
a, b = papier(1, .06, .80, 1), papier(2, .10, .72, 2)
monde('#1b3f63', '#0a1a2c', .5)
lampe('rasante', 'AREA', (-3.0, 2.4, 3.0), (0, 0, 0), 230, '#ffd9ae', 1.0); lampe('froid', 'AREA', (3.5, -1.5, 3), (0, 0, 0), 70, '#8fc0ff', 2.5)
for l in D.lights: pass
cam = camera(); reglages(W, H, spp, int(100*ech)); sc.cycles.max_bounces = 3; sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = .5
PA = ((-.02, .56, 0), 3.0), ((.05, -.60, .02), -2.6)
def place(t):
    o, (p, g) = a, PA[0]; o.location = p; o.rotation_euler = (0, 0, math.radians(g)); o, (p, g) = b, PA[1]
    q = pr(t, .80, .36); q = q*q*(1.6-.6*q); re = .05*math.exp(-9*max(0, t-1.16))*math.sin(28*max(0, t-1.16)) if t > 1.16 else 0
    o.location = (lp(.9, p[0], q), lp(-1.5, p[1], q), lp(3.6, p[2], q)+abs(re)*.4); o.rotation_euler = (math.radians(lp(34, 0, q)+re*20), math.radians(lp(-26, 0, q)), math.radians(lp(26, g, q))); o.hide_render = t < .76
def rendu(n, chemin):
    t = n/FPS
    for o in (a, b): o.animation_data_clear()
    if .74 < t < 1.3:
        for fr, d in ((0, -1), (1, 0), (2, 1)):
            place(t+d/FPS); [b.keyframe_insert(c, frame=fr) for c in ('location', 'rotation_euler')]
        sc.frame_set(1); b.hide_render = t < .76
    else: place(t)
    surligne(a, io(pr(t, .25, .42))); surligne(b, io(pr(t, 1.45, .42)))
    s = t/3; se = .035*math.exp(-14*max(0, t-1.14))*math.sin(60*(t-1.14)) if t > 1.14 else 0; av = io(pr(t, .55, .9))  # la caméra recule un peu pour accueillir la 2e coupure
    if V: vise(cam, (lp(-.55, -.18, s), lp(-1.5, -1.75, av), lp(3.35, 4.25, av)-.22*s+se), (0, lp(.42, -.02, av), 0), 57, .28, (0, .4 if t < .8 else lp(.4, -.2, av), 0), math.radians(lp(-2.5, 0, s)))
    else: vise(cam, (lp(-.55, -.18, s), lp(-1.4, -1.55, av), lp(3.25, 4.15, av)-.2*s+se), (0, lp(.42, .10, av), 0), 57, .28, (0, .4 if t < .8 else lp(.4, -.2, av), 0), math.radians(lp(-2.5, 0, s)))
    if V: cam.data.shift_y = lp(0, .05, av)
    sc.render.filepath = chemin; silence(bpy.ops.render.render, write_still=True)
if __name__ == '__main__' and len(sys.argv) > 4:
    for n in sys.argv[4:]: x = time.time(); rendu(int(n), f'{ICI}/vue/A_{F}_{n}.jpg'); print(n, round(time.time()-x, 1), flush=True)
if __name__ == '__main__' and len(sys.argv) == 4:
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.compression = 15
    for n in range(90):
        f = f'{ICI}/pr/{F}_{n:04d}.png'
        if os.path.exists(f): continue
        x = time.time(); rendu(n, f); print('presse', F, n, round(time.time()-x, 1), flush=True) if n % 10 == 0 else 0
