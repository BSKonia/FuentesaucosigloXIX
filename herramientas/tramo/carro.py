"""El carro de varas, pieza a pieza, con las mismas medidas que usa la física (no las cambia). Uso: blender -b --factory-startup -P carro.py -- salida.glb
Ejes: x adelante, y izquierda, z arriba. La rueda va aparte, centrada en su eje, porque gira."""
import bpy, sys, os, math, time, numpy as np; T0 = time.time()
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from taller import R, O, Malla, guarda, ruido, sombra, viga
SAL = sys.argv[sys.argv.index('--') + 1]; bpy.ops.wm.read_factory_settings(use_empty=True); P = lambda *q: np.array(q, float)

def torno(M, perfil, n, capa, tono=1, eje='y', cen=(0, 0, 0), tosco=.0015, corte=None):
    """Pieza de revolución: perfil de (posición en el eje, radio)."""
    V, U, F = [], [], []; m = len(perfil); lon = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(perfil, perfil[1:])])])
    for i in range(n + 1):
        a = 2 * math.pi * i / n
        for j, (e, r) in enumerate(perfil):
            q = {'y': (math.cos(a) * r, e, math.sin(a) * r), 'z': (math.cos(a) * r, math.sin(a) * r, e), 'x': (e, math.cos(a) * r, math.sin(a) * r)}[eje]; q = np.array(q) + cen; q = q + tosco * ruido((q * (1 if i < n else 1))[None], .05, 4)[0] * np.sign(q - cen); V.append(q); U.append((3 + a * max(r, .03), 2 + lon[j]))
    for i in range(n):
        for j in range(m - 1): a = i * m + j; f = (a, a + 1, a + m + 1, a + m); F.append(f if eje != 'y' else f[::-1])
    M.mete(V, F, (1, 1, 1, 1), U, (tono, capa / 8))
def curva(M, pts, r, capa, tono=1, n=7):
    """Soga o vara redonda por una serie de puntos."""
    pts = np.array(pts, float); t = np.gradient(pts, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; up = P(0, 0, 1) if abs(t[0][2]) < .9 else P(1, 0, 0); V, U, F, l = [], [], [], 0; r = np.broadcast_to(r, len(pts)); a0 = np.cross(t[0], up); a0 /= np.linalg.norm(a0)
    for k, p in enumerate(pts):
        a0 = a0 - t[k] * (a0 @ t[k]); a0 /= np.linalg.norm(a0); b = np.cross(t[k], a0); l += np.linalg.norm(p - pts[k - 1]) if k else 0
        for i in range(n + 1): w = 2 * math.pi * i / n; V.append(p + (a0 * math.cos(w) + b * math.sin(w)) * r[k]); U.append((2 + w * r[k], 2 + l))
    for k in range(len(pts) - 1):
        for i in range(n): q = k * (n + 1) + i; F.append((q, q + 1, q + n + 2, q + n + 1))
    M.mete(V, F, (1, 1, 1, 1), U, (tono, capa / 8))
def clavo(M, p, n, r=.011, al=.006):
    n = np.array(n, float); n /= np.linalg.norm(n); a = np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0)); a /= np.linalg.norm(a); b = np.cross(n, a); V = [p + (a * math.cos(w) + b * math.sin(w)) * r * q + n * h for q, h in ((1, 0), (.7, al)) for w in np.arange(7) * math.tau / 7] + [p + n * al * 1.25]; M.mete(V, [(i, (i + 1) % 7, 7 + (i + 1) % 7, 7 + i) for i in range(7)] + [(7 + i, 7 + (i + 1) % 7, 14) for i in range(7)], (1, 1, 1, 1), (2, 2), (1, .75))

