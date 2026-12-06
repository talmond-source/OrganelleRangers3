# Student edition: the classroom copy of the game, with no touchscreen controls and no mention of them.
#
# Both repos share the same src/. The student repo (OrganelleRangers3) has a file named `.student-edition`
# at its root, and then:
#   python3 src/build.py                    -> index.html without the on-screen pad, its art, its styles,
#                                              the iPhone-app bridge, or any "tap" wording (build.py calls page() below)
#   python3 src/tools/student_edition.py    -> mission/index.html (the Cell Rescue missions) treated the same way
#
# Updating the student repo from the App Store repo (organelle-rangers):
#   copy organelle-rangers/src/ over src/ (leave out src/pad/, src/native.js and src/tools/pad_mission.py),
#   copy organelle-rangers/mission/index.html to mission/index.html, bump the CACHE in sw.js,
#   then run the two commands above. Never copy .github/, mobile/ or store/: those are the iPhone app.
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
ON = os.path.exists(os.path.join(ROOT, '.student-edition'))


def must(s, old, new, count=1):
    """Replace text that has to be there: a silent miss would leave touch controls in the classroom copy."""
    n = s.count(old)
    if n < count: raise SystemExit('student edition: expected %d x %r, found %d' % (count, old[:80], n))
    return s.replace(old, new)


# ---------- styles: drop every rule that only styles the touch controls ----------
def strip_css(css, touchy):
    out, i, n = [], 0, len(css)
    while i < n:
        j = css.find('{', i)
        if j < 0: out.append(css[i:]); break
        k = css.find('}', i)
        if 0 <= k < j: out.append(css[i:k + 1]); i = k + 1; continue  # stray close (end of an @media we are inside)
        sel = css[i:j]
        # find the matching close brace
        d, e = 0, j
        while e < n:
            if css[e] == '{': d += 1
            elif css[e] == '}':
                d -= 1
                if d == 0: break
            e += 1
        body = css[j + 1:e]
        # keep comments and whitespace that sit in front of the selector
        cm = re.match(r'((?:\s*/\*.*?\*/)*\s*)(.*)$', sel, re.S); pre, head = cm.group(1), cm.group(2).strip()
        if head.startswith('@media') or head.startswith('@supports'):
            inner = strip_css(body, touchy)
            if inner.strip(): out.append(pre + head + '{' + inner + '}')
            else: out.append(pre)
        elif head.startswith('@keyframes'):
            if not touchy(head): out.append(pre + head + '{' + body + '}')
            else: out.append(pre)
        else:
            parts = [p for p in head.split(',') if not touchy(p)]
            if len(parts) == len(head.split(',')): out.append(pre + head + '{' + body + '}')
            elif parts: out.append(pre + ','.join(parts) + '{' + body + '}')
            else: out.append(pre)
        i = e + 1
    return ''.join(out)


def strip_styles(html, touchy):
    return re.sub(r'(<style[^>]*>)(.*?)(</style>)', lambda m: m.group(1) + strip_css(m.group(2), touchy) + m.group(3), html, flags=re.S)


def cut_element(html, start_tag):
    """Remove an element (by the exact text its start tag begins with) together with everything inside it."""
    a = html.find(start_tag)
    if a < 0: raise SystemExit('student edition: no %r' % start_tag)
    d, i = 0, a
    for m in re.finditer(r'<(/?)div\b[^>]*>', html[a:]):
        d += -1 if m.group(1) else 1
        if d == 0: return html[:a] + html[a + m.end():]
    raise SystemExit('student edition: %r never closes' % start_tag)


# ---------- the main game page ----------
GAME_TOUCHY = re.compile(r'body\.touch|#pad\b|#padArt|#padMid|#dpad|#btns|\.ab\b|\bpadMega\b|html\.native')

