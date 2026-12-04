import sys, base64, os, json, io
# Builds the single-file game page from the sources in this folder.
#   python3 build.py         -> ../index.html (the live site)
#   python3 build.py local   -> ../test.html  (same, without the install-as-app bits, for testing)
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
from PIL import Image
args = sys.argv[1:]; LOCAL = 'local' in args
# The student repo (OrganelleRangers3) has a .student-edition file: no touchscreen controls there (tools/student_edition.py)
sys.path.insert(0, 'tools'); import student_edition; STUDENT = student_edition.ON
# Pictures are written as separate files in ../assets/ (named by content, so browsers can cache them forever)
# instead of being packed into the page as base64 text: the page stays small enough for consoles and Chromebooks.
import hashlib, shutil
ASSET_DIR = '../assets'; ASSETS = []
if os.path.isdir(ASSET_DIR): shutil.rmtree(ASSET_DIR)
def put(group, name, data, ext):
    h = hashlib.sha1(data).hexdigest()[:10]; rel = 'assets/%s/%s.%s.%s' % (group, name, h, ext)
    os.makedirs(os.path.dirname('../' + rel), exist_ok=True); open('../' + rel, 'wb').write(data); ASSETS.append(rel); return rel
def webp(im, **kw):
    buf = io.BytesIO(); im.save(buf, 'WEBP', **kw); return buf.getvalue()
F = 'fonts/'
def face(fam, path, w=400):
    b = base64.b64encode(open(F + path, 'rb').read()).decode()
    return "@font-face{font-family:%s;font-weight:%d;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}" % (fam, w, b)
fonts = "\n".join([face('P2', 'press-start-2p-latin-400-normal.woff2'), face('Bangers', 'bangers-latin-400-normal.woff2'),
  face('BC', 'barlow-condensed-latin-400-normal.woff2', 400), face('BC', 'barlow-condensed-latin-700-normal.woff2', 700)])
head = open('head.html').read().replace('/*FONTS*/', fonts)
PWA = '<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" sizes="180x180" href="icon-180.png">\n<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">\n<script>if ("serviceWorker" in navigator && location.protocol === "https:") addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));</script>'
head = head.replace('<!--PWA-->', '' if LOCAL else PWA)
# Portrait touch controller art (pad/battle.png for fights and menus; pad/mission.png is embedded in mission/index.html by tools/pad_mission.py)
pad_battle = '' if STUDENT else put('pad', 'battle', webp(Image.open('pad/battle.png').convert('RGB'), quality=90, method=6), 'webp')
head = head.replace('%PAD_BATTLE%', pad_battle)
# sprite atlases (built by tools/prep_sprites.py) and the Cell Rescue district paintings
sprites = {}
for f in sorted(os.listdir('sprites')):
    if f.endswith('.png'):  # embedded as lossless WebP: same pixels, about a quarter smaller
        sprites[f[:-4]] = put('sprites', f[:-4], webp(Image.open('sprites/' + f).convert('RGBA'), lossless=True, method=6), 'webp')
meta = json.load(open('sprites/meta.json'))
stages = {}
for name in ['environment', 'membranes', 'archive']:
    im = Image.open('stages/%s.png' % name).convert('RGB'); im.thumbnail((1700, 600), Image.LANCZOS); buf = io.BytesIO(); im.save(buf, 'JPEG', quality=84, optimize=True)
    stages[name] = put('stages', name, buf.getvalue(), 'jpg')
megas = {f[:-5]: put('mega', f[:-5], open('mega/' + f, 'rb').read(), 'webp') for f in sorted(os.listdir('mega')) if f.endswith('.webp')}
# Domain Expansion art (tools/prep_domain.py): domain/<id>/*.png|jpg and domain/meta.json
domains = {}
for d in sorted(os.listdir('domain')):
    if os.path.isdir('domain/' + d):
        for f in sorted(os.listdir('domain/' + d)):
            if f.endswith('.jpg'): domains.setdefault(d, {})[f[:-4]] = put('domain/' + d, f[:-4], open('domain/%s/%s' % (d, f), 'rb').read(), 'jpg')
            elif f.endswith('.png'):  # lossless WebP, like the fighter sprites
                domains.setdefault(d, {})[f[:-4]] = put('domain/' + d, f[:-4], webp(Image.open('domain/%s/%s' % (d, f)).convert('RGBA'), lossless=True, method=6), 'webp')