# --- Rueda: radio .65, doce radios, seis pinas y llanta clavada
W = Malla(); torno(W, [(-.175, .0), (-.175, .045), (-.165, .062), (-.13, .066), (-.125, .078), (-.085, .088), (-.06, .108), (.06, .108), (.085, .088), (.125, .078), (.13, .066), (.165, .062), (.175, .045), (.175, .0)], 22, 5, .82)
for y in (-.108, .108): torno(W, [(y - .016, .080), (y - .015, .092), (y + .015, .092), (y + .016, .080)], 22, 6)
torno(W, [(-.21, 0), (-.21, .026), (-.17, .03)], 10, 6); torno(W, [(.17, .03), (.21, .026), (.21, 0)], 10, 6)
for i in range(12):
    a = i * math.tau / 12; d, t = P(math.cos(a), 0, math.sin(a)), P(-math.sin(a), 0, math.cos(a)); V, U, F = [], [], []; to = R.uniform(.85, 1.12); se = R.random() * 9; al = .012 if i % 2 else -.012; K = [(.085, .021, .036), (.13, .021, .036), (.17, .0185, .030), (.3, .0165, .0235), (.44, .0165, .022), (.52, .018, .025), (.575, .02, .028)]
    for r, u, v in K:
        for j in range(11): w = math.tau * j / 10; q = d * r + t * math.copysign(abs(math.cos(w)) ** .7, math.cos(w)) * u + P(0, 1, 0) * (math.copysign(abs(math.sin(w)) ** .7, math.sin(w)) * v + al * (1 - r / .6)); V.append(q + .0014 * ruido((q + se)[None], .03, 6)[0]); U.append((se + w * .024, 1 + r))
    W.mete(V, [(k * 11 + j + 11, k * 11 + j + 12, k * 11 + j + 1, k * 11 + j) for k in range(len(K) - 1) for j in range(10)], (1, 1, 1, 1), U, (to, 5 / 8))
for i in range(6):
    a0, a1 = i * math.tau / 6 + .008 + math.tau / 24, (i + 1) * math.tau / 6 - .008 + math.tau / 24; to = R.uniform(.82, 1.1); se = R.random() * 9; per = [(.552, -.03), (.558, -.037), (.628, -.038), (.634, -.036), (.634, .036), (.628, .038), (.558, .037), (.552, .03)]; V, U, F = [], [], []; N = 14; de = R.normal(0, .0025)
    for k in range(N + 1):
        a = a0 + (a1 - a0) * k / N
        for j in range(9): r, y = per[j % 8]; r += de + .0022 * ruido(P(math.cos(a), y * 3 + se, math.sin(a))[None], .06, 7)[0] - (.004 if k in (0, N) else 0); V.append((math.cos(a) * r, y, math.sin(a) * r)); U.append((se + j * .035, 1 + a * .6))
    F = [(k * 9 + j, k * 9 + j + 1, k * 9 + j + 10, k * 9 + j + 9) for k in range(N) for j in range(8)] + [tuple(range(8))[::-1], tuple(N * 9 + j for j in range(8))]; W.mete(V, F, (1, 1, 1, 1), U, (to, 5 / 8))
torno(W, [(-.036, .634), (-.0375, .648), (-.033, .651), (.033, .651), (.0375, .648), (.036, .634)], 72, 6, 1.25, tosco=.0022)
for i in range(24): a = (i + .3) * math.tau / 24; clavo(W, P(math.cos(a) * .649, .018 * (1 if i % 2 else -1), math.sin(a) * .649), (math.cos(a), 0, math.sin(a)), .010, .0035)
rueda = W.objeto('rueda', True)