def page(html):
    # touch detection: always "not a touchscreen", so nothing below ever turns on
    html = re.sub(r'const TOUCH = \(\(\) => \{.*?\}\)\(\);', 'const TOUCH = false;', html, count=1, flags=re.S)
    if 'const TOUCH = false;' not in html: raise SystemExit('student edition: TOUCH not found')
    html = re.sub(r'var touch = Q\.has\("touch"\)[^;]*;', 'var touch = false;', html, count=1)
    if 'var touch = false;' not in html: raise SystemExit('student edition: movie touch check not found')
    # the on-screen controller and its styles
    html = cut_element(html, '<div id="pad"')
    html = strip_styles(html, GAME_TOUCHY.search)
    # wording
    html = must(html, 'PRESS ENTER OR TAP', 'PRESS ENTER OR CLICK', 2)
    html = must(html, 'MUSIC: STARTS AFTER YOUR FIRST TAP', 'MUSIC: STARTS AFTER YOUR FIRST CLICK')
    html = must(html, 'TAP AGAIN TO ERASE THIS PROGRESS', 'CLICK AGAIN TO ERASE THIS PROGRESS')
    # the Cell Rescue missions played inside the page (crm/): never touch mode, no on-screen controller, mouse/keyboard wording
    html = must(html, 'function setTouch(on){', 'function setTouch(on){on=false;')
    html = cut_element(html, '<div id="crm-mobile"')
    html = strip_styles(html, CRM_TOUCHY.search)
    for a, b in MISSION_WORDS: html = html.replace(a, b)
    return html


# ---------- the Cell Rescue missions page ----------
CRM_TOUCHY = re.compile(r'#crm\.touch|#crm-mobile|#crm-dpad|#crm-basePad|#crm \.(gba|sh|shL|faces|face|fy|fx|fb|fa|pills|pill)\b')
MISSION_TOUCHY = re.compile(r'body\.touch')

MISSION_WORDS = [  # (text in the Cell Rescue source, what students see instead)
    ('Fire, tap or press Z to start', 'Fire or press Z to start'),
    ('Fire, tap or press E to run the station bio-scan.', 'Fire or press E to run the station bio-scan.'),
    ('Press Z, tap or click to start', 'Press Z or click to start'),
    ('Tap or press B to start', 'Click or press B to start'),
    ('(or tap a lane)', '(or click a lane)'),
    ('(or tap a destination)', '(or click a destination)'),
    ('(or tap one)', '(or click one)'),
    (' (or hold a finger on the screen)', ''),
    (' (or hold a finger where you want to go)', ''),
    (' On a touchscreen, hold a finger on the goo: you walk to it and spray it.', ''),
    (' On a touchscreen, just tap the bases in the diamond.', ''),
    ('fire with a click or Z. On a touchscreen, just tap where you want to fire.', 'fire with a click or Z.'),
    ('fire with a click or Z\\. On a touchscreen, just tap where you want to fire\\./', 'fire with a click or Z\\./'),  # the controller's rewording
    (": 'TAP', 320, 280", ": 'CLICK', 320, 280"),
]

def mission(path):
    s = open(path, encoding='utf-8').read()
    # the App Store copy carries the drawn handheld controller between PADART markers
    s = re.sub(r'/\*PADART\*/.*?/\*/PADART\*/\n?', '', s, flags=re.S)
    # touch detection: never on (the game switches it on at the first finger on the screen)
    s = must(s, 'function setTouch(on){', 'function setTouch(on){on=false;')
    s = strip_styles(s, MISSION_TOUCHY.search)
    # the on-screen controller: the game still shows and hides an (now empty) #mobile box, so keep the box, lose the buttons
    a = s.find('<div id="mobile"'); s = cut_element(s, '<div id="mobile"'); s = s[:a] + '<div id="mobile" hidden></div>' + s[a:]
    a = s.find('</style>'); s = s[:a] + '#mobile{display:none!important}' + s[a:]
    for a, b in MISSION_WORDS: s = s.replace(a, b)
    open(path, 'w', encoding='utf-8').write(s)
    return s


if __name__ == '__main__':
    if not ON: raise SystemExit('not the student repo (no .student-edition file): nothing to do')
    mission(os.path.join(ROOT, 'mission', 'index.html')); print('mission/index.html: student edition')
