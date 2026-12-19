"""App icons (icon-192.png, icon-512.png, favicon.png): busts of Baus and Bins, cut from the real art (assets/sprites/credits_duo.png)
on a starry night background. Run: python3 make_icons.py   (needs pillow and numpy)"""
import os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
duo = Image.open(os.path.join(ROOT, 'assets', 'sprites', 'credits_duo.png')).convert('RGBA')

def background(size, seed=5):
    rng = np.random.RandomState(seed)
    bg = Image.new('RGBA', (size, size), (13, 17, 48, 255))
    px = ImageDraw.Draw(bg)
    # soft glow behind the pair
    glow = Image.new('RGBA', (size, size), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow)
    gd.ellipse([size * 0.12, size * 0.18, size * 0.88, size * 0.9], fill=(70, 90, 200, 70))
    bg.alpha_composite(glow.filter(ImageFilter.GaussianBlur(size * 0.08)))
    for _ in range(46):
        x, y = rng.randint(0, size), rng.randint(0, size); r = rng.choice([1, 1, 2, 3]) * size / 512
        a = rng.randint(120, 255)
        px.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, a))
    return bg

def icon(size):
    bg = background(size)
    # busts: head and shoulders of each (crop boxes are in the 293 x 393 picture)
    bins = duo.crop((0, 0, 152, 165)); baus = duo.crop((150, 0, 293, 165))
    h = int(size * 0.60)
    for im, cx in ((bins, 0.30), (baus, 0.70)):
        k = h / im.size[1]
        im2 = im.resize((int(im.size[0] * k), h), Image.LANCZOS)
        a = np.array(im2).astype(float); fade = np.clip((h - np.arange(h)) / (h * 0.18), 0, 1)[:, None]      # the bottom melts into the night sky
        a[..., 3] *= fade; im2 = Image.fromarray(a.astype('uint8'), 'RGBA')
        bg.alpha_composite(im2, (int(size * cx - im2.size[0] / 2), int(size * 0.24)))
    # round the corners a little, like the old icon had a plain square (the home screen rounds it anyway)
    return bg

for s, name in ((512, 'icon-512.png'), (192, 'icon-192.png'), (96, 'favicon.png')):
    icon(512).resize((s, s), Image.LANCZOS).save(os.path.join(ROOT, name))
print('done')
