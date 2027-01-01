# Draws the app icons: a slash-headed 16th, as the hits are written. From the repo root: python tools/make-icons.py (needs Pillow)
from PIL import Image, ImageDraw

BG, NOTE, HIT = (15, 20, 26), (232, 237, 243), (79, 208, 127)

def draw(size):
    S = size * 4
    im = Image.new('RGB', (S, S), BG)
    d = ImageDraw.Draw(im)
    def poly(c, *p): d.polygon([(x * S, y * S) for x, y in p], fill=c)
    for x in (0.25, 0.57): # two heads, and their stems
        poly(HIT if x > 0.5 else NOTE, (x, 0.74), (x + 0.15, 0.56), (x + 0.15, 0.64), (x, 0.82))
        poly(NOTE, (x + 0.118, 0.26), (x + 0.15, 0.26), (x + 0.15, 0.62), (x + 0.118, 0.64))
    poly(NOTE, (0.368, 0.22), (0.72, 0.22), (0.72, 0.295), (0.368, 0.295)) # the beams
    poly(NOTE, (0.368, 0.34), (0.72, 0.34), (0.72, 0.415), (0.368, 0.415))
    return im.resize((size, size), Image.LANCZOS)

for name, size in (('icon-192.png', 192), ('icon-512.png', 512), ('apple-touch-icon.png', 180)):
    draw(size).save(name)
