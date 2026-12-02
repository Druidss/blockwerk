"""BLOCKWERK hidden-line 3D renderer.

Small software renderer for the "geek / CAD" look of the BTC Atlas website:
z-buffer rasterisation with flat shading, silhouette + feature edges drawn on top,
dashed hidden edges, perspective decals and emissive glow. Output: transparent PNG.
"""
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")

INK = (11, 11, 11)
PAPER = (240, 237, 230)
ORANGE = (214, 90, 31)
METAL = (166, 170, 173)

STYLES = {
    "dark": dict(lo=(14, 14, 15), hi=(50, 50, 54), edge=(240, 237, 230, 235), hid=(166, 170, 173, 46), ew=1.6),
    "dark2": dict(lo=(20, 20, 22), hi=(74, 74, 80), edge=(240, 237, 230, 235), hid=(166, 170, 173, 46), ew=1.6),
    "metal": dict(lo=(40, 41, 43), hi=(128, 131, 134), edge=(246, 244, 239, 240), hid=(166, 170, 173, 70), ew=1.6),
    "paper": dict(lo=(196, 191, 181), hi=(250, 248, 243), edge=(11, 11, 11, 235), hid=(11, 11, 11, 60), ew=1.6),
    "paper2": dict(lo=(168, 163, 154), hi=(226, 222, 214), edge=(11, 11, 11, 235), hid=(11, 11, 11, 60), ew=1.6),
    "inkp": dict(lo=(14, 14, 15), hi=(46, 46, 50), edge=(11, 11, 11, 255), hid=(11, 11, 11, 60), ew=1.6),
    "orange": dict(lo=(112, 40, 10), hi=(255, 132, 70), edge=(255, 228, 210, 245), hid=(255, 160, 120, 90), ew=1.6),
    "orange_p": dict(lo=(150, 52, 14), hi=(255, 140, 80), edge=(11, 11, 11, 240), hid=(11, 11, 11, 60), ew=1.6),
}


def S(kind, **kw):
    st = dict(STYLES[kind])
    st.update(kw)
    return st


# ----------------------------------------------------------------- math

def unit(v):
    v = np.asarray(v, float)
    n = np.linalg.norm(v)
    return v / n if n > 0 else v


def Rx(a):
    a = math.radians(a)
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def Ry(a):
    a = math.radians(a)
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def Rz(a):
    a = math.radians(a)
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def newell(P):
    n = np.zeros(3)
    k = len(P)
    for i in range(k):
        a, b = P[i], P[(i + 1) % k]
        n[0] += (a[1] - b[1]) * (a[2] + b[2])
        n[1] += (a[2] - b[2]) * (a[0] + b[0])
        n[2] += (a[0] - b[0]) * (a[1] + b[1])
    return unit(n)


# ----------------------------------------------------------------- meshes

class Mesh:
    def __init__(self, V, F, st=None, double=False, name=""):
        self.V = np.asarray(V, dtype=float).reshape(-1, 3)
        self.F = [list(map(int, f)) for f in F]
        self.st = dict(st or STYLES["dark"])
        self.double = double
        self.decals = {}
        self.name = name

    def T(self, M=None, t=(0, 0, 0), pivot=(0, 0, 0)):
        V = self.V - np.asarray(pivot, float)
        if M is not None:
            V = V @ np.asarray(M, float).T
        V = V + np.asarray(pivot, float) + np.asarray(t, float)
        m = Mesh(V, self.F, self.st, self.double, self.name)
        m.decals = dict(self.decals)
        return m

    def styled(self, **kw):
        m = self.T()
        m.st.update(kw)
        return m

    def restyle(self, st):
        m = self.T()
        m.st = dict(st)
        return m


def T_all(meshes, M=None, t=(0, 0, 0), pivot=(0, 0, 0)):
    return [m.T(M, t, pivot) for m in meshes]


def merge(meshes, st=None, double=False):
    V, F, off = [], [], 0
    for m in meshes:
        V.append(m.V)
        F += [[i + off for i in f] for f in m.F]
        off += len(m.V)
    return Mesh(np.vstack(V), F, st or meshes[0].st, double)


def weld(m, tol=1e-5):
    key = np.round(m.V / tol).astype(np.int64)
    _, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    out = Mesh(m.V[idx], [[int(inv[i]) for i in f] for f in m.F], m.st, m.double, m.name)
    return out


