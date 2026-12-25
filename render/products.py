# הדמיות המוצר. הרצה: python render/products.py <תיקיית תוכן מסכים> <תיקיית יעד> [גודל] [דגימות] [שמות...]
# צריך את החבילה bpy. יחידה אחת = 10 ס"מ. חזית המוצר פונה אל y-.
import bpy, bmesh, sys, os, time
from math import radians as R, sin, cos, pi
from mathutils import Vector, Matrix, Euler
UI, OUT = sys.argv[1], sys.argv[2]
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 500
SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 24
ONLY = sys.argv[5:]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.samples = SPP; s.cycles.use_denoising = True; s.cycles.max_bounces = 6
    s.render.resolution_x = s.render.resolution_y = SIZE; s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .8, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .16
    return s

_m = {}
def mat(name, color, rough=.4, metal=0, bump=0, coat=0, emit=None, scale=400, spec=.5):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .04; b.inputs['Specular IOR Level'].default_value = spec
    if emit: b.inputs['Emission Color'].default_value = (*emit[:3], 1); b.inputs['Emission Strength'].default_value = emit[3]
    if bump:
        t = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 3
        k = nt.nodes.new('ShaderNodeBump'); k.inputs['Strength'].default_value = bump; k.inputs['Distance'].default_value = .002
        nt.links.new(t.outputs['Object'], n.inputs['Vector']); nt.links.new(n.outputs[0], k.inputs['Height']); nt.links.new(k.outputs[0], b.inputs['Normal'])
    return m
plastic = lambda: mat('plastic', (.013, .014, .016), .42, bump=.25)
satin = lambda: mat('satin', (.02, .021, .024), .28)
rubber = lambda: mat('rubber', (.009, .009, .01), .7, bump=.4, scale=250)
glass = lambda: mat('glass', (.002, .002, .003), .06, coat=1)
steel = lambda: mat('steel', (.55, .56, .58), .22, 1, bump=.05)
chrome = lambda: mat('chrome', (.8, .8, .82), .1, 1)

def uimat(img, strength=1.0):
    m = bpy.data.materials.new('ui'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(UI, img)); t.extension = 'EXTEND'
    b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = .08; b.inputs['Specular IOR Level'].default_value = .25
    nt.links.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = strength
    return m

def link(me, name, m, parent=None, smooth=True):
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    if parent: o.parent = parent
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return o
def bev(o, w, seg=4):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = R(35)
    n = o.modifiers.new('n', 'WEIGHTED_NORMAL'); n.keep_sharp = True; return o
def rrect(w, h, r, k=10):
    pts = []
    for cx, cy, a in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(k+1): t = R(a + 90*i/k); pts.append((cx + r*cos(t), cy + r*sin(t)))
    return pts
