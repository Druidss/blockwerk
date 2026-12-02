"""BLOCKWERK 3D assets: GPU, coin, wallet, node network, mempool, block, chain.

Usage:  python models.py [preview] [name ...]
"""
import math
import os
import sys

import numpy as np

from render3d import (BOX_FRONT, BOX_TOP, Cam, Mesh, ORANGE, Rx, Ry, Rz, S, Scene, box, cylinder, font, icosphere,
                      label, merge, ngon, orient_outward, prism, render, ring, rrect, torus, unit, weld, newell)

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "png")
INKA = (11, 11, 11, 255)
PAPERA = (240, 237, 230, 255)
ORA = (214, 90, 31, 255)
METALA = (166, 170, 173, 255)


# ================================================================ GPU

def shroud_plate(centers, hx, hy, r, z0, z1, n=48, st=None):
    angs = set(round(2 * math.pi * i / n, 9) for i in range(n))
    for sx in (1, -1):
        for sy in (1, -1):
            angs.add(round(math.atan2(sy * hy, sx * hx) % (2 * math.pi), 9))
    angs = sorted(angs)
    V, F = [], []

    def add(p):
        V.append(p)
        return len(V) - 1

    for cx in centers:
        cpts, rpts = [], []
        for a in angs:
            ca, sa = math.cos(a), math.sin(a)
            t = min(hx / abs(ca) if abs(ca) > 1e-9 else 1e9, hy / abs(sa) if abs(sa) > 1e-9 else 1e9)
            cpts.append((cx + r * ca, r * sa))
            rpts.append((cx + t * ca, t * sa))
        k = len(angs)
        for i in range(k):
            j = (i + 1) % k
            c0, c1, r0, r1 = cpts[i], cpts[j], rpts[i], rpts[j]
            F.append([add((c0[0], c0[1], z1)), add((r0[0], r0[1], z1)), add((r1[0], r1[1], z1)), add((c1[0], c1[1], z1))])
            F.append([add((c0[0], c0[1], z0)), add((c1[0], c1[1], z0)), add((c1[0], c1[1], z1)), add((c0[0], c0[1], z1))])
    m = Mesh(V, F, st)
    for i, f in enumerate(m.F):
        P = m.V[f]
        nrm = newell(P)
        cen = P.mean(axis=0)
        if abs(nrm[2]) > 0.5:
            if nrm[2] < 0:
                m.F[i] = f[::-1]
        else:
            cx = min(centers, key=lambda c: abs(c - cen[0]))
            d = np.array([cx - cen[0], -cen[1], 0.0])
            if np.dot(nrm, d) < 0:
                m.F[i] = f[::-1]
    m = weld(m)
    W = len(centers) * 2 * hx
    xl, xr = centers[0] - hx, centers[-1] + hx
    walls = [box(((xl + xr) / 2, hy, (z0 + z1) / 2), (W, 0.02, z1 - z0), st),
             box(((xl + xr) / 2, -hy, (z0 + z1) / 2), (W, 0.02, z1 - z0), st),
             box((xl, 0, (z0 + z1) / 2), (0.02, 2 * hy, z1 - z0), st),
             box((xr, 0, (z0 + z1) / 2), (0.02, 2 * hy, z1 - z0), st)]
    return [m] + walls


