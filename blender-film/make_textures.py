"""Generates the flat 2D textures (posters, wallpaper, floor, rug). Run with any Python that has Pillow."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import random, math, os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex'); os.makedirs(OUT, exist_ok=True)
FONT = '/home/user/Shaun-s-projects/sisters-film/node_modules/@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal.woff2'
def font(sz):
    for f in ['/usr/share/fonts/opentype/inter/InterDisplay-Black.otf', '/usr/share/fonts/opentype/inter/Inter-Black.otf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']:
        if os.path.exists(f): return ImageFont.truetype(f, sz)
    return ImageFont.load_default()
R = random.Random(4)

def planks():
    W, H = 1024, 1024; im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im); ph = 128
    for row in range(H // ph):
        x = -R.randint(0, 400)
        while x < W:
            L = R.randint(300, 600); base = R.choice([(176, 124, 82), (166, 114, 74), (184, 132, 88), (158, 108, 70)])
            d.rectangle([x, row * ph, x + L, row * ph + ph], fill=base)
            for k in range(18):
                y = row * ph + R.randint(4, ph - 4); c = tuple(max(0, v - R.randint(8, 22)) for v in base)
                d.line([x + 4, y, x + L - 4, y + R.randint(-3, 3)], fill=c, width=R.randint(1, 3))
            d.line([x, row * ph, x, row * ph + ph], fill=(110, 72, 44), width=4); x += L
        d.line([0, row * ph, W, row * ph], fill=(110, 72, 44), width=4)
    im.filter(ImageFilter.GaussianBlur(0.8)).save(f'{OUT}/planks.png')

def wallpaper(name, bg, star, n=60):
    W = H = 1024; im = Image.new('RGB', (W, H), bg); d = ImageDraw.Draw(im)
    for i in range(n):
        cx, cy, r = R.randint(0, W), R.randint(0, H), R.randint(16, 30)
        pts = [(cx + (r if k % 2 == 0 else r * 0.45) * math.cos(-math.pi / 2 + k * math.pi / 5), cy + (r if k % 2 == 0 else r * 0.45) * math.sin(-math.pi / 2 + k * math.pi / 5)) for k in range(10)]
        d.polygon(pts, fill=star)
    im.save(f'{OUT}/{name}.png')

def poster_space():
    im = Image.new('RGB', (600, 900), (24, 28, 74)); d = ImageDraw.Draw(im)
    for i in range(120): x, y = R.randint(0, 600), R.randint(0, 900); r = R.choice([1, 1, 2, 3]); d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 230))
    d.ellipse([140, 260, 460, 580], fill=(255, 140, 60)); d.ellipse([170, 300, 420, 420], fill=(255, 175, 90))
    d.ellipse([60, 390, 540, 450], outline=(255, 220, 150), width=14)
    d.text((300, 120), 'SPACE', font=font(110), fill=(255, 220, 80), anchor='mm'); d.text((300, 780), 'CAMP', font=font(90), fill=(120, 220, 255), anchor='mm')
    im.save(f'{OUT}/poster_space.png')

def poster_game():
    im = Image.new('RGB', (600, 900), (255, 70, 90)); d = ImageDraw.Draw(im)
    for i in range(0, 900, 60): d.rectangle([0, i, 600, i + 28], fill=(255, 95, 110))
    d.rounded_rectangle([90, 230, 510, 560], 60, fill=(40, 40, 60)); d.ellipse([140, 330, 230, 420], fill=(80, 220, 120)); d.ellipse([380, 320, 440, 380], fill=(255, 210, 60)); d.ellipse([420, 380, 480, 440], fill=(70, 160, 255))
    d.text((300, 120), 'LEVEL', font=font(110), fill=(255, 255, 255), anchor='mm'); d.text((300, 720), '99', font=font(200), fill=(255, 230, 70), anchor='mm')
    im.save(f'{OUT}/poster_game.png')

def poster_rainbow():
    im = Image.new('RGB', (600, 800), (255, 250, 240)); d = ImageDraw.Draw(im)
    cols = [(255, 99, 99), (255, 170, 70), (255, 225, 80), (110, 210, 120), (90, 170, 255), (170, 120, 255)]
    for i, c in enumerate(cols): r = 260 - i * 30; d.pieslice([300 - r, 480 - r, 300 + r, 480 + r], 180, 360, fill=c)
    d.pieslice([300 - 80, 400, 300 + 80, 560], 180, 360, fill=(255, 250, 240))
    for cx in (110, 490): d.ellipse([cx - 70, 430, cx + 70, 520], fill=(255, 255, 255), outline=(220, 220, 230), width=4)
    d.text((300, 680), 'BE BRAVE', font=font(80), fill=(255, 120, 170), anchor='mm')
    im.save(f'{OUT}/poster_rainbow.png')

def drawing_monster():
    im = Image.new('RGB', (700, 520), (252, 252, 246)); d = ImageDraw.Draw(im)
    for k in range(3):
        o = k * 3; d.ellipse([200 + o, 140 + o, 470 + o, 420 + o], outline=(120, 80, 200), width=7)
    for k in range(12): a = k * math.pi / 6; d.line([335, 280, 335 + 170 * math.cos(a), 280 + 150 * math.sin(a)], fill=(120, 80, 200), width=5)
    d.ellipse([270, 220, 310, 260], fill=(255, 60, 60)); d.ellipse([360, 220, 400, 260], fill=(255, 60, 60))
    for i in range(6): d.polygon([(280 + i * 20, 330), (290 + i * 20, 360), (300 + i * 20, 330)], fill=(255, 255, 255), outline=(20, 20, 20))
    d.text((350, 60), 'MONSTR', font=font(70), fill=(60, 60, 220), anchor='mm'); d.text((350, 470), 'UNDER BED', font=font(48), fill=(230, 60, 60), anchor='mm')
    im.save(f'{OUT}/drawing_monster.png')

def rug(name, a, b):
    W = 1024; im = Image.new('RGB', (W, W), a); d = ImageDraw.Draw(im)
    for i in range(10, 0, -1): r = W / 2 * i / 10; d.ellipse([W / 2 - r, W / 2 - r, W / 2 + r, W / 2 + r], fill=a if i % 2 else b)
    im.save(f'{OUT}/{name}.png')

planks(); wallpaper('wall_sis', (247, 168, 205), (255, 222, 236), 70); wallpaper('wall_bro', (78, 104, 168), (88, 116, 182), 0)
poster_space(); poster_game(); poster_rainbow(); drawing_monster(); rug('rug_bro', (230, 200, 120), (210, 120, 80)); rug('rug_sis', (255, 255, 255), (190, 160, 245))
print('ok')
