"""Split the supplied transparent Umi / Mati PNGs into animatable layers WITHOUT redrawing them.

Every layer is made from original pixels. Where a layer is lifted off the body (eyes, mouth, sprout, arms),
the hole it leaves in the body is inpainted from the surrounding skin so the body can stand alone.
Outputs go to frontend/src/umate/mascot/ plus a rig.json describing where each layer sits.
"""
import json, sys
from pathlib import Path
import numpy as np, cv2
from scipy import ndimage as ndi
from PIL import Image

from pathlib import Path
SRC_DIR = Path(__file__).resolve().parent.parent / 'assets-src' / 'mascot'
SRC = {'umi': str(SRC_DIR / 'umi.png'), 'mati': str(SRC_DIR / 'mati.png')}
OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
SCALE = 0.62   # layers are stored at 62% of source: ~560px wide figure, crisp at 2x for a 280px rig


def load(path):
    im = np.array(Image.open(path).convert('RGBA'))
    ys, xs = np.where(im[..., 3] > 20)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    return im[y0:y1, x0:x1].copy()


def lum(rgb):
    return rgb[..., :3].astype(float).mean(axis=2)


def inpaint(rgb, alpha, mask, radius=7):
    """Fill `mask` pixels of an RGB image from their surroundings (alpha is respected)."""
    m = (mask > 0).astype(np.uint8) * 255
    return cv2.inpaint(rgb[..., :3].copy(), m, radius, cv2.INPAINT_TELEA)


def save_layer(name, rgba, rig, folder, **meta):
    """Trim to alpha bbox, scale, write webp, register position (in scaled canvas px)."""
    a = rgba[..., 3]
    ys, xs = np.where(a > 3)
    if len(xs) == 0:
        raise SystemExit(f'empty layer {name}')
    pad = 2
    x0, y0 = max(xs.min() - pad, 0), max(ys.min() - pad, 0)
    x1, y1 = min(xs.max() + 1 + pad, a.shape[1]), min(ys.max() + 1 + pad, a.shape[0])
    crop = rgba[y0:y1, x0:x1].astype(np.float32)
    pm = crop.copy(); pm[..., :3] *= pm[..., 3:4] / 255.0           # premultiply to avoid fringes
    w, h = max(int(round(crop.shape[1] * SCALE)), 1), max(int(round(crop.shape[0] * SCALE)), 1)
    pm = cv2.resize(pm, (w, h), interpolation=cv2.INTER_AREA)
    al = pm[..., 3:4]
    rgb = np.where(al > 0.5, pm[..., :3] * 255.0 / np.maximum(al, 1.0), 0)
    out = np.dstack([np.clip(rgb, 0, 255), np.clip(al, 0, 255)]).astype(np.uint8)
    fn = f'{folder}-{name}.webp'
    Image.fromarray(out, 'RGBA').save(OUT / fn, 'WEBP', quality=90, method=6)
    rig[name] = dict(file=fn, x=round(x0 * SCALE, 1), y=round(y0 * SCALE, 1), w=w, h=h, **meta)


def eye_sprite(rgba, box, skin_l):
    """Cut a dark feature (eye or mouth) as an alpha sprite from the original pixels."""
    x0, y0, x1, y1 = box
    H, W = rgba.shape[:2]
    x0, y0, x1, y1 = max(x0 - 10, 0), max(y0 - 10, 0), min(x1 + 10, W), min(y1 + 10, H)
    region = rgba[y0:y1, x0:x1].copy()
    l = lum(region)
    core = l < 130
    filled = ndi.binary_fill_holes(core)                             # keeps the white glints inside the eye
    ring = ndi.binary_dilation(filled, iterations=3) & ~filled
    soft = np.clip((skin_l - l) / (skin_l - 110.0), 0, 1)
    alpha = np.zeros(l.shape, float)
    alpha[filled] = 1
    alpha[ring] = soft[ring]
    out = region.copy()
    out[ring, :3] = (38, 26, 22)                                     # ring pixels take the dark colour: no light halo
    out[..., 3] = (alpha * 255).astype(np.uint8)
    full = np.zeros_like(rgba); full[y0:y1, x0:x1] = out
    mask = np.zeros(rgba.shape[:2], bool); mask[y0:y1, x0:x1] = ndi.binary_dilation(filled | ring, iterations=3)
    return full, mask