def btc_glyph(size=900, col=(11, 11, 11, 235), ring_col=None):
    from PIL import ImageDraw
    tex = label(size, size, [(size // 2, int(size * 0.505), "B", font("grotesk", int(size * 0.62), 700), col, "mm")])
    d = ImageDraw.Draw(tex)
    bw, bh = int(size * 0.04), int(size * 0.11)
    for x in (int(size * 0.435), int(size * 0.545)):
        d.rectangle([x, int(size * 0.17), x + bw, int(size * 0.17) + bh], fill=col)
        d.rectangle([x, int(size * 0.73), x + bw, int(size * 0.73) + bh], fill=col)
    if ring_col:
        d.ellipse([int(size * 0.07)] * 2 + [int(size * 0.93)] * 2, outline=ring_col, width=max(2, size // 150))
    return tex


def fan(cx, cy, cz, rot, st_hub, st_blade, n_blades=9, r0=1.35, r1=3.95):
    parts = []
    n = 32
    hub = cylinder((cx, cy, cz + 0.06), r0, 0.55, n=n, axis="z", st=st_hub)
    hub.decals[1] = (btc_glyph(400, (240, 237, 230, 210)), _cap_square(hub, n))
    parts.append(hub)
    for k in range(n_blades):
        th = math.radians(360.0 * k / n_blades + rot)
        V, F = [], []
        steps = 6
        for i in range(steps):
            t = i / (steps - 1)
            r = r0 + (r1 - r0) * t
            lead = th + math.radians(30.0 * t)
            trail = lead + math.radians(21.0 + 9.0 * t)
            V.append((cx + r * math.cos(lead), cy + r * math.sin(lead), cz + 0.24))
            V.append((cx + r * math.cos(trail), cy + r * math.sin(trail), cz - 0.2))
        for i in range(steps - 1):
            F.append([2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1])
        parts.append(Mesh(V, F, st_blade, double=True))
    parts.append(ring((cx, cy, cz - 0.05), r1 + 0.08, r1 + 0.22, 0.32, n=56, axis="z", st=st_hub))
    return parts


def _cap_square(m, n):
    """vertex indices (TL,TR,BR,BL) on the +w cap of a cylinder built by prism(ngon)."""
    q = n // 8
    return [n + 3 * q, n + q, n + 7 * q, n + 5 * q]


def gpu(explode=0.0, fan_rot=0.0, chip=False, fins=46, flat=False):
    E = explode
    D, D2, M, O = S("dark"), S("dark2"), S("metal"), S("orange")
    O_on = S("orange", glow=True, lo=(170, 62, 18), hi=(255, 170, 110)) if chip else S("orange")
    xo = lambda k: 0.0
    zb, zp, zh, zs, zf = -9.0 * E, -4.8 * E, 0.0, 5.0 * E, 8.8 * E
    parts = []
    layers = [(0, zb)]
    # backplate
    bp = box((xo(-2), 0, -2.52 + zb), (28.2, 11.4, 0.16), D2)
    tex = label(1400, 560, [
        (60, 70, "BLOCKWERK  /  HASHWERK-01", font("mono", 48), (240, 237, 230, 200)),
        (60, 140, "SHA-256 \u00b7 REV.B \u00b7 0x0000\u2026", font("mono", 40), (166, 170, 173, 170)),
    ] + [(60 + 52 * i, 330, "/", font("mono", 64), (166, 170, 173, 110)) for i in range(25)], bg=(0, 0, 0, 0))
    bp.decals[1] = (tex, BOX_FRONT)
    parts.append(bp)
    # PCB layer
    layers.append((len(parts), zp))
    zt = -2.04 + zp
    pcb = box((xo(-1), 0, -2.12 + zp), (27.4, 10.6, 0.16), D2)
    parts.append(pcb)
    fingers = box((-3.5 + xo(-1), -5.75, -2.12 + zp), (10.5, 0.9, 0.16), O)
    ftex = label(1050, 90, [(14 + 26 * i, 6, "|", font("mono", 72), (11, 11, 11, 200)) for i in range(40)], bg=(0, 0, 0, 0))
    fingers.decals[1] = (ftex, BOX_FRONT)
    parts.append(fingers)
    parts.append(box((9.6 + xo(-1), 5.75, -1.7 + zp), (4.4, 1.1, 0.8), D))
    parts.append(box((xo(-1) - 14.3, 0.3, -0.55 + zp), (0.25, 12.6, 4.1), M))
    gx = -3.0 + xo(-1)
    parts.append(box((gx, 0.2, zt + 0.06), (5.0, 5.0, 0.12), D))
    die_c = np.array([gx, 0.2, zt + 0.22]) + E * np.array([-8.6, -9.0, 13.5])
    die = box(tuple(die_c), (2.6 + 0.8 * E, 2.6 + 0.8 * E, 0.24), O_on)
    gpu.die_socket = np.array([gx, 0.2, zt + 0.12])
    gpu.die_pos = die_c
    dtex = label(520, 520, [(260, 210, "SHA", font("mono", 120), (11, 11, 11, 230), "mm"),
                            (260, 330, "256", font("mono", 120), (11, 11, 11, 230), "mm")], bg=(0, 0, 0, 0))
    die.decals[1] = (dtex, BOX_FRONT)
    parts.append(die)
    for (dx, dy) in [(-3.4, 2.0), (-3.4, -1.6), (3.4, 2.0), (3.4, -1.6), (-1.5, 3.55), (1.5, 3.55), (-1.5, -3.15), (1.5, -3.15)]:
        parts.append(box((gx + dx, 0.2 + dy, zt + 0.07), (1.3, 1.0, 0.14), D2))
    for i, x in enumerate(np.linspace(3.4, 11.8, 7)):
        for y in (1.8, -0.9):
            parts.append(box((x + xo(-1), y, zt + 0.35), (1.0, 1.0, 0.7), D))
        parts.append(cylinder((x + xo(-1), -3.4, zt + 0.35), 0.33, 0.7, n=14, axis="z", st=M))
    # heatsink
    layers.append((len(parts), zh))
    parts.append(box((xo(0), 0, -1.68 + zh), (26.6, 9.9, 0.18), M))
    for x in np.linspace(-13.0, 13.0, fins):
        parts.append(box((x + xo(0), 0, -0.42 + zh), (0.09, 9.8, 2.3), D2.copy() | dict(feature=40, hid=None)))
    for y in (-2.7, -0.9, 0.9, 2.7):
        parts.append(cylinder((xo(0) + 0.6, y, -1.0 + zh), 0.3, 28.6, n=12, axis="x", st=M))
    # shroud
    layers.append((len(parts), zs))
    centers = [-9.1 + xo(1), 0.0 + xo(1), 9.1 + xo(1)]
    parts += shroud_plate(centers, 4.55, 5.2, 4.15, 0.95 + zs, 1.45 + zs, st=D)
    plate = box((10.6 + xo(1), 4.65, 1.5 + zs), (5.6, 0.7, 0.06), D2)
    ptex = label(1120, 140, [(30, 70, "HASHWERK\u00b701 // 120 MH/s", font("mono", 64), (240, 237, 230, 220), "lm")],
                 bg=(0, 0, 0, 0))
    plate.decals[1] = (ptex, BOX_FRONT)
    parts.append(plate)
    parts.append(box((xo(1), -4.95, 1.48 + zs), (27.0, 0.14, 0.05), O))
    # fans
    layers.append((len(parts), zf))
    for cx in [-9.1 + xo(2), 0.0 + xo(2), 9.1 + xo(2)]:
        parts += fan(cx, 0.0, 1.15 + zf, fan_rot + cx * 7, D2, S("dark2", lo=(26, 26, 28), hi=(92, 92, 98)))
    bounds = [s for s, _ in layers] + [len(parts)]
    for (s0, h), s1 in zip(layers, bounds[1:]):
        for i in range(s0, s1):
            parts[i] = parts[i].T(None, (0, 0.34 * h, 0))
    if flat:
        parts = [p.T(Rx(-90)) for p in parts]
    return parts


# ================================================================ coin

def coin(tilt=(28, -32, 8)):
    n = 120
    poly = [((5.0 if i % 2 == 0 else 4.9) * math.cos(2 * math.pi * i / n),
             (5.0 if i % 2 == 0 else 4.9) * math.sin(2 * math.pi * i / n)) for i in range(n)]
    O = S("orange", feature=8)
    body = prism(poly, -0.45, 0.45, "z", st=O)
    tex = btc_glyph(900, (11, 11, 11, 235), ring_col=(11, 11, 11, 150))
    txt = "BLOCK 840.000 \u00b7 SUBVENTION 3,125 BTC \u00b7 "
    f = font("mono", 34)
    for i, ch in enumerate(txt * 2):
        a = math.radians(-90 + i * 360.0 / (len(txt) * 2))
        x, y = 450 + 405 * math.cos(a), 450 + 405 * math.sin(a)
        ch_im = label(60, 60, [(30, 30, ch, f, (11, 11, 11, 200), "mm")])
        ch_im = ch_im.rotate(-math.degrees(a) - 90, resample=3)
        tex.alpha_composite(ch_im, (int(x - 30), int(y - 30)))
    q = n // 8
    body.decals[1] = (tex, [n + 3 * q, n + q, n + 7 * q, n + 5 * q])
    rim = ring((0, 0, 0.5), 4.45, 4.75, 0.14, n=96, axis="z", st=O)
    parts = [body, rim]
    M = Rz(tilt[2]) @ Ry(tilt[1]) @ Rx(tilt[0])
    return [p.T(M) for p in parts]


# ================================================================ wallet

def key_parts(c=(0, 0, 0), M=None, st=None):
    st = st or S("paper2")
    parts = [torus((0, 0, 0), 1.25, 0.32, 36, 10, "z", st), box((3.9, 0, 0), (5.4, 0.6, 0.42), st)]
    for x, hgt in ((5.0, 1.0), (5.9, 0.7), (6.6, 1.15)):
        parts.append(box((x, -0.3 - hgt / 2, 0), (0.45, hgt, 0.42), st))
    tag = box((-0.4, -2.05, 0.0), (1.5, 1.0, 0.12), S("orange_p"))
    parts.append(tag)
    out = []
    for p in parts:
        q = p.T(M) if M is not None else p
        out.append(q.T(None, c))
    return out


def card(c, M, st, lines, w=8.56, d=5.4):
    m = box((0, 0, 0), (w, 0.07, d), st)
    items = []
    y = 60
    for txt, size, col in lines:
        items.append((60, y, txt, font("mono", size), col))
        y += int(size * 1.45)
    tex = label(856, 540, items, bg=(0, 0, 0, 0))
    m.decals[3] = (tex, BOX_TOP)
    return m.T(M).T(None, c)


def wallet(phi=12.0, out=1.0, show_key=True, show_line=True):
    P, P2, O = S("paper"), S("paper2"), S("orange_p")
    parts, sc_lines = [], []
    poly = rrect(10.2, 7.8, 0.9)
    right = prism([(u + 5.1, v) for u, v in poly], 0.0, 0.5, "y", st=P)
    left = prism([(u - 5.1, v) for u, v in poly], 0.0, 0.5, "y", st=P)
    R = Rz(-phi)
    piv = (0, 0.5, 0)
    parts.append(right)

    def L(m):
        return m.T(R, (0, 0, 0), piv)

    parts.append(L(left))
    # stitching
    st_pts = [(u + 5.1, 0.51, v) for u, v in rrect(9.4, 7.0, 0.55)]
    st_pts.append(st_pts[0])
    sc_lines.append(dict(pts=st_pts, color=(11, 11, 11, 150), w=1.0, dash=(7, 6)))
    stl = [(u - 5.1, 0.51, v) for u, v in rrect(9.4, 7.0, 0.55)]
    stl.append(stl[0])
    stl = (np.asarray(stl) - piv) @ R.T + piv
    sc_lines.append(dict(pts=stl, color=(11, 11, 11, 150), w=1.0, dash=(7, 6)))
    # pockets on left half
    for k, zf in enumerate((0.4, 1.3, 2.2)):
        depth = 3.7 - zf + 3.6
        pk = box((-5.1, 0.56 + 0.07 * k, 3.7 - depth / 2), (9.6, 0.06, depth), P2 if k % 2 else P)
        parts.append(L(pk))
    utxo = [
        ("UTXO #1", "100.000 sat", "txid 7f3a\u2026c21e:0", O),
        ("UTXO #2", "21.000 sat", "txid 1b0d\u2026a417:1", P),
        ("UTXO #3", "4.200 sat", "txid e93c\u20260f5b:0", P2),
    ]
    corner0 = None
    for k, (a, b, c_, st) in enumerate(utxo):
        tcol = (11, 11, 11, 235)
        lines = [(a, 46, tcol), (b, 78, tcol), (c_, 34, (11, 11, 11, 170))]
        if out < 0.05:
            base = np.array([-5.1, 0.62 + 0.08 * k, 0.6 - 0.9 * k])
            cpos = (base - piv) @ R.T + piv
            M = R
        else:
            fan_k = [-11.0, 1.0, 12.0][k] * out
            M = Rz(fan_k) @ Rx(70 * out)
            rise = 2.6 * out + (1.1 if k == 0 else 0.3 * k) * out
            cpos = np.array([-5.4 + [-1.0, 0.4, 1.9][k] * out, 0.8 + rise, -0.9 - 0.55 * k])
        parts.append(card(cpos, M, st, lines))
        if k == 0:
            corner0 = np.asarray(cpos) + np.array([4.28, 0.04, -2.7]) @ np.asarray(M).T
    # seed card on right half
    seed = box((5.2, 0.55, 0.3), (8.2, 0.06, 5.6), P2)
    stex = label(820, 560, [(50, 60, "SEED \u00b7 12 W\u00d6RTER", font("mono", 44), (11, 11, 11, 220)),
                            (50, 150, "\u2022\u2022\u2022\u2022  \u2022\u2022\u2022\u2022  \u2022\u2022\u2022\u2022", font("mono", 64), (11, 11, 11, 200)),
                            (50, 250, "\u2022\u2022\u2022\u2022  \u2022\u2022\u2022\u2022  \u2022\u2022\u2022\u2022", font("mono", 64), (11, 11, 11, 200)),
                            (50, 420, "NIEMALS TEILEN.", font("mono", 40), (214, 90, 31, 255))], bg=(0, 0, 0, 0))
    seed.decals[3] = (stex, BOX_TOP)
    parts.append(seed)
    if show_key:
        kM = Rz(16) @ Ry(-22) @ (np.eye(3) * 0.82)
        kc = np.array([3.9, 5.2, 1.7])
        parts += key_parts(kc, kM, S("paper2"))
        if show_line and out > 0.5 and corner0 is not None:
            tag = kc + np.array([-0.4, -2.55, 0.0]) @ kM.T
            ctrl = (tag + corner0) / 2 + np.array([0.0, 3.4, 0.6])
            pts = [(1 - t) ** 2 * tag + 2 * (1 - t) * t * ctrl + t ** 2 * corner0 for t in np.linspace(0, 1, 40)]
            sc_lines.append(dict(pts=pts, color=(214, 90, 31, 255), w=2.4, dash=(11, 7)))
            parts.append(icosphere(pts[26], 0.28, 1, S("orange_p", ew=1.2)))
    return parts, sc_lines


# ================================================================ network

def network_layout(seed=11, n=60):
    rng = np.random.default_rng(seed)
    pts = []
    while len(pts) < n:
        p = rng.uniform([-29, -9, -15], [29, 9, 15])
        if (p[0] / 29) ** 2 + (p[1] / 9) ** 2 + (p[2] / 15) ** 2 > 1:
            continue
        if all(np.linalg.norm(p - q) > 4.4 for q in pts):
            pts.append(p)
    pts = np.array(pts)
    E = set()
    d = np.linalg.norm(pts[:, None] - pts[None], axis=2)
    for i in range(n):
        for j in np.argsort(d[i])[1:4]:
            E.add((min(i, j), max(i, j)))
    # MST to guarantee connectivity
    inT, best = {0}, d[0].copy()
    par = np.zeros(n, int)
    while len(inT) < n:
        cand = [(best[j], j) for j in range(n) if j not in inT]
        _, j = min(cand)
        E.add((min(j, par[j]), max(j, par[j])))
        inT.add(j)
        for k in range(n):
            if k not in inT and d[j, k] < best[k]:
                best[k], par[k] = d[j, k], j
    origin = int(np.argmin(np.abs(pts[:, 0] + 18) + 0.5 * np.abs(pts[:, 2] - 6) + 0.3 * np.abs(pts[:, 1])))
    hop = np.full(n, 99)
    hop[origin] = 0
    frontier = [origin]
    adj = {i: [] for i in range(n)}
    for a, b in E:
        adj[a].append(b); adj[b].append(a)
    while frontier:
        nxt = []
        for a in frontier:
            for b in adj[a]:
                if hop[b] > hop[a] + 1:
                    hop[b] = hop[a] + 1
                    nxt.append(b)
        frontier = nxt
    return pts, sorted(E), origin, hop


def network(level=-1, packets=True, focus=True):
    pts, E, origin, hop = network_layout()
    parts, lines = [], []
    lit = hop <= level
    D2 = S("dark2", ew=1.3)
    for i, p in enumerate(pts):
        r = 0.95 if i == origin else 0.62
        if lit[i]:
            st = S("orange", glow=True, lo=(150, 54, 14), hi=(255, 160, 96), ew=1.3)
        else:
            st = D2
        parts.append(icosphere(p, r, 1, st))
        if i == origin:
            parts.append(torus(p, 1.9, 0.05, 48, 6, "y", S("orange", noedge=True, glow=True)))
    for a, b in E:
        pa, pb = pts[a], pts[b]
        if lit[a] and lit[b]:
            lines.append(dict(pts=[pa, pb], color=(214, 90, 31, 235), w=1.8, glow=True))
        else:
            lines.append(dict(pts=[pa, pb], color=(166, 170, 173, 92), w=1.0))
        if packets and level >= 0:
            for s_, t_ in ((a, b), (b, a)):
                if hop[s_] == level and hop[t_] == level + 1:
                    q = pts[s_] + (pts[t_] - pts[s_]) * 0.58
                    parts.append(box(q, (0.42, 0.42, 0.42), S("orange", glow=True, hi=(255, 190, 140))))
                    lines.append(dict(pts=[pts[s_], q], color=(255, 150, 90, 255), w=2.2, glow=True))
    if focus:
        cand = [i for i in range(len(pts)) if hop[i] == 3]
        f = min(cand, key=lambda i: abs(pts[i][0] - 9) + abs(pts[i][2] - 4) * 0.5) if cand else 0
        p = pts[f]
        for k in range(4):
            a0 = math.radians(45 + 90 * k)
            arc = [p + 1.7 * np.array([math.cos(a0 + t), 0, math.sin(a0 + t)]) for t in np.linspace(-0.45, 0.45, 8)]
            lines.append(dict(pts=arc, color=(240, 237, 230, 230), w=1.6))
        network.focus = f
    # floor grid (polar)
    for rr in (8, 16, 24, 32):
        circ = [(rr * math.cos(t), -9.5, rr * 0.55 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 120)]
        lines.append(dict(pts=circ, color=(166, 170, 173, 40), w=1.0, dash=(6, 8)))
    for k in range(12):
        t = 2 * math.pi * k / 12
        lines.append(dict(pts=[(8 * math.cos(t), -9.5, 4.4 * math.sin(t)), (32 * math.cos(t), -9.5, 17.6 * math.sin(t))],
                          color=(166, 170, 173, 30), w=1.0))
    return parts, lines, pts, origin, hop


# ================================================================ mempool (paper)

def mempool(selected=0.0):
    P, P2, O = S("paper", ew=1.3), S("paper2", ew=1.3), S("orange_p", ew=1.3)
    rng = np.random.default_rng(4)
    heights = [2, 4, 7, 9, 6, 5, 8, 3, 6, 4, 2]
    parts, lines = [], []
    ours = (5, 3)
    gy = 7.6
    slots = [(x, gy - 1.05 + 0.42 * L_, z) for L_ in range(3) for z in (-0.75, 0.75) for x in (-3.3, -1.1, 1.1, 3.3)]
    si = 0
    for ci, hcount in enumerate(heights):
        for k in range(hcount):
            x = (ci - 5) * 2.3
            y = k * 0.52
            z = rng.uniform(-0.25, 0.25)
            st = P if (ci + k) % 3 else P2
            pick = (ci in (2, 3, 4, 6) and k >= hcount - 3) or (ci, k) == ours
            if (ci, k) == ours:
                st = S("orange_p", ew=1.4)
            if pick and selected > 0 and si < len(slots):
                tx, ty, tz = slots[si]
                si += 1
                x, y, z = x + (tx - x) * selected, y + (ty - y) * selected, z + (tz - z) * selected
            parts.append(box((x, y, z), (1.9, 0.34, 1.3), st))
    if selected > 0:
        parts.append(box((0, gy, 0), (9.6, 2.9, 3.6), S("paper", nofill=True, edge=(11, 11, 11, 170), hid=None)))
    # floor ruler
    lines.append(dict(pts=[(-13.5, -0.3, 1.6), (13.5, -0.3, 1.6)], color=(11, 11, 11, 160), w=1.2))
    for ci in range(len(heights)):
        x = (ci - 5) * 2.3
        lines.append(dict(pts=[(x, -0.3, 1.6), (x, -0.3, 2.1)], color=(11, 11, 11, 160), w=1.2))
    return parts, lines


# ================================================================ block / chain

def block(explode=1.0, n=14, ours=6, merkle=True, st_kind="dark"):
    E = explode
    D, D2 = S(st_kind), S("dark2")
    O = S("orange", glow=True, lo=(150, 54, 14), hi=(255, 150, 90))
    parts, lines = [], []
    gap = 0.48 + 0.42 * E
    y0 = -3.6
    for i in range(n):
        y = y0 + i * gap
        st = O if i == ours else (D if i % 2 else D2)
        if i != ours:
            st = dict(st, hid=None)
        x = 2.6 * E if i == ours else 0.0
        sl = box((x, y, 0), (7.6, 0.26, 7.6), st)
        if i == ours:
            tex = label(1520, 1520, [
                (90, 120, "TX 7f3a\u2026c21e", font("mono", 120), (11, 11, 11, 235)),
                (90, 300, "IN   100.000 sat", font("mono", 90), (11, 11, 11, 220)),
                (90, 420, "OUT   60.000 \u2192 bc1q\u20269x4", font("mono", 90), (11, 11, 11, 220)),
                (90, 540, "OUT   39.500 \u2192 Wechselgeld", font("mono", 90), (11, 11, 11, 220)),
                (90, 660, "FEE      500", font("mono", 90), (11, 11, 11, 220)),
            ], bg=(0, 0, 0, 0))
            sl.decals[3] = (tex, BOX_TOP)
        parts.append(sl)
    ytop = y0 + (n - 1) * gap
    hy = ytop + 0.9 + 3.4 * E
    hdr = box((0, hy, 0), (7.8, 0.9, 7.8), S("dark2"))
    tex = label(1560, 1560, [
        (90, 90, "BLOCK #840.001", font("mono", 130), (240, 237, 230, 240)),
        (90, 300, "VERSION   0x2000_0000", font("mono", 78), (166, 170, 173, 230)),
        (90, 410, "PREV      0000\u2026a7c3", font("mono", 78), (166, 170, 173, 230)),
        (90, 520, "MERKLE    4a5e\u2026f71c", font("mono", 78), (214, 90, 31, 255)),
        (90, 630, "TIME      1713571767", font("mono", 78), (166, 170, 173, 230)),
        (90, 740, "BITS      0x17034219", font("mono", 78), (166, 170, 173, 230)),
        (90, 850, "NONCE     04829104", font("mono", 78), (240, 237, 230, 240)),
    ], bg=(0, 0, 0, 0))
    hdr.decals[3] = (tex, BOX_TOP)
    parts.append(hdr)
    if merkle and E > 0.2:
        ly = ytop + 0.9 + 0.35 * E
        levels = [[(-3.15 + 0.9 * k) for k in range(8)], [-2.7, -0.9, 0.9, 2.7], [-1.8, 1.8], [0.0]]
        ys = [ly + 0.0, ly + 0.95 * E, ly + 1.8 * E, ly + 2.6 * E]
        path = [5, 2, 1, 0]
        for L_, (xs, yy) in enumerate(zip(levels, ys)):
            for k, x in enumerate(xs):
                on = (k == path[L_])
                sz = 0.42 if L_ == 0 else 0.5
                parts.append(box((x, yy, 0), (sz, sz, sz), O if on else S("dark2", ew=1.2)))
                if L_ > 0:
                    for ch in (2 * k, 2 * k + 1):
                        cx = levels[L_ - 1][ch]
                        on_l = on and ch == path[L_ - 1]
                        lines.append(dict(pts=[(cx, ys[L_ - 1] + 0.22, 0), (x, yy - 0.25, 0)],
                                          color=(214, 90, 31, 255) if on_l else (166, 170, 173, 150),
                                          w=1.8 if on_l else 1.0, glow=on_l))
        lines.append(dict(pts=[(0, ys[3] + 0.25, 0), (0, hy - 0.45, 0)], color=(214, 90, 31, 255), w=1.8, glow=True))
    # ghost frame of assembled block (only when exploded)
    a = 4.1
    ylo, yhi = y0 - 0.3, y0 + (n - 1) * 0.48 + 1.5
    cs = [(x, y, z) for x in (-a, a) for y in (ylo, yhi) for z in (-a, a)]
    for i in range(8):
        for j in range(i + 1, 8):
            if E > 0.5 and sum(abs(np.subtract(cs[i], cs[j])) > 1e-6) == 1:
                lines.append(dict(pts=[cs[i], cs[j]], color=(240, 237, 230, 80), w=1.0, dash=(6, 6)))
    return parts, lines


def chain_block(cx, kind, label_txt, sub_txt, ours=False, conf_txt=""):
    parts = []
    if kind == "ghost":
        g = S("dark", nofill=True, edge=(240, 237, 230, 120), hid=(240, 237, 230, 50))
        parts.append(box((cx, 0, 0), (4.6, 4.6, 4.6), g))
        return parts
    D, D2 = S("dark", hid=None), S("dark2", hid=None)
    body = box((cx, -0.35, 0), (4.6, 3.9, 4.6), D)
    items = [(0, 18 + 52 * i, "\u2500" * 40, font("mono", 40), (166, 170, 173, 46)) for i in range(15)]
    items += [(56, 70, label_txt, font("mono", 112), (240, 237, 230, 245)),
              (56, 230, sub_txt, font("mono", 64), (214, 90, 31, 255) if ours else (166, 170, 173, 230))]
    if conf_txt:
        items.append((56, 620, conf_txt, font("mono", 58), (240, 237, 230, 220)))
    body.decals[1] = (label(920, 780, items, bg=(0, 0, 0, 0)), BOX_FRONT)
    parts.append(body)
    hdr = box((cx, 1.95, 0), (4.6, 0.7, 4.6), S("orange", hid=None) if ours else D2)
    parts.append(hdr)
    if ours:
        parts.append(box((cx + 0.9, -1.25, 2.62), (2.6, 0.28, 0.9), S("orange", glow=True, hi=(255, 160, 100))))
    return parts


def chain(conf=1, packet=0.55):
    parts, lines = [], []
    names = ["#840.000", "#840.001", "#840.002", "#840.003", "#840.004"]
    xs = [0, 7.4, 14.8, 22.2, 29.6]
    solid = 1 + conf
    for i, x in enumerate(xs):
        if i <= solid - 1:
            sub = "UNSERE TX" if i == 1 else ("+%d" % (i - 1) if i > 1 else "VORG\u00c4NGER")
            ct = ("BEST\u00c4TIGT \u00d7%d" % conf) if i == 1 else ""
            parts += chain_block(x, "solid", names[i], sub, ours=(i == 1), conf_txt=ct)
        elif i == solid:
            parts += chain_block(x, "ghost", "", "")
    for i in range(min(solid, len(xs) - 1)):
        x0, x1 = xs[i] + 2.3, xs[i + 1] - 2.3
        ghost = (i + 1 == solid)
        for z in (-1.1, 1.1):
            st = S("dark", nofill=True, edge=(240, 237, 230, 110), hid=None) if ghost else S("metal", hid=None)
            parts.append(box(((x0 + x1) / 2, 0.9, z), (x1 - x0, 0.42, 0.42), st))
        if not ghost:
            for off in (0.0, 0.5):
                q = x0 + (x1 - x0) * ((packet + off + 0.27 * i) % 1.0)
                parts.append(box((q, 1.45, 1.1), (0.6, 0.6, 0.6), S("orange", glow=True, hi=(255, 180, 120))))
            lines.append(dict(pts=[(x0, 1.12, 1.32), (x1, 1.12, 1.32)], color=(214, 90, 31, 220), w=1.6, glow=True))
    for x in np.arange(-6, 40, 2.0):
        lines.append(dict(pts=[(x, -2.75, -5), (x, -2.75, 5)], color=(166, 170, 173, 34), w=1.0))
    for z in np.arange(-5, 5.1, 2.0):
        lines.append(dict(pts=[(-6, -2.75, z), (38, -2.75, z)], color=(166, 170, 173, 34), w=1.0))
    return parts, lines


# ================================================================ render jobs

def scene_of(parts, lines=()):
    sc = Scene()
    sc.add(parts)
    for ln in lines:
        sc.line(**ln)
    return sc


def job(name, prev):
    k = 0.5 if prev else 1.0
    SS = 1 if prev else 2

    def go(sc, cam, W, H, **kw):
        render(sc, cam, int(W * k), int(H * k), os.path.join(OUT, name + ".png"), SS=SS, **kw)

    if name == "gpu_hero":
        sc = scene_of(gpu(0.0, 10))
        go(sc, Cam((22, 9, 33), (0.5, -0.4, 0), fov=30, roll=-7), 2400, 1400)
    elif name in ("gpu_flat", "gpu_half", "gpu_exploded"):
        e = {"gpu_flat": 0.0, "gpu_half": 0.45, "gpu_exploded": 1.0}[name]
        parts = gpu(e, 12 + 40 * e, chip=(e > 0.9), flat=True)
        lines = []
        if e > 0.3:
            # leader from socket to the pulled-out die (layer offsets: pcb y += 0.34*zp)
            off = np.array([0, 0.34 * (-4.8 * e), 0])
            a = (gpu.die_socket + off) @ Rx(-90).T
            b = (gpu.die_pos + off) @ Rx(-90).T
            lines.append(dict(pts=[a, b], color=(214, 90, 31, 255), w=1.6, dash=(9, 7)))
        go(scene_of(parts, lines), Cam((17, 26, 42), (0.6, 0.0, 0.6), fov=40, roll=-4), 2200, 1800)
    elif name == "coin":
        sc = scene_of(coin())
        go(sc, Cam((0, 0, 30), (0, 0, 0), fov=26), 1200, 1200, glow_r=0)
    elif name == "coin_edge":
        sc = scene_of(coin((82, -14, 20)))
        go(sc, Cam((0, 0, 30), (0, 0, 0), fov=26), 1200, 1200)
    elif name == "wallet_closed":
        p, l = wallet(phi=178, out=0.0, show_key=False)
        go(scene_of(p, l), Cam((6, 15, 21), (0.5, 1.2, 0), fov=34), 1800, 1400)
    elif name == "wallet_open":
        p, l = wallet(phi=14, out=1.0)
        go(scene_of(p, l), Cam((4, 17, 23), (0, 2.6, -0.6), fov=38), 2000, 1600)
    elif name.startswith("nodes_"):
        lvl = int(name.split("_")[1]) - 1
        p, l, *_ = network(level=lvl, packets=True, focus=(lvl >= 3))
        go(scene_of(p, l), Cam((-3, 9, 40), (-2.5, -1.2, 0), fov=42), 2600, 1400, fog=(22, 62, 0.16), glow_r=16, glow_a=0.6)
    elif name == "mempool_wait":
        p, l = mempool(0.0)
        go(scene_of(p, l), Cam((10, 14, 26), (0, 2.6, 0), fov=36), 2000, 1400)
    elif name == "mempool_pick":
        p, l = mempool(1.0)
        go(scene_of(p, l), Cam((10, 14, 26), (0, 2.6, 0), fov=36), 2000, 1400)
    elif name == "block_assembled":
        p, l = block(0.0)
        go(scene_of(p, l), Cam((15, 12, 18), (0, 0.2, 0), fov=32), 1600, 1600)
    elif name == "block_exploded":
        p, l = block(1.0)
        go(scene_of(p, l), Cam((20, 15, 25), (0.9, 4.6, 0), fov=38), 1600, 1900)
    elif name.startswith("chain_"):
        c = int(name.split("_")[1])
        p, l = chain(c)
        go(scene_of(p, l), Cam((-9, 7.5, 15), (11, -0.5, 0), fov=40), 2600, 1200)
    else:
        raise SystemExit("unknown job " + name)


ALL = ["gpu_hero", "gpu_flat", "gpu_half", "gpu_exploded", "coin", "coin_edge", "wallet_closed", "wallet_open",
       "nodes_0", "nodes_2", "nodes_4", "mempool_wait", "mempool_pick", "block_assembled", "block_exploded",
       "chain_1", "chain_3"]

if __name__ == "__main__":
    args = sys.argv[1:]
    prev = bool(args and args[0] == "preview")
    if prev:
        args = args[1:]
    names = args or ALL
    import time
    for nm in names:
        t = time.time()
        job(nm, prev)
        print(nm, "%.1fs" % (time.time() - t), flush=True)
