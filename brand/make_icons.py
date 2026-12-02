# Tạo logo/biểu tượng từ file logo gốc (project.config.json › logoGoc) (cắt mảnh thừa, giữ nét).
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
import json
SRC = ROOT / json.loads((ROOT / 'project.config.json').read_text(encoding='utf-8'))['logoGoc']
PUB = ROOT / 'public'
# Mảnh vàng thừa ở đáy file gốc (y ≥ 880) — bỏ, chỉ lấy dấu hiệu tròn.

def load_mark():
    im = Image.open(SRC).convert('RGBA')
    a = np.array(im)
    rgb, al = a[:, :, :3].astype(np.int16), a[:, :, 3]
    trans = al < 8
    white = (rgb.min(axis=2) > 245) & (al >= 8)
    content = ~(trans | white)
    content[880:] = False  # bỏ mảnh thừa đáy
    ys, xs = np.where(content)
    pad = 8
    l, t, r, b = int(xs.min()) - pad, int(ys.min()) - pad, int(xs.max()) + 1 + pad, int(ys.max()) + 1 + pad
    l, t = max(0, l), max(0, t)
    r, b = min(im.width, r), min(im.height, b)
    crop = im.crop((l, t, r, b))
    # ngoài vòng tròn dấu hiệu: chuyển trắng gần góc thành trong suốt (logo tròn, không ô trắng)
    ca = np.array(crop)
    h, w = ca.shape[:2]
    cy, cx = (h - 1) / 2, (w - 1) / 2
    rad = max(h, w) / 2 * 0.995
    yy, xx = np.ogrid[:h, :w]
    dist = np.sqrt((yy - cy) ** 2 + (xx - cx) ** 2)
    outside = dist > rad
    # chỉ xóa pixel gần trắng / đã trong suốt ngoài vòng
    near_white = ca[:, :, :3].min(axis=2) > 230
    ca[outside & near_white, 3] = 0
    # cột/hàng mép còn alpha 0 từ file gốc: giữ
    return Image.fromarray(ca)

def fit(mark, size, pad_frac, bg):
    canvas = Image.new('RGBA', (size, size), bg)
    inner = max(1, int(round(size * (1 - 2 * pad_frac))))
    # giữ tỉ lệ, gắn giữa
    mw, mh = mark.size
    scale = inner / max(mw, mh)
    nw, nh = max(1, int(round(mw * scale))), max(1, int(round(mh * scale)))
    resized = mark.resize((nw, nh), Image.Resampling.LANCZOS)
    x, y = (size - nw) // 2, (size - nh) // 2
    canvas.alpha_composite(resized, (x, y))
    return canvas

def round_corners(im, radius):
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, *im.size), radius=radius, fill=255)
    out = im.copy()
    # giao alpha sẵn có với bo góc
    a = out.getchannel('A')
    out.putalpha(ImageChops := __import__('PIL.ImageChops', fromlist=['ImageChops']).multiply(a, mask))
    return out

def save(im, path, **kw):
    im.save(path, optimize=True, **kw)
    print(path.name, im.size, path.stat().st_size)

def main():
    mark = load_mark()
    white = (255, 255, 255, 255)
    # logo header/đăng nhập: nền trong suốt, 512px (hiển thị 44–56, nét trên màn retina)
    fit(mark, 512, 0.04, (255, 255, 255, 0)).save(PUB / 'brand-mark.png', optimize=True)
    print('brand-mark.png', (PUB / 'brand-mark.png').stat().st_size)
    for size in (192, 512):
        round_corners(fit(mark, size, 0.12, white), int(size * 0.22)).save(PUB / f'icon-{size}.png', optimize=True)
        print(f'icon-{size}.png', (PUB / f'icon-{size}.png').stat().st_size)
    for size in (192, 512):
        fit(mark, size, 0.18, white).save(PUB / f'icon-maskable-{size}.png', optimize=True)
        print(f'icon-maskable-{size}.png', (PUB / f'icon-maskable-{size}.png').stat().st_size)
    fit(mark, 180, 0.10, white).convert('RGB').save(PUB / 'apple-touch-icon.png', optimize=True)
    print('apple-touch-icon.png', (PUB / 'apple-touch-icon.png').stat().st_size)
    round_corners(fit(mark, 32, 0.10, white), 7).save(PUB / 'favicon.png', optimize=True)
    print('favicon.png', (PUB / 'favicon.png').stat().st_size)
    # bỏ SVG xe: không còn icon.svg (favicon/PWA dùng PNG)
    svg = PUB / 'icon.svg'
    if svg.exists():
        svg.unlink()
        print('removed icon.svg')
    print('icons written')

if __name__ == '__main__':
    main()