def edge_model(alpha, ignore=None):
    """Smooth torso edge for both sides across the arm rows.

    Fit an axis-aligned ellipse to the silhouette above and below the arms, find the rows where the arm
    sticks out, then pin the model to the true edge at both ends so the join is seamless.
    Returns (y_start, y_end, left_edge[y], right_edge[y], actual_left[y], actual_right[y]).
    """
    from scipy.optimize import least_squares
    H, W = alpha.shape
    a = alpha.copy()
    if ignore is not None: a[ignore] = 0
    L = np.full(H, np.nan); R = np.full(H, np.nan)
    for y in range(H):
        r = np.where(a[y] > 20)[0]
        if len(r): L[y], R[y] = r.min(), r.max()
    rows = [y for y in list(range(int(H * 0.30), int(H * 0.46))) + list(range(int(H * 0.86), int(H * 0.93))) if not np.isnan(L[y])]
    def res(p):
        cx, cy, ax, by = p
        out = []
        for y in rows:
            t = 1 - ((y - cy) / by) ** 2
            w = ax * np.sqrt(max(t, 1e-6))
            out += [cx - w - L[y], cx + w - R[y]]
        return out
    p = least_squares(res, [W / 2, H * 0.58, W * 0.45, H * 0.45]).x
    def ell(y):
        cx, cy, ax, by = p
        w = ax * np.sqrt(np.maximum(1 - ((y - cy) / by) ** 2, 1e-6))
        return cx - w, cx + w
    ys = np.arange(H)
    el, er = ell(ys)
    out_l = el - L; out_r = R - er                              # how far the real edge sticks out of the ellipse
    mid = (ys > H * 0.45) & (ys < H * 0.86)
    arm = np.where(mid & ((out_l > 5) | (out_r > 5)))[0]
    y0, y1 = int(arm.min()) - 8, int(arm.max()) + 8
    # pin ellipse to real edge at the two anchors, linear in between
    def pinned(e, real, sgn):
        c0 = real[y0] - e[y0]; c1 = real[y1] - e[y1]
        t = np.clip((ys - y0) / max(y1 - y0, 1), 0, 1)
        return e + (c0 + (c1 - c0) * t)
    fl = pinned(el, L, -1); fr = pinned(er, R, 1)
    return y0, y1, fl, fr, L, R