# --- Caja, varas y arreglos
C = Malla()
def vara(M, pts, an, al, tono=1, n=26, tosco=.006, capa=5, afina=1.):
    """Palo labrado que sigue una curva suave por sus puntos."""
    pts = np.array(pts, float); t = np.linspace(0, len(pts) - 1, n); q = np.stack([np.interp(t, np.arange(len(pts)), pts[:, i]) for i in range(3)], 1)
    for _ in range(3): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    T = np.gradient(q, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; m = min(an, al) * .22; px, py = an / 2, al / 2; per = [(-px + m, -py), (px - m, -py), (px, -py + m), (px, py - m), (px - m, py), (-px + m, py), (-px, py - m), (-px, -py + m)]; se = R.random() * 9; V, U = [], []; l = 0; lon = np.concatenate([[0], np.cumsum([math.dist(per[i], per[(i + 1) % 8]) for i in range(8)])])
    for k in range(n):
        s = np.cross(T[k], (0, 0, 1)); s /= np.linalg.norm(s); u = np.cross(s, T[k]); l += np.linalg.norm(q[k] - q[k - 1]) if k else 0; e = 1 + (afina - 1) * k / (n - 1)
        for i in range(9): x, y = per[i % 8]; d = s * x + u * y; V.append(q[k] + d * e + d / np.linalg.norm(d) * tosco * ruido((q[k] + d + se)[None], .12, 5)[0]); U.append((se % 7 + lon[i], se * .3 + l))
    F = [(k * 9 + i + 9, k * 9 + i + 10, k * 9 + i + 1, k * 9 + i) for k in range(n - 1) for i in range(8)] + [tuple(range(8)), tuple((n - 1) * 9 + i for i in range(8))[::-1]]; M.mete(V, F, (1, 1, 1, 1), U, (tono, capa / 8))
for s in (-1, 1):
    vara(C, [(-1.26, s * .46, .82), (-.4, s * .462, .822), (.5, s * .46, .825), (1.15, s * .455, .84), (1.9, s * .415, .905), (2.6, s * .375, .965), (3.18, s * .36, 1.0)], .078, .098, .95, 34, .007, afina=.72)
    torno(C, [(3.09, .0385), (3.10, .043), (3.17, .042), (3.19, .034), (3.195, 0)], 12, 6, eje='x', cen=(0, s * .36, .998)); curva(C, [(2.55 + .035 * math.cos(w), s * .375, .905 + .035 * math.sin(w)) for w in np.linspace(0, math.tau, 14)], .006, 6)
    for x in (-.9, .05, .95): viga(C, (x, s * .46, .765), (x, s * .46, .885), .05, .088, up=(1, 0, 0), seg=2, tosco=.001, capa=6)
    y = lambda z: s * (.52 + .05 * (z - .84) / .56)
    for z, r in ((1.345, .030), (1.10, .022)):
        q = [(x, y(z) + R.normal(0, .004), z + R.normal(0, .005)) for x in np.linspace(-1.22, 1.17, 9)]; f = np.interp(np.linspace(0, 8, 28), range(9), range(9)); curva(C, np.stack([np.interp(f, range(9), np.array(q)[:, i]) for i in range(3)], 1), r * (1 + .05 * np.sin(np.arange(28) * 1.3)), 5, R.uniform(.85, 1.05), 9)
    for i in range(8):
        x = -1.1 + i * .31 + R.normal(0, .006); viga(C, (x, s * .515, .80), (x + R.normal(0, .008), y(1.42) , 1.42 + R.uniform(-.03, .03)), .034, .042, up=(1, 0, 0), seg=6, tosco=.005, tono=R.uniform(.8, 1.12), bisel=.28)
        if i in (0, 3, 7):   # ataduras de soga
            for v in range(4): z = 1.325 + v * .013; curva(C, [(x + .034 * math.cos(w), y(z) + .040 * math.sin(w), z + .006 * math.sin(w * 2 + v)) for w in np.linspace(0, math.tau, 12)], .0065, 9, .9, 5)
for i in range(9):   # tablas del piso, cada una con su desgaste
    x = -1.06 + i * .262; viga(C, (x + R.normal(0, .003), -.51 - R.random() * .015, .885 + R.normal(0, .003)), (x + R.normal(0, .003), .51 + R.random() * .015, .885 + R.normal(0, .003)), .25, .03, seg=12, tosco=.005, bisel=.2, tono=R.uniform(.78, 1.15))
    for y_ in (-.45, .45):
        for q in (-.07, .07): clavo(C, P(x + q, y_, .9), (0, 0, 1), .008, .003)
for x in (-.75, .0, .8): viga(C, (x, -.52, .79), (x, .52, .79), .08, .075, seg=6, tosco=.007, tono=.8)
viga(C, (0, -.53, .70), (0, .53, .70), .13, .12, seg=8, tosco=.008, tono=.78); viga(C, (0, -.88, .65), (0, .88, .65), .055, .055, seg=4, tosco=.002, capa=6)
for s in (-1, 1): viga(C, (0, s * .42, .615), (0, s * .42, .80), .035, .15, up=(1, 0, 0), seg=2, tosco=.002, capa=6)
viga(C, (.86, -.56, 1.165), (.86, .56, 1.165), .27, .042, seg=12, tosco=.006, tono=.95, bisel=.3); viga(C, (1.32, -.47, .80), (1.32, .47, .80), .21, .036, seg=10, tosco=.006, tono=.85)
for z in (.98, 1.14, 1.31): viga(C, (-1.2, -.55, z), (-1.2, .55, z), .022, .12, seg=10, tosco=.005, tono=R.uniform(.8, 1.1), up=(0, 0, 1))
# Farol de hojalata colgado a la derecha
f = P(1.05, -.68, 0)
for a in (-1, 1):
    for b in (-1, 1): viga(C, f + (a * .048, b * .048, 1.275), f + (a * .048, b * .048, 1.455), .009, .009, up=(1, 0, 0), seg=1, tosco=0, capa=6)
torno(C, [(1.255, 0), (1.255, .078), (1.272, .078), (1.275, .06)], 14, 6, eje='z', cen=f); torno(C, [(1.452, .078), (1.458, .08), (1.50, .034), (1.515, .03), (1.518, 0)], 14, 6, eje='z', cen=f); curva(C, [f + (.035 * math.cos(w), 0, 1.53 + .035 * math.sin(w)) for w in np.linspace(0, math.tau, 12)], .004, 6); viga(C, f + (0, .14, 1.525), f + (0, -.03, 1.545), .018, .018, seg=2, tosco=.001, capa=6)
torno(C, [(1.275, .0), (1.275, .016), (1.33, .015), (1.332, 0)], 8, 0, eje='z', cen=f)
# Botijo, rollo de soga, cuba del agua y látigo
bo = (-1.33, -.30, 0); torno(C, [(1.005, 0), (1.005, .055), (1.03, .085), (1.09, .108), (1.15, .098), (1.19, .055), (1.21, .03), (1.235, .028), (1.238, 0)], 18, 6 if False else 2, .98, eje='z', cen=bo, tosco=.002); curva(C, [np.add(bo, (0, .06 * math.cos(w), 1.19 + .062 * math.sin(w))) for w in np.linspace(.2, math.pi - .2, 9)], .011, 2); curva(C, [np.add(bo, (.0, 0, 1.25)), (-1.27, -.30, 1.31), (-1.21, -.30, 1.37), (-1.19, -.29, 1.33)], .006, 9)
cu = (-.38, .0, .60)
torno(C, [(-.24, 0), (-.24, .105), (-.12, .128), (0, .134), (.12, .128), (.24, .105), (.24, 0)], 16, 5, .7, eje='x', cen=cu)
for e, r in ((-.2, .117), (-.09, .134), (.09, .134), (.2, .117)): torno(C, [(e - .014, r - .004), (e - .013, r + .003), (e + .013, r + .003), (e + .014, r - .004)], 16, 6, eje='x', cen=cu)
for e in (-.14, .14): curva(C, [(cu[0] + e, .16 * math.sin(w), .69 - .235 * math.cos(w) * (1 if math.cos(w) > 0 else .3)) for w in np.linspace(-1.9, 1.9, 14)], .008, 9)
for k in range(5): curva(C, [(1.13 + .012 * math.sin(w * 3 + k), .58 + .012 * k * .4 + .02 * math.sin(w), 1.17 + (.115 + .004 * k) * math.cos(w)) if False else (1.02 + (.10 + .004 * k) * math.sin(w), .605 + .012 * (k % 3), 1.25 + (.13 + .005 * k) * math.cos(w)) for w in np.linspace(0, math.tau, 22)], .009, 9, R.uniform(.9, 1.1), 6)
curva(C, [(1.12, .50, .86), (1.13, .52, 1.3), (1.12, .56, 1.8), (1.05, .60, 2.12)], np.linspace(.013, .006, 4), 5, .8, 6)

# --- Carga: sacos de arpillera que caen, se hinchan y se apoyan unos en otros
def estorbo(nom, a, b, c, d, e, g):
    bpy.ops.mesh.primitive_cube_add(location=(a, b, c), scale=(d / 2, e / 2, g / 2)); o = bpy.context.object; o.name = nom; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .006; o.collision.cloth_friction = 25; return o
es = [estorbo('piso', 0, 0, .80, 3, 1.3, .2)] + [estorbo('lado', 0, s * .62, 1.2, 2.6, .14, 1.4) for s in (-1, 1)] + [estorbo('cola', -1.29, 0, 1.2, .14, 1.3, 1.4), estorbo('asiento', .86, 0, 1.12, .27, 1.1, .14)]; sacos = []
def saco(x, y, z, giro, L=.78, A=.50, pres=25):
    nx, ny = 30, 20; V, F = [], []; id_ = {}
    for lado in (0, 1):
        for i in range(nx + 1):
            for j in range(ny + 1):
                b = i in (0, nx) or j in (0, ny); key = (i, j, 0 if b else lado)
                if key not in id_: id_[key] = len(V); u, v = i / nx - .5, j / ny - .5; V.append((u * L, v * A * (1 - .12 * max(0, u * 2) ** 6), 0 if b else (.045 if lado else -.045)))
    for lado in (0, 1):
        for i in range(nx):
            for j in range(ny): q = [id_[(a, b, 0 if a in (0, nx) or b in (0, ny) else lado)] for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]; F.append(q if lado else q[::-1])
    me = bpy.data.meshes.new('saco'); me.from_pydata(V, [], F); ob = bpy.data.objects.new('saco', me); bpy.context.collection.objects.link(ob); ob.location = (x, y, z); ob.rotation_euler = (R.normal(0, .06), R.normal(0, .06), giro); m = ob.modifiers.new('tela', 'CLOTH'); s = m.settings; s.quality = 5; s.mass = .35; s.tension_stiffness = s.compression_stiffness = 22; s.shear_stiffness = 12; s.bending_stiffness = .9; s.use_pressure = True; s.uniform_pressure_force = pres; s.air_damping = 3; m.collision_settings.collision_quality = 2; m.collision_settings.distance_min = .006; m.collision_settings.friction = 20
    # Cada saco cae solo; al asentarse queda fijo y sirve de apoyo al siguiente
    FIN = 55; m.point_cache.frame_end = FIN; sc = bpy.context.scene; sc.frame_end = FIN
    for f_ in range(1, FIN + 1): sc.frame_set(f_)
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = e.to_mesh(); W_ = [tuple(ob.matrix_world @ v.co) for v in q.vertices]; e.to_mesh_clear(); bpy.data.objects.remove(ob); me = bpy.data.meshes.new('fijo'); me.from_pydata(W_, [], F); ob = bpy.data.objects.new('fijo', me); bpy.context.collection.objects.link(ob); ob.modifiers.new('col', 'COLLISION'); ob.collision.thickness_outer = .008; ob.collision.cloth_friction = 25; sacos.append(ob); ob['uv'] = [c for v in V for c in v[:2]]; print('saco', time.time() - T0, flush=True)
saco(-.76, -.27, 1.05, .06); saco(-.74, .26, 1.06, 3.05); saco(-.08, -.27, 1.05, 3.2, .70); saco(-.05, .27, 1.05, .05, .70); saco(-.62, .02, 1.42, .28, .76)
sac = Malla()
for ob in sacos:
    me = ob.data; V = np.array([ob.matrix_world @ v.co for v in me.vertices]); uv = np.array(ob['uv'][:]).reshape(-1, 2)[:len(V)]; print('saco', V.min(0).round(2), V.max(0).round(2))
    sac.mete(V, [tuple(p.vertices) for p in me.polygons], (1, 1, 1, 1), uv + 2 + R.random(2), (R.uniform(.82, 1.06), 1.0))
    # Boca cosida con cuerda y dos orejas en las esquinas
    bor = [i for i, (a, b) in enumerate(uv) if a > uv[:, 0].max() - 1e-5]; bor.sort(key=lambda i: uv[i][1]); curva(sac, [V[i] + (V[i] - V.mean(0)) / np.linalg.norm(V[i] - V.mean(0)) * .006 for i in bor], .007, 9, .8, 5)
for ob in es + sacos: bpy.data.objects.remove(ob)
# Manta doblada en el asiento
n, m_ = 22, 16; V, U = [], []
for i in range(n + 1):
    for j in range(m_ + 1): u, v = i / n - .5, j / m_ - .5; x = .86 + v * .40; b = abs(v * .40) - .135; V.append((x if b < 0 else .86 + math.copysign(.135 + .012 * math.sin(b * 20), v), u * .62 + .01 * math.sin(v * 9), 1.197 + .007 * ruido(P(u * 4, v * 3, 0)[None], .5, 90)[0] - max(0, b) * 1.5 - (.004 if b > 0 else 0))); U.append((2 + u * .62, 2 + v * .4))
sac.mete(V, [(i * (m_ + 1) + j, i * (m_ + 1) + j + 1, (i + 1) * (m_ + 1) + j + 1, (i + 1) * (m_ + 1) + j)[::-1] for i in range(n) for j in range(m_)], (1, 1, 1, 1), U, (.55, 1.0))
caja, carga = C.objeto('caja', True), sac.objeto('carga', True)
for ob in (caja, rueda):   # cantos vivos entre piezas
    ob.data.set_sharp_from_angle(angle=math.radians(38)) if hasattr(ob.data, 'set_sharp_from_angle') else None
rueda.location = (0, 6, 0); bpy.context.view_layer.update(); sombra([caja, carga, rueda], None, 1.2); rueda.location = (0, 0, 0); guarda([caja, carga, rueda], SAL); print({o.name: len(o.data.polygons) for o in (caja, carga, rueda)})