# The game's music: Phage Fire (made in /home/claude/metal/render.py). Intro 0-12.8 s plays once, then 12.8-115.2 s loops seamlessly.
music_src = put('music', 'phage-fire', open('music/phage-fire.mp3', 'rb').read(), 'mp3')
# Story intro, roll call and title logo (tools/prep_intro.py): intro/*.webp|png and intro/meta.json
intro = {}
for f in sorted(os.listdir('intro')):
    if f.endswith('.webp'): intro[f[:-5]] = put('intro', f[:-5], open('intro/' + f, 'rb').read(), 'webp')
    elif f.endswith('.mp4'): intro[f[:-4]] = put('intro', f[:-4], open('intro/' + f, 'rb').read(), 'mp4')   # Cell Rescue's colony and cell-city scenes (tools/_crvid.js)
    elif f.endswith('.png'):  # roll-call strips: high-quality lossy WebP with exact alpha
        intro[f[:-4]] = put('intro', f[:-4], webp(Image.open('intro/' + f).convert('RGBA'), quality=92, alpha_quality=100, method=6), 'webp')
# Story mode panels (ChatGPT illustrations, two panels per picture): art/story/<key>.png -> lossy WebP
story = {}
if os.path.isdir('art/story'):
    for f in sorted(os.listdir('art/story')):
        if f.endswith('.png'):
            im = Image.open('art/story/' + f).convert('RGB'); im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
            story[f[:-4]] = put('story', f[:-4], webp(im, quality=82, method=6), 'webp')
# Story question pictures (ChatGPT art with the labels drawn in, 1280x540, approved Dec 2026): art/quiz/<NN-chapter-slot>.png
quiz = {}
if os.path.isdir('art/quiz'):
    for f in sorted(os.listdir('art/quiz')):
        if f.endswith('.png'): quiz[f[:-4]] = put('quiz', f[:-4], webp(Image.open('art/quiz/' + f).convert('RGB'), quality=86, method=6), 'webp')
data_js = 'const QUIZ_ART = %s;\n' % json.dumps(quiz) + 'const MUSIC_SRC = %s;\n' % json.dumps(music_src) + 'const SPRITE_DATA = %s;\nconst SPRITE_META = %s;\nconst STAGE_DATA = %s;\nconst MEGA_DATA = %s;\nconst DOMAIN_DATA = %s;\nconst DOMAIN_META = %s;\nconst INTRO_DATA = %s;\nconst INTRO_META = %s;\nconst STORY_DATA = %s;\n' % (json.dumps(sprites), json.dumps(meta), json.dumps(stages), json.dumps(megas), json.dumps(domains), open('domain/meta.json').read(), json.dumps(intro), open('intro/meta.json').read(), json.dumps(story))
js = "\n".join(open(f).read() for f in ['data.js'] + ([] if STUDENT else ['native.js']) + ['diagrams.js', 'molecules.js', 'core2d.js', 'pose.js', 'fx.js', 'audio.js', 'music.js', 'fight.js', 'gamepad.js'] + ([] if STUDENT else ['net.js']) + [ 'kits.js', 'kits2.js', 'megas2d.js', 'domains2d.js', 'intro2d.js', 'title2d.js', 'story.js', 'story2d.js', 'app.js'])
js += '\nAPP.init();\n'
def esc(s):
    out = []
    for ch in s:
        o = ord(ch)
        if o < 128: out.append(ch)
        elif o < 0x10000: out.append('\\u%04x' % o)
        else: o -= 0x10000; out.append('\\u%04x\\u%04x' % (0xD800 + (o >> 10), 0xDC00 + (o & 0x3FF)))
    return ''.join(out)
import re as _re
BUILD = _re.search(r'organelle-rangers-3-(v\d+)', open('../sw.js').read()).group(1)
page = '<!doctype html>\n<html lang="en"><head><meta charset="utf-8">\n' + head + '</head><body>\n' + open('body.html').read().replace('%BUILD%', BUILD) + '\n<script>\n' + data_js + '</script>\n<script>\n' + esc(js) + '\n</script>\n</body></html>\n'
if STUDENT: page = student_edition.page(page)
open('../test.html' if LOCAL else '../index.html', 'w').write(page)
# the offline cache list (sw.js) gets the current picture files
sw = open('../sw.js').read(); import re
sw = re.sub(r'const ASSETS = \[.*?\];', 'const ASSETS = ' + json.dumps(['./' + a for a in ASSETS] + ['./mission/index.html']) + ';', sw, flags=re.S)
open('../sw.js', 'w').write(sw)
tot = sum(os.path.getsize('../' + a) for a in ASSETS)
print('page %.2f MB, %d picture files %.1f MB' % (len(page) / 1e6, len(ASSETS), tot / 1e6))
# the page loads every picture file listed above: one that git doesn't track never reaches GitHub, and the
# game then hangs on "Suiting up" (it happened with the Helix Drill sprites), so shout about any
import subprocess
try:
    loose = subprocess.run(['git', 'ls-files', '--others', '--exclude-standard', '--', *['../' + a for a in ASSETS]], capture_output=True, text=True, cwd=os.path.dirname(os.path.abspath(__file__))).stdout.split()
    if loose: print('!! NOT IN GIT (git add these before pushing, or the game will hang while loading):', *loose, sep='\n   ')
except OSError: pass
