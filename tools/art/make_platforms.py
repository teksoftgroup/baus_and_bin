"""Textured cave rock for the story caves (top_platform.png and bottom_platform.png).

Reads the original flat pictures from tools/art/originals/ and writes new, taller ones into assets/images/.
The shape of the rock edge (the alpha channel and the black outline) is kept exactly, so the cave collisions do not change;
what is new is the paint: warm rim light along the edge, darker rock deeper in, layers (strata), grain, cracks, pebbles,
blue crystals and little pits. Far from the edge the colour fades to one flat colour, which is the colour the game fills the
rest of the rock with (game/systems/cave.js reads it from pixel 2,2), so the picture melts into it.

Run:  python3 make_platforms.py            (needs numpy, scipy and pillow)
"""
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'assets', 'images')
EXTRA = 300                      # rows of rock added on the far side of the edge
SS = 2                           # supersampling for the shapes drawn on top

RIM = np.array([252, 172, 70.])
MID = np.array([224, 130, 36.])
FAR = np.array([156, 86, 28.])   # the flat colour far from the edge (also the game's fill colour)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def value_noise(w, h, sx, sy, rng):
    gw, gh = int(w / sx) + 3, int(h / sy) + 3
    g = rng.rand(gh, gw)
    return ndi.zoom(g, (h / (gh - 1), w / (gw - 1)), order=3)[:h, :w]


