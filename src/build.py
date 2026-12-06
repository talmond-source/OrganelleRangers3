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
# the in-page missions' stylesheet, with the portrait mission controller drawing (pad/mission.png) laid under Cell Rescue's buttons
crm_css = open('crm/crm.css').read()
if not STUDENT:
    _pm = Image.open('pad/mission.png').convert('RGB'); PW, PH = _pm.size; pad_mission = put('pad', 'mission', webp(_pm, quality=90, method=6), 'webp')
    def _box(x, y, w, h): return 'left:%.2f%%;top:%.2f%%;width:%.2f%%;height:%.2f%%' % (x / PW * 100, y / PH * 100, w / PW * 100, h / PH * 100)
    P = '#crm.touch.playing'
    crm_css = crm_css.replace('/*PADART*/', f"""@media (orientation:portrait){{
 {P} .gba{{flex:none;height:auto!important;width:min(100cqw,calc(100cqh * {PW} / {PH}))!important;aspect-ratio:{PW}/{PH};margin:0;background:url({pad_mission}) center/100% 100% no-repeat}}
 {P} .gba button{{color:transparent;font-size:0;background:none!important;box-shadow:none!important;border-radius:999px;filter:none;transform:none}}
 {P} .gba small{{display:none}}
 {P} .gba button.on,{P} .gba button:active{{filter:none;transform:none;background:rgba(0,0,0,.24)!important;box-shadow:inset 0 5px 12px rgba(0,0,0,.5)!important}}
 {P} .sh{{{_box(47, 28, 224, 107)};padding:0;border-radius:22px 22px 14px 14px}}
 {P} #crm-dpad{{{_box(40, 588, 400, 400)};translate:none;aspect-ratio:auto;border-radius:50%}}
 {P} #crm-dpad i,{P} #crm-dpad b{{background:none;box-shadow:none;outline:0;border-radius:6px}}
 {P} #crm-dpad .du,{P} #crm-dpad .dd{{left:35.6%;width:28.8%;height:28.8%}} {P} #crm-dpad .du{{top:7%}} {P} #crm-dpad .dd{{bottom:7%}}
 {P} #crm-dpad .dl,{P} #crm-dpad .dr{{top:35.6%;height:28.8%;width:28.8%}} {P} #crm-dpad .dl{{left:7%}} {P} #crm-dpad .dr{{right:7%}}
 {P} #crm-dpad i.on{{background:rgba(255,255,255,.16);box-shadow:inset 0 4px 10px rgba(0,0,0,.6)}}
 {P} .pills{{{_box(210, 232, 608, 188)};translate:none;display:block}}
 {P} .pill{{width:100%;height:100%;border-radius:6px}}
 {P} .pill.on,{P} .pill:active{{background:rgba(0,0,0,.14)!important;box-shadow:none!important}}
 {P} .faces{{inset:0;width:auto!important;height:auto;aspect-ratio:auto!important;translate:none;pointer-events:none}}
 {P} .faces .face{{pointer-events:auto;right:auto!important;bottom:auto!important;border-radius:50%}}
 {P} .faces .fy{{{_box(631, 532, 194, 199).replace(';', '!important;')}!important}}
 {P} .faces .fx{{{_box(472, 681, 194, 199).replace(';', '!important;')}!important}}
 {P} .faces .fb{{{_box(790, 681, 194, 200).replace(';', '!important;')}!important}}
 {P} .faces .fa{{{_box(631, 840, 194, 199).replace(';', '!important;')}!important}}
 {P}.bases .gba{{background:#0d0b19;border-radius:22px}}
 {P}.bases .sh,{P}.bases #crm-dpad,{P}.bases .faces{{display:none}}
 {P}.bases .pills{{left:30%;top:3%;width:40%;height:7%}}
 {P}.bases .gba .pill{{background:#221d3d!important;color:#efeaff;font-size:11px;letter-spacing:.08em}}
 {P}.bases #crm-basePad{{display:block;position:absolute;inset:0}}
 {P}.bases .gba .base{{position:absolute;width:34%;height:23.2%;border-radius:50%;background:var(--c)!important;color:#08101c;font-size:min(10vw,44px);box-shadow:0 7px 0 rgba(0,0,0,.5),inset 0 -6px 0 rgba(0,0,0,.2)!important;border:3px solid #ffffff55}}
 {P}.bases .gba .base.on,{P}.bases .gba .base:active{{background:var(--c)!important;filter:brightness(1.25);transform:translateY(4px);box-shadow:0 3px 0 rgba(0,0,0,.5)!important}}
 {P}.bases .bg{{--c:#4aa8ff;left:33%;top:22.9%}} {P}.bases .bt{{--c:#ff5d78;left:3%;top:43.4%}} {P}.bases .bc{{--c:#ffc83d;left:63%;top:43.4%}} {P}.bases .ba{{--c:#3ddc84;left:33%;top:63.9%}}
 {P}.bases #crm-basePad .pairs{{position:absolute;left:0;right:0;top:90%;text-align:center;font:12px var(--px);color:#ffe9a8}}
}}""")
head = head.replace('</style>', crm_css + '\n</style>', 1)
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