def orient_outward(m, center=None):
    c = m.V.mean(axis=0) if center is None else np.asarray(center, float)
    for i, f in enumerate(m.F):
        P = m.V[f]
        if np.dot(newell(P), P.mean(axis=0) - c) < 0:
            m.F[i] = f[::-1]
    return m


def box(c, s, st=None):
    x, y, z = c
    a, b, d = [v / 2.0 for v in s]
    V = [[x - a, y - b, z - d], [x + a, y - b, z - d], [x + a, y + b, z - d], [x - a, y + b, z - d],
         [x - a, y - b, z + d], [x + a, y - b, z + d], [x + a, y + b, z + d], [x - a, y + b, z + d]]
    F = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]]
    return Mesh(V, F, st)


# decal corner orders for box faces (TL, TR, BR, BL)
BOX_TOP = [3, 2, 6, 7]      # +y face, read from front/above
BOX_FRONT = [7, 6, 5, 4]    # +z face
BOX_RIGHT = [6, 2, 1, 5]    # +x face, read from +x
BOX_LEFT = [3, 7, 4, 0]     # -x face


def _axis_map(axis):
    if axis == "y":
        return lambda u, v, w: (u, w, v)
    if axis == "z":
        return lambda u, v, w: (u, v, w)
    return lambda u, v, w: (w, u, v)


def prism(poly, w0, w1, axis="z", c=(0, 0, 0), st=None):
    """Extrude a 2D polygon (u,v) between w0..w1 along axis. Returns mesh (cap faces 0,1)."""
    mp = _axis_map(axis)
    n = len(poly)
    V = [np.add(mp(u, v, w0), c) for u, v in poly] + [np.add(mp(u, v, w1), c) for u, v in poly]
    F = [list(range(n))[::-1], list(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        F.append([i, j, n + j, n + i])
    m = Mesh(V, F, st)
    return orient_outward(m)


def ngon(n, r, a0=0.0):
    return [(r * math.cos(a0 + 2 * math.pi * i / n), r * math.sin(a0 + 2 * math.pi * i / n)) for i in range(n)]


def cylinder(c, r, h, n=32, axis="y", st=None):
    return prism(ngon(n, r), -h / 2.0, h / 2.0, axis, c, st)


def rrect(w, h, r, seg=6):
    pts = []
    corners = [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)]
    for cx, cy, a0 in corners:
        for k in range(seg + 1):
            a = math.radians(a0 + 90.0 * k / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def ring(c, r_in, r_out, h, n=48, axis="z", st=None):
    mp = _axis_map(axis)
    V = []
    for w in (-h / 2.0, h / 2.0):
        for r in (r_in, r_out):
            for i in range(n):
                a = 2 * math.pi * i / n
                V.append(np.add(mp(r * math.cos(a), r * math.sin(a), w), c))
    idx = lambda wi, ri, i: wi * 2 * n + ri * n + (i % n)
    F, want = [], []
    ax = np.array(mp(0, 0, 1), float)
    for i in range(n):
        F.append([idx(1, 0, i), idx(1, 1, i), idx(1, 1, i + 1), idx(1, 0, i + 1)]); want.append(("ax", 1))
        F.append([idx(0, 0, i), idx(0, 0, i + 1), idx(0, 1, i + 1), idx(0, 1, i)]); want.append(("ax", -1))
        F.append([idx(0, 1, i), idx(0, 1, i + 1), idx(1, 1, i + 1), idx(1, 1, i)]); want.append(("rad", 1))
        F.append([idx(0, 0, i), idx(1, 0, i), idx(1, 0, i + 1), idx(0, 0, i + 1)]); want.append(("rad", -1))
    m = Mesh(V, F, st)
    cc = np.asarray(c, float)
    for k, f in enumerate(m.F):
        P = m.V[f]
        nrm = newell(P)
        kind, sgn = want[k]
        if kind == "ax":
            d = ax * sgn
        else:
            p = P.mean(axis=0) - cc
            d = (p - ax * np.dot(p, ax)) * sgn
        if np.dot(nrm, d) < 0:
            m.F[k] = f[::-1]
    return m


def torus(c, R, r, nu=40, nv=10, axis="z", st=None):
    mp = _axis_map(axis)
    V, centers = [], []
    for i in range(nu):
        u = 2 * math.pi * i / nu
        for j in range(nv):
            v = 2 * math.pi * j / nv
            rr = R + r * math.cos(v)
            V.append(np.add(mp(rr * math.cos(u), rr * math.sin(u), r * math.sin(v)), c))
    F = []
    for i in range(nu):
        for j in range(nv):
            a = i * nv + j
            b = ((i + 1) % nu) * nv + j
            cc = ((i + 1) % nu) * nv + (j + 1) % nv
            d = i * nv + (j + 1) % nv
            F.append([a, b, cc, d])
            uu = 2 * math.pi * (i + 0.5) / nu
            centers.append(np.add(mp(R * math.cos(uu), R * math.sin(uu), 0), c))
    m = Mesh(V, F, st)
    for k, f in enumerate(m.F):
        P = m.V[f]
        if np.dot(newell(P), P.mean(axis=0) - centers[k]) < 0:
            m.F[k] = f[::-1]
    return m


def icosphere(c, r, sub=1, st=None):
    t = (1 + 5 ** 0.5) / 2
    V = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t),
         (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    V = [list(unit(v)) for v in V]
    F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6],
         [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10],
         [8, 6, 7], [9, 8, 1]]
    for _ in range(sub):
        cache, F2 = {}, []

        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in cache:
                V.append(list(unit(np.add(V[a], V[b]) / 2)))
                cache[k] = len(V) - 1
            return cache[k]

        for a, b, cc in F:
            ab, bc, ca = mid(a, b), mid(b, cc), mid(cc, a)
            F2 += [[a, ab, ca], [b, bc, ab], [cc, ca, bc], [ab, bc, ca]]
        F = F2
    m = Mesh(np.asarray(V) * r + np.asarray(c, float), F, st)
    return orient_outward(m, c)


