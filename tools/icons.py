"""Baut die Icon-Auswahl vendor/uicons/ aus tools/icons.txt.

Aufruf: python3 tools/icons.py <Pfad zum entpackten npm-Paket @flaticon/flaticon-uicons>
Braucht: pip install fonttools brotli
"""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pkg = sys.argv[1]
def pick(style, names):
    """Codepunkte der gewünschten Icons eines Stils (regular oder solid, jeweils rounded)."""
    css = open(os.path.join(pkg, 'css/%s/rounded.css' % style)).read()
    font = [f for f in os.listdir(os.path.join(pkg, 'css')) if f.startswith('uicons-%s-rounded' % style) and f.endswith('.woff2')][0]
    prefix = {'regular': 'rr', 'solid': 'sr'}[style]
    codes = {}
    for n in names:
        m = re.search(r'\.fi-' + prefix + '-' + re.escape(n) + r':before\{content:"\\([0-9a-f]+)"\}', css)
        if not m:
            sys.exit('Icon nicht gefunden: %s (%s)' % (n, style))
        codes[n] = m.group(1)
    return font, codes

def subset(font, codes, name):
    subprocess.run(['pyftsubset', os.path.join(pkg, 'css', font), '--unicodes=' + ','.join('U+' + c for c in codes.values()),
                    '--flavor=woff2', '--output-file=' + os.path.join(out, name), '--no-hinting', '--desubroutinize'], check=True)

# tools/icons.txt: Namen aus "Regular Rounded"; mit "solid/" davor aus "Solid Rounded" (z. B. gefüllte Sterne)
names = [n for line in open(os.path.join(ROOT, 'tools/icons.txt')) if not line.startswith('#') for n in line.split()]
out = os.path.join(ROOT, 'vendor/uicons')
font, codes = pick('regular', [n for n in names if not n.startswith('solid/')])
subset(font, codes, 'uicons-mm.woff2')
sfont, scodes = pick('solid', [n[6:] for n in names if n.startswith('solid/')])
if scodes:
    subset(sfont, scodes, 'uicons-mm-solid.woff2')
rules = ''.join('.fi-%s:before{content:"\\%s"}' % (n, c) for n, c in codes.items())
rules += ''.join('.fi-%s-solid:before{font-family:uicons-mm-solid!important;content:"\\%s"}' % (n, c) for n, c in scodes.items())
open(os.path.join(out, 'uicons-mm.css'), 'w').write(
    '/* Uicons by Flaticon (https://www.flaticon.com/uicons), Stile "Regular Rounded" und "Solid Rounded" – Auswahl für Märker & Metz. '
    'Lizenz: siehe LICENSE-flaticon.txt, Nennung erforderlich. Neu bauen: python3 tools/icons.py */\n'
    '@font-face{font-family:uicons-mm;src:url(uicons-mm.woff2) format("woff2");font-display:block}\n'
    + ('@font-face{font-family:uicons-mm-solid;src:url(uicons-mm-solid.woff2) format("woff2");font-display:block}\n' if scodes else '') +
    '.fi{display:inline-flex;flex-shrink:0;line-height:1}.fi:before{font-family:uicons-mm!important;font-style:normal;font-weight:400;'
    'line-height:1;-webkit-font-smoothing:antialiased;display:block}\n' + rules + '\n')
print(len(codes), 'Icons +', len(scodes), 'gefüllt,', os.path.getsize(os.path.join(out, 'uicons-mm.woff2')) // 1024, 'KB')
