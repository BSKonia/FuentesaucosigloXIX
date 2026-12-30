"""Piezas comunes de los modelos de Blender: ruido, malla con sus datos, madera tosca, sombra ambiente horneada y salida a glTF."""
import bpy, math, numpy as np
O = np.zeros(3); R = np.random.default_rng(1808)
def h3(i, j, k, s):
    n = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 974634241) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535.
def ruido(P, esc, s=0):
    q = np.asarray(P, float) / esc + 1000; i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + h3(i[..., 0] + a, i[..., 1] + b, i[..., 2] + c, s) * (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
    return r * 2 - 1

class Malla:
    """Vértices con color (r, g, b, a) y dos uv: metros sobre la superficie, y (tono, capa)."""
    def __init__(s): s.v, s.f, s.c, s.u, s.w = [], [], [], [], []; s.n = 0
    def mete(s, v, f, c, u, w):
        v = np.asarray(v, float).reshape(-1, 3); n = len(v); s.v.append(v); s.f += [tuple(int(i) + s.n for i in q) for q in f]
        s.c.append(np.broadcast_to(np.asarray(c, float), (n, 4)).copy()); s.u.append(np.broadcast_to(np.asarray(u, float), (n, 2)).copy()); s.w.append(np.broadcast_to(np.asarray(w, float), (n, 2)).copy()); s.n += n
    def objeto(s, nombre, liso=True):
        me = bpy.data.meshes.new(nombre); V = np.concatenate(s.v) - O; me.from_pydata(V.tolist(), [], s.f); me.validate(); me.polygons.foreach_set('use_smooth', [liso] * len(me.polygons))
        lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); C, U, W = map(np.concatenate, (s.c, s.u, s.w))
        a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', C.astype(np.float32).ravel()); me.color_attributes.active_color = a; me.color_attributes.render_color_index = 0
        for k, X in (('metros', U), ('dato', W)): t = me.uv_layers.new(name=k); t.data.foreach_set('uv', X[lv].astype(np.float32).ravel())
        ob = bpy.data.objects.new(nombre, me); bpy.context.collection.objects.link(ob); return ob

def viga(M, a, b, an, al, up=(0, 0, 1), seg=4, tosco=.006, tono=1, bisel=.18, capa=5, punta=None):
    """Pieza de madera, piedra o hierro de a hasta b, con cantos matados y caras que no son planas del todo."""
    a, b, up = np.array(a, float), np.array(b, float), np.array(up, float); L = np.linalg.norm(b - a); t = (b - a) / L; n = np.cross(t, up); n /= np.linalg.norm(n); up = np.cross(n, t)
    m = min(an, al) * bisel; px, py = an / 2, al / 2; per = [(-px + m, -py), (px - m, -py), (px, -py + m), (px, py - m), (px - m, py), (-px + m, py), (-px, py - m), (-px, -py + m)]; se = R.random() * 90
    # La veta corre a lo largo; cada pieza toma su trozo de textura
    lon = np.concatenate([[0], np.cumsum([math.dist(per[i], per[(i + 1) % 8]) for i in range(8)])]); V, U = [], []; T = np.linspace(0, 1, seg + 1); cu = R.normal(0, tosco * .9, 2)
    for k, s in enumerate(T):
        cen = a + t * L * s + (n * cu[0] + up * cu[1]) * math.sin(math.pi * s) * 2; mer = 1 - (.35 * (punta or 0) * (s > .99))
        for i in range(9): x, y = per[i % 8]; p = cen + (n * x + up * y) * mer; d = (n * x + up * y); d /= np.linalg.norm(d) + 1e-9; V.append(p + d * tosco * ruido(p + se, .11, 5)); U.append((se % 7 + lon[i], se * .37 % 7 + L * s))
    F = [(k * 9 + i + 9, k * 9 + i + 10, k * 9 + i + 1, k * 9 + i) for k in range(seg) for i in range(8)]; n0 = len(V)
    for k, giro in ((0, 1), (seg, -1)):
        o = len(V); 
        for i in range(8): V.append(V[k * 9 + i]); U.append((se % 7 + per[i][0], per[i][1]))
        F.append(tuple(range(o, o + 8))[::1 if giro > 0 else -1])
    M.mete(V, F, (1, 1, 1, 1), U, (tono * R.uniform(.86, 1.14), capa / 8)); return M

def sombra(obs, suelo=None, dist=3.5):
    """Luz del cielo que llega a cada punto, horneada por vértice con Cycles en el canal verde."""
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = dist
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'CUDA'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; sc.cycles.device = 'GPU'
    except Exception as ex: print('sin GPU', ex)
    g = None
    if suelo is not None: me = bpy.data.meshes.new('suelo'); me.from_pydata([(-60, -60, suelo), (60, -60, suelo), (60, 60, suelo), (-60, 60, suelo)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new('suelo', me); bpy.context.collection.objects.link(g)
    for ob in obs:
        if ob.name.startswith('negro'): continue
        a = ob.data.color_attributes['Color']; n = len(ob.data.vertices); v = np.empty(n * 4, np.float32); a.data.foreach_get('color', v); v = v.reshape(-1, 4)
        b = ob.data.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); ob.data.color_attributes.active_color = b; mt = bpy.data.materials.new('m'); ob.data.materials.append(mt); bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); b = ob.data.color_attributes['ao']; q = np.empty(n * 4, np.float32); b.data.foreach_get('color', q); v[:, 1] = np.clip(q.reshape(-1, 4)[:, 0], .02, 1)
        ob.data.color_attributes.remove(b); a = ob.data.color_attributes['Color']; a.data.foreach_set('color', v.ravel()); ob.data.color_attributes.active_color = a; print('ao', ob.name, v[:, 1].mean().round(2)); ob.data.materials.clear()
    if g: bpy.data.objects.remove(g)

def guarda(obs, f):
    for ob in obs:
        for k in ('metros', 'dato'): d = ob.data.uv_layers[k].data; q = np.empty(len(d) * 2, np.float32); d.foreach_get('uv', q); q = q.reshape(-1, 2); q = q / 80 if k == 'metros' else q / 2; q = np.clip(q, 0, 1); q[:, 1] = 1 - q[:, 1]; d.foreach_set('uv', q.ravel())
        mt = bpy.data.materials.new(ob.name.split('_')[0]); ob.data.materials.append(mt)
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_yup=True, export_apply=False, export_animations=False)