def quad(p0, p1, p2, p3, st=None, double=True):
    return Mesh([p0, p1, p2, p3], [[0, 1, 2, 3]], st, double)


# ----------------------------------------------------------------- text / decals

def font(name="mono", size=40, weight=None):
    if name == "mono":
        return ImageFont.truetype(os.path.join(FONTS, "IBMPlexMono-Medium.ttf"), size)
    if name == "grotesk":
        f = ImageFont.truetype(os.path.join(FONTS, "SpaceGrotesk.ttf"), size)
        try:
            f.set_variation_by_axes([weight or 700])
        except Exception:
            pass
        return f
    if name == "doto":
        f = ImageFont.truetype(os.path.join(FONTS, "Doto.ttf"), size)
        try:
            f.set_variation_by_axes([0, weight or 900])
        except Exception:
            pass
        return f
    return ImageFont.truetype("arialbd.ttf", size)


def label(w, h, items, bg=None, border=None, bw=3):
    """items: list of (x, y, text, font, rgba, anchor)."""
    im = Image.new("RGBA", (w, h), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if border:
        d.rectangle([bw // 2, bw // 2, w - 1 - bw // 2, h - 1 - bw // 2], outline=border, width=bw)
    for it in items:
        x, y, text, f, col = it[:5]
        anchor = it[5] if len(it) > 5 else "la"
        d.text((x, y), text, font=f, fill=col, anchor=anchor)
    return im


def _persp_coeffs(dst, src):
    """Coefficients mapping output (dst) pixels -> input (src) pixels for PIL PERSPECTIVE."""
    A, B = [], []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B.append(v)
    return np.linalg.solve(np.asarray(A, float), np.asarray(B, float))


# ----------------------------------------------------------------- camera

class Cam:
    def __init__(self, pos, target, fov=30.0, up=(0, 1, 0), roll=0.0, shift=(0.0, 0.0)):
        self.pos = np.asarray(pos, float)
        f = unit(np.subtract(target, pos))
        r = unit(np.cross(f, up))
        u = np.cross(r, f)
        if roll:
            a = math.radians(roll)
            r, u = r * math.cos(a) + u * math.sin(a), -r * math.sin(a) + u * math.cos(a)
        self.R = np.stack([r, u, f])
        self.fov = fov
        self.shift = shift

    def setup(self, W, H):
        self.W, self.H = W, H
        self.focal = (H / 2.0) / math.tan(math.radians(self.fov) / 2)
        self.cx = W / 2.0 + self.shift[0] * W
        self.cy = H / 2.0 + self.shift[1] * H

    def cam(self, P):
        return (np.asarray(P, float) - self.pos) @ self.R.T

    def proj(self, Pc):
        z = np.maximum(Pc[..., 2], 1e-6)
        sx = self.cx + self.focal * Pc[..., 0] / z
        sy = self.cy - self.focal * Pc[..., 1] / z
        return sx, sy, 1.0 / z


# ----------------------------------------------------------------- scene

class Scene:
    def __init__(self):
        self.meshes = []
        self.lines = []

    def add(self, *ms):
        for m in ms:
            if isinstance(m, (list, tuple)):
                self.meshes.extend(m)
            else:
                self.meshes.append(m)

    def line(self, pts, color=(240, 237, 230, 200), w=1.4, dash=None, glow=None, depth=True):
        self.lines.append(dict(pts=np.asarray(pts, float), color=color, w=w, dash=dash, glow=glow, depth=depth))


def _raster(P, IZ, fids, W, H):
    zbuf = np.zeros((H, W), np.float32)
    fbuf = np.full((H, W), -1, np.int32)
    for t in range(len(fids)):
        (x0, y0), (x1, y1), (x2, y2) = P[t]
        minx = max(int(math.floor(min(x0, x1, x2))), 0)
        maxx = min(int(math.ceil(max(x0, x1, x2))), W - 1)
        miny = max(int(math.floor(min(y0, y1, y2))), 0)
        maxy = min(int(math.ceil(max(y0, y1, y2))), H - 1)
        if minx > maxx or miny > maxy:
            continue
        area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(area) < 1e-9:
            continue
        xs = np.arange(minx, maxx + 1, dtype=np.float32) + 0.5
        ys = np.arange(miny, maxy + 1, dtype=np.float32) + 0.5
        X, Y = np.meshgrid(xs, ys)
        w0 = ((x1 - X) * (y2 - Y) - (x2 - X) * (y1 - Y)) / area
        w1 = ((x2 - X) * (y0 - Y) - (x0 - X) * (y2 - Y)) / area
        w2 = 1.0 - w0 - w1
        m = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        if not m.any():
            continue
        iz = w0 * IZ[t, 0] + w1 * IZ[t, 1] + w2 * IZ[t, 2]
        sub = zbuf[miny:maxy + 1, minx:maxx + 1]
        fsub = fbuf[miny:maxy + 1, minx:maxx + 1]
        upd = m & (iz > sub)
        sub[upd] = iz[upd]
        fsub[upd] = fids[t]
    return zbuf, fbuf


def _runs(vis):
    runs, start = [], None
    for i, v in enumerate(vis):
        if v and start is None:
            start = i
        if not v and start is not None:
            runs.append((start, i)); start = None
    if start is not None:
        runs.append((start, len(vis)))
    return runs


def _draw_poly(d, xs, ys, col, w, dash=None):
    if len(xs) < 2:
        return
    if not dash:
        d.line(list(zip(xs.tolist(), ys.tolist())), fill=col, width=w, joint="curve")
        return
    on, off = dash
    seg = np.hypot(np.diff(xs), np.diff(ys))
    acc = np.concatenate([[0], np.cumsum(seg)])
    period = on + off
    phase = (acc % period) < on
    for a, b in _runs(phase):
        if b - a >= 1:
            b2 = min(b + 1, len(xs))
            d.line(list(zip(xs[a:b2].tolist(), ys[a:b2].tolist())), fill=col, width=w)


def render(scene, cam, W, H, path, SS=2, light=(-0.45, 0.8, 0.55), fog=None, glow_r=26, glow_a=0.85,
           tol=0.004, bloom=True):
    WS, HS = W * SS, H * SS
    cam.setup(WS, HS)
    L = unit(light)

    faces = []  # (mesh index, face index, world pts)
    for mi, m in enumerate(scene.meshes):
        if m.st.get("nofill"):
            continue
        for fi, f in enumerate(m.F):
            faces.append((mi, fi))
    nf = len(faces)
    colors = np.zeros((nf + 1, 4), np.uint8)
    normals = {}
    emissive = np.zeros(nf + 1, bool)
    tri_P, tri_IZ, tri_id = [], [], []
    gid_of = {}
    for g, (mi, fi) in enumerate(faces):
        m = scene.meshes[mi]
        Pw = m.V[m.F[fi]]
        n = newell(Pw)
        cen = Pw.mean(axis=0)
        vdir = unit(cam.pos - cen)
        ns = n if np.dot(n, vdir) >= 0 else -n
        lam = max(0.0, float(np.dot(ns, L)))
        t = min(1.0, 0.22 + 0.58 * lam + 0.20 * max(0.0, float(np.dot(ns, vdir))))
        lo, hi = np.asarray(m.st["lo"], float), np.asarray(m.st["hi"], float)
        col = lo + (hi - lo) * t
        a = m.st.get("alpha", 1.0)
        if fog:
            zc = cam.cam(cen)[2]
            k = np.clip((zc - fog[0]) / (fog[1] - fog[0]), 0, 1)
            a *= 1.0 - k * (1.0 - fog[2])
        colors[g] = [int(col[0]), int(col[1]), int(col[2]), int(255 * a)]
        if m.st.get("glow"):
            emissive[g] = True
        gid_of[(mi, fi)] = g
        Pc = cam.cam(Pw)
        sx, sy, iz = cam.proj(Pc)
        k = len(Pw)
        if k <= 4:
            for j in range(1, k - 1):
                tri_P.append([[sx[0], sy[0]], [sx[j], sy[j]], [sx[j + 1], sy[j + 1]]])
                tri_IZ.append([iz[0], iz[j], iz[j + 1]])
                tri_id.append(g)
        else:
            cc = cam.cam(cen[None, :])
            csx, csy, ciz = cam.proj(cc)
            for j in range(k):
                j2 = (j + 1) % k
                tri_P.append([[csx[0], csy[0]], [sx[j], sy[j]], [sx[j2], sy[j2]]])
                tri_IZ.append([ciz[0], iz[j], iz[j2]])
                tri_id.append(g)
    colors[nf] = [0, 0, 0, 0]
    zbuf, fbuf = _raster(np.asarray(tri_P, float), np.asarray(tri_IZ, float), np.asarray(tri_id), WS, HS)
    img = colors[np.where(fbuf < 0, nf, fbuf)]
    base = Image.fromarray(img, "RGBA")

    # decals
    for mi, m in enumerate(scene.meshes):
        for fi, (tex, corners) in m.decals.items():
            g = gid_of.get((mi, fi))
            if g is None:
                continue
            Pc = cam.cam(m.V[corners])
            sx, sy, _ = cam.proj(Pc)
            x0, x1 = int(max(0, math.floor(sx.min()))), int(min(WS, math.ceil(sx.max())))
            y0, y1 = int(max(0, math.floor(sy.min()))), int(min(HS, math.ceil(sy.max())))
            if x1 - x0 < 2 or y1 - y0 < 2:
                continue
            tw, th = tex.size
            dst = [(sx[i] - x0, sy[i] - y0) for i in range(4)]
            src = [(0, 0), (tw, 0), (tw, th), (0, th)]
            co = _persp_coeffs(dst, src)
            warped = tex.transform((x1 - x0, y1 - y0), Image.PERSPECTIVE, tuple(co), Image.BICUBIC)
            mask = (fbuf[y0:y1, x0:x1] == g)
            wa = np.asarray(warped).copy()
            wa[..., 3] = (wa[..., 3] * mask).astype(np.uint8)
            region = base.crop((x0, y0, x1, y1))
            region = Image.alpha_composite(region, Image.fromarray(wa, "RGBA"))
            base.paste(region, (x0, y0))

    zfar = ndimage.minimum_filter(zbuf, size=3)
    vis_layer = Image.new("RGBA", (WS, HS), (0, 0, 0, 0))
    hid_layer = Image.new("RGBA", (WS, HS), (0, 0, 0, 0))
    glow_layer = Image.new("L", (WS, HS), 0)
    dv, dh, dg = ImageDraw.Draw(vis_layer), ImageDraw.Draw(hid_layer), ImageDraw.Draw(glow_layer)

    def sample_draw(p0, p1, col, hcol, w, dash=None, glow=None, depth=True, fogk=True):
        Pc = cam.cam(np.stack([p0, p1]))
        if Pc[0, 2] <= 1e-3 or Pc[1, 2] <= 1e-3:
            return
        sx, sy, _ = cam.proj(Pc)
        n = int(max(2, math.hypot(sx[1] - sx[0], sy[1] - sy[0]) / 1.5))
        ts = np.linspace(0, 1, n)
        P = p0[None, :] * (1 - ts[:, None]) + p1[None, :] * ts[:, None]
        Pc = cam.cam(P)
        xs, ys, iz = cam.proj(Pc)
        ix = np.clip(xs.astype(int), 0, WS - 1)
        iy = np.clip(ys.astype(int), 0, HS - 1)
        inside = (xs >= 0) & (xs < WS) & (ys >= 0) & (ys < HS)
        if depth:
            vis = iz >= zfar[iy, ix] * (1.0 - tol)
        else:
            vis = np.ones(n, bool)
        vis &= inside
        c = col
        if fog and fogk:
            zc = float(Pc[:, 2].mean())
            k = np.clip((zc - fog[0]) / (fog[1] - fog[0]), 0, 1)
            c = (col[0], col[1], col[2], int(col[3] * (1.0 - k * (1.0 - fog[2]))))
        ww = max(1, int(round(w * SS)))
        for a, b in _runs(vis):
            _draw_poly(dv, xs[a:b], ys[a:b], c, ww, dash)
            if glow:
                _draw_poly(dg, xs[a:b], ys[a:b], 255, ww * 3, None)
        if hcol is not None:
            for a, b in _runs(~vis & inside):
                _draw_poly(dh, xs[a:b], ys[a:b], hcol, max(1, int(round(0.9 * SS))), (5 * SS, 4 * SS))

    for mi, m in enumerate(scene.meshes):
        st = m.st
        if st.get("noedge"):
            continue
        thr = math.cos(math.radians(st.get("feature", 28)))
        fn = [newell(m.V[f]) for f in m.F]
        front = [np.dot(fn[i], cam.pos - m.V[f].mean(axis=0)) > 0 for i, f in enumerate(m.F)]
        emap = {}
        for fi, f in enumerate(m.F):
            for a, b in zip(f, f[1:] + f[:1]):
                emap.setdefault((min(a, b), max(a, b)), []).append(fi)
        for (a, b), fl in emap.items():
            draw = False
            if len(fl) == 1:
                draw = True
            else:
                c = float(np.dot(fn[fl[0]], fn[fl[1]]))
                if m.double:
                    c = abs(c)
                if c < thr:
                    draw = True
                elif not m.double and front[fl[0]] != front[fl[1]]:
                    draw = True
            if draw:
                sample_draw(m.V[a], m.V[b], st["edge"], st.get("hid"), st.get("ew", 1.6),
                            glow=st.get("edge_glow"))

    for ln in scene.lines:
        P = ln["pts"]
        hcol = None
        for i in range(len(P) - 1):
            sample_draw(P[i], P[i + 1], ln["color"], hcol, ln["w"], ln["dash"], ln["glow"], ln["depth"])

    # glow from emissive faces + glowing lines
    gmask = np.asarray(glow_layer, np.float32) / 255.0
    gmask = np.maximum(gmask, (emissive[np.where(fbuf < 0, nf, fbuf)]).astype(np.float32))
    out = Image.new("RGBA", (WS, HS), (0, 0, 0, 0))
    if gmask.max() > 0:
        gm = Image.fromarray((gmask * 255).astype(np.uint8), "L")
        big = np.asarray(gm.filter(ImageFilter.GaussianBlur(glow_r * SS)), np.float32) / 255.0
        mid = np.asarray(gm.filter(ImageFilter.GaussianBlur(glow_r * SS * 0.3)), np.float32) / 255.0
        ga = np.clip(big * 3.4 * glow_a + mid * 1.3 * glow_a, 0, 0.92)
        g = np.zeros((HS, WS, 4), np.uint8)
        g[..., 0], g[..., 1], g[..., 2] = ORANGE[0], ORANGE[1] + 10, ORANGE[2]
        g[..., 3] = (ga * 255).astype(np.uint8)
        out = Image.alpha_composite(out, Image.fromarray(g, "RGBA"))
    out = Image.alpha_composite(out, base)
    out = Image.alpha_composite(out, hid_layer)
    out = Image.alpha_composite(out, vis_layer)
    if bloom and gmask.max() > 0:
        gm = Image.fromarray((gmask * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(6 * SS))
        b = np.zeros((HS, WS, 4), np.uint8)
        b[..., 0], b[..., 1], b[..., 2] = 255, 150, 90
        b[..., 3] = (np.asarray(gm, np.float32) * 0.35).astype(np.uint8)
        out = Image.alpha_composite(out, Image.fromarray(b, "RGBA"))
    out = out.resize((W, H), Image.LANCZOS)
    if path:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        out.save(path, optimize=True)
    return out
