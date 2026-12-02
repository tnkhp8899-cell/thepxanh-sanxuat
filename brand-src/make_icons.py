# Tạo logo/biểu tượng Manager Car từ brand-src/logo-car.svg (huy hiệu tròn) và logo-app.svg (nền vuông).
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageDraw
import cairosvg

ROOT = Path(__file__).resolve().parents[1]
MARK = ROOT / 'brand-src/logo-car.svg'
APP = ROOT / 'brand-src/logo-app.svg'
PUB = ROOT / 'public'

def svg_png(path, size):
    raw = cairosvg.svg2png(url=str(path), output_width=size, output_height=size)
    return Image.open(BytesIO(raw)).convert('RGBA')

def round_corners(im, radius):
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, *im.size), radius=radius, fill=255)
    out = im.copy(); out.putalpha(mask); return out

def padded(src, size, padf):
    canvas = Image.new('RGBA', (size, size), (11, 42, 91, 255))
    inner = int(round(size * (1 - 2 * padf)))
    mark = svg_png(src, inner)
    x = (size - inner) // 2
    canvas.alpha_composite(mark, (x, x))
    return canvas

svg_png(MARK, 512).save(PUB / 'brand-mark.png', optimize=True)
for size in (192, 512):
    round_corners(padded(APP, size, 0.0), int(size * 0.22)).save(PUB / f'icon-{size}.png', optimize=True)
for size in (192, 512):
    padded(APP, size, 0.18).save(PUB / f'icon-maskable-{size}.png', optimize=True)
padded(APP, 180, 0.04).convert('RGB').save(PUB / 'apple-touch-icon.png', optimize=True)
round_corners(padded(APP, 32, 0.0), 7).save(PUB / 'favicon.png', optimize=True)
print('icons written')