def build(name):
    rgba = load(SRC[name])
    H, W = rgba.shape[:2]
    rig = {}
    alpha = rgba[..., 3]
    body = rgba.copy()
    holes = np.zeros((H, W), bool)
    print(name, 'canvas', W, H)

    if name == 'umi':
        skin_l = float(lum(rgba[300 - 195 + 60:300 - 195 + 90, 700 - 210:730 - 210]).mean())
        dark = (lum(rgba) < 90) & (alpha > 200)
        lab, n = ndi.label(dark)
        feats = []
        for i, o in enumerate(ndi.find_objects(lab), 1):
            area = int((lab[o] == i).sum())
            if area > 800: feats.append(((o[1].start, o[0].start, o[1].stop, o[0].stop), area))
        feats.sort(key=lambda f: f[0][0])
        (eye_l, _), (mouth, _), (eye_r, _) = feats[:3]                # left to right: eye, mouth, eye
        for key, box in (('eye_l', eye_l), ('eye_r', eye_r), ('mouth', mouth)):
            spr, m = eye_sprite(rgba, box, skin_l)
            save_layer(key, spr, rig, name); holes |= m
        # sprout: yellow-green, i.e. blue far below red/green
        r, g, b = [rgba[..., i].astype(int) for i in range(3)]
        green = (np.minimum(r, g) - b > 38) & (alpha > 60)
        lab, n = ndi.label(ndi.binary_dilation(green, iterations=2))
        sizes = ndi.sum(green, lab, range(1, n + 1)); keep = lab == (1 + int(np.argmax(sizes)))
        sprout_mask = ndi.binary_dilation(keep, iterations=3) & (alpha > 8)
        sp = rgba.copy(); sp[..., 3] = np.where(sprout_mask, alpha, 0)
        save_layer('sprout', sp, rig, name)
        sprout_pix = sprout_mask
    else:
        sprout_pix = np.zeros((H, W), bool)

    # --- arms ---
    y0, y1, fl, fr, Lr, Rr = edge_model(alpha, ignore=sprout_pix if name == 'umi' else None)
    BAND = int(W * 0.05)
    prot_l = np.zeros((H, W), bool); prot_r = np.zeros((H, W), bool)
    feather_l = np.zeros((H, W), float); feather_r = np.zeros((H, W), float)
    cols = np.arange(W)
    half = W // 2
    for y in range(y0, y1 + 1):
        pl = max(fl[y] - Lr[y], 0); pr = max(Rr[y] - fr[y], 0)       # how far each arm sticks out on this row
        wl = float(np.clip(pl / 10.0, 0, 1)); wr = float(np.clip(pr / 10.0, 0, 1))
        out_l = (cols < fl[y] - 0.5) & (alpha[y] > 8) & (cols < half)
        out_r = (cols > fr[y] + 0.5) & (alpha[y] > 8) & (cols >= half)
        prot_l[y] = out_l; prot_r[y] = out_r
        inl = np.clip(1 - (cols - fl[y]) / BAND, 0, 1) * wl * (alpha[y] > 8) * (cols < half)
        inr = np.clip(1 - (fr[y] - cols) / BAND, 0, 1) * wr * (alpha[y] > 8) * (cols >= half)
        feather_l[y] = np.where(out_l, 1, inl); feather_r[y] = np.where(out_r, 1, inr)
    def lobe_ellipse(prot, edge, side):
        """Complete the half-hidden arm as a vertical oval sized from how far it sticks out of the torso."""
        rows = np.where(prot.any(axis=1))[0]
        prow = np.array([(edge[y] - np.where(prot[y])[0].min()) if side == 'l' else (np.where(prot[y])[0].max() - edge[y]) for y in rows])
        P = float(prow.max())                                          # deepest protrusion
        sig = rows[prow > 2]
        ymin, ymax = int(sig.min()), int(sig.max())
        yc, chord = (ymin + ymax) / 2.0, float(ymax - ymin)
        y_at = int(rows[int(np.argmax(prow))])
        xe = edge[y_at]
        reach = 1.22                                                    # total lobe width = reach * visible width
        a = reach * P / 2.0
        cx = (xe - P + a) if side == 'l' else (xe + P - a)
        b = chord / 2.0 / np.sqrt(1 - ((a - P) / a) ** 2) * 0.98
        k = 4
        big = np.zeros((H * k, W * k), np.uint8)
        cv2.ellipse(big, ((cx * k, yc * k), (2 * a * k, 2 * b * k), 0), 255, -1, cv2.LINE_AA)
        return cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA).astype(float) / 255, (cx, yc, 2 * a, 2 * b, 0.0)

    lobe_l, el_l = lobe_ellipse(prot_l, fl, 'l')
    lobe_r, el_r = lobe_ellipse(prot_r, fr, 'r')
    print('  lobe ellipses', [round(float(v), 1) for v in el_l], [round(float(v), 1) for v in el_r])
    solid = (alpha > 8)
    arm_masks = {}
    for key, lobe, prot in (('arm_l', lobe_l, prot_l), ('arm_r', lobe_r, prot_r)):
        side_cut = np.zeros((H, W), float)
        if key == 'arm_l': side_cut[:, :W // 2] = 1
        else: side_cut[:, W // 2:] = 1
        a = np.maximum(alpha.astype(float) / 255 * prot, lobe * solid * side_cut)
        piece = rgba.copy(); piece[..., 3] = (np.clip(a, 0, 1) * 255).astype(np.uint8)
        save_layer(key, piece, rig, name)
        arm_masks[key] = (lobe * side_cut > 0.02) & ~prot             # lobe area hidden inside the torso

    # body: remove sprout, protruding arms; inpaint eye/mouth/sprout holes
    body_alpha = alpha.copy()
    body_alpha[prot_l | prot_r] = 0
    body_alpha[sprout_pix] = 0
    # re-seal the top of the head where the sprout stem was (head is convex)
    pts = cv2.findNonZero((body_alpha > 20).astype(np.uint8))
    hull = cv2.convexHull(pts)
    hull_mask = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(hull_mask, hull, 1)
    reseal = (hull_mask > 0) & sprout_pix
    body_alpha[reseal] = 255
    # the hull also spans the arm notches; only keep the reseal patch near the head top
    fill_mask = holes | reseal | arm_masks['arm_l'] | arm_masks['arm_r']
    body_rgb = inpaint(rgba, body_alpha, fill_mask)
    body = np.dstack([body_rgb, body_alpha])
    save_layer('body', body, rig, name)
    rig['_canvas'] = dict(w=round(W * SCALE, 1), h=round(H * SCALE, 1))
    return rig, rgba


def recompose(rig, W, H, dx=None):
    """Re-stack layers at rest (optionally move some) to compare with the original."""
    canvas = np.zeros((int(H * SCALE) + 2, int(W * SCALE) + 2, 4), np.float32)
    order = ['body', 'sprout', 'arm_l', 'arm_r', 'mouth', 'eye_l', 'eye_r']
    for k in order:
        if k not in rig: continue
        L = rig[k]; im = np.array(Image.open(OUT / L['file']).convert('RGBA')).astype(np.float32) / 255
        x, y = int(round(L['x'] + (dx or {}).get(k, (0, 0))[0])), int(round(L['y'] + (dx or {}).get(k, (0, 0))[1]))
        h, w = im.shape[:2]
        sl = canvas[y:y + h, x:x + w]; im = im[:sl.shape[0], :sl.shape[1]]
        a = im[..., 3:4]; sa = sl[..., 3:4]
        out_a = a + sa * (1 - a)
        sl[..., :3] = (im[..., :3] * a + sl[..., :3] * sa * (1 - a)) / np.maximum(out_a, 1e-6)
        sl[..., 3:4] = out_a
    return (canvas * 255).astype(np.uint8)


if __name__ == '__main__':
    all_rig = {}
    for n in ('umi', 'mati'):
        rig, orig = build(n)
        all_rig[n] = rig
        H, W = orig.shape[:2]
        rest = recompose(rig, W, H)
        ref = cv2.resize(orig, (rest.shape[1], rest.shape[0]), interpolation=cv2.INTER_AREA)
        diff = np.abs(rest[..., :3].astype(int) - ref[..., :3].astype(int)).mean(axis=2) * (ref[..., 3] > 128)
        print(n, 'mean abs diff at rest (0-255):', round(float(diff[ref[..., 3] > 128].mean()), 2), 'p99:', round(float(np.percentile(diff[ref[..., 3] > 128], 99)), 1))
        bg = Image.new('RGBA', (rest.shape[1] * 3, rest.shape[0]), (221, 233, 213, 255))
        bg.alpha_composite(Image.fromarray(ref), (0, 0))
        bg.alpha_composite(Image.fromarray(rest), (rest.shape[1], 0))
        moved = recompose(rig, W, H, dx={'arm_l': (-14, -90), 'arm_r': (14, -90), 'eye_l': (10, 6), 'eye_r': (10, 6)})
        bg.alpha_composite(Image.fromarray(moved), (rest.shape[1] * 2, 0))
        bg.convert('RGB').save(f'/tmp/rig_{n}_check.png')
    (OUT / 'rig.json').write_text(json.dumps(all_rig, indent=1))
    print('wrote', OUT)