def prism(pts, d, m, name='p', parent=None, bevel=.02, seg=4, axis='y', pos=(0, 0, 0)):
    """מצולע במישור xz שמקבל עובי לאורך y (או מישור xy לאורך z)"""
    bm = bmesh.new(); f = lambda p, t: (p[0], t, p[1]) if axis == 'y' else (p[0], p[1], t)
    a = [bm.verts.new(f(p, -d/2)) for p in pts]; b = [bm.verts.new(f(p, d/2)) for p in pts]
    bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(len(pts)): j = (i+1) % len(pts); bm.faces.new((a[j], a[i], b[i], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(me, name, m, parent); o.location = pos
    return bev(o, bevel, seg) if bevel else o
def slab(w, h, d, r, m, **k): return prism(rrect(w, h, r), d, m, **k)
def box(x, y, z, m, bevel=.03, **k): return prism(rrect(x, z, .0001, 1), y, m, bevel=bevel, **k)
def cyl(r, d, m, r2=None, name='c', parent=None, pos=(0, 0, 0), rot=(0, 0, 0), bevel=.02, n=64):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = link(me, name, m, parent); o.location = pos; o.rotation_euler = [R(a) for a in rot]
    return bev(o, bevel) if bevel else o
def ball(r, m, pos, parent=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=r); me = bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free()
    o = link(me, 's', m, parent); o.location = pos; return o
def tube(pts, r, m, parent=None):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.resolution_u = 24
    s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
    for p, q in zip(s.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); c.materials.append(m); o.parent = parent; return o
def quad(w, h, m, y, parent, pos=(0, 0), flip=False):
    me = bpy.data.meshes.new('scr'); x, z = pos
    me.from_pydata([(x-w/2, y, z-h/2), (x+w/2, y, z-h/2), (x+w/2, y, z+h/2), (x-w/2, y, z+h/2)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(); 
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = c
    return link(me, 'scr', m, parent, False)
def empty(loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = [R(a) for a in rot]; return o
def light(kind, loc, at, size, power, color=(1, 1, 1), size_y=None, shadow=True):
    l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = power; l.color = color
    if size_y: l.shape = 'RECTANGLE'; l.size_y = size_y
    o = bpy.data.objects.new('l', l); bpy.context.collection.objects.link(o); o.location = loc
    l.use_shadow = shadow; o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def studio(cam, at, lens=75, floor=True):
    if floor:
        bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.is_shadow_catcher = True
    light('top', (0, .6, 7), (0, 0, .6), 5, 170)
    light('key', (-5.5, -3, 4.5), (0, 0, .8), 3.2, 95, (1, .97, .93))
    light('rimR', (5, 2.6, 2.2), (0, 0, .8), .5, 190, (.86, .93, 1), 5, False)
    light('rimL', (-5, 3, 2.0), (0, 0, .8), .45, 150, (.86, .93, 1), 5, False)
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = cam
    o.rotation_euler = (Vector(at)-Vector(cam)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o

def display(w, h, d, aw, ah, r, ui, loc, rot, off=(0, 0), strength=1.0):
    e = empty(loc, rot)
    slab(w, h, d, r, plastic(), parent=e, bevel=.035, seg=5)
    slab(w-.05, h-.05, .02, r*.92, glass(), parent=e, pos=(0, -d/2-.004, 0), bevel=.008, seg=3)
    quad(aw, ah, uimat(ui, strength), -d/2-.0165, e, off)
    return e
def suction(e, x, z, foot):
    """זרוע כדורית וכרית הצמדה מאחורי המסך; foot = מיקום הכרית בעולם"""
    cyl(.24, .12, plastic(), parent=e, pos=(x, .16, z), rot=(90, 0, 0)); ball(.13, satin(), (x, .3, z), e)

def pad_rubber():
    m = mat('pad', (.016, .016, .017), .62); nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']; c = N.new('ShaderNodeTexCoord'); out = None
    for ang in (45, -45):
        mp = N.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value[2] = R(ang); w = N.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 9
        L.new(c.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], w.inputs[0])
        if out: x = N.new('ShaderNodeMath'); x.operation = 'MULTIPLY'; L.new(out, x.inputs[0]); L.new(w.outputs[1], x.inputs[1]); out = x.outputs[0]
        else: out = w.outputs[1]
    u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .5; u.inputs['Distance'].default_value = .012; L.new(out, u.inputs['Height']); L.new(u.outputs[0], b.inputs['Normal']); return m
def P_max(ui='max-split.png', cam=(-1.9, -8.6, 2.0), at=(0, 0, .66), lens=108):
    e = display(2.66, 1.09, .17, 2.44, .915, .1, ui, (0, 0, .82), (-7, 0, 0), (.0, .0))
    # רגל שטוחה ורחבה
    # לוחית גומי גמישה עם שקעים בשוליים ומרקם, כמו בדגם של הספק
    q = [(.46, -.40), (.90, -.40), (.99, -.31), (.99, -.17), (.93, -.11), (.93, .11), (.99, .17), (.99, .31), (.90, .40), (.46, .40), (.41, .34)]
    pad = q + [(-x, y) for x, y in q[::-1]] + [(-.41, -.34), (.41, -.34)]
    pad = [v for i, v in enumerate(pad) if v not in pad[:i]]
    prism(pad, .06, pad_rubber(), axis='z', pos=(0, .08, .03), bevel=.016)
    box(1.82, .012, .012, mat('groove', (.004, .004, .004), .8), pos=(0, .2, .058), bevel=0)
    prism([(-.5, 0), (.5, 0), (.4, .17), (-.4, .17)], .34, plastic(), pos=(0, .1, .058), bevel=.03)
    prism([(-.3, 0), (.3, 0), (.26, .55), (-.26, .55)], .09, satin(), pos=(0, .17, .16), bevel=.03)
    studio(cam, at, lens)
def P_max2():
    P_max('max-home.png', (5.4, -6.2, 1.9), (.06, .05, .66), 116)
def phone(loc, rot):
    # טלפון בגודל אמיתי ביחס למסך (יחידה = 10 ס"מ), כדי שיהיה ברור שהמסך הוא מכשיר נפרד
    e = empty(loc, rot); slab(.73, 1.5, .08, .1, mat('phone', (.30, .32, .36), .25, .9), parent=e, bevel=.02, seg=4)
    slab(.705, 1.475, .012, .09, glass(), parent=e, pos=(0, -.042, 0), bevel=.005, seg=2); quad(.675, 1.406, uimat('phone.png'), -.0535, e)
def P_maxphone(): P_max(cam=(-1.4, -9.2, 2.1), at=(.42, -.2, .7), lens=85); phone((1.86, -.35, .755), (-9, 0, -13))
def reverse_cam(at, rz=0, s=1):
    e = empty(at, (0, 0, rz)); e.scale = (s, s, s)
    slab(.26, .26, .24, .05, plastic(), parent=e, pos=(0, 0, .2), bevel=.03); cyl(.1, .06, satin(), parent=e, pos=(0, -.14, .2), rot=(90, 0, 0)); cyl(.075, .03, glass(), parent=e, pos=(0, -.172, .2), rot=(90, 0, 0), bevel=.01)
    ball(.052, mat('lens', (.03, .02, .12), .03, coat=1), (0, -.165, .2), e)
    for i in range(8): a = i*pi/4; cyl(.011, .01, mat('led', (.9, .9, .8), .2), parent=e, pos=(.105*cos(a), -.124, .2+.105*sin(a)), rot=(90, 0, 0), bevel=0, n=16)
    prism([(-.3, .33), (.3, .33), (.34, .42), (.22, .47), (-.22, .47), (-.34, .42)], .025, steel(), parent=e, pos=(0, .03, 0), bevel=.008)
    for x in (-.155, .155): prism([(-.05, 0), (.05, 0), (.05, .25), (-.05, .25)], .02, steel(), parent=e, pos=(x, .03, .14), bevel=.006).rotation_euler = (0, 0, R(90))
    tube([(0, .12, .2), (.05, .4, .06), (-.6, .5, .025), (-1.3, .7, .025), (-1.5, 1.6, .025)], .018, rubber(), e)
def P_maxcam():
    P_max('max-home.png', (-1.5, -8.9, 2.3), (.2, -.3, .5), 97); reverse_cam((.72, -1.9, .0), -10, 1.0)
def arm(foot, joint):
    """כרית הצמדה עגולה על המשטח וזרוע עד גב המסך"""
    x, y = foot; cyl(.36, .06, rubber(), parent=None, pos=(x, y, .03)); cyl(.31, .12, plastic(), r2=.2, pos=(x, y, .11), bevel=.02)
    cyl(.13, .2, satin(), pos=(x, y, .22)); tube([(x, y, .26), (x, y-.02, .42), tuple(joint)], .075, plastic()); ball(.13, satin(), (x, y, .32)); ball(.12, satin(), joint)
def P_one(ui='one-home.png', rz=14, foot=(-.32, .62), cam=(-1.5, -8.6, 2.0), at=(-.02, .1, .72), lens=146):
    display(1.84, 1.12, .15, 1.62, .911, .09, ui, (0, 0, .88), (-8, 0, rz)); arm(foot, (-.05 if rz > 0 else .05, .2, .82)); studio(cam, at, lens)
def P_one2(): P_one('one-nav.png', -24, (.36, .62), (1.7, -8.5, 1.9), (.02, .1, .72), 146)
def P_onecam(): P_one(cam=(-1.5, -8.9, 2.3), at=(.14, -.1, .62), lens=118); reverse_cam((.78, -.95, .0), -10, .9)
def P_turn(land=False):
    if land: display(2.0, 1.29, .13, 1.76, 1.1, .1, 'one-nav.png', (0, 0, 1.0), (-8, 0, -16))
    else: display(1.29, 2.0, .13, 1.1, 1.76, .1, 'turn-nav.png', (0, 0, 1.16), (-8, 0, -16))
    arm((.42, .66), (.06, .2, 1.1)); studio((1.3, -8.8, 2.1), (.03, .1, 1.04 if not land else .84), 128 if not land else 140)
def handlebar(z):
    tube([(-3.2, .75, z-.06), (-1.3, .36, z+.03), (-.5, .34, z), (.5, .34, z), (1.3, .36, z+.03), (3.2, .75, z-.06)], .11, mat('bar', (.03, .03, .033), .25, .9))
    cyl(.17, .24, satin(), pos=(0, .34, z), rot=(0, 90, 0)); tube([(0, .34, z+.08), (0, .28, z+.3), (0, .12, z+.55)], .085, satin()); ball(.12, satin(), (0, .3, z+.24))
def P_moto5():
    # גוף מלבני שטוח עם פינות מוגבהות ומסגרת מגן שמש
    e = empty((0, 0, 1.1), (-14, 0, 12)); w, h = .695, .40
    prism([(-w+.09, -h), (w-.09, -h), (w, -h+.09), (w, h-.09), (w-.09, h), (-w+.09, h), (-w, h-.09), (-w, -h+.09)], .26, plastic(), parent=e, bevel=.03)
    for sx in (-1, 1):
        for sz in (-1, 1): prism([(sx*.42, sz*.33), (sx*.60, sz*.33), (sx*.625, sz*.305), (sx*.625, sz*.2), (sx*.715, sz*.2), (sx*.715, sz*.315), (sx*.615, sz*.42), (sx*.42, sz*.42)], .3, plastic(), parent=e, pos=(0, -.005, 0), bevel=.014)
    slab(1.22, .69, .02, .04, glass(), parent=e, pos=(0, -.132, 0), bevel=.006); quad(1.06, .621, uimat('moto-nav.png', 1.05), -.1435, e)
    handlebar(.58); studio((-1.2, -8.8, 2.3), (0, .1, .93), 158, floor=False)
def P_moto7():
    # מגן שמש בולט שעוטף את החלק העליון ואת הצדדים
    e = empty((0, 0, 1.25), (-12, 0, 12))
    slab(1.85, 1.2, .24, .1, plastic(), parent=e, bevel=.04, seg=5); slab(1.73, 1.08, .02, .06, glass(), parent=e, pos=(0, -.122, 0), bevel=.006)
    quad(1.5, .879, uimat('moto-nav.png', 1.05), -.1335, e)
    visor = [(-.98, .02), (-.98, .57), (-.9, .65), (-.5, .65), (-.44, .69), (.44, .69), (.5, .65), (.9, .65), (.98, .57), (.98, .02), (.935, -.03), (.92, .54), (.87, .6), (-.87, .6), (-.92, .54), (-.935, -.03)]
    prism(visor, .46, rubber(), parent=e, pos=(0, -.1, 0), bevel=.012)
    handlebar(.5); studio((-1.4, -8.9, 2.1), (0, .1, 1.08), 122, floor=False)
def P_adapter():
    # מתאם קטן שנכנס ישר לשקע, ולידו מתאם ל-Type-C
    e = empty((-.42, .1, .13), (0, 0, 28)); slab(.62, .62, .24, .09, satin(), parent=e, axis='z', bevel=.035, seg=6)
    slab(.44, .44, .012, .08, pad_rubber(), parent=e, axis='z', pos=(0, 0, .122), bevel=.004)
    box(.42, .27, .105, chrome(), bevel=.006, parent=e, pos=(-.5, 0, 0))
    for y in (-.065, .065): box(.07, .06, .004, mat('hole', (.004, .004, .004), .9), bevel=0, parent=e, pos=(-.55, y, .0535))
    c = empty((.56, -.34, .13), (0, 0, -24)); slab(.62, .38, .24, .05, satin(), parent=c, axis='z', bevel=.03, seg=5)
    slab(.2, .2, .075, .03, chrome(), parent=c, axis='z', pos=(.39, 0, 0), bevel=.01); box(.02, .28, .115, mat('hole', (.004, .004, .004), .9), bevel=0, parent=c, pos=(-.305, 0, 0))
    studio((-1.0, -5.2, 3.3), (0, -.02, .06), 80)
def P_headrest():
    leather = mat('leather', (.30, .31, .33), .55, bump=.5, scale=60)
    h = slab(2.5, 1.7, .95, .5, leather, pos=(0, .95, 1.75), bevel=.3, seg=10)
    slab(6.5, 3, 1.3, .7, leather, pos=(0, 1.0, -1.32), bevel=.4, seg=10)
    for x in (-.55, .55): cyl(.055, 1.3, chrome(), pos=(x, .95, .5), bevel=0)
    box(1.34, .1, .12, satin(), pos=(0, .86, .74)); 
    for x in (-.55, .55): cyl(.12, .16, satin(), pos=(x, .92, .74))
    tube([(0, .8, .74), (0, .3, .85), (0, .1, 1.3)], .08, plastic()); ball(.13, satin(), (0, .12, 1.35))
    e = display(1.84, 1.2, .08, 1.7, 1.06, .09, 'one-home.png', (0, -.12, 1.5), (-4, 0, 0), strength=.95)
    box(.34, .1, .3, plastic(), parent=e, pos=(0, .1, 0))
    for x in (-1, 1): prism([(0, -.2), (.1, -.2), (.1, .2), (0, .2)], .2, plastic(), parent=e, pos=(x*.88-(.05), -.02, 0), bevel=.03); box(.9, .05, .12, plastic(), parent=e, pos=(x*.48, .08, 0))
    studio((-2.2, -9.4, 2.2), (0, .3, 1.42), 108, floor=False)
def digits(txt, size, m, parent, pos):
    c = bpy.data.curves.new('d', 'FONT'); c.body = txt; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = .0005
    o = bpy.data.objects.new('d', c); bpy.context.collection.objects.link(o); c.materials.append(m); o.parent = parent; o.location = pos; o.rotation_euler = (R(90), 0, 0)
def P_inflator():
    e = empty((0, 0, .8), (0, 0, 16)); slab(.62, 1.56, .5, .12, satin(), parent=e, bevel=.07, seg=6); slab(.5, 1.3, .02, .07, glass(), parent=e, pos=(0, -.252, .06), bevel=.006)
    w = mat('disp', (1, 1, 1), .4, emit=(.75, .9, 1, 1.6)); digits('2.5', .24, w, e, (0, -.268, .4)); digits('BAR', .07, w, e, (0, -.268, .24))
    btn = mat('btn', (.05, .055, .06), .35); 
    for x, z in ((0, -.05), (0, -.4), (-.14, -.225), (.14, -.225)): cyl(.062, .02, btn, parent=e, pos=(x, -.268, z), rot=(90, 0, 0), bevel=.006)
    cyl(.05, .02, mat('btnb', (.02, .2, .9), .3, emit=(.05, .3, 1, .8)), parent=e, pos=(0, -.27, -.225), rot=(90, 0, 0), bevel=.006)
    tube([(.12, 0, .76), (.14, 0, 1.0), (.5, 0, 1.08), (.72, -.02, .7), (.66, -.05, .1), (.62, -.1, -.45)], .042, rubber(), e)
    cyl(.05, .22, chrome(), parent=e, pos=(.615, -.11, -.55), rot=(8, 0, 0)); cyl(.065, .1, satin(), parent=e, pos=(.6, -.13, -.68), rot=(8, 0, 0))
    studio((-1.3, -8.2, 2.3), (.12, 0, .86), 128)
def P_starter():
    e = empty((0, 0, .5), (0, 0, 14)); slab(1.7, .92, .42, .14, satin(), parent=e, bevel=.08, seg=6); slab(1.5, .3, .02, .06, glass(), parent=e, pos=(0, -.212, .2), bevel=.006)
    w = mat('disp', (1, 1, 1), .4, emit=(.75, .9, 1, 1.5))
    for i in range(4): slab(.09, .04, .008, .012, w, parent=e, pos=(-.55+i*.13, -.226, .2), bevel=0)
    slab(.34, .16, .02, .03, mat('port', (.06, .06, .065), .5), parent=e, pos=(.52, -.214, -.2), bevel=.006)
    for col, x, nm in (((.62, .02, .015), -.42, 'red'), ((.02, .02, .022), .42, 'blk')):
        m = mat(nm, col, .38); base = empty((x+(-.55 if x < 0 else .3), -.95, .1), (0, 0, 18 if x < 0 else -24))
        for s in (1, -1):
            prism([(-.42, .02), (-.1, .1), (.28, .06), (.32, .0), (.0, -.02), (-.42, -.02)], .17, m, parent=base, pos=(0, 0, .02), bevel=.018).scale = (1, 1, s)
            prism([(.24, .0), (.42, .035), (.42, .0)], .13, mat('copper', (.75, .36, .16), .25, 1), parent=base, pos=(0, 0, .025*s), bevel=.004).scale = (1, 1, s)
        cyl(.05, .19, chrome(), parent=base, pos=(-.02, 0, .02), rot=(90, 0, 0))
        tube([tuple(base.matrix_basis @ Vector((-.42, 0, 0))), (x*1.9-.35, -.62, .05), (x*2.2, -.1, .1), (x*1.5+.02, .02, .42), (x*1.2, 0, .5)], .045, m)
    studio((-1.1, -8.4, 3.0), (-.04, -.3, .4), 97)

JOBS = {'max-1': P_max, 'max-2': P_max2, 'max-cam': P_maxcam, 'max-phone': P_maxphone, 'one-1': P_one, 'one-2': P_one2, 'one-cam': P_onecam, 'turn-1': P_turn, 'turn-2': lambda: P_turn(True), 'moto-5': P_moto5, 'moto-7': P_moto7, 'adapter-1': P_adapter, 'headrest-1': P_headrest, 'inflator-1': P_inflator, 'starter-1': P_starter}
for n, f in JOBS.items():
    if ONLY and n not in ONLY: continue
    t = time.time(); s = reset(); f(); s.render.filepath = os.path.join(OUT, n + '.png'); bpy.ops.render.render(write_still=True); print('DONE', n, round(time.time()-t, 1), flush=True)
