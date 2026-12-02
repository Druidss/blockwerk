"""Project named 3D anchor points of each asset to image pixel coordinates (for Figma callouts)."""
import json

import numpy as np

from models import network_layout, Rx
from render3d import Cam


def proj(cam, W, H, pts):
    cam.setup(W, H)
    out = {}
    for k, p in pts.items():
        sx, sy, _ = cam.proj(cam.cam(np.asarray(p, float)[None, :]))
        out[k] = [round(float(sx[0])), round(float(sy[0]))]
    return out


A = {}
A["gpu_exploded"] = proj(Cam((17, 26, 42), (0.6, 0.0, 0.6), fov=40, roll=-4), 2200, 1800, {
    "fan_mid": (0, 9.95, -2.99), "fan_right": (9.1, 9.95, -2.99), "fan_left": (-9.1, 9.95, -2.99),
    "shroud_label": (10.6, 6.5, -6.35), "shroud_front_left": (-13.65, 6.45, 3.5),
    "fins_front": (6, 0.73, 4.9), "pipes_right": (14.9, -1.0, 0.9),
    "die": (-11.6, 6.88, 10.43), "socket": (-3, -6.72, 1.43), "vrm": (7.6, -6.49, -0.17),
    "pcie": (-3.5, -6.92, 7.38), "backplate": (8.0, -11.52, 8.76)})

pts, E, origin, hop = network_layout()
cand = [i for i in range(len(pts)) if hop[i] == 3]
focus = min(cand, key=lambda i: abs(pts[i][0] - 9) + abs(pts[i][2] - 4) * 0.5)
mid = [i for i in range(len(pts)) if hop[i] == 2]
fr = [i for i in range(len(pts)) if hop[i] == 4]
npts = {"origin": pts[origin], "focus": pts[focus]}
for j, i in enumerate(mid[:3]):
    npts["hop2_%d" % j] = pts[i]
for j, i in enumerate(fr[:4]):
    npts["hop4_%d" % j] = pts[i]
A["nodes_4"] = proj(Cam((-3, 9, 40), (-2.5, -1.2, 0), fov=42), 2600, 1400, npts)
A["nodes_meta"] = {"n": int(len(pts)), "lit_hop4": int((hop <= 3).sum()), "max_hop": int(hop[hop < 99].max())}

ytop = -3.6 + 13 * 0.9
hy = ytop + 0.9 + 3.4
A["block_exploded"] = proj(Cam((20, 15, 25), (0.9, 4.6, 0), fov=38), 1600, 1900, {
    "header_top": (0, hy + 0.45, 0), "header_front_right": (3.9, hy, 3.9), "header_front_left": (-3.9, hy, 3.9),
    "merkle_root": (0, ytop + 0.9 + 0.35 + 2.6, 0), "merkle_leaf": (-3.15 + 0.9 * 5, ytop + 0.9 + 0.35, 0),
    "tx_slice_edge": (6.4, -3.6 + 6 * 0.9, 0), "tx_slice_mid": (2.6, -3.6 + 6 * 0.9, 3.8),
    "stack_bottom": (3.8, -3.6, 3.8)})

rng = np.random.default_rng(4)
heights = [2, 4, 7, 9, 6, 5, 8, 3, 6, 4, 2]
ours = None
for ci, hc in enumerate(heights):
    for k in range(hc):
        z = rng.uniform(-0.25, 0.25)
        if (ci, k) == (5, 3):
            ours = ((ci - 5) * 2.3, k * 0.52, z)
mp = {"ours": ours}
for ci in range(len(heights)):
    mp["tick_%d" % ci] = ((ci - 5) * 2.3, -0.3, 2.3)
A["mempool_wait"] = proj(Cam((10, 14, 26), (0, 2.6, 0), fov=36), 2000, 1400, mp)

A["wallet_open"] = proj(Cam((4, 17, 23), (0, 2.6, -0.6), fov=38), 2000, 1600, {
    "card_orange": (-6.4, 4.9, -0.9), "key_ring": (3.9, 5.2, 1.7), "seed": (5.2, 0.55, 0.3), "spine": (0, 0.5, 3.9)})

xs = [0, 7.4, 14.8, 22.2, 29.6]
cp = {}
for i, x in enumerate(xs):
    cp["front_%d" % i] = (x, -0.35, 2.3)
    cp["top_%d" % i] = (x, 2.3, 0)
A["chain_3"] = proj(Cam((-9, 7.5, 15), (11, -0.5, 0), fov=40), 2600, 1200, cp)

print(json.dumps(A))