# Cell Rescue's missions run inside the page (crm/: Cell Rescue's own mission code + crm/host.js), not in a frame.
# Their code is wrapped in one function that runs the first time a mission starts, so it adds nothing to start-up.
crm_assets = {}
for f in sorted(os.listdir('crm/art')):
    if f.endswith('.png'): crm_assets[f[:-4]] = put('crm', f[:-4], open('crm/art/' + f, 'rb').read(), 'png')
    elif f.endswith('.webp'): crm_assets[f[:-5]] = put('crm', f[:-5], open('crm/art/' + f, 'rb').read(), 'webp')   # top-down Rangers (NAME-td) and painted top-down floors (NAME-floor)
# the code blocks of Cell Rescue's built page, in its order (levels = every zone style; engine = engine, controllers, intro)
CRM_FILES = ['campaigns', 'questions', 'diagrams', 'molecules', 'levels', 'missions', 'engine']
def crm_src(name):
    t = open('crm/%s.js' % name).read()
    t = t.replace('document.body', 'CRROOT').replace("document.querySelectorAll('[data-key]')", "CRROOT.querySelectorAll('[data-key]')")
    if name == 'engine':
        t = t.replace("const $ = id => document.getElementById(id);", '')
        t = t.replace("load().catch(error=>{$('loading').textContent='Artwork could not load. Reopen the downloaded HTML file to try again.';console.error(error);});", '')   # no stand-alone start-up: the host starts a mission
        t = t.replace('draw();requestAnimationFrame(tick);}', 'ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);draw();requestAnimationFrame(tick);}')
        # OR3's fighter sprites come in as hi-res frames (crm/host.js); draw those smoothly at Cell Rescue's frame size
        t = t.replace("ctx.globalAlpha=alpha;ctx.drawImage(art,-64,-102);ctx.restore();}", "ctx.globalAlpha=alpha;if(art.hr){ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';}ctx.drawImage(art,-64,-102,128,112);ctx.restore();}")
        # the room behind the side-scroller: the mirrored strip of the Domain painting when there is one
        t = t.replace("const bgW=H*environment.width/environment.height,offset=(camera*.26+zone*220+(world.mode?.bgSpeed||0)*clock)%bgW;ctx.drawImage(environment,-offset,0,bgW,H);ctx.drawImage(environment,bgW-offset,0,bgW,H);",
                      "const env=environment.strip||environment,bgW=H*env.width/env.height,offset=(camera*.26+zone*220+(world.mode?.bgSpeed||0)*clock)%bgW;ctx.drawImage(env,-offset,0,bgW,H);ctx.drawImage(env,bgW-offset,0,bgW,H);")
        # OR3's lettering instead of the browser's monospace
        t = t.replace("ctx.font='bold '+size+'px monospace';", "ctx.font='700 '+Math.round(size*1.25)+'px BC, monospace';")
    if name == 'levels':
        t = t.replace("ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = alpha; ctx.translate(Math.round(x), Math.round(y)); ctx.scale(face * sc, sc); ctx.drawImage(art, -64, -102); ctx.restore();", "ctx.save(); ctx.imageSmoothingEnabled = !!art.hr; ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = alpha; ctx.translate(Math.round(x), Math.round(y)); ctx.scale(face * sc, sc); ctx.drawImage(art, -64, -102, 128, 112); ctx.restore();")
    if name == 'missions':
        t = t.replace(".id='answers'", ".id='crm-answers'").replace(".id='feedback'", ".id='crm-feedback'").replace(".id='scanContinue'", ".id='crm-scanContinue'")
        t = t.replace("const P=parent!==self?parent:null,k=MISSION_ART[key];const A=P&&(P.QUIZ_ART||P.eval('typeof QUIZ_ART!==\"undefined\"?QUIZ_ART:null'));", "const k=MISSION_ART[key];const A=typeof QUIZ_ART!=='undefined'?QUIZ_ART:null;").replace("url=new URL(A[k],P.location.href).href", "url=new URL(A[k],location.href).href")
        pass
    if name == 'levels':
        a = "function cristae(){const g=ctx;"
        assert a in t, 'mito floor hook'
        t = t.replace(a, a + "if(TDFLOOR.mito){g.drawImage(TDFLOOR.mito,0,0,W,H);return;}")
    if name == 'missions':
        assert 'P.location' not in t and 'parent!==self' not in t, 'mission questions would fall back to the old drawn diagrams instead of the rebuilt quiz pictures'
    return t
crm_pre = ("const CRROOT=document.getElementById('crm');const EMBED=true;const TDART={},TDFLOOR={};const ASSETS=%s;const SPRITE_META=%s;\n" % (json.dumps(crm_assets), open('crm/sprite-meta.json').read().strip()) +
  "const $=(()=>{const stub={};return id=>document.getElementById('crm-'+id)||stub[id]||(stub[id]=(/Art$|^game$|^portrait$/.test(id)?Object.assign(document.createElement('canvas'),{width:640,height:360}):document.createElement('div')));})();\n")
js += '\nfunction CRM_BOOT(SPRITE_META_OR3){\n' + crm_pre + '\n'.join(crm_src(n) for n in CRM_FILES) + '\n' + open('crm/host.js').read() + '\n}\nlet CRM = null;\n'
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
