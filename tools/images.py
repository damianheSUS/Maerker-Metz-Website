"""Bearbeitet die Projektfotos einheitlich und erzeugt alle Bildgrößen.

Aufruf: python3 tools/images.py <Ordner mit den Originalfotos> <Logo-PNG>
Braucht: pip install pillow numpy fonttools brotli

Erzeugt:
  img/p/<projekt>-<n>-t.webp   Kachel 4:3 (Übersichten)
  img/p/<projekt>-<n>-m.webp   Originalformat, lange Seite 800 px
  img/p/<projekt>-<n>-l.webp   Originalformat, lange Seite bis 1400 px
  img/og.jpg                   Vorschaubild beim Teilen (1200 x 630)
  img/apple-touch-icon.png     App-Symbol (180 x 180)
  tools/images.json            Bildmaße für den Build
"""
import io, json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, LOGO = sys.argv[1], sys.argv[2]
OUT = os.path.join(ROOT, 'img/p')
os.makedirs(OUT, exist_ok=True)


def lum(x):
    return x[..., 0] * .2126 + x[..., 1] * .7152 + x[..., 2] * .0722


def grade(im):
    """Gleiche Bearbeitung wie bei allen Fotos der Seite: Weißabgleich, Tonwerte, Belichtung, leicht warm."""
    x = np.asarray(im).astype(np.float32) / 255.
    L = lum(x); m = (L > .15) & (L < .9)
    means = x[m].mean(0) if m.sum() > 500 else x.reshape(-1, 3).mean(0)
    x = x * np.clip((means.mean() / means) ** 0.5, .9, 1.1)
    L = lum(np.clip(x, 0, 1)); c = np.sqrt(((x - L[..., None]) ** 2).sum(-1))
    hm = (L > np.percentile(L, 80)) & (L < .985) & (c < .12)
    if hm.sum() > 300:
        hmean = x[hm].mean(0); gh = np.clip(hmean.mean() / hmean, .86, 1.14)
        w = np.clip((L - .45) / .45, 0, 1)[..., None]; w = w * w * (3 - 2 * w)
        x = x * (1 + w * (gh - 1) * .85)
    x = x * np.array([1.03, 1.0, 0.962], np.float32)
    L = lum(np.clip(x, 0, 1)); lo, hi = np.percentile(L, 0.6), np.percentile(L, 99.6)
    x = np.clip((x - min(lo, .12)) / (max(hi, .78) - min(lo, .12)), 0, 1)
    med = np.median(lum(x)); x = x ** np.clip(np.log(.56) / np.log(max(med, 1e-3)), .72, 1.12)
    s = x * x * (3 - 2 * x); x = x * .86 + s * .14
    x = .025 + x * .95
    L = lum(x)[..., None]; c = x - L
    x = L + c * float(np.clip(.105 / max(np.sqrt((c ** 2).sum(-1)).mean(), 1e-3), .72, 1.06))
    return Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8))


def sharpen(im, r=1.1):
    return im.filter(ImageFilter.UnsharpMask(radius=r, percent=40, threshold=2))


def fit_long(im, n):
    s = min(1, n / max(im.size))
    return im if s == 1 else im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)


manifest = {}
def save(im, name, q=80):
    path = os.path.join(OUT, name)
    im.save(path, 'WEBP', quality=q, method=6)
    manifest['img/p/' + name] = list(im.size)


data = json.load(open(os.path.join(ROOT, 'src/projekte.json')))
for p in data['projekte']:
    for i, b in enumerate(p['bilder'], 1):
        if b.get('gross'):  # schon bearbeitete, hochskalierte Fassung (z. B. Titelbild)
            g = Image.open(os.path.join(ROOT, 'img', b['gross'])).convert('RGB')
        else:
            g = grade(ImageOps.exif_transpose(Image.open(os.path.join(SRC, b['src']))).convert('RGB'))
        base = '%s-%d' % (p['slug'], i)
        save(sharpen(fit_long(g, 1400)), base + '-l.webp', 80)
        save(sharpen(fit_long(g, 800), .9), base + '-m.webp', 80)
        t = ImageOps.fit(g, (720, 540), method=Image.LANCZOS, centering=tuple(b.get('fokus', (.5, .5))))
        save(sharpen(t, .9), base + '-t.webp', 78)
    print(p['slug'], len(p['bilder']))

# Vorschaubild für WhatsApp, Facebook usw.: Barwand mit Markenkarte
from fontTools.ttLib import TTFont
f = TTFont(os.path.join(ROOT, 'fonts/inter.woff2')); f.flavor = None
buf = io.BytesIO(); f.save(buf)
def inter(size, weight):
    font = ImageFont.truetype(io.BytesIO(buf.getvalue()), size)
    try:
        font.set_variation_by_axes([weight])
    except Exception:
        pass
    return font
bg = ImageOps.fit(Image.open(os.path.join(ROOT, 'img/hero-1786.webp')).convert('RGB'), (1200, 630), method=Image.LANCZOS)
card = Image.new('RGB', (560, 630))
grad = np.linspace(0, 1, 560)[None, :, None] * .5 + np.linspace(0, 1, 630)[:, None, None] * .5
a, z = np.array([42, 90, 142]), np.array([23, 52, 79])
card = Image.fromarray((a * (1 - grad) + z * grad).astype(np.uint8))
og = bg.copy(); og.paste(card, (0, 0))
d = ImageDraw.Draw(og)
d.rounded_rectangle((64, 210, 104, 214), 2, fill=(214, 183, 116))
d.text((64, 240), 'Schreinerei', font=inter(34, 450), fill=(255, 255, 255, 200))
d.text((64, 282), 'Märker & Metz', font=inter(58, 700), fill=(255, 255, 255))
d.text((64, 372), 'Möbel nach Maß aus Velbert', font=inter(30, 450), fill=(214, 224, 236))
og.save(os.path.join(ROOT, 'img/og.jpg'), quality=86)

# App-Symbol aus dem Original-Logo
logo = Image.open(LOGO).convert('RGB')
logo.crop((91, 88, 991, 988)).resize((180, 180), Image.LANCZOS).save(os.path.join(ROOT, 'img/apple-touch-icon.png'), optimize=True)

json.dump(manifest, open(os.path.join(ROOT, 'tools/images.json'), 'w'), indent=0)
print(len(manifest), 'Bilder,', sum(os.path.getsize(os.path.join(ROOT, k)) for k in manifest) // 1024, 'KB')
