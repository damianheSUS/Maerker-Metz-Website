"""Baut die Icon-Auswahl vendor/uicons/ aus tools/icons.txt.

Aufruf: python3 tools/icons.py <Pfad zum entpackten npm-Paket @flaticon/flaticon-uicons>
Braucht: pip install fonttools brotli
"""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pkg = sys.argv[1]
css = open(os.path.join(pkg, 'css/regular/rounded.css')).read()
font = [f for f in os.listdir(os.path.join(pkg, 'css')) if f.startswith('uicons-regular-rounded') and f.endswith('.woff2')][0]
names = [n for line in open(os.path.join(ROOT, 'tools/icons.txt')) if not line.startswith('#') for n in line.split()]
codes = {}
for n in names:
    m = re.search(r'\.fi-rr-' + re.escape(n) + r':before\{content:"\\([0-9a-f]+)"\}', css)
    if not m:
        sys.exit('Icon nicht gefunden: ' + n)
    codes[n] = m.group(1)
out = os.path.join(ROOT, 'vendor/uicons')
subprocess.run(['pyftsubset', os.path.join(pkg, 'css', font), '--unicodes=' + ','.join('U+' + c for c in codes.values()),
                '--flavor=woff2', '--output-file=' + os.path.join(out, 'uicons-mm.woff2'), '--no-hinting', '--desubroutinize'], check=True)
rules = ''.join('.fi-%s:before{content:"\\%s"}' % (n, c) for n, c in codes.items())
open(os.path.join(out, 'uicons-mm.css'), 'w').write(
    '/* Uicons by Flaticon (https://www.flaticon.com/uicons), Stil "Regular Rounded" – Auswahl für Märker & Metz. '
    'Lizenz: siehe LICENSE-flaticon.txt, Nennung erforderlich. Neu bauen: python3 tools/icons.py */\n'
    '@font-face{font-family:uicons-mm;src:url(uicons-mm.woff2) format("woff2");font-display:block}\n'
    '.fi{display:inline-flex;line-height:1}.fi:before{font-family:uicons-mm!important;font-style:normal;font-weight:400;'
    'line-height:1;-webkit-font-smoothing:antialiased;display:block}\n' + rules + '\n')
print(len(codes), 'Icons,', os.path.getsize(os.path.join(out, 'uicons-mm.woff2')) // 1024, 'KB')