def make(src, seed, flip=False):
    """flip: the picture will be turned upside down afterwards (the bottom platform), so the rocks and gems are drawn upside down to end up the right way up
    src: RGBA array with the rock at the TOP of the picture and the edge at the bottom (flip the bottom platform before calling)"""
    rng = np.random.RandomState(seed)
    h0, w = src.shape[:2]
    H = h0 + EXTRA
    big = np.zeros((H, w, 4), np.uint8)
    big[EXTRA:] = src
    big[:EXTRA, :, 3] = 255                                          # the new rows are solid rock
    alpha = big[..., 3]
    r, g, b = big[..., 0].astype(int), big[..., 1].astype(int), big[..., 2].astype(int)
    dark = (r + g + b) < 150
    transparent = alpha < 250
    near_air = ndi.distance_transform_edt(~transparent) < 9           # within 9 px of the air: the outline is here
    outline = (dark & near_air & (alpha > 0)) | ((alpha > 0) & (alpha < 250))
    outline[:EXTRA] = False
    interior = (alpha >= 250) & ~outline
    keep = outline | transparent                                      # these pixels stay exactly as drawn
    d = ndi.distance_transform_edt(~(outline | transparent))          # distance from the outline / air, in px

    # ----- colour from the distance to the edge: bright rim, warm middle, darker deep rock, then flat -----
    t_rim = smooth(d, 0, 9)[..., None]
    t_deep = smooth(d, 14, 130)[..., None]
    col = RIM * (1 - t_rim) + MID * t_rim
    col = col * (1 - t_deep) + FAR * t_deep
    fade = (1 - smooth(d, 130, 210))[..., None]                       # texture strength: zero far away so it joins the flat fill

    yy, xx = np.mgrid[0:H, 0:w].astype(float)
    layer = np.sin((yy + 16 * np.sin(xx / 83.0 + 1) + 9 * np.sin(xx / 29.0 + 4)) / 11.0) * 0.5 + np.sin((yy + 12 * np.sin(xx / 61.0)) / 27.0) * 0.5
    col = col * (1 + 0.055 * layer[..., None] * fade)                 # strata
    blot = value_noise(w, H, 46, 30, rng) - 0.5
    col = col * (1 + 0.16 * blot[..., None] * fade)                   # broad blotches
    grain = rng.rand(H // 2 + 1, w // 2 + 1) - 0.5
    grain = np.kron(grain, np.ones((2, 2)))[:H, :w]                   # 2x2 chunky specks
    col = col * (1 + 0.07 * grain[..., None] * fade)

    img = np.clip(col, 0, 255)

    # ----- things drawn on top at 2x, then shrunk (smooth edges) -----
    layer_img = Image.new('RGBA', (w * SS, H * SS), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer_img)
    P = lambda v: int(round(v * SS))

    class Item:                                                        # draws one rock / gem, mirrored top to bottom about its own middle when flip is on
        cy = 0
        def at(self, y): self.cy = 2 * P(y); return self
        def my(self, y): return self.cy - y if flip else y
        def ellipse(self, b, **k): dr.ellipse([b[0], min(self.my(b[1]), self.my(b[3])), b[2], max(self.my(b[1]), self.my(b[3]))], **k)
        def pieslice(self, b, a0, a1, **k):
            if flip: a0, a1 = -a1, -a0
            dr.pieslice([b[0], min(self.my(b[1]), self.my(b[3])), b[2], max(self.my(b[1]), self.my(b[3]))], a0, a1, **k)
        def polygon(self, pts, **k): dr.polygon([(x, self.my(y)) for x, y in pts], **k)
    D = Item()

    def free(x, y, rad):
        xi, yi = int(x), int(y)
        if not (0 <= xi < w and 0 <= yi < H): return False
        return d[yi, xi] > rad + 12 and fade[yi, xi, 0] > 0.15

    GRAPH = (52, 40, 38)                                               # graphite

    def T(cy, x, y):                                                   # to picture pixels (supersampled); mirrored about cy when the picture is flipped later
        return (P(x), P(2 * cy - y) if flip else P(y))

    def wob(pts, closed, amp=0.9):
        """walk a path in small steps and let the hand drift a little"""
        out = []
        seq = pts + ([pts[0]] if closed else [])
        ph = rng.uniform(0, 6.28, 4)
        for (x0, y0), (x1, y1) in zip(seq[:-1], seq[1:]):
            n = max(2, int(np.hypot(x1 - x0, y1 - y0) / 3))
            for i in range(n):
                f = i / n; x, y = x0 + (x1 - x0) * f, y0 + (y1 - y0) * f
                out.append((x + amp * np.sin(x / 5 + ph[0]) + rng.normal(0, 0.18), y + amp * np.sin(y / 5 + ph[1]) + rng.normal(0, 0.18)))
        return out

    def pencil(cy, pts, closed=True, width=1.25, passes=2, amp=0.9, col=GRAPH):
        """a sketchy outline: a couple of overlapping, slightly different strokes that overshoot at the ends"""
        for k in range(passes):
            path = wob(pts, closed, amp)
            if not closed and len(path) > 3:                           # overshoot a little
                (x0, y0) = path[0]
                path = [(x0 - (path[2][0] - x0) * 0.5, y0 - (path[2][1] - y0) * 0.5)] + path
            if closed: path = path + path[:3]
            dr.line([T(cy, x, y) for x, y in path], fill=col + (int(rng.uniform(170, 235)),), width=P(width * rng.uniform(0.75, 1.15)), joint='curve')

    def ell_pts(x, y, rx, ry, n=22):
        return [(x + rx * np.cos(t), y + ry * np.sin(t)) for t in np.linspace(0, 2 * np.pi, n, endpoint=False)]

    def hatch(cy, inside, x0, y0, x1, y1, gap, ang=0.9, col=GRAPH, alpha=150, width=0.9):
        """pencil shading: parallel strokes, kept inside a shape (inside(x, y) -> bool), each a bit uneven"""
        k = x0 - (y1 - y0) * ang
        while k < x1:
            pts = [(k + (y - y0) * ang, y) for y in np.arange(y0, y1, 1.5) if inside(k + (y - y0) * ang, y)]
            if len(pts) > 2:
                pts = pts[int(rng.randint(0, 2)):]
                dr.line([T(cy, x + rng.normal(0, 0.2), y) for x, y in pts], fill=col + (int(alpha * rng.uniform(0.7, 1.1)),), width=P(width))
            k += gap * rng.uniform(0.85, 1.2)

    for _ in range(30):                                                # cracks: thin wobbly pencil lines
        x, y = rng.uniform(0, w), rng.uniform(EXTRA - 140, H - 18)
        if not free(x, y, 3): continue
        ang = rng.uniform(0, 2 * np.pi); pts = [(x, y)]
        for k in range(rng.randint(3, 7)):
            ang += rng.choice([-1, 1]) * rng.uniform(0.6, 1.2); Lg = rng.uniform(7, 15)
            x += np.cos(ang) * Lg; y += np.sin(ang) * Lg; pts.append((x, y))
        if not all(free(px, py, 3) for px, py in pts): continue
        pencil(y, pts, closed=False, width=1.1, passes=2, amp=0.5, col=(84, 50, 34))

    for _ in range(62):                                                # rocks
        x, y = rng.uniform(0, w), rng.uniform(EXTRA - 120, H - 30)
        rx = rng.uniform(7, 20); ry = rx * rng.uniform(0.7, 0.92)
        if not free(x, y, max(rx, ry) + 3): continue
        tone = rng.choice([0, 0, 1, 2])
        light, mid, shade = [((240, 176, 98), (214, 138, 62), (170, 98, 38)),
                             ((226, 190, 150), (196, 150, 108), (150, 106, 72)),
                             ((236, 150, 84), (206, 112, 50), (158, 78, 34))][tone]
        ox, oy = rng.uniform(-1.4, 1.4), rng.uniform(-1.2, 1.2)           # colour sits a little off the line, like coloured pencil
        dr.polygon([T(y, a + ox, b + oy) for a, b in ell_pts(x, y, rx - 0.5, ry - 0.5, 28)], fill=mid + (255,))
        dr.polygon([T(y, a + ox, b + oy) for a, b in ell_pts(x - rx * 0.1, y - ry * 0.18, rx * 0.8, ry * 0.58, 24)], fill=light + (235,))
        inside = lambda px, py, x=x, y=y, rx=rx, ry=ry: ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2 < 0.8 and py > y + ry * 0.05 + (px - x) * -0.3
        hatch(y, inside, x - rx, y - ry, x + rx, y + ry, 2.6, alpha=135)                                                    # shading strokes underneath
        pencil(y, ell_pts(x, y, rx, ry, 18), width=1.3)
        pencil(y, [(x - rx * 0.55, y - ry * 0.45), (x - rx * 0.2, y - ry * 0.68)], closed=False, width=1.0, passes=1, amp=0.2, col=(255, 246, 220))   # a little shine mark

    for _ in range(26):                                                # holes: scribbled dark
        x, y = rng.uniform(0, w), rng.uniform(EXTRA - 120, H - 24)
        rx = rng.uniform(4, 9)
        if not free(x, y, rx + 3): continue
        dr.polygon([T(y, a, b) for a, b in ell_pts(x, y, rx, rx * 0.75, 18)], fill=(58, 34, 22, 255))
        hatch(y, lambda px, py, x=x, y=y, rx=rx: ((px - x) / rx) ** 2 + ((py - y) / (rx * 0.75)) ** 2 < 1, x - rx, y - rx, x + rx, y + rx, 1.6, ang=-0.8, col=(20, 10, 6), alpha=210, width=1.0)
        pencil(y, ell_pts(x, y, rx, rx * 0.75, 14), width=1.2, passes=2, amp=0.5)

    def gem(cx, cy, s):
        """a diamond sketched in pencil: crown, pointed bottom, facet lines, hatched side and a sparkle"""
        tw, mw, h1, h2 = s * 0.62, s, s * 0.45, s * 1.25
        out = [(cx - tw, cy - h1), (cx + tw, cy - h1), (cx + mw, cy), (cx, cy + h2), (cx - mw, cy)]
        ox, oy = rng.uniform(-1.2, 1.2), rng.uniform(-1, 1)
        tr = lambda pts: [T(cy, a + ox, b + oy) for a, b in pts]
        dr.polygon(tr(out), fill=(86, 160, 250, 255))                                                              # body
        dr.polygon(tr([out[0], out[1], out[2], out[4]]), fill=(150, 214, 255, 255))                                 # crown
        dr.polygon(tr([(cx, cy), out[2], out[3]]), fill=(48, 116, 232, 255))                                       # dark right facet
        inside = lambda px, py: py > cy + 1 and px > cx and (px - cx) < (mw * (1 - (py - cy) / h2)) - 1
        hatch(cy, inside, cx, cy, cx + mw, cy + h2, 2.2, ang=0.7, col=(16, 30, 110), alpha=150, width=0.9)
        pencil(cy, out, width=1.3, passes=2, amp=0.5)
        pencil(cy, [out[4], out[2]], closed=False, width=1.0, passes=1, amp=0.3)
        pencil(cy, [out[0], (cx - tw * 0.2, cy), out[3]], closed=False, width=0.9, passes=1, amp=0.3)
        pencil(cy, [out[1], (cx + tw * 0.2, cy), out[3]], closed=False, width=0.9, passes=1, amp=0.3)
        pencil(cy, [(cx - tw * 0.6, cy - h1 * 0.6), (cx - tw * 0.25, cy - h1 * 0.6)], closed=False, width=1.4, passes=1, amp=0.1, col=(255, 255, 255))   # shine
        sx, sy, r2 = cx + mw * 0.75, cy - h1 * 1.4, s * 0.4                                                          # sparkle: a hand-drawn cross
        pencil(cy, [(sx, sy - r2), (sx, sy + r2)], closed=False, width=1.1, passes=1, amp=0.2, col=(255, 255, 255))
        pencil(cy, [(sx - r2, sy), (sx + r2, sy)], closed=False, width=1.1, passes=1, amp=0.2, col=(255, 255, 255))

    for _ in range(18):                                                # gems
        x, y = rng.uniform(0, w), rng.uniform(EXTRA - 100, H - 34)
        if not free(x, y, 22): continue
        gem(x, y, rng.uniform(10, 16))
        if rng.rand() < 0.45: gem(x + rng.uniform(16, 24), y + rng.uniform(4, 10), rng.uniform(6, 9))

    L = np.array(layer_img.resize((w, H), Image.LANCZOS)).astype(float)
    a = L[..., 3:4] / 255.0 * (interior & (d > 11))[..., None]
    img = img * (1 - a) + L[..., :3] * a

    out = big.copy()
    out[..., :3] = np.where(keep[..., None], big[..., :3], np.clip(img, 0, 255).astype(np.uint8))
    out[:6, :6, :3] = FAR.astype(np.uint8)                            # the corner pixel is the colour the game fills the rest of the rock with
    return out


def main():
    top = np.array(Image.open(os.path.join(HERE, 'originals', 'top_platform.png')).convert('RGBA'))
    bot = np.array(Image.open(os.path.join(HERE, 'originals', 'bottom_platform.png')).convert('RGBA'))
    Image.fromarray(make(top, 7, False)).save(os.path.join(OUT, 'top_platform.png'))
    flipped = make(bot[::-1].copy(), 11, True)[::-1].copy()                 # the bottom one is made upside down, then turned back
    Image.fromarray(flipped).save(os.path.join(OUT, 'bottom_platform.png'))
    print('done')


if __name__ == '__main__':
    main()
