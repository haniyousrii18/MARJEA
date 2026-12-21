"""Builds the Marjea diagrams as A4-portrait HTML pages (docs/diagrams/html/*.html).

Each page is 210 x 297 mm with the book's text block (150 mm wide, 30 mm side margins, 25 mm top and bottom), so a
diagram can be printed or exported to PDF at exactly the book size. Run: python docs/diagrams/source/build_html.py
The model follows the code as it is now (migrations 001-012, the routes under backend/src/routes, the patient app).
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dlib import *  # noqa: E402,F401,F403
import dlib  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'html')
DIAGRAMS = []   # (file, title, [page html])
WARN = []


def cap(n, title):
    return f'<div class="cap">{"Figure " + str(n) + ": " if n else ""}{esc(title)}</div>'


def add(file, n, title, pages, svgs):
    for s in svgs:
        WARN.extend(f'{file}: {w}' for w in s.warn)
    DIAGRAMS.append((file, n, title, pages))


SIZES = [('A4 portrait', 210, 297)]
MARGIN = 12.0
MIN_PT = 9.0          # smallest text on the printed page, in points
PAGES = {}            # file -> (size name, scale, smallest pt)


def key_html():
    return '<div class="key"><b>Key</b> &nbsp; <span class="tint">Shaded</span> Uses AI services</div>'


def add1(file, n, title, svg, note='', key=False, cap_text=None):
    """One figure on one page. The page size is the smallest standard size at which the smallest text is MIN_PT."""
    WARN.extend(f'{file}: {w}' for w in svg.warn)
    out = svg.svg()
    WARN.extend(f'{file}: {w}' for w in collisions(out))
    minf = min(float(x) for x in re.findall(r'font-size:([\d.]+)px', out))
    need = MIN_PT * 25.4 / 72 / minf
    best = None
    for name, W, H in SIZES:
        usable = W - 2 * MARGIN
        lines = -(-len(note) * 1.8 // usable) if note else 0
        extra = 16 + (9 if key else 0) + lines * 5.2 + 4
        kf = min(usable / svg.w, (H - 2 * MARGIN - extra) / svg.h)
        if best is None or kf / need > best[0] / need and kf < need:
            pass
        if best is None or kf > best[0]:
            best = (kf, name, W, H)
    kf, name, W, H = best
    if kf < need:
        WARN.append(f'{file}: smallest text only {minf * kf / 25.4 * 72:.1f} pt on {name}')
    k = min(kf, 3.0)
    PAGES[file] = (name, k, minf * k / 25.4 * 72)
    svg_html = out.replace('<svg ', f'<svg width="{f(svg.w * k)}mm" height="{f(svg.h * k)}mm" ', 1)
    caption = cap_text or f'Figure {n}: {title}'
    html_ = (f'<div class="fig">{svg_html}</div><div class="cap">{esc(caption)}</div>' + (key_html() if key else '')
             + (f'<div class="note">{esc(note)}</div>' if note else ''))
    DIAGRAMS.append((file, n, title, html_, (W, H)))


def table(rows, head=('No', 'From', 'To', 'Data')):
    th = ''.join(f'<th>{esc(h)}</th>' for h in head)
    tr = ''.join('<tr>' + ''.join(f'<td>{esc(c)}</td>' for c in r) + '</tr>' for r in rows)
    return f'<table class="tbl"><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>'


# ====================================================================== context
def d01():
    nl = chr(10)
    s = Svg(172, w=184)
    s.minfont = 2.6
    s.box('P', 2, 66, 24, 52, 'Patient', bold=True, size=3.2)
    s.box('C', 158, 66, 24, 52, 'Clinician' + nl + '(no account)', bold=True, size=2.8)
    s.box('A', 67, 4, 50, 18, 'AI services', bold=True, size=3.1, kind='tint')
    s.box('S', 72, 62, 40, 60, 'Marjea' + nl + 'system', kind='key', bold=True, size=3.4, sw=0.5)
    s.box('R', 67, 148, 50, 18, 'First responder' + nl + '(no account)', bold=True, size=2.8, dash=True)

    def flow(pts, text, lx, ly, anchor='middle'):
        s.edge(pts)
        s.label(lx, ly, text, size=2.8, anchor=anchor)

    # patient (left)
    flow([(26, 84), (72, 84)], 'Account details, health facts,' + nl + 'documents, share and card' + nl + 'choices, questions, consent' + nl + 'to run an AI task, decision' + nl + 'on each AI result', 49, 72.4)
    flow([(72, 100), (26, 100)], 'Timeline, visit summary,' + nl + 'QR codes, emergency card,' + nl + 'answers, AI results to' + nl + 'review, notifications', 49, 110)
    # clinician (right)
    flow([(158, 84), (112, 84)], 'Share token (QR or link),' + nl + 'document and translation' + nl + 'requests', 135, 76.5)
    flow([(112, 100), (158, 100)], 'Read-only summary,' + nl + 'permitted documents,' + nl + 'translated wording,' + nl + 'access outcome', 135, 110)
    # AI services (top)
    flow([(82, 62), (82, 22)], 'Only the data the task' + nl + 'needs, sent after the' + nl + 'patient consents', 80, 42, 'end')
    flow([(102, 22), (102, 62)], 'Result or suggestion,' + nl + 'not applied by itself', 104, 42, 'start')
    # first responder (bottom, target scope)
    flow([(82, 122), (82, 148)], 'Scan of the emergency' + nl + 'card QR code', 80, 135, 'end')
    flow([(102, 148), (102, 122)], 'Read-only emergency' + nl + 'facts, or card disabled', 104, 135, 'start')
    add1('1-context-diagram', '4.1', 'Context diagram of the system', s,
         'Order of an AI task: the patient consents to run it, the AI service returns a result, and the patient then reviews it and may accept it. A result never changes the record by itself.', key=True)


# ====================================================================== 3 activity
def d03():
    s = Svg(240)
    s.minfont = 2.3
    L = [(0, 40, 'Patient'), (40, 70, 'Marjea System'), (110, 40, 'Clinician')]
    s.o.append('<rect x="0" y="0" width="150" height="240" fill="none" stroke="%s" stroke-width=".35"/>' % LN)
    for x, w, name in L:
        s.o.append(f'<rect x="{x}" y="0" width="{w}" height="7" fill="{T1}" stroke="{LN}" stroke-width=".3"/>')
        s.text(x + w / 2, 3.5, name, size=2.6, bold=True)
        if x:
            s.line(x, 7, x, 240, w=0.3)
    P, S_, C = 20, 75, 130

    def pr(id, cx, cy, t, w=34, h=7.5, kind='plain'):
        s.box(id, cx - w / 2, cy - h / 2, w, h, t, size=2.3, kind=kind)

    def dc(id, cx, cy, t, w=36, h=12):
        s.box(id, cx - w / 2, cy - h / 2, w, h, t, shape='diamond', size=2.3, kind='tint')

    s.circle(P, 11, 1.5)
    pr('p1', P, 19, 'Open Prepare Visit\n(optionally choose events)', h=8)
    pr('s1', S_, 31, 'Load patient records and\nchosen timeline events', w=44, h=8)
    pr('s2', S_, 42.5, 'Generate draft with source\nreferences', w=44, h=8)
    pr('p2', P, 54.5, 'Edit and review\nsummary', h=9)
    dc('p3', P, 68.5, 'Approve\nsummary?', w=30, h=12)
    pr('s3', S_, 82, 'Check content and sources,\nsave approved preparation', w=46, h=8.5)
    pr('p4', P, 94, 'Choose documents, expiry\nand confirm share', h=8)
    dc('s4', S_, 110, 'Ownership, approval\nand expiry valid?', w=40, h=16)
    pr('s5', 52, 127, 'Show validation\nerror', w=22, h=8)
    pr('s6', 98, 127, 'Store snapshot,\ntoken hash and\ndocument grants', w=24, h=11)
    pr('p5', P, 140, 'Show QR or link\nto clinician', h=8)
    pr('c1', C, 152, 'Open share link', h=7)
    dc('s7', S_, 164, 'Share valid?\n(not expired\nor revoked)', w=38, h=16)
    pr('s8', 52, 181, 'Show access\ndenied', w=22, h=8)
    pr('s9', 98, 181, 'Log access event', w=22, h=8)
    pr('c2', C, 192, 'Read approved\nsummary', h=8)
    dc('c3', C, 205, 'Open a\ndocument?', w=28, h=11)
    pr('c4', C, 219, 'Open permitted\nshared document', h=8.5)
    pr('p6', P, 200, 'Patient revokes\nthe share (any time)', w=36, h=8)
    pr('s10', S_, 222, 'Set revoked_at', w=30, h=7)
    s.circle(52, 193, 1.5, fill='#fff', stroke=INK, w=.45); s.circle(52, 193, .8)
    s.circle(S_, 232, 1.5, fill='#fff', stroke=INK, w=.45); s.circle(S_, 232, .8)
    s.circle(C, 232, 1.5, fill='#fff', stroke=INK, w=.45); s.circle(C, 232, .8)

    s.edge([(P, 12.5), 'p1.t'])
    s.edge(['p1.r', (S_, 19), 's1.t'])
    s.edge(['s1.b', 's2.t'])
    s.edge(['s2.l', (P, 42.5), 'p2.t'])
    s.edge(['p2.b', 'p3.t'])
    s.edge(['p3.l', (1.0, 68.5), (1.0, 54.5), 'p2.l']); s.label(3.4, 66.2, 'No', size=2.3)
    s.edge(['p3.r', (S_, 68.5), 's3.t']); s.label(35.8, 66.4, 'Yes', size=2.3, anchor='start')
    s.edge(['s3.l', (P, 82), 'p4.t'])
    s.edge(['p4.r', (S_, 94), 's4.t'])
    s.edge(['s4.l', (52, 110), 's5.t']); s.label(47.5, 108.3, 'No', size=2.3)
    s.edge(['s4.r', (98, 110), 's6.t']); s.label(102.5, 108.3, 'Yes', size=2.3)
    s.edge(['s5.l', (P, 127), 'p4.b']); s.label(30, 125.4, 'retry', size=2.3)
    s.edge(['s6.b', (98, 140), 'p5.r'])
    s.o.append(f'<rect x="{P - 14}" y="147.6" width="28" height="1.2" fill="{INK}"/>')   # fork bar
    s.edge(['p5.b', (P, 147.6)], arrow='none')
    s.edge([(P + 10, 148.8), (P + 10, 152), 'c1.l'])
    s.edge([(P - 10, 148.8), (P - 10, 196)])
    s.label(P - 8.2, 170, '[an active' + chr(10) + 'share exists]', size=2.3, anchor='start')
    s.edge(['c1.b', (C, 164), 's7.r'])
    s.edge(['s7.l', (52, 164), 's8.t']); s.label(47.5, 162.3, 'No', size=2.3)
    s.edge(['s7.b', (S_, 173), (98, 173), 's9.t']); s.label(79, 171.3, 'Yes', size=2.3, anchor='start')
    s.edge(['s8.b', (52, 191.5)])
    s.edge(['s9.r', (C, 181), 'c2.t'])
    s.edge(['c2.b', 'c3.t'])
    s.edge(['c3.b', 'c4.t']); s.label(132, 211.7, 'Yes', size=2.3, anchor='start')
    s.edge(['c3.r', (147, 205), (147, 232), (C + 1.8, 232)]); s.label(145.2, 202.6, 'No', size=2.3)
    s.edge(['c4.b', (C, 230.2)])
    s.edge(['p6.r', (S_, 200), 's10.t'])
    s.edge(['s10.b', (S_, 230.2)])
    add1('5-activity-diagram', '4.5', 'Activity diagram: preparing and sharing a visit summary', s,
         'Documents are chosen when the share is created, after the summary has been approved. After the share exists, the flow forks: the clinician can use it while the patient can revoke it at any time as long as it is active.')


# ====================================================================== state
def d06():
    nl = chr(10)
    s = Svg(254, w=150)
    s.minfont = 2.4
    RED, REDF, GRY = '#9b3b35', '#f8e7e4', '#eef0f0'

    def frame(y, h, title, tw):
        s.o.append(f'<rect x="3" y="{y}" width="144" height="{h}" rx="1" fill="none" stroke="{LN}" stroke-width=".4"/>')
        s.o.append(f'<polygon points="3,{y} {3 + tw},{y} {3 + tw},{y + 3.6} {3 + tw - 2.6},{y + 6.2} 3,{y + 6.2}" fill="{T1}" stroke="{LN}" stroke-width=".4"/>')
        s.text(5, y + 3.3, title, size=2.7, bold=True, anchor='start')

    def state(x, y, w, name, lines, fill='#fff', stroke=LN):
        h = 9.6 + 5.2 * len(lines) + 0.8
        s.o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{f(h)}" rx="3" fill="{fill}" stroke="{stroke}" stroke-width=".45"/>')
        s.text(x + w / 2, y + 5, name, size=3.1, bold=True)
        s.line(x, y + 8.6, x + w, y + 8.6, color=stroke, w=.3)
        for i, t in enumerate(lines):
            s.text(x + 2.6, y + 12.4 + 5.2 * i, t, size=2.5, anchor='start')
        return h

    def init(x, y):
        s.circle(x, y, 2.1)

    def fin(x, y):
        s.circle(x, y, 2.6, fill='#fff', stroke=INK, w=.5)
        s.circle(x, y, 1.5)

    lab = lambda x, y, t, a='start': s.label(x, y, t, size=2.5, anchor=a)

    # ---------------------------------------------------------------- VisitPrep
    frame(3, 108, 'stm VisitPrep', 29)
    init(75, 18)
    dh = state(43, 28, 64, 'Draft', ['entry / status = draft, approved_at cleared', 'do / patient edits the reason and sections'])
    ah = state(43, 76, 64, 'Approved', ['entry / status = approved, approved_at set'], fill=T2, stroke=TEAL)
    s.edge([(75, 20.1), (75, 28)]); lab(77, 24.4, 'create()')
    s.edge([(43, 35), (36, 35), (36, 42), (43, 42)]); lab(34, 38.5, 'save()', 'end')
    s.edge([(58, 28 + dh), (58, 76)]); lab(56, 65, 'approve()' + nl + '[summary confirmed, not empty,' + nl + 'every source still the' + nl + "patient's]", 'end')
    s.edge([(92, 76), (92, 28 + dh)]); lab(94, 65, 'edit()' + nl + '[patient saves a' + nl + 'change]')
    s.edge([(107, 38), (130, 38), (130, 102), (77.6, 102)]); lab(132, 70, 'delete()')
    s.edge([(75, 76 + ah), (75, 99.4)]); lab(77, 96.3, 'delete()')
    fin(75, 102)

    # association between the two classes (not a state transition)
    s.line(75, 111, 75, 127, w=.35)
    lab(77, 114.6, '1   VisitPrep'); lab(77, 124.2, '0..*   RecordShare'); lab(73, 119.4, 'is shared as', 'end')
    s.o.append(f'<polygon points="100,113 142,113 147,118 147,126 100,126" fill="#fffbe9" stroke="{LN}" stroke-width=".3"/>')
    s.o.append(f'<polyline points="142,113 142,118 147,118" fill="none" stroke="{LN}" stroke-width=".3"/>')
    for i, t in enumerate(['Editing or deleting the summary', 'does not change a share: it keeps', 'its own snapshot.']):
        s.text(102, 116.4 + 3.6 * i, t, size=2.4, anchor='start')
    s.line(100, 119.4, 75, 119.4, w=.28, dash=True)

    # ---------------------------------------------------------------- RecordShare
    frame(127, 124, 'stm RecordShare', 33)
    init(75, 142)
    acth = state(43, 152, 64, 'Active', ['entry / token shown once, snapshot frozen', 'entry / expires_at set', 'do / each clinician view is logged'], fill=T2, stroke=TEAL)
    s.edge([(75, 144.1), (75, 152)]); lab(77, 148.2, 'createShare() [summary approved]')
    s.edge([(43, 160), (36, 160), (36, 168), (43, 168)]); lab(34, 163, 'view(token)' + nl + '[not revoked,' + nl + 'not expired]', 'end')
    ay = 152 + acth
    rh = state(8, 202, 62, 'Revoked', ['entry / revoked_at set, link stops working', 'do / snapshot erased after a day'], fill=REDF, stroke=RED)
    eh = state(80, 202, 62, 'Expired', ['entry / link stops working', 'do / snapshot erased after a day'], fill=GRY, stroke=MUT)
    s.edge([(58, ay), (58, 192), (39, 192), (39, 202)]); lab(56, 187, 'revoke()' + nl + '[patient]', 'end')
    s.edge([(92, ay), (92, 192), (111, 192), (111, 202)]); lab(94, 187, 'after(expires_at)')
    yb = 202 + max(rh, eh)
    s.edge([(39, yb), (39, yb + 8), (75, yb + 8)], arrow='none')
    s.edge([(111, yb), (111, yb + 8), (75, yb + 8)], arrow='none')
    s.edge([(75, yb + 8), (75, yb + 13.6)])
    fin(75, yb + 16.2)
    s.h = 256
    s.n['_'] = (0, 0, 1, 1, 'rect')
    add1('8-state-diagram', '4.8', 'State diagrams of the visit summary (VisitPrep) and of a share (RecordShare)', s,
         'Each frame describes one object only. The association between the two classes is drawn as a line, not as a transition: one approved summary can be shared many times, and every share keeps its own copy.')


# ====================================================================== 4 use case
def stick(s, x, y, name, tint=False):
    s.o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="2.2" fill="#fff" stroke="{LN}" stroke-width=".35"/>')
    s.line(x, y + 2.2, x, y + 8.5, w=0.35)
    s.line(x - 4, y + 5, x + 4, y + 5, w=0.35)
    s.line(x, y + 8.5, x - 3.4, y + 14, w=0.35)
    s.line(x, y + 8.5, x + 3.4, y + 14, w=0.35)
    s.text(x, y + 18, name, size=2.8, bold=True)


def d04():
    P = 8.4
    nl = chr(10)
    items = [
        ('u0', 'Create account and verify email', 'p'), ('u1', 'Sign in (email or Google)', 'p'),
        ('u2', 'Manage account and health profile', 'p'), ('u3', 'Record and review symptoms', 'p'),
        ('u4', 'Upload and manage documents', 'p'),
        ('u5', 'Allow AI to read a document' + nl + '(consent to run the task)', 'ai'),
        ('u6', 'Review AI suggestions and' + nl + 'optionally accept them', 'ai'),
        ('u7', 'View health timeline', 'p'), ('u8', 'View visit calendar and details', 'p'), ('u9', 'Search the record', 'p'),
        ('u10', 'Translate record text' + nl + '(Arabic / English)', 'p'),
        ('u11', 'Prepare and approve visit summary', 'p'), ('u12', 'Create temporary QR share (optional)', 'p'),
        ('u13', 'Revoke share and' + nl + 'inspect access history', 'p'),
        ('u14', 'Ask assistant (own record' + nl + 'and reviewed medical sources)', 'ai'),
        ('u20', 'Approve or decline an action' + nl + 'the assistant proposes', 'ai'),
        ('u15', 'Receive notifications and' + nl + 'visit and refill reminders', 'p'),
        ('u16', 'Issue and print emergency card', 'plan'), ('u17', 'Disable or replace emergency card', 'plan'),
        ('u18', 'Request an assistant task' + nl + '(consent to run the task)', 'planai'),
        ('u19', 'Review assistant result and' + nl + 'optionally accept it', 'planai'),
        ('ct', 'Translate wording in the' + nl + 'shared summary', 'c'), ('c1', 'Read approved shared summary', 'c'),
        ('c2', 'Open permitted shared document', 'c'),
        ('e1', 'View emergency page by' + nl + 'scanning the card QR code', 'plan'),
    ]
    H = 18 + P * (len(items) - 1) + 14 + 3 + 12 + 4.2 + 3.5 + 11 + 17.5
    s = Svg(H)
    s.minfont = 2.4
    bidx = len(s.o)
    s.o.append('')
    s.text(76, 8, 'Marjea', size=3.2, bold=True)
    y = 18
    pos = {}
    for id, t, k in items:
        s.box(id, 43, y - 3.7, 66, 7.4, t, shape='ellipse', size=2.5, kind='tint' if k in ('ai', 'planai') else 'plain', dash=k in ('plan', 'planai'))
        pos[id] = y
        y += P + (14 if id == 'c2' else 5.5 if id in ('u4', 'u5', 'u11', 'u14', 'u18', 'ct', 'c1') else 0)
    s.o[bidx] = f'<rect x="38" y="3" width="76" height="{f(pos["e1"] + 7 - 3)}" fill="none" stroke="{LN}" stroke-width=".45"/>'
    PX = 12
    AX = 136
    PY = (pos['u0'] + pos['u19']) / 2

    def fan(ax, ay, ids, side):          # straight lines from the actor to the ellipse edge
        for id in ids:
            x1, y1 = s.A(id + '.' + side)
            s.line(ax, ay, x1, y1, w=0.28)

    stick(s, PX, PY - 8, 'Patient')
    fan(PX + 4, PY, [id for id, t_, k in items if k != 'c' and id != 'e1'], 'l')
    AY = (pos['u5'] + pos['u19']) / 2 + 6
    stick(s, AX, AY - 8, 'AI services')
    fan(AX - 4, AY, ('u5', 'u6', 'u14', 'u20', 'u18', 'u19'), 'r')
    CY = (pos['ct'] + pos['c2']) / 2 + 1
    stick(s, AX, CY - 8, 'Clinician' + nl + '(no account)')
    fan(AX - 4, CY, ('ct', 'c1', 'c2'), 'r')
    stick(s, AX, pos['e1'] - 8, 'First responder' + nl + '(no account)')
    fan(AX - 4, pos['e1'], ('e1',), 'r')
    for a, b in (('u4', 'u5'), ('u5', 'u6'), ('u11', 'u12'), ('u14', 'u20'), ('u18', 'u19')):
        top, bot = s.A(a + '.b'), s.A(b + '.t')
        s.edge([bot, top], dash=True, head='ao')
        s.label(top[0] + 2, (top[1] + bot[1]) / 2, '<<extend>>', size=2.4, anchor='start')
    top, bot = s.A('c1.t'), s.A('ct.b')
    s.edge([bot, top], dash=True, head='ao'); s.label(top[0] + 2, (top[1] + bot[1]) / 2, '<<extend>>', size=2.3, anchor='start')
    top, bot = s.A('c1.b'), s.A('c2.t')
    s.edge([bot, top], dash=True, head='ao'); s.label(top[0] + 2, (top[1] + bot[1]) / 2, '<<extend>>', size=2.3, anchor='start')
    add1('2-use-case-diagram', '4.2', 'Primary use case diagram of the system', s,
         'An extend arrow points to the base use case. AI tasks run only after the patient consents to the task; the patient then reviews the result and may accept it, so a result is never applied by the act of consenting. An action the assistant proposes is carried out only after the patient approves it.', key=True)


# ====================================================================== 5 sequence
def d05():
    nl = chr(10)
    X = {'P': 14, 'UI': 42, 'API': 70, 'DB': 98, 'PG': 126, 'CL': 154}
    names = {'P': 'Patient', 'UI': 'Patient app' + nl + '(browser)', 'API': 'Marjea API', 'DB': 'PostgreSQL', 'PG': 'Share page' + nl + '(browser)', 'CL': 'Clinician'}
    LS, PITCH = 2.5, 5.5
    holes = []
    s = Svg(400, w=168)
    s.minfont = 2.4
    for k, x in X.items():
        s.box('h' + k, x - 12, 3, 24, 10, names[k], kind='tint' if k == 'API' else 'plain', size=2.4, bold=True)
    n1 = len(s.o)
    y = [22.0]

    def msg(a, b, t, dash=False):
        yy = y[0]
        s.edge([(X[a], yy), (X[b], yy)], dash=dash, head='ao' if dash else 'ah')
        s.label(min(X[a], X[b]) + 1.5, yy - 2.1, t, size=LS, anchor='start')
        x0 = min(X[a], X[b]) + 1.0
        holes.append((x0, x0 + len(t) * LS * 0.5 + 1.0, yy - 4.0, yy - 0.2))
        y[0] += PITCH

    def selfmsg(a, t):
        yy = y[0] + 0.6
        x = X[a]
        s.edge([(x, yy), (x + 6, yy), (x + 6, yy + 3.6), (x, yy + 3.6)])
        s.label(x + 8, yy + 2.2, t, size=LS, anchor='start')
        holes.append((x + 7.0, x + 8 + len(t) * LS * 0.5 + 1.0, yy + 0.4, yy + 3.8))
        y[0] += 9.6

    # prepare and approve the summary
    msg('P', 'UI', 'Choose Prepare visit (optionally pick events)')
    msg('UI', 'API', 'Request draft from patient record')
    msg('API', 'DB', 'Load entries, symptoms, linked documents')
    msg('DB', 'API', 'Patient-owned records', True)
    msg('API', 'UI', 'Draft summary with source references', True)
    msg('P', 'UI', 'Edit the summary')
    msg('UI', 'API', 'Save edits (draft)')
    msg('UI', 'API', 'Approve summary (confirm: true)')
    selfmsg('API', 'Check content and that sources still exist')
    msg('API', 'DB', 'Store visit_prep as approved')
    msg('API', 'UI', 'Approval confirmation', True)
    # share the approved summary (documents are chosen here, after approval)
    msg('P', 'UI', 'Choose documents, expiry; confirm share')
    msg('UI', 'API', 'Create share (document_ids, expiry)')
    selfmsg('API', 'Verify ownership, approval and expiry')
    msg('API', 'DB', 'Store snapshot, token hash (raw token never stored)')
    msg('API', 'UI', 'One-time share URL for the QR code', True)
    msg('P', 'CL', 'The patient shows the QR code or link to the clinician')
    # the clinician opens the share in the browser
    msg('CL', 'PG', 'Open the share link')
    msg('PG', 'API', 'Request the shared summary (token)')
    msg('API', 'DB', 'Find share, check expiry and revocation')
    msg('DB', 'API', 'Share status', True)
    y0 = y[0] - 2.4
    y[0] += 3.8
    msg('API', 'DB', 'Record access event')
    msg('API', 'PG', 'Read-only snapshot', True)
    msg('PG', 'CL', 'Show the summary', True)
    yo = y[0] - 2.2
    y[0] += 6.6
    msg('CL', 'PG', 'Open a shared document')
    msg('PG', 'API', 'Request the document')
    msg('API', 'DB', 'Verify grant, record event')
    msg('API', 'PG', 'Document bytes', True)
    msg('PG', 'CL', 'Show the document', True)
    yo2 = y[0] - 3.8
    s.o.append(f'<rect x="58" y="{f(yo)}" width="106" height="{f(yo2 - yo)}" fill="none" stroke="{LN}" stroke-width=".3"/>')
    s.o.append(f'<path d="M58,{f(yo)} h36 v3.8 l-1.4,1.4 h-34.6 z" fill="{T2}" stroke="{LN}" stroke-width=".3"/>')
    s.text(59.2, yo + 2.7, 'opt  [opens a document]', size=2.4, bold=True, anchor='start')
    yelse = y[0] - 2.8
    s.line(4, yelse, 164, yelse, dash=True, w=0.3)
    s.text(6, yelse + 3.0, '[Expired or revoked]', size=2.4, anchor='start')
    y[0] += 3.8
    msg('API', 'PG', 'Access denied', True)
    msg('PG', 'CL', 'Show the denied page', True)
    yend = y[0] - 3.8
    s.o.append(f'<rect x="4" y="{f(y0)}" width="160" height="{f(yend - y0)}" fill="none" stroke="{LN}" stroke-width=".3"/>')
    s.o.append(f'<path d="M4,{f(y0)} h36 v3.8 l-1.4,1.4 h-34.6 z" fill="{T2}" stroke="{LN}" stroke-width=".3"/>')
    s.text(5.2, y0 + 2.7, 'alt  [Share is valid]', size=2.4, bold=True, anchor='start')
    y[0] += 2
    # the patient revokes
    msg('P', 'UI', 'Revoke share')
    msg('UI', 'API', 'Revoke request')
    msg('API', 'DB', 'Set revoked_at')
    msg('API', 'UI', 'Share revoked', True)
    s.h = y[0] + 2
    body = s.o[n1:]
    del s.o[n1:]
    for k, x in X.items():
        cuts = sorted((a, b) for x0, x1, a, b in holes if x0 - 0.3 < x < x1 + 0.3)
        yy = 13.0
        for a, b in cuts + [(s.h - 2, s.h - 2)]:
            if a - 0.4 > yy:
                s.line(x, yy, x, a - 0.4, dash=True, w=0.22, color='#9aa6a3')
            yy = max(yy, b + 0.4)
    s.o.extend(body)
    add1('3-sequence-diagram', '4.3', 'Sequence diagram for approving, sharing and revoking a visit summary', s,
         'Saving the edits and approving the summary are two requests. Documents are chosen when the share is created, after the summary is approved. People use the browser pages; only the pages call the API.')


def cls(s, id, x, y, w, name, attrs, ops=(), stereo=None, kind='plain', dash=False):
    lh = 3.3
    hh = 5.8 + (2.8 if stereo else 0)
    ha = len(attrs) * lh + 1.6 if attrs else 0
    ho = len(ops) * lh + 1.6 if ops else 0
    h = hh + ha + ho
    fill, stroke = KIND[kind]
    hf = T1 if kind == 'plain' else T2
    sw = '.32'
    s.o.append(f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" rx=".8" fill="#fff" stroke="{stroke}" stroke-width="{sw}"/>')
    s.o.append(f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(hh)}" rx=".8" fill="{hf}" stroke="{stroke}" stroke-width="{sw}"/>')

    if stereo:
        s.text(x + w / 2, y + 2.4, stereo, size=2.4, italic=True)
    s.text(x + w / 2, y + hh - 2.9, name, size=2.9, bold=True)
    yy = y + hh
    for i, a in enumerate(attrs):
        s.text(x + 1.4, yy + 1.2 + lh * i + lh / 2, a, size=2.5, anchor='start')
        s._check(id, a, 2.15, False, w - 2.4)
    yy += ha
    if ops:
        s.line(x, yy, x + w, yy, w=0.25)
        for i, a in enumerate(ops):
            s.text(x + 1.4, yy + 1.2 + lh * i + lh / 2, a, size=2.5, anchor='start')
    s.n[id] = (x, y, w, h, 'rect')
    return h


def d07():
    C1, C2, C3 = 2, 58, 114
    W = 44
    spec = {
        'tok': ('AuthToken', ['- id : UUID', '- purpose : string', '- expiresAt : datetime', '- usedAt : datetime'], [], None, 'plain'),
        'usr': ('User', ['- id : UUID', '- email : string', '- passwordHash : string', '- emailVerifiedAt : datetime'], ['+ signIn()', '+ resetPassword()'], None, 'key'),
        'pro': ('PatientProfile', ['- id : UUID', '- userId : UUID', '- fullName : string', '- dateOfBirth : date', '- bloodType : string'], [], None, 'key'),
        'hea': ('HealthEntry', ['- id : UUID', '- kind : string', '- title : string', '- reviewStatus : string', '- eventDate : date'], ['+ confirm()', '+ edit()', '+ softDelete()'], None, 'plain'),
        'doc': ('Document', ['- id : UUID', '- fileName : string', '- docType : string', '- storagePath : string'], ['+ upload()', '+ restore()'], None, 'plain'),
        'vis': ('VisitPrep', ['- id : UUID', '- visitDate : date', '- status : string', '- content : json'], ['+ edit()', '+ approve()'], None, 'plain'),
        'fac': ('DocumentFact', ['- id : UUID', '- kind : string', '- value : string', '- patientDecision : string'], ['+ confirmSuggestion()', '+ rejectSuggestion()'], None, 'plain'),
        'shr': ('RecordShare', ['- id : UUID', '- tokenHash : string', '- snapshot : json', '- expiresAt : datetime', '- revokedAt : datetime'], ['+ create()', '+ revoke()', '+ isAccessible()'], None, 'key'),
        'sym': ('SymptomReport', ['- id : UUID', '- description : string', '- severity : int', '- onsetDate : datetime'], ['+ save()', '+ softDelete()'], None, 'plain'),
        'evt': ('ShareAccessEvent', ['- id : UUID', '- event : string', '- occurredAt : datetime'], [], None, 'plain'),
        'ntf': ('Notification', ['- id : UUID', '- eventType : string', '- category : string', '- readAt : datetime'], ['+ markRead()', '+ dismiss()'], None, 'plain'),
        'ecd': ('EmergencyCard', ['- id : UUID', '- tokenHash : string', '- createdAt : datetime', '- revokedAt : datetime'], ['+ issue()', '+ disable()', '+ replace()', '+ showFacts()'], None, 'plain'),
        'act': ('AssistantAction', ['- id : UUID', '- kind : string', '- status : string', '- result : json', '- consentedAt : datetime', '- decidedAt : datetime'], ['+ requestRun()', '+ recordResult()', '+ accept()', '+ decline()'], None, 'plain'),
        'ast': ('AssistantService', [], ['+ answerFromRecord()', '+ retrieveFromLibrary()', '+ generateAnswer()', '+ validateCitations()', '+ applySafetyRules()'], '<<service>>', 'tint'),
    }

    def hh(k):
        n, a, o, st, kd = spec[k]
        return 5.8 + (2.8 if st else 0) + (len(a) * 3.3 + 1.6 if a else 0) + (len(o) * 3.3 + 1.6 if o else 0)

    rows = [(['ntf', 'usr', 'tok'], 13), (['ast', 'pro', 'sym'], 24), (['hea', 'doc', 'vis'], 14), (['fac', None, 'shr'], 18), (['ecd', 'act', 'evt'], 0)]
    cols = (C1, C2, C3)
    s = Svg(240, w=164)
    s.minfont = 2.3
    y = 4.0
    top, bot = {}, {}
    for ks, gap in rows:
        rh = max(hh(k) for k in ks if k)
        for c, k in enumerate(ks):
            if k:
                n, a, o, st, kd = spec[k]
                cls(s, k, cols[c], y, W, n, a, o, stereo=st, kind=kd, dash=k in ('ecd', 'act'))
                top[k], bot[k] = y, y + hh(k)
        y += rh + gap
    s.h = y - gap + 3
    L = lambda x, yy, t, a='middle': s.label(x, yy, t, size=2.4, anchor=a)
    R1, R2, R3 = C1 + W, C2 + W, C3 + W            # right edges
    mx = C2 + W / 2                                 # centre of column 2
    # row 1: User -- Notification, User -- AuthToken (horizontal)
    y1 = top['usr'] + 12
    s.edge([(R1, y1), (C2, y1)], arrow='none'); L((R1 + C2) / 2, y1 - 1.8, 'receives'); L(C2 - 0.8, y1 + 2.4, '1', 'end'); L(R1 + 0.8, y1 + 2.4, '0..*', 'start')
    s.edge([(R2, y1), (C3, y1)], arrow='none'); L((R2 + C3) / 2, y1 - 1.8, 'issues'); L(R2 + 0.8, y1 + 2.4, '1', 'start'); L(C3 - 0.8, y1 + 2.4, '0..*', 'end')
    # User -- PatientProfile (vertical)
    s.edge([(mx, bot['usr']), (mx, top['pro'])], arrow='none'); L(mx + 1.4, (bot['usr'] + top['pro']) / 2, 'has', 'start'); L(mx + 1.2, bot['usr'] + 2.4, '1', 'start'); L(mx + 1.2, top['pro'] - 2.2, '0..1', 'start')
    # row 2: Assistant ..> Profile, Profile -- SymptomReport
    y2 = top['pro'] + 9
    s.edge([(R1, y2), (C2, y2)], dash=True, head='ao')
    L((R1 + C2) / 2, y2 - 4.4, 'reads' + chr(10) + 'context')
    s.edge([(R2, y2), (C3, y2)], arrow='none'); L((R2 + C3) / 2, y2 - 1.8, 'records'); L(R2 + 0.8, y2 + 2.4, '1', 'start'); L(C3 - 0.8, y2 + 2.4, '0..*', 'end')
    # bus under PatientProfile: owns / stores / prepares / creates
    pb = bot['pro']
    ybus = max(bot['ast'], bot['pro'], bot['sym']) + 8
    s.line(mx, pb, mx, ybus); L(mx + 1.4, pb + 2.4, '1', 'start')
    hx, vx = C1 + W / 2, C3 + W / 2
    s.line(hx, ybus, vx, ybus)
    s.line(0.8, ybus, hx, ybus)
    yb2 = max(bot['fac'], bot['shr']) + 10
    s.line(0.8, ybus, 0.8, yb2); s.line(0.8, yb2, mx, yb2)
    for x, k, t in ((hx, 'ecd', 'issues'), (mx, 'act', 'requests')):
        s.edge([(x, yb2), (x, top[k])], arrow='none'); L(x + 1.4, top[k] - 2.2, '0..*', 'start'); L(x + 1.4, yb2 - 1.9, t, 'start')
    for x, k, t in ((hx, 'hea', 'owns'), (mx, 'doc', 'stores'), (vx, 'vis', 'prepares')):
        s.edge([(x, ybus), (x, top[k])], arrow='none'); L(x + 1.4, top[k] - 2.2, '0..*', 'start'); L(x + 1.4, ybus + 2.0, t, 'start')
    ysh = top['shr'] + 10
    gx = R3 + 1.9
    s.edge([(vx, ybus), (gx, ybus), (gx, ysh), (R3, ysh)], arrow='none'); L(gx - 1.4, ybus - 1.9, 'creates', 'end'); L(R3 - 0.8, ysh - 2.2, '0..*', 'end')
    # HealthEntry -- DocumentFact
    s.edge([(hx, bot['hea']), (hx, top['fac'])], arrow='none'); L(hx + 1.4, (bot['hea'] + top['fac']) / 2, 'confirmed into', 'start'); L(hx + 1.2, bot['hea'] + 2.4, '0..*', 'start'); L(hx + 1.2, top['fac'] - 2.2, '0..1', 'start')
    # Document -- DocumentFact (yields) and Document -- RecordShare (grants access)
    yf = top['fac'] + 10
    dx1, dx2 = mx - 10, mx + 10
    s.edge([(dx1, bot['doc']), (dx1, yf), (C1 + W, yf)], arrow='none'); L(dx1 + 1.2, bot['doc'] + 2.4, '1', 'start'); L(C1 + W + 0.8, yf + 2.4, '0..*', 'start'); L((C1 + W + dx1) / 2, yf - 1.8, 'yields suggestions')
    s.edge([(dx2, bot['doc']), (dx2, ysh), (C3, ysh)], arrow='none'); L(dx2 + 1.2, bot['doc'] + 2.4, '0..*', 'start'); L(C3 - 0.8, ysh + 2.4, '0..*', 'end'); L((dx2 + C3) / 2, ysh - 1.8, 'grants access to')
    # VisitPrep -- RecordShare, RecordShare -- ShareAccessEvent
    s.edge([(vx - 6, bot['vis']), (vx - 6, top['shr'])], arrow='none'); L(vx - 4.6, (bot['vis'] + top['shr']) / 2, 'shared as', 'start'); L(vx - 7.2, bot['vis'] + 2.4, '0..1', 'end'); L(vx - 7.2, top['shr'] - 2.2, '0..*', 'end')
    s.edge([(vx, bot['shr']), (vx, top['evt'])], arrow='none'); L(vx + 1.4, (bot['shr'] + top['evt']) / 2, 'logs', 'start'); L(vx - 1.2, bot['shr'] + 2.4, '1', 'end'); L(vx - 1.2, top['evt'] - 2.2, '0..*', 'end')
    add1('4-class-diagram', '4.4', 'Class diagram of the system', s,
         'Operations are analysis-level names for behaviour the API and services provide; attributes follow the database columns. AssistantAction.status moves from requested to proposed; a proposed result is applied only after the patient accepts it (accepted, then applied), and never by the consent to run the task. retrieveFromLibrary returns cited passages; generateAnswer writes an answer from them.', key=True)


# ====================================================================== 12 ERD and 13b schema (same table grid)
TABLES = {
    'USERS': [('id', 'PK'), ('auth_provider_id', 'UK'), ('email', 'UK'), ('password_hash', ''), ('email_verified_at', ''), ('password_changed_at', ''), ('name_changed_at', '')],
    'AUTH_TOKENS': [('id', 'PK'), ('user_id', 'FK'), ('purpose', ''), ('token_hash', 'UK'), ('expires_at', ''), ('used_at', '')],
    'NOTIFICATIONS': [('id', 'PK'), ('recipient_user_id', 'FK'), ('event_type', ''), ('category', ''), ('params', ''), ('related_id', ''), ('dedupe_key', ''), ('read_at', ''), ('dismissed_at', '')],
    'PATIENT_PROFILES': [('id', 'PK'), ('user_id', 'FK, UK'), ('address', '')],
    'AI_INTERACTIONS': [('id', 'PK'), ('patient_id', 'FK'), ('kind', ''), ('outcome', '')],
    'CONTENT_TRANSLATIONS': [('patient_id', 'PK, FK'), ('source_hash', 'PK'), ('target_lang', 'PK'), ('translated_text', '')],
    'HEALTH_ENTRIES': [('id', 'PK'), ('patient_id', 'FK'), ('kind', ''), ('title', ''), ('source', ''), ('review_status', ''), ('event_date', ''), ('refill_date', ''), ('source_document_id', 'FK'), ('source_fact_id', 'FK'), ('deleted_at', '')],
    'SYMPTOM_REPORTS': [('id', 'PK'), ('patient_id', 'FK'), ('symptom_description', ''), ('severity', ''), ('onset_date', ''), ('captured_via', ''), ('deleted_at', '')],
    'DOCUMENTS': [('id', 'PK'), ('patient_id', 'FK'), ('file_name', ''), ('storage_path', ''), ('doc_type', ''), ('content_hash', ''), ('admission_status', ''), ('deleted_at', '')],
    'DOCUMENT_FACTS': [('id', 'PK'), ('document_id', 'FK'), ('patient_decision', ''), ('value', '')],
    'DOCUMENT_LINKS': [('document_id', 'PK, FK'), ('link_type', 'PK'), ('target_id', 'PK'), ('created_at', '')],
    'VISIT_PREPS': [('id', 'PK'), ('patient_id', 'FK'), ('visit_date', ''), ('status', ''), ('content', '')],
    'RECORD_SHARES': [('id', 'PK'), ('patient_id', 'FK'), ('prep_id', 'FK'), ('token_hash', 'UK'), ('snapshot', ''), ('expires_at', ''), ('revoked_at', '')],
    'SHARE_DOCUMENTS': [('share_id', 'PK, FK'), ('document_id', 'PK, FK')],
    'SHARE_ACCESS_EVENTS': [('id', 'PK'), ('share_id', 'FK'), ('event', ''), ('occurred_at', '')],
    'PATIENT_ALLERGIES': [('id', 'PK'), ('patient_id', 'FK'), ('allergen_ar', ''), ('allergen_en', ''), ('reaction_ar', ''), ('reaction_en', ''), ('severity', ''), ('diagnosed_at', '')],
    'EMERGENCY_CARDS': [('id', 'PK'), ('patient_id', 'FK'), ('token_hash', 'UK'), ('created_at', ''), ('revoked_at', '')],
    'EMERGENCY_CARD_SCANS': [('id', 'PK'), ('card_id', 'FK'), ('scanned_at', '')],
    'KNOWLEDGE_SOURCES': [('id', 'PK'), ('audience', ''), ('title', ''), ('publisher', ''), ('language', ''), ('reviewed_at', '')],
    'KNOWLEDGE_CHUNKS': [('id', 'PK'), ('source_id', 'FK'), ('chunk_index', ''), ('content', ''), ('embedding', '')],
}
PLANNED = ('EMERGENCY_CARDS', 'EMERGENCY_CARD_SCANS')
GRID = [['AUTH_TOKENS', 'USERS', 'PATIENT_PROFILES'], ['HEALTH_ENTRIES', 'DOCUMENTS', 'VISIT_PREPS'],
        ['DOCUMENT_FACTS', 'DOCUMENT_LINKS', 'RECORD_SHARES'], ['SYMPTOM_REPORTS', 'SHARE_DOCUMENTS', 'SHARE_ACCESS_EVENTS'],
        ['NOTIFICATIONS', 'AI_INTERACTIONS', 'CONTENT_TRANSLATIONS'], ['PATIENT_ALLERGIES', 'EMERGENCY_CARDS', 'KNOWLEDGE_SOURCES'],
        [None, 'EMERGENCY_CARD_SCANS', 'KNOWLEDGE_CHUNKS']]
CX = (10, 59, 110)
TW = 35
HDR, RH = 5.4, 3.15


def theight(name):
    return HDR + len(TABLES[name]) * RH + 0.8


def layout(gap=13.0, cx=None):
    pos, y = {}, 4.0
    for i, row in enumerate(GRID):
        g = gap[i] if isinstance(gap, (list, tuple)) else gap
        for c, name in enumerate(row):
            if name:
                pos[name] = ((cx or CX)[c], y)
        y += max(theight(n) for n in row if n) + g
    return pos, y - g + 3


def draw_tbl(s, name, x, y, underline_pk=False, kind='plain', TW=TW):
    h = theight(name)
    tgt = False
    stk = TSTK if tgt else (TEAL if kind == 'key' else LN)
    sw = '.55' if tgt else '.32'
    s.o.append(f'<rect x="{f(x)}" y="{f(y)}" width="{TW}" height="{f(h)}" rx=".8" fill="#fff" stroke="{stk}" stroke-width="{sw}"/>')
    s.o.append(f'<rect x="{f(x)}" y="{f(y)}" width="{TW}" height="{HDR}" rx=".8" fill="{TFILL if tgt else (T2 if kind == "key" else T1)}" stroke="{stk}" stroke-width="{sw}"/>')

    s.text(x + TW / 2, y + HDR / 2 + 0.1, name, size=2.2, bold=True)
    s._check(name, name, 2.2, True, TW - 2)
    for i, (c, fl) in enumerate(TABLES[name]):
        ry = y + HDR + 0.4 + RH * i + RH / 2
        pk = 'PK' in fl
        if underline_pk and pk:
            s.o.append(f'<text x="{f(x + 1.4)}" y="{f(ry + 0.75)}" fill="{INK}" style="font-size:2.05px;text-decoration:underline">{esc(c)}</text>')
        else:
            s.text(x + 1.4, ry, c, size=2.05, anchor='start')
        s._check(name + '.' + c, c, 2.05, False, TW - 3 - (7 if fl else 0))
        if fl and not underline_pk:
            s.text(x + TW - 1.2, ry, fl, size=1.8, anchor='end', bold=True, fill=TEAL)
    s.n[name] = (x, y, TW, h, 'rect')


def row_y(s, name, col):
    x, y, w, h, _ = s.n[name]
    i = [c for c, _ in TABLES[name]].index(col)
    return y + HDR + 0.4 + RH * i + RH / 2


def rel(s, pts, e1, e2):
    s.edge(pts, arrow='none')
    s.crow(pts[0], pts[1], e1)
    s.crow(pts[-1], pts[-2], e2)


def d12():
    global TABLES
    full, TABLES = TABLES, {n: [r for r in rows if r[1]] + ([('... ' + str(sum(1 for r in rows if not r[1])) + ' more columns', '')] if any(not r[1] for r in rows) else []) for n, rows in TABLES.items()}
    try:
        _d12()
    finally:
        TABLES = full


def _d12():
    pos, H = layout(gap=[17, 12, 12, 12, 12, 12, 12])
    RX, LX, RT = 152.0, 1.2, 3.2          # right trunk, left trunk for "receives", left trunk for "records"
    s = Svg(H + 5, w=157)
    for name, (x, y) in pos.items():
        draw_tbl(s, name, x, y, kind='key' if name in ('PATIENT_PROFILES', 'USERS') else 'plain')
    N = lambda n: s.n[n]
    top = lambda n: N(n)[1]
    bot = lambda n: N(n)[1] + N(n)[3]
    c0, c1, c2 = (x + TW / 2 for x in CX)
    L1, R1, L2 = CX[1], CX[1] + TW, CX[2]            # col1 left/right, col2 left
    R0 = CX[0] + TW                                   # col0 right
    R2 = CX[2] + TW
    T = lambda n: top(n) - 7.5                        # bus level above a child row
    ub = max(bot('USERS'), bot('AUTH_TOKENS'), bot('PATIENT_PROFILES'))
    dot = lambda x, y: s.circle(x, y, .6, fill=LN, stroke=LN, w=.2)
    lab = lambda x, y, t, a='start': s.label(x, y, t, size=1.9, anchor=a)

    # row 1: USERS with AUTH_TOKENS and PATIENT_PROFILES
    yA = top('USERS') + 9
    rel(s, [(L1, yA), (R0, yA)], 'one', 'zmany')
    rel(s, [(R1, yA), (L2, yA)], 'one', 'zone')

    # USERS -> NOTIFICATIONS: its own lane under row 1 and the left trunk
    lane = ub + 4.5
    yn = top('NOTIFICATIONS') + 8
    s.edge([(64, bot('USERS')), (64, lane), (LX, lane), (LX, yn), (CX[0], yn)], arrow='none')
    s.crow((64, bot('USERS')), (64, lane), 'one')
    s.crow((CX[0], yn), (LX, yn), 'zmany')
    lab(LX + 2, lane - 1.9, 'receives')

    # PATIENT_PROFILES owns the record: one bus above row 2, right trunk down the side
    y1b = T('HEALTH_ENTRIES')
    pb = bot('PATIENT_PROFILES')
    s.line(c2, pb, c2, y1b)
    s.crow((c2, pb), (c2, y1b), 'one')
    s.line(c0, y1b, RX, y1b)
    for x, t, n in ((c0, 'owns', 'HEALTH_ENTRIES'), (c1, 'uploads', 'DOCUMENTS'), (c2, 'prepares', 'VISIT_PREPS')):
        s.line(x, y1b, x, top(n)); s.crow((x, top(n)), (x, y1b), 'zmany')
        lab(x + 1.4, y1b - 1.9, t)
    lab(RX - 1.4, y1b - 1.9, 'creates', 'end')
    yb2 = T('NOTIFICATIONS')
    yb3 = T('PATIENT_ALLERGIES')
    s.line(RX, y1b, RX, yb3)
    ysh = top('RECORD_SHARES') + 8
    s.line(R2, ysh, RX, ysh); s.crow((R2, ysh), (RX, ysh), 'zmany'); dot(RX, ysh)

    # bus above row 5: SYMPTOM_REPORTS on the left trunk, AI_INTERACTIONS, CONTENT_TRANSLATIONS
    ysy = top('SYMPTOM_REPORTS') + 8
    s.line(RX, yb2, RT, yb2); dot(RX, yb2)
    s.line(RT, yb2, RT, ysy)
    s.line(RT, ysy, CX[0], ysy); s.crow((CX[0], ysy), (RT, ysy), 'zmany')
    lab(RT + 1.4, yb2 - 1.9, 'records')
    for x, t, n in ((c1, 'logs', 'AI_INTERACTIONS'), (c2, 'caches', 'CONTENT_TRANSLATIONS')):
        s.line(x, yb2, x, top(n)); s.crow((x, top(n)), (x, yb2), 'zmany')
        lab(x + 1.4, yb2 - 1.9, t)

    # record tables
    y1 = top('DOCUMENTS') + 8
    rel(s, [(L1, y1), (R0, y1)], 'zone', 'zmany')
    eb, fy = bot('HEALTH_ENTRIES'), top('DOCUMENT_FACTS')
    rel(s, [(c0, eb), (c0, fy)], 'zmany', 'zone')
    lab(c0 + 2.8, (eb + fy) / 2, 'confirmed into')
    y2 = top('DOCUMENTS') + 15
    ymid = fy + 9
    xe = (R0 + L1) / 2
    rel(s, [(L1, y2), (xe, y2), (xe, ymid), (R0, ymid)], 'one', 'zmany')
    db = bot('DOCUMENTS')
    rel(s, [(c1, db), (c1, top('DOCUMENT_LINKS'))], 'one', 'zmany')
    lab(c1 + 2.8, (db + top('DOCUMENT_LINKS')) / 2, 'linked by')

    # sharing
    vb, sy = bot('VISIT_PREPS'), top('RECORD_SHARES')
    rel(s, [(c2, vb), (c2, sy)], 'zone', 'zmany')
    lab(c2 + 2.8, (vb + sy) / 2, 'based on')
    sb, ey = bot('RECORD_SHARES'), top('SHARE_ACCESS_EVENTS')
    rel(s, [(c2, sb), (c2, ey)], 'one', 'zmany')
    lab(c2 + 2.8, (sb + ey) / 2, 'records')
    ysd = top('SHARE_DOCUMENTS')
    xA, xB = R1 + 6, L2 - 6
    rel(s, [(R1, y1), (xA, y1), (xA, ysd + 4.5), (R1, ysd + 4.5)], 'one', 'zmany')
    ys1 = top('RECORD_SHARES') + 17
    rel(s, [(L2, ys1), (xB, ys1), (xB, ysd + 8), (R1, ysd + 8)], 'one', 'zmany')

    # bus above row 6: allergies and the emergency card
    s.line(RX, yb3, c0, yb3); dot(RX, yb3)
    for x, t, n in ((c0, 'lists', 'PATIENT_ALLERGIES'), (c1, 'issues', 'EMERGENCY_CARDS')):
        s.line(x, yb3, x, top(n)); s.crow((x, top(n)), (x, yb3), 'zmany')
        lab(x + 1.4, yb3 - 1.9, t)
    cb = bot('EMERGENCY_CARDS')
    rel(s, [(c1, cb), (c1, top('EMERGENCY_CARD_SCANS'))], 'one', 'zmany')
    lab(c1 + 2.8, (cb + top('EMERGENCY_CARD_SCANS')) / 2, 'is scanned')
    kb = bot('KNOWLEDGE_SOURCES')
    rel(s, [(c2, kb), (c2, top('KNOWLEDGE_CHUNKS'))], 'one', 'zmany')
    lab(c2 + 2.8, (kb + top('KNOWLEDGE_CHUNKS')) / 2, 'is split into')
    lab(L2, bot('KNOWLEDGE_CHUNKS') + 3.4, 'Shared medical library, not owned by a patient')
    s.h += 5
    add1('6-erd', '4.6', 'Entity-relationship diagram of the database', s,
         'Only key columns are listed here; the selected columns of every table are in Figure 4.7. PK primary key, FK foreign key, UK unique. Line ends: two bars exactly one; circle and bar zero or one; circle and crow foot zero or many. DOCUMENT_LINKS.target_id points to a record, a symptom or an appointment, chosen by link_type. Audit-only references and the older care-centre tables are not drawn.', key=True)

SROWS = [['USERS'], ['PATIENT_PROFILES', 'AUTH_TOKENS'], ['DOCUMENTS'], ['DOCUMENT_FACTS', 'DOCUMENT_LINKS'],
         ['HEALTH_ENTRIES'], ['SYMPTOM_REPORTS'], ['VISIT_PREPS'], ['RECORD_SHARES'], ['SHARE_DOCUMENTS', 'SHARE_ACCESS_EVENTS', 'EMERGENCY_CARDS'],
         ['AI_INTERACTIONS', 'CONTENT_TRANSLATIONS', 'EMERGENCY_CARD_SCANS'], ['NOTIFICATIONS'], ['KNOWLEDGE_SOURCES', 'KNOWLEDGE_CHUNKS']]
SFK = [('AUTH_TOKENS', 'user_id', 'USERS'), ('NOTIFICATIONS', 'recipient_user_id', 'USERS'), ('PATIENT_PROFILES', 'user_id', 'USERS'),
       ('AI_INTERACTIONS', 'patient_id', 'PATIENT_PROFILES'), ('CONTENT_TRANSLATIONS', 'patient_id', 'PATIENT_PROFILES'),
       ('SYMPTOM_REPORTS', 'patient_id', 'PATIENT_PROFILES'), ('HEALTH_ENTRIES', 'patient_id', 'PATIENT_PROFILES'),
       ('DOCUMENTS', 'patient_id', 'PATIENT_PROFILES'), ('VISIT_PREPS', 'patient_id', 'PATIENT_PROFILES'),
       ('RECORD_SHARES', 'patient_id', 'PATIENT_PROFILES'), ('HEALTH_ENTRIES', 'source_document_id', 'DOCUMENTS'),
       ('HEALTH_ENTRIES', 'source_fact_id', 'DOCUMENT_FACTS'), ('DOCUMENT_FACTS', 'document_id', 'DOCUMENTS'),
       ('DOCUMENT_LINKS', 'document_id', 'DOCUMENTS'), ('SHARE_DOCUMENTS', 'document_id', 'DOCUMENTS'),
       ('SHARE_DOCUMENTS', 'share_id', 'RECORD_SHARES'), ('RECORD_SHARES', 'prep_id', 'VISIT_PREPS'),
       ('SHARE_ACCESS_EVENTS', 'share_id', 'RECORD_SHARES'), ('EMERGENCY_CARDS', 'patient_id', 'PATIENT_PROFILES'),
       ('EMERGENCY_CARD_SCANS', 'card_id', 'EMERGENCY_CARDS'), ('KNOWLEDGE_CHUNKS', 'source_id', 'KNOWLEDGE_SOURCES')]


def _schema(SROWS, SFK, FS, CWF):
    CH, PITCH, TOP = 5.0, 16.5, 9.0
    n_in = {}
    for c, col, p in SFK:
        n_in[p] = n_in.get(p, 0) + 1
    H = TOP + PITCH * (len(SROWS) - 1) + 3.6 + CH + 12
    s = Svg(H, w=164)
    s.minfont = 1.7
    geo = {}
    for r, row in enumerate(SROWS):
        x = 24.0
        y = TOP + r * PITCH
        for name in row:
            cells = {}
            cx = x
            for i, (col, fl) in enumerate(TABLES[name]):
                w = max(len(col) * CWF + 2.0 + (2.0 if 'UK' in fl else 0), 5.5)
                if i == 0:
                    w = max(w, 8.0)
                cells[col] = (cx, w, fl)
                cx += w
            geo[name] = dict(row=r, y=y, cells=cells, x0=x, x1=cx)
            x = cx + 4
    for name, g in geo.items():
        y = g['y']
        for col, (cx, w, fl) in g['cells'].items():
            fill = T2 if 'PK' in fl else ('#eceff0' if 'FK' in fl else '#fff')
            da = ' stroke-dasharray="1 .7"' if fl == '' else ''
            s.o.append(f'<rect x="{f(cx)}" y="{f(y)}" width="{f(w)}" height="{CH}" fill="{fill}" stroke="{LN}" stroke-width=".26"{da}/>')
            st = f'font-size:{FS}px;' + ('text-decoration:underline;' if 'PK' in fl else '')
            s.o.append(f'<text x="{f(cx + w / 2)}" y="{f(y + CH / 2 + FS * 0.34)}" text-anchor="middle" fill="{INK}" style="{st}">{esc(col)}</text>')
            if 'UK' in fl:
                s.o.append(f'<text x="{f(cx + w - 0.5)}" y="{f(y + 1.5)}" text-anchor="end" fill="{TEAL}" style="font-size:1.1px;font-weight:700">UQ</text>')
        s._check(name, ''.join(c for c in g['cells']), 1.75, False, 999)
    # routing: one shared arrival (and one left trunk) per parent, so links merge into a bus
    gap_slot = {}

    def slot(gap):
        k = gap_slot.get(gap, 0)
        gap_slot[gap] = k + 1
        return TOP + gap * PITCH + 3.6 + CH + 1.6 + k * 1.3

    shared, trunks = {}, {}
    order = sorted(range(len(SFK)), key=lambda i: (abs(geo[SFK[i][0]]['row'] - geo[SFK[i][2]]['row']), SFK[i][0]))
    for i in order:
        child, col, parent = SFK[i]
        gc, gp = geo[child], geo[parent]
        cx, cw, _ = gc['cells'][col]
        fx = cx + cw / 2
        px0, pw, _ = gp['cells']['id']
        up = gp['row'] < gc['row']
        ys_c = gc['y'] if up else gc['y'] + CH
        ys_p = gp['y'] + CH if up else gp['y']
        gap_c = gc['row'] - 1 if up else gc['row']
        gap_p = gp['row'] if up else gp['row'] - 1
        key = (parent, up)
        if key not in shared:
            shared[key] = (slot(gap_p), px0 + pw / 2)
        y2, tx = shared[key]
        if gap_c == gap_p:
            pts = [(fx, ys_c), (fx, y2), (tx, y2), (tx, ys_p)]
        else:
            if parent not in trunks:
                trunks[parent] = 1.0 + 1.5 * len(trunks)
            lx = trunks[parent]
            y1 = slot(gap_c)
            pts = [(fx, ys_c), (fx, y1), (lx, y1), (lx, y2), (tx, y2), (tx, ys_p)]
        long = gap_c != gap_p
        col_ = '#8a9893' if long else LN
        s.circle(fx, ys_c, 0.55, fill=col_, stroke=col_, w=.2)
        s.edge(pts, color=col_)
    for name, g in geo.items():
        t = name + ('' if name in PLANNED else '')
        wlen = len(t) * 1.9 * 0.55
        x = g['x0']
        while True:
            lab = Svg(10)
            lab.label(x, g['y'] - 2.9, t, size=1.9, bold=True, anchor='start')
            if not collisions(''.join(s.o) + ''.join(lab.o)) or x + wlen > g['x1'] + 12:
                break
            x += 1.0
        s.o.extend(lab.o)
    # legend
    ly = H - 8
    s.o.append(f'<rect x="3" y="{f(ly)}" width="9" height="4" fill="{T2}" stroke="{LN}" stroke-width=".26"/>')
    s.text(13.5, ly + 2, 'Primary key (underlined)', size=1.8, anchor='start')
    s.o.append(f'<rect x="50" y="{f(ly)}" width="9" height="4" fill="#eceff0" stroke="{LN}" stroke-width=".26"/>')
    s.text(60.5, ly + 2, 'Foreign key (dot = start of the arrow)', size=1.8, anchor='start')
    s.text(3, ly + 6.6, 'Arrows point to the primary key they reference. UQ = unique. A key cell that is both primary and foreign is tinted and underlined.', size=1.8, anchor='start', italic=True, fill=MUT)
    return s


# ---------------------------------------------------------------- 4.4.2 mapping: one row of cells per table
NULLABLE = {
    'USERS': {'email_verified_at', 'name_changed_at', 'password_changed_at', 'password_hash'},
    'PATIENT_PROFILES': {'user_id', 'blood_type', 'date_of_birth', 'gender', 'address'},
    'PATIENT_ALLERGIES': {'diagnosed_at', 'reaction_ar', 'reaction_en'},
    'SYMPTOM_REPORTS': {'deleted_at'},
    'DOCUMENTS': {'deleted_at', 'doc_type', 'content_hash'},
    'DOCUMENT_FACTS': {'value', 'patient_decision'},
    'NOTIFICATIONS': {'related_id', 'read_at', 'dismissed_at'},
    'HEALTH_ENTRIES': {'deleted_at', 'event_date', 'refill_date', 'source_document_id', 'source_fact_id'},
    'VISIT_PREPS': {'visit_date'},
    'RECORD_SHARES': {'prep_id', 'revoked_at'},
    'SHARE_ACCESS_EVENTS': set(),
    'AI_INTERACTIONS': set(),
    'EMERGENCY_CARDS': {'revoked_at'},
    'KNOWLEDGE_SOURCES': {'reviewed_at'},
    'KNOWLEDGE_CHUNKS': set(),
    'AUTH_TOKENS': {'used_at'},
}
EXTRA = {   # columns shown in the mapping that the ERD leaves out
    'USERS': [('full_name_ar', ''), ('full_name_en', '')],
    'PATIENT_PROFILES': [('full_name_ar', ''), ('full_name_en', ''), ('date_of_birth', ''), ('gender', ''), ('blood_type', '')],
}
MAP_FK = {(c, k): p_ for c, k, p_ in SFK + [('PATIENT_ALLERGIES', 'patient_id', 'PATIENT_PROFILES')]}
MAP_ROWS = [['USERS', 'PATIENT_PROFILES'], ['AUTH_TOKENS', 'DOCUMENTS'], ['NOTIFICATIONS', 'DOCUMENT_FACTS'],
            ['HEALTH_ENTRIES', 'DOCUMENT_LINKS'], ['SYMPTOM_REPORTS', 'VISIT_PREPS'], ['PATIENT_ALLERGIES', 'RECORD_SHARES'],
            ['EMERGENCY_CARDS', 'SHARE_DOCUMENTS'], ['EMERGENCY_CARD_SCANS', 'SHARE_ACCESS_EVENTS'],
            ['AI_INTERACTIONS', 'CONTENT_TRANSLATIONS'], ['KNOWLEDGE_SOURCES', 'KNOWLEDGE_CHUNKS']]
FKFILL = '#fbe9c6'
MFS, MCH, MFH, MLBL, MCHW, MPAD = 2.15, 4.4, 6.9, 3.7, 1.2, 2.8


def map_cols(name):
    cols = [(c, fl) for c, fl in TABLES[name] if fl or c in NULLABLE.get(name, ())] if False else list(TABLES[name])
    drop = {'USERS': ('password_changed_at', 'name_changed_at'), 'NOTIFICATIONS': ('params', 'dedupe_key'), 'DOCUMENTS': ('storage_path',)}.get(name, ())
    cols = [(c, fl) for c, fl in cols if c not in drop]
    full = {c for c, _ in cols}
    for c, fl in EXTRA.get(name, []):
        if c not in full:
            cols.insert(1, (c, fl))
    return cols


def map_flow(name, maxw):
    """Cells of one table: non-FK first, FK cells together on the last row. Returns cells, rows, height."""
    cells = []
    nonfk = [(c, fl) for c, fl in map_cols(name) if (name, c) not in MAP_FK and not (c == 'target_id' and name == 'DOCUMENT_LINKS')]
    fks = [(c, fl) for c, fl in map_cols(name) if (name, c) in MAP_FK or (c == 'target_id' and name == 'DOCUMENT_LINKS')]

    def mk(c, fl):
        nul = c in NULLABLE.get(name, ())
        lab = c + (' ?' if nul else '')
        uq = 'UK' in fl
        ref = None
        if (name, c) in MAP_FK:
            ref = '-> ' + MAP_FK[(name, c)] + '.id'
        elif c == 'target_id':
            ref = 'any record (by link_type)'
        w = max(len(lab) * MCHW + (len(' UQ') * MCHW if uq else 0) + MPAD, (len(ref) * 1.2 + MPAD) if ref else 0)
        return dict(c=c, fl=fl, lab=lab, uq=uq, ref=ref, w=w, pk='PK' in fl, fk=bool(ref) and c != 'target_id', nul=nul)

    row, x = 0, 0.0
    for c, fl in nonfk:
        m = mk(c, fl)
        if x + m['w'] > maxw and x > 0:
            row += 1; x = 0.0
        m['x'], m['row'] = x, row
        x += m['w']; cells.append(m)
    fm = [mk(c, fl) for c, fl in fks]
    if fm:
        need = sum(m['w'] for m in fm)
        if x + need > maxw and x > 0:
            row += 1; x = 0.0
        for m in fm:
            if x + m['w'] > maxw and x > 0:
                row += 1; x = 0.0
            m['x'], m['row'] = x, row
            x += m['w']; cells.append(m)
    nrows = row + 1
    fkrows = {m['row'] for m in cells if m['ref']}
    if len(fkrows) > 1:
        WARN.append(f'mapping: FK cells of {name} on several rows')
    heights = [MFH if r in fkrows else MCH for r in range(nrows)]
    return cells, heights, MLBL + sum(heights)


def d13b():
    ML, CWID, MCW, MR = 12.0, 86.0, 22.0, 4.0
    xcol = [ML, ML + CWID + MCW]
    flows = {n: map_flow(n, CWID) for row in MAP_ROWS for n in row}
    src = {}                                  # row index -> list of edges leaving that row
    for ri, row in enumerate(MAP_ROWS):
        for n in row:
            for m in flows[n][0]:
                if m['fk']:
                    src.setdefault(ri, []).append((n, m))
    LANE = 1.5
    pos, y = {}, 3.0
    gaps = []
    for ri, row in enumerate(MAP_ROWS):
        for ci, n in enumerate(row):
            pos[n] = (xcol[ci], y + 0)
        h = max(flows[n][2] for n in row)
        y += h
        g = 2.4 + LANE * len(src.get(ri, [])) + (MLBL + 0.8 if ri < len(MAP_ROWS) - 1 else 2.0)
        gaps.append((y, g))               # (table bottom of the row, gap height)
        y += g
    H = y + 2
    W = ML + 2 * CWID + MCW + MR
    s = Svg(H + 12, w=W)
    s.minfont = 1.9

    def tbl_top(n):          # y of the first cell row
        return pos[n][1] + MLBL

    # tables
    for n, (x, ty) in pos.items():
        cells, hs, th = flows[n]
        s.text(x, ty + MLBL / 2 + 0.2, n, size=2.55, bold=True, anchor='start')
        ys = [ty + MLBL]
        for h in hs[:-1]:
            ys.append(ys[-1] + h)
        for m in cells:
            cx, cy, ch = x + m['x'], ys[m['row']], hs[m['row']]
            if m['pk'] and m['fk']:
                s.o.append(f'<rect x="{f(cx)}" y="{f(cy)}" width="{f(m["w"])}" height="{f(ch / 2)}" fill="{T2}"/>')
                s.o.append(f'<rect x="{f(cx)}" y="{f(cy + ch / 2)}" width="{f(m["w"])}" height="{f(ch / 2)}" fill="{FKFILL}"/>')
                fill = 'none'
            else:
                fill = T2 if m['pk'] else (FKFILL if m['fk'] else '#fff')
            s.o.append(f'<rect x="{f(cx)}" y="{f(cy)}" width="{f(m["w"])}" height="{f(ch)}" fill="{fill}" stroke="{LN}" stroke-width=".25"/>')
            ty_ = cy + (ch / 2 if not m['ref'] else MCH / 2)
            ul = 'text-decoration:underline;' if m['pk'] else ''
            wt = 'font-weight:700;' if m['pk'] else ''
            s.o.append(f'<text x="{f(cx + MPAD / 2)}" y="{f(ty_ + 0.75)}" fill="{INK}" style="font-size:{MFS}px;{ul}{wt}">{esc(m["lab"])}'
                       + (f'<tspan fill="{TEAL}" font-weight="700"> UQ</tspan>' if m['uq'] else '') + '</text>')
            if m['ref']:
                col = MUT if m['c'] == 'target_id' else INK
                s.o.append(f'<text x="{f(cx + MPAD / 2)}" y="{f(cy + MCH + (ch - MCH) / 2 + 0.7)}" fill="{col}" style="font-size:2.0px;font-style:italic">{esc(m["ref"])}</text>')
        if sum(m['pk'] for m in cells) > 1:
            s.text(x + CWID, ty + MLBL / 2 + 0.2, 'composite primary key', size=1.9, anchor='end', italic=True, fill=MUT)

    # trunks: one vertical line per referenced table, in the left margin or the middle channel
    targets = {}
    for ri in range(len(MAP_ROWS)):
        for n, m in src.get(ri, []):
            targets.setdefault(MAP_FK[(n, m['c'])], []).append((ri, n, m))
    left_t = [t for t in targets if pos[t][0] == xcol[0]]
    mid_t = ['DOCUMENT_FACTS', 'PATIENT_PROFILES', 'DOCUMENTS', 'VISIT_PREPS', 'RECORD_SHARES']
    tx = {t: 3.0 + 2.6 * 0 for t in left_t}
    for t in left_t:
        tx[t] = 3.0
    x0 = xcol[0] + CWID + 3.4
    for i, t in enumerate(mid_t):
        tx[t] = x0 + i * ((MCW - 6.8) / (len(mid_t) - 1))
    # lanes per gap: order so that no source stub crosses a lane of the same gap
    lane_y = {}
    for ri, edges in src.items():
        by, gh = gaps[ri]
        items = []
        for n, m in edges:
            x, ty = pos[n]
            xf = x + m['x'] + m['w'] / 2
            xt = tx[MAP_FK[(n, m['c'])]]
            items.append(dict(n=n, c=m['c'], xf=xf, lo=min(xf, xt), hi=max(xf, xt)))
        before = {i: set() for i in range(len(items))}      # i must be above j
        for i, a in enumerate(items):
            for j, b in enumerate(items):
                if i != j and b['lo'] < a['xf'] < b['hi']:
                    before[i].add(j)
        order, left = [], set(range(len(items)))
        while left:
            free = [i for i in left if not (before[i] & left)] or [min(left, key=lambda i: len(before[i] & left))]
            i = min(free, key=lambda k: items[k]['xf'])
            order.append(i); left.discard(i)
        for k, i in enumerate(order):
            lane_y[(items[i]['n'], items[i]['c'])] = by + 2.4 + LANE * k
    # draw
    dot = lambda x, yy, c=LN: s.circle(x, yy, .55, fill=c, stroke=c, w=.2)
    trunk = {}
    for t, lst in targets.items():
        ys = [lane_y[(n, m['c'])] for _, n, m in lst]
        ypk = tbl_top(t) + MCH / 2
        trunk[t] = (tx[t], min(ys + [ypk]), max(ys + [ypk]), ys, ypk)
    R_ = 0.9

    PAL = ['#1f6f8b', '#b5532a', '#5b7f2b', '#7a4fa0', '#a8433f', '#2f7d6d', '#8a6d1a', '#44607a']
    TC = {t: PAL[i % len(PAL)] for i, t in enumerate(targets)}   # one colour per referenced table

    def hop(xf, ly, xt, owner):
        d = 1 if xt > xf else -1
        cr = sorted((v[0] for t2, v in trunk.items() if t2 != owner and min(xf, xt) < v[0] < max(xf, xt) and v[1] < ly < v[2]), reverse=(d < 0))
        d_ = f'M{f(xf)},{f(ly)}'
        for cx in cr:
            d_ += f' L{f(cx - d * R_)},{f(ly)} A{R_},{R_} 0 0 {1 if d > 0 else 0} {f(cx + d * R_)},{f(ly)}'
        d_ += f' L{f(xt)},{f(ly)}'
        s.o.append(f'<path d="{d_}" fill="none" stroke="{TC[owner]}" stroke-width=".34"/>')

    for t, lst in targets.items():
        xt, lo, hi, ys, ypk = trunk[t]
        cellx = pos[t][0]
        for ri, n, m in lst:
            x, ty = pos[n]
            xf = x + m['x'] + m['w'] / 2
            ly = lane_y[(n, m['c'])]
            s.line(xf, ty + flows[n][2], xf, ly, color=TC[t], w=.34)
            hop(xf, ly, xt, t)
        s.line(xt, lo, xt, hi, color=TC[t], w=.34)
        s.edge([(xt, ypk), (cellx, ypk)], color=TC[t], w=.34)
        for ly in ys:
            if lo < ly < hi:
                dot(xt, ly, TC[t])
        if lo < ypk < hi:
            dot(xt, ypk, TC[t])
    add1('7-erd-mapping-schema', '4.7', 'Mapping of the entity-relationship diagram', s,
         'Selected columns of each table are shown; audit-only columns, the legacy care-centre references and the remaining descriptive columns are left out. '
         'DOCUMENT_LINKS.target_id is not a foreign key: it holds the id of a record, a symptom or an appointment, and link_type says which table the id belongs to. Each referenced table has its own line colour.')


def d14():
    nl = chr(10)
    s = Svg(204, w=200)
    s.minfont = 2.6
    bands = [(4, 56, '1  Consent to run the task'), (60, 92, '2  The AI service works'), (96, 130, '3  The patient reviews the result'),
             (134, 200, '4  Optional acceptance')]
    for y0, y1, t in bands:
        s.o.append(f'<rect x="3" y="{y0}" width="194" height="{y1 - y0}" rx="1.6" fill="none" stroke="{TEAL}" stroke-width=".3" stroke-dasharray="1.6 1.1"/>')
        s.text(6, y0 + 4.5, t, size=2.9, bold=True, anchor='start', fill=TEAL)
    X = 100

    def nd(id, cy, t, w=66, h=11, kind='plain'):
        s.box(id, X - w / 2, cy - h / 2, w, h, t, size=2.7, kind=kind)

    s.circle(X, 10, 2.1)
    nd('b1', 24, 'Patient asks for an AI task' + nl + '(for example, read a document)')
    s.box('d1', X - 36, 33, 72, 18, 'Patient consents to' + nl + 'run this task?', shape='diamond', size=2.7, kind='tint')
    s.box('n1', 146, 36, 46, 12, 'Task is not run;' + nl + 'nothing is sent', size=2.7)
    s.circle(169, 53, 2.2, fill='#fff', stroke=INK, w=.5); s.circle(169, 53, 1.3)
    nd('b2', 69, 'Send only the data the task needs' + nl + 'to the AI service', kind='tint')
    nd('b3', 85, 'AI service returns a result' + nl + 'or a suggestion', kind='tint')
    nd('b4', 105, 'Result is shown as unconfirmed;' + nl + 'the record is not changed')
    nd('b5', 121, 'Patient reviews the result')
    s.box('d2', X - 36, 135, 72, 18, 'Patient accepts' + nl + 'the result?', shape='diamond', size=2.7, kind='tint')
    s.box('n2', 146, 137, 46, 14, 'Declined or left for later;' + nl + 'record unchanged', size=2.5)
    s.circle(169, 160, 2.2, fill='#fff', stroke=INK, w=.5); s.circle(169, 160, 1.3)
    nd('b6', 169, 'Patient chooses: add it to the record,' + nl + 'save it, or follow it up', w=76)
    nd('b7', 185, 'Only that choice changes the record')
    s.circle(X, 198, 2.2, fill='#fff', stroke=INK, w=.5); s.circle(X, 198, 1.3)
    s.edge([(X, 12.1), 'b1.t']); s.edge(['b1.b', 'd1.t'])
    s.edge(['d1.r', 'n1.l']); s.label(130, 38, 'No', size=2.7)
    s.edge(['n1.b', (169, 50.8)])
    s.edge(['d1.b', 'b2.t']); s.label(102, 57.5, 'Yes', size=2.7, anchor='start')
    s.edge(['b2.b', 'b3.t']); s.edge(['b3.b', 'b4.t']); s.edge(['b4.b', 'b5.t']); s.edge(['b5.b', 'd2.t'])
    s.edge(['d2.r', 'n2.l']); s.label(141, 141.2, 'No', size=2.7)
    s.edge(['n2.b', (169, 157.8)])
    s.edge(['d2.b', 'b6.t']); s.label(102, 156.5, 'Yes', size=2.7, anchor='start')
    s.edge(['b6.b', 'b7.t']); s.edge(['b7.b', (X, 195.8)])
    add1('9-ai-consent-flowchart', 'A.1', 'Flowchart: an AI task, the patient consent to run it, and the optional acceptance of its result (supplementary)', s,
         'Consent to run a task and acceptance of its result are two separate decisions. Consent lets the task start; it never adds, saves or shares anything. This applies to document reading and to assistant tasks.')



def doc(title, html_, W, H):
    css = (f"@page{{size:{W}mm {H}mm;margin:0}}*{{box-sizing:border-box}}html,body{{margin:0;padding:0;background:#fff}}"
           f"body{{width:{W}mm;height:{H - 0.6}mm;overflow:hidden;padding:{MARGIN}mm;text-align:center;font-family:Arial,Helvetica,sans-serif;color:#25312f}}"
           ".fig svg{display:block;margin:0 auto}.cap{margin-top:5mm;font:italic 12pt/1.3 'Times New Roman',Times,serif;color:#1b1b1b}"
           ".note{margin:3mm auto 0;font-size:10pt;line-height:1.35;color:#44514d;text-align:left}.key{margin-top:3mm;font-size:10pt}"
           ".tint{background:#f1f8f6;border:.3mm solid #0f6b5f;padding:0 1.5mm;border-radius:1mm}"
           "@media screen{html{background:#e7ecea}body{margin:8mm auto;box-shadow:0 1px 8px rgba(20,40,36,.18)}}")
    return f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{esc(title)}</title><style>{css}</style></head><body>{html_}</body></html>'


if __name__ == '__main__':
    mods = [d12, d13b, d07, d04, d03, d05, d06, d01, d14]   # Figures 4.1 to 4.8 in the order of the reference book, then A.1
    for m in mods:
        m()
    os.makedirs(OUT, exist_ok=True)
    for old in os.listdir(OUT):
        os.remove(os.path.join(OUT, old))
    DIAGRAMS.sort(key=lambda d: d[0])
    for file, n, title, html_, (W, H) in DIAGRAMS:
        with open(os.path.join(OUT, file + '.html'), 'w', encoding='utf8') as fh:
            fh.write(doc(f'{title} - Marjea', html_, W, H))
    rows = ''.join(f'<tr><td>{n}</td><td><a href="{file}.html">{esc(title)}</a></td><td>{PAGES[file][0]}</td><td>{PAGES[file][2]:.1f} pt</td></tr>' for file, n, title, html_, wh in DIAGRAMS)
    with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf8') as fh:
        fh.write('<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Marjea diagrams</title>'
                 '<style>body{font:11pt Arial;color:#25312f;max-width:170mm;margin:12mm auto;padding:0 6mm}h1{color:#0f6b5f;font-size:16pt}'
                 'table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #dde5e2;padding:2mm;text-align:left}a{color:#0f6b5f}</style>'
                 '<h1>Marjea diagrams</h1><p>One page per figure, A4 portrait. The PDF is vector, so every figure can be zoomed without losing quality.</p>'
                 f'<table><tr><th>Figure</th><th>Diagram</th><th>Page</th><th>Smallest text</th></tr>{rows}</table></html>')
    print(chr(10).join(WARN) or 'no text overflow warnings')
    for file, v in sorted(PAGES.items()):
        print(file, v[0], f'x{v[1]:.2f}', f'{v[2]:.1f}pt')
