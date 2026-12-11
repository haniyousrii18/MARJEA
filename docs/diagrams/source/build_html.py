"""Builds the Marjea diagrams as A4-portrait HTML pages (docs/diagrams/html/*.html).

Each page is 210 x 297 mm with the book's text block (150 mm wide, 30 mm side margins, 25 mm top and bottom), so a
diagram can be printed or exported to PDF at exactly the book size. Run: python docs/diagrams/source/build_html.py
The model follows the code as it is now (migrations 001-009, the routes under backend/src/routes, the patient app).
"""
import os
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


def table(rows, head=('No', 'From', 'To', 'Data')):
    th = ''.join(f'<th>{esc(h)}</th>' for h in head)
    tr = ''.join('<tr>' + ''.join(f'<td>{esc(c)}</td>' for c in r) + '</tr>' for r in rows)
    return f'<table class="tbl"><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>'


# ====================================================================== context
def d01():
    s = Svg(104)
    s.box('P', 3, 64, 24, 24, 'Patient', bold=True, size=2.7)
    s.box('C', 123, 64, 24, 24, 'Clinician'+chr(10)+'(no account)', bold=True, size=2.5)
    s.box('A', 55, 6, 40, 16, 'AI Services', bold=True, size=2.7, kind='tint', dash=True)
    s.box('S', 55, 56, 40, 40, 'Marjea'+chr(10)+'System', kind='key', bold=True, size=3.2, sw=0.5)
    nl = chr(10)

    def flow(pts, text, lx, ly, anchor='middle'):
        s.edge(pts)
        s.label(lx, ly, text, size=1.95, anchor=anchor)

    # patient (left)
    flow([(27, 70), (55, 70)], 'Account details, health' + nl + 'facts, documents, consent,' + nl + 'share choices, questions,' + nl + 'translation requests', 41, 62.6)
    flow([(55, 82), (27, 82)], 'Timeline, suggestions,' + nl + 'visit summary, QR code,' + nl + 'answers, translations,' + nl + 'notifications', 41, 90.5)
    # clinician (right)
    flow([(123, 70), (95, 70)], 'Share token (QR / link),' + nl + 'document and translation' + nl + 'requests', 109, 64.2)
    flow([(95, 82), (123, 82)], 'Read-only summary,' + nl + 'permitted documents,' + nl + 'translated wording,' + nl + 'access outcome', 109, 90.5)
    # AI (top)
    flow([(65, 56), (65, 22)], 'Document, or minimised' + nl + 'question and context' + nl + '(only with consent)', 63, 39, 'end')
    flow([(85, 22), (85, 56)], 'Suggestions and answers' + nl + '(only with consent)', 87, 39, 'start')
    page = fig_html(s, 150) + cap('4.1', 'Context diagram of the system')
    add('1-context-diagram', 'Figure 4.1', 'Context diagram of the system', [page], [s])


# ====================================================================== 3 activity
def d03():
    s = Svg(246)
    L = [(0, 40, 'Patient'), (40, 70, 'Marjea System'), (110, 40, 'Clinician')]
    s.o.append('<rect x="0" y="0" width="150" height="246" fill="none" stroke="%s" stroke-width=".35"/>' % LN)
    for x, w, name in L:
        s.o.append(f'<rect x="{x}" y="0" width="{w}" height="7" fill="{T1}" stroke="{LN}" stroke-width=".3"/>')
        s.text(x + w / 2, 3.5, name, size=2.6, bold=True)
        if x:
            s.line(x, 7, x, 246, w=0.3)
    P, S_, C = 20, 75, 130

    def pr(id, cx, cy, t, w=34, h=7.5, kind='plain'):
        s.box(id, cx - w / 2, cy - h / 2, w, h, t, size=2.3, kind=kind)

    def dc(id, cx, cy, t, w=36, h=12):
        s.box(id, cx - w / 2, cy - h / 2, w, h, t, shape='diamond', size=2.15, kind='tint')

    s.circle(P, 11, 1.5)
    pr('p1', P, 19, 'Open Prepare Visit\n(optionally choose events)', h=8)
    pr('s1', S_, 31, 'Load patient records and\nchosen timeline events', w=44, h=8)
    pr('s2', S_, 42.5, 'Generate draft with source\nreferences', w=44, h=8)
    pr('p2', P, 54.5, 'Select documents, edit\nand review summary', h=9)
    dc('p3', P, 68.5, 'Approve\nsummary?', w=30, h=12)
    pr('s3', S_, 82, 'Check content and sources,\nsave approved preparation', w=46, h=8.5)
    pr('p4', P, 94, 'Choose expiry and\nconfirm share', h=8)
    dc('s4', S_, 110, 'Ownership, approval\nand expiry valid?', w=40, h=16)
    pr('s5', 52, 127, 'Show validation\nerror', w=22, h=8)
    pr('s6', 98, 127, 'Store snapshot,\ntoken hash and\ndocument grants', w=24, h=11)
    pr('p5', P, 140, 'Show QR or link\nto clinician', h=8)
    pr('c1', C, 148, 'Open share link', h=7)
    dc('s7', S_, 164, 'Share valid?\n(not expired\nor revoked)', w=38, h=16)
    pr('s8', 52, 181, 'Show access\ndenied', w=22, h=8)
    pr('s9', 98, 181, 'Log access event', w=22, h=8)
    pr('c2', C, 192, 'Read approved\nsummary', h=8)
    dc('c3', C, 205, 'Open a\ndocument?', w=32, h=11)
    pr('c4', C, 219, 'Open permitted\nshared document', h=8.5)
    dc('p6', P, 215, 'Revoke share?\n(possible at\nany time)', w=38, h=14)
    pr('s10', S_, 232, 'Set revoked_at', w=30, h=7)
    s.circle(52, 193, 1.5, fill='#fff', stroke=INK, w=.45); s.circle(52, 193, .8)
    s.circle(75, 243, 1.5, fill='#fff', stroke=INK, w=.45); s.circle(75, 243, .8)

    s.edge([(P, 12.5), 'p1.t'])
    s.edge(['p1.r', (S_, 19), 's1.t'])
    s.edge(['s1.b', 's2.t'])
    s.edge(['s2.l', (P, 42.5), 'p2.t'])
    s.edge(['p2.b', 'p3.t'])
    s.edge(['p3.l', (2.2, 68.5), (2.2, 54.5), 'p2.l']); s.label(5.5, 66.5, 'No', size=2.1)
    s.edge(['p3.r', (S_, 68.5), 's3.t']); s.label(38, 66.8, 'Yes', size=2.1)
    s.edge(['s3.l', (P, 82), 'p4.t'])
    s.edge(['p4.r', (S_, 94), 's4.t'])
    s.edge(['s4.l', (52, 110), 's5.t']); s.label(47.5, 108.3, 'No', size=2.1)
    s.edge(['s4.r', (98, 110), 's6.t']); s.label(102.5, 108.3, 'Yes', size=2.1)
    s.edge(['s5.l', (P, 127), 'p4.b']); s.label(30, 125.4, 'retry', size=2.1)
    s.edge(['s6.b', (98, 140), 'p5.r'])
    s.edge(['p5.b', (P, 148), 'c1.l'])
    s.edge(['c1.b', (C, 164), 's7.r'])
    s.edge(['s7.l', (52, 164), 's8.t']); s.label(47.5, 162.3, 'No', size=2.1)
    s.edge(['s7.b', (S_, 173), (98, 173), 's9.t']); s.label(79, 171.3, 'Yes', size=2.1, anchor='start')
    s.edge(['s8.b', (52, 191.5)])
    s.edge(['s9.r', (C, 181), 'c2.t'])
    s.edge(['c2.b', 'c3.t'])
    s.edge(['c3.b', 'c4.t']); s.label(132, 211.7, 'Yes', size=2.1, anchor='start')
    s.edge(['c3.l', (P, 205), 'p6.t']); s.label(112, 203.3, 'No', size=2.1, anchor='start')
    s.edge(['c4.l', (46, 219), (46, 215), 'p6.r'])
    s.edge(['p6.b', (P, 232), 's10.l']); s.label(23, 226, 'Yes', size=2.1, anchor='start')
    s.edge(['p6.l', (2.2, 215), (2.2, 243), (73.2, 243)]); s.label(5, 241.3, 'No', size=2.1, anchor='start')
    s.edge(['s10.b', (S_, 241.5)])
    page = fig_html(s, 228) + cap('4.5', 'Activity diagram: preparing and sharing a visit summary')
    add('5-activity-diagram', 'Figure 4.5', 'Activity diagram: preparing and sharing a visit summary', [page], [s])


# ====================================================================== state
def d06():
    s = Svg(212)
    X = 62
    s.o.append(f'<rect x="14" y="19" width="104" height="82" rx="2.2" fill="none" stroke="{TEAL}" stroke-width=".3" stroke-dasharray="1.6 1.1"/>')
    s.text(18, 23.4, 'Visit Prep', size=2.8, bold=True, anchor='start', fill=TEAL)
    s.o.append(f'<rect x="3" y="122" width="144" height="62" rx="2.2" fill="none" stroke="{TEAL}" stroke-width=".3" stroke-dasharray="1.6 1.1"/>')
    s.text(7, 126.4, 'Share', size=2.8, bold=True, anchor='start', fill=TEAL)
    s.circle(X, 5, 2.1)

    def st(id, cx, cy, t, w=40, h=10, kind='plain'):
        s.box(id, cx - w / 2, cy - h / 2, w, h, t, size=2.8, kind=kind, r=3)

    st('draft', X, 34, 'Draft')
    st('edit', X, 58, 'Editing')
    st('appr', X, 86, 'Approved', kind='tint')
    st('sc', X, 112, 'ShareCreated')
    st('act', X, 142, 'Active', kind='key')
    st('rev', 36, 168, 'Revoked', w=34)
    st('exp', 90, 168, 'Expired', w=34)
    s.o.append(f'<polygon points="104,134 124,134 128,138 128,150 104,150" fill="#fff" stroke="{LN}" stroke-width=".3"/>')
    s.text(115.5, 143, 'Read-only snapshot.' + chr(10) + 'Documents only' + chr(10) + 'if granted.', size=2.2)
    s.line(82, 142, 104, 142, dash=True, w=0.25)
    s.circle(X, 196, 2.4, fill='#fff', stroke=INK, w=.5); s.circle(X, 196, 1.4)

    s.edge([(X, 7.1), 'draft.t']); s.label(X + 2, 14, 'Patient starts visit prep', anchor='start')
    s.edge(['draft.b', 'edit.t']); s.label(X + 2, 46, 'Patient edits summary', anchor='start')
    s.edge(['edit.b@0.3', 'appr.t@0.3']); s.label(X - 9, 71, 'Patient approves', anchor='end')
    s.edge(['appr.t@0.7', 'edit.b@0.7']); s.label(X + 9, 71, 'Patient reopens', anchor='start')
    s.edge(['edit.r@0.35', (X + 26, 56.5), (X + 26, 59.5), 'edit.r@0.65']); s.label(X + 28, 58.5, 'Save changes', anchor='start')
    s.edge(['appr.b', 'sc.t']); s.label(X + 2, 99, 'Patient confirms share', anchor='start')
    s.edge(['sc.b', 'act.t']); s.label(X + 2, 127, 'Token and snapshot stored', anchor='start')
    s.edge(['act.l@0.3', (X - 28, 140), (X - 28, 144), 'act.l@0.7']); s.label(X - 30, 142, 'Clinician views' + chr(10) + '(access event logged)', anchor='end')
    s.edge(['act.b@0.25', (52, 156), (36, 156), 'rev.t']); s.label(44, 159.2, 'Patient revokes')
    s.edge(['act.b@0.75', (72, 156), (90, 156), 'exp.t']); s.label(81, 159.2, 'expires_at reached')
    s.edge(['rev.b', (36, 178), (36, 188), (X, 188), (X, 193.6)])
    s.edge(['exp.b', (90, 178), (90, 188), (X, 188), (X, 193.6)], arrow='end')
    page = fig_html(s, 226) + cap('4.6', 'State diagram of the visit summary and its share')
    add('6-state-diagram', 'Figure 4.6', 'State diagram of the visit summary and its share', [page], [s])


# ====================================================================== 4 use case
def stick(s, x, y, name, tint=False):
    s.o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="2.2" fill="#fff" stroke="{LN}" stroke-width=".35"/>')
    s.line(x, y + 2.2, x, y + 8.5, w=0.35)
    s.line(x - 4, y + 5, x + 4, y + 5, w=0.35)
    s.line(x, y + 8.5, x - 3.4, y + 14, w=0.35)
    s.line(x, y + 8.5, x + 3.4, y + 14, w=0.35)
    s.text(x, y + 17.5, name, size=2.4, bold=True)


def d04():
    P = 11.4
    items = [
        ('u0', 'Create account and verify email', 'p'), ('u1', 'Sign in (email or Google)', 'p'), ('u2', 'Manage account and health profile', 'p'),
        ('u3', 'Record and review symptoms', 'p'), ('u4', 'Upload and manage documents', 'p'),
        ('u5', 'Review document suggestions', 'ai'), ('u6', 'View health timeline', 'p'),
        ('u7', 'View visit calendar and details', 'p'), ('u8', 'Search the record', 'p'),
        ('u9', 'Translate record text\n(Arabic / English)', 'p'), ('u10', 'Prepare and approve visit summary', 'p'),
        ('u11', 'Create temporary QR share', 'p'), ('u12', 'Revoke share and\ninspect access history', 'p'),
        ('u13', 'Ask assistant about own record', 'ai'), ('u14', 'Receive notifications and\nvisit and refill reminders', 'p'),
        ('ct', 'Translate wording in the\nshared summary', 'c'), ('c1', 'Read approved shared summary', 'c'),
        ('c2', 'Open permitted shared document', 'c'),
    ]
    H = 18 + P * (len(items) - 1) + 4.2 + 3.5
    s = Svg(H)
    s.o.append(f'<rect x="38" y="3" width="76" height="{f(H - 6.5)}" fill="none" stroke="{LN}" stroke-width=".45"/>')
    s.text(76, 8, 'Marjea', size=3, bold=True)
    y = 18
    pos = {}
    for id, t, k in items:
        s.box(id, 44, y - 4.2, 64, 8.4, t, shape='ellipse', size=2.2, kind='tint' if k in ('ai', 'plan') else 'plain', dash=(k == 'plan'))
        pos[id] = y
        y += P
    PX = 15
    PY = (pos['u0'] + pos['u14']) / 2
    stick(s, PX, PY - 8, 'Patient')
    for id, t, k in items:
        if k != 'c':
            s.line(PX + 4, PY, 44.6, pos[id], w=0.25)
    AX = 134
    AY = (pos['u5'] + pos['u14']) / 2 + 20
    stick(s, AX, AY - 8, 'AI Services')
    for id in ('u5', 'u13'):
        x1, y1 = s.A(id + '.r')
        s.line(AX - 4, AY, x1, y1, w=0.25, dash=True)
    CX = 134
    CY = (pos['ct'] + pos['c2']) / 2 + 1
    stick(s, CX, CY - 8, 'Clinician\n(no account)')
    for id in ('ct', 'c1', 'c2'):
        x1, y1 = s.A(id + '.r')
        s.line(CX - 4, CY, x1, y1, w=0.25)
    for a, b, st in (('u4', 'u5', 'extend'), ('u10', 'u11', 'include')):
        top, bot = s.A(a + '.b'), s.A(b + '.t')
        s.edge([bot, top], dash=True, head='ao')
        s.label(top[0] + 2, (top[1] + bot[1]) / 2, '«' + st + '»', size=1.9, anchor='start')
    top, bot = s.A('c1.t'), s.A('ct.b')
    s.edge([bot, top], dash=True, head='ao'); s.label(top[0] + 2, (top[1] + bot[1]) / 2, '«extend»', size=1.9, anchor='start')
    top, bot = s.A('c1.b'), s.A('c2.t')
    s.edge([bot, top], dash=True, head='ao'); s.label(top[0] + 2, (top[1] + bot[1]) / 2, '«extend»', size=1.9, anchor='start')
    s.label(121, AY - 3, 'consent required', size=1.95)
    page = fig_html(s, 226) + cap('4.2', 'Use case diagram of the system')
    add('2-use-case-diagram', 'Figure 4.2', 'Use case diagram of the system', [page], [s])


# ====================================================================== 5 sequence
def d05():
    X = {'P': 16, 'UI': 46, 'API': 76, 'DB': 106, 'CL': 136}
    names = {'P': 'Patient', 'UI': 'Marjea UI', 'API': 'Marjea API', 'DB': 'PostgreSQL', 'CL': 'Clinician'}
    H = 216
    s = Svg(H)
    for k, x in X.items():
        s.line(x, 11, x, H - 3, dash=True, w=0.22, color='#9aa6a3')
        kind = 'tint' if k in ('API',) else 'plain'
        s.box('h' + k, x - 12, 3, 24, 8, names[k], kind=kind, size=2.35, bold=True)
    y = [19.5]
    pitch = 5.5

    def msg(a, b, t, dash=False):
        yy = y[0]
        xa, xb = X[a], X[b]
        s.edge([(xa, yy), (xb, yy)], dash=dash, head='ao' if dash else 'ah')
        s.label((xa + xb) / 2, yy - 1.95, t, size=2.1)
        y[0] += pitch

    def note(x1, x2, t, rows=1):
        yy = y[0] - 1.6
        hh = rows * 3.4 + 1.4
        s.o.append(f'<rect x="{f(x1)}" y="{f(yy)}" width="{f(x2 - x1)}" height="{f(hh)}" fill="{T1}" stroke="{TEAL}" stroke-width=".25"/>')
        s.text((x1 + x2) / 2, yy + hh / 2, t, size=2.05)
        y[0] += hh + 2.2

    msg('P', 'UI', 'Choose Prepare visit (optionally pick timeline events)')
    msg('UI', 'API', 'Request draft from patient record')
    msg('API', 'DB', 'Load entries, symptoms and linked documents')
    msg('DB', 'API', 'Patient-owned records', True)
    msg('API', 'UI', 'Draft summary with source references', True)
    msg('P', 'UI', 'Edit, select documents and approve')
    msg('UI', 'API', 'Save approved preparation (confirm: true)')
    note(78, 128, 'Check content and that sources still exist')
    msg('API', 'DB', 'Store visit_prep (approved)')
    msg('DB', 'API', 'Saved', True)
    msg('API', 'UI', 'Approval confirmation', True)
    msg('P', 'UI', 'Choose expiry, documents and confirm share')
    msg('UI', 'API', 'Create share request')
    note(78, 124, 'Verify ownership, approval, expiry')
    msg('API', 'DB', 'Store snapshot, token hash and document grants')
    msg('DB', 'API', 'Share created', True)
    note(64, 122, 'Raw token is never stored')
    msg('API', 'UI', 'One-time share URL for QR', True)
    note(8, 144, 'Patient shows the QR or link')
    msg('CL', 'API', 'Open share token')
    msg('API', 'DB', 'Find share, check expiry and revocation')
    msg('DB', 'API', 'Share status', True)
    # alt frame
    y0 = y[0] - 1.8
    y[0] += 3.2
    msg('API', 'DB', 'Record access event')
    msg('API', 'CL', 'Read-only snapshot', True)
    yo = y[0] - 1.6
    y[0] += 6.4   # room for the fragment tab above its first message
    msg('CL', 'API', 'Request document')
    msg('API', 'DB', 'Verify grant and validity, record event')
    msg('API', 'CL', 'Document bytes', True)
    yo2 = y[0] - 3.2
    s.o.append(f'<rect x="60" y="{f(yo)}" width="86" height="{f(yo2 - yo)}" fill="none" stroke="{LN}" stroke-width=".3"/>')
    s.o.append(f'<path d="M60,{f(yo)} h19 v3.4 l-1.4,1.4 h-17.6 z" fill="{T2}" stroke="{LN}" stroke-width=".3"/>')
    s.text(61.2, yo + 2.5, 'opt  Document', size=2, bold=True, anchor='start')
    yelse = y[0] - 1.9
    s.line(4, yelse, 148, yelse, dash=True, w=0.3)
    s.text(6, yelse + 2.6, '[Expired or revoked]', size=2.05, anchor='start')
    y[0] += 3.4
    msg('API', 'CL', 'Access denied', True)
    yend = y[0] - 3.4
    s.o.append(f'<rect x="4" y="{f(y0)}" width="144" height="{f(yend - y0)}" fill="none" stroke="{LN}" stroke-width=".3"/>')
    s.o.append(f'<path d="M4,{f(y0)} h30 v3.4 l-1.4,1.4 h-28.6 z" fill="{T2}" stroke="{LN}" stroke-width=".3"/>')
    s.text(5.2, y0 + 2.5, 'alt  [Share is valid]', size=2, bold=True, anchor='start')
    # keep 'alt' title readable: widen tab
    y[0] += 1.2
    msg('P', 'UI', 'Revoke share')
    msg('UI', 'API', 'Revoke request')
    msg('API', 'DB', 'Set revoked_at')
    msg('DB', 'API', 'Updated share', True)
    s.h = y[0] + 3
    page = fig_html(s, 228) + cap('4.3', 'Sequence diagram for approving, sharing and revoking a visit summary')
    add('3-sequence-diagram', 'Figure 4.3', 'Sequence diagram for approving, sharing and revoking a visit summary', [page], [s])


# ====================================================================== 7 class
def cls(s, id, x, y, w, name, attrs, ops=(), stereo=None, kind='plain'):
    lh = 3.0
    hh = 5.2 + (2.6 if stereo else 0)
    ha = len(attrs) * lh + 1.6 if attrs else 0
    ho = len(ops) * lh + 1.6 if ops else 0
    h = hh + ha + ho
    fill, stroke = KIND[kind]
    s.o.append(f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" rx=".8" fill="#fff" stroke="{stroke}" stroke-width=".32"/>')
    s.o.append(f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(hh)}" rx=".8" fill="{T1 if kind == "plain" else T2}" stroke="{stroke}" stroke-width=".32"/>')
    if stereo:
        s.text(x + w / 2, y + 2.4, stereo, size=2.05, italic=True)
    s.text(x + w / 2, y + hh - 2.7, name, size=2.6, bold=True)
    yy = y + hh
    for i, a in enumerate(attrs):
        s.text(x + 1.4, yy + 1.2 + lh * i + lh / 2, a, size=2.15, anchor='start')
        s._check(id, a, 2.15, False, w - 2.4)
    yy += ha
    if ops:
        s.line(x, yy, x + w, yy, w=0.25)
        for i, a in enumerate(ops):
            s.text(x + 1.4, yy + 1.2 + lh * i + lh / 2, a, size=2.15, anchor='start')
    s.n[id] = (x, y, w, h, 'rect')
    return h


def d07():
    C1, C2, C3 = 2, 55, 108
    W = 39.5
    spec = {
        'tok': ('AuthToken', ['- id : UUID', '- purpose : string', '- tokenHash : string', '- expiresAt : datetime', '- usedAt : datetime'], [], None, 'plain'),
        'usr': ('User', ['- id : UUID', '- authProviderId : string', '- email : string', '- passwordHash : string', '- emailVerifiedAt : datetime', '- passwordChangedAt : datetime', '- nameChangedAt : datetime'], ['+ signIn()', '+ resetPassword()'], None, 'key'),
        'pro': ('PatientProfile', ['- id : UUID', '- userId : UUID', '- preferredLanguage : string', '- aiAssistantConsentAt : datetime'], [], None, 'key'),
        'hea': ('HealthEntry', ['- id : UUID', '- kind : string', '- title : string', '- source : string', '- reviewStatus : string', '- eventDate : date', '- refillDate : date'], ['+ confirm()', '+ edit()', '+ softDelete()'], None, 'plain'),
        'doc': ('Document', ['- id : UUID', '- fileName : string', '- docType : string', '- providerName : string', '- storagePath : string'], ['+ upload()', '+ restore()'], None, 'plain'),
        'vis': ('VisitPrep', ['- id : UUID', '- visitDate : date', '- status : string', '- content : json'], ['+ edit()', '+ approve()'], None, 'plain'),
        'fac': ('DocumentFact', ['- id : UUID', '- kind : string', '- value : string', '- patientDecision : string'], ['+ confirmSuggestion()', '+ rejectSuggestion()'], None, 'plain'),
        'shr': ('RecordShare', ['- id : UUID', '- tokenHash : string', '- snapshot : json', '- expiresAt : datetime', '- revokedAt : datetime'], ['+ create()', '+ revoke()', '+ isAccessible()'], None, 'key'),
        'sym': ('SymptomReport', ['- id : UUID', '- description : string', '- severity : int', '- onsetDate : datetime', '- capturedVia : string'], ['+ save()', '+ softDelete()'], None, 'plain'),
        'evt': ('ShareAccessEvent', ['- id : UUID', '- event : string', '- device : string', '- occurredAt : datetime'], [], None, 'plain'),
        'ntf': ('Notification', ['- id : UUID', '- eventType : string', '- category : string', '- params : json', '- readAt : datetime', '- dismissedAt : datetime'], ['+ markRead()', '+ dismiss()'], None, 'plain'),
        'ast': ('AssistantService', [], ['+ answerFromRecord()', '+ validateCitations()', '+ applySafetyRules()'], '«service»', 'tint'),
    }

    def hh(k):
        n, a, o, st, kd = spec[k]
        return 5.2 + (2.6 if st else 0) + (len(a) * 3 + 1.6 if a else 0) + (len(o) * 3 + 1.6 if o else 0)

    rows = [(['ntf', 'usr', 'tok'], 15), (['ast', 'pro', 'sym'], 17), (['hea', 'doc', 'vis'], 15), (['fac', None, 'shr'], 14), ([None, None, 'evt'], 0)]
    cols = (C1, C2, C3)
    s = Svg(240)
    y = 4.0
    top, bot = {}, {}
    for ks, gap in rows:
        rh = max(hh(k) for k in ks if k)
        for c, k in enumerate(ks):
            if k:
                n, a, o, st, kd = spec[k]
                cls(s, k, cols[c], y, W, n, a, o, stereo=st, kind=kd)
                top[k], bot[k] = y, y + hh(k)
        y += rh + gap
    s.h = y - gap + 3
    L = lambda x, yy, t, a='middle': s.label(x, yy, t, size=1.95, anchor=a)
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
    L((R1 + C2) / 2, y2 - 4.2, 'reads context'); L((R1 + C2) / 2, y2 - 1.8, '(with consent)')
    s.edge([(R2, y2), (C3, y2)], arrow='none'); L((R2 + C3) / 2, y2 - 1.8, 'records'); L(R2 + 0.8, y2 + 2.4, '1', 'start'); L(C3 - 0.8, y2 + 2.4, '0..*', 'end')
    # bus under PatientProfile: owns / stores / prepares / creates
    pb = bot['pro']
    ybus = max(bot['ast'], bot['pro'], bot['sym']) + 8
    s.line(mx, pb, mx, ybus); L(mx + 1.4, pb + 2.4, '1', 'start')
    hx, vx = C1 + W / 2, C3 + W / 2
    s.line(hx, ybus, vx, ybus)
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
    page = fig_html(s, 220) + cap('4.4', 'Class diagram of the system') + '<div class="note">Operations are analysis-level: they name behaviour that the API and services provide (for example sign-in, approve, revoke), not function names in the code. Attributes follow the database columns.</div>'
    add('4-class-diagram', 'Figure 4.4', 'Class diagram of the system', [page], [s])


# ====================================================================== 12 ERD and 13b schema (same table grid)
TABLES = {
    'USERS': [('id', 'PK'), ('auth_provider_id', 'UK'), ('email', 'UK'), ('password_hash', ''), ('email_verified_at', ''), ('password_changed_at', ''), ('name_changed_at', '')],
    'AUTH_TOKENS': [('id', 'PK'), ('user_id', 'FK'), ('purpose', ''), ('token_hash', 'UK'), ('expires_at', ''), ('used_at', '')],
    'NOTIFICATIONS': [('id', 'PK'), ('recipient_user_id', 'FK'), ('event_type', ''), ('category', ''), ('params', ''), ('related_id', ''), ('dedupe_key', ''), ('read_at', ''), ('dismissed_at', '')],
    'PATIENT_PROFILES': [('id', 'PK'), ('user_id', 'FK'), ('ai_assistant_consent_at', '')],
    'AI_INTERACTIONS': [('id', 'PK'), ('patient_id', 'FK'), ('kind', ''), ('outcome', '')],
    'CONTENT_TRANSLATIONS': [('patient_id', 'PK, FK'), ('source_hash', 'PK'), ('target_lang', 'PK'), ('translated_text', '')],
    'HEALTH_ENTRIES': [('id', 'PK'), ('patient_id', 'FK'), ('kind', ''), ('title', ''), ('source', ''), ('review_status', ''), ('event_date', ''), ('refill_date', ''), ('source_document_id', 'FK'), ('source_fact_id', 'FK'), ('deleted_at', '')],
    'SYMPTOM_REPORTS': [('id', 'PK'), ('patient_id', 'FK'), ('symptom_description', ''), ('severity', ''), ('onset_date', ''), ('captured_via', ''), ('deleted_at', '')],
    'DOCUMENTS': [('id', 'PK'), ('patient_id', 'FK'), ('file_name', ''), ('storage_path', ''), ('doc_type', ''), ('deleted_at', '')],
    'DOCUMENT_FACTS': [('id', 'PK'), ('document_id', 'FK'), ('patient_decision', ''), ('value', '')],
    'DOCUMENT_LINKS': [('document_id', 'PK, FK'), ('link_type', 'PK'), ('target_id', 'PK'), ('created_at', '')],
    'VISIT_PREPS': [('id', 'PK'), ('patient_id', 'FK'), ('visit_date', ''), ('status', ''), ('content', '')],
    'RECORD_SHARES': [('id', 'PK'), ('patient_id', 'FK'), ('prep_id', 'FK'), ('token_hash', 'UK'), ('snapshot', ''), ('expires_at', ''), ('revoked_at', '')],
    'SHARE_DOCUMENTS': [('share_id', 'PK, FK'), ('document_id', 'PK, FK')],
    'SHARE_ACCESS_EVENTS': [('id', 'PK'), ('share_id', 'FK'), ('event', ''), ('occurred_at', '')],
}
GRID = [['AUTH_TOKENS', 'USERS', 'PATIENT_PROFILES'], ['HEALTH_ENTRIES', 'DOCUMENTS', 'VISIT_PREPS'],
        ['DOCUMENT_FACTS', 'DOCUMENT_LINKS', 'RECORD_SHARES'], ['SYMPTOM_REPORTS', 'SHARE_DOCUMENTS', 'SHARE_ACCESS_EVENTS'],
        ['NOTIFICATIONS', 'AI_INTERACTIONS', 'CONTENT_TRANSLATIONS']]
CX = (6, 55, 104)
TW = 40
HDR, RH = 5.4, 3.15


def theight(name):
    return HDR + len(TABLES[name]) * RH + 0.8


def layout(gap=13.0, cx=None):
    pos, y = {}, 4.0
    for row in GRID:
        for c, name in enumerate(row):
            pos[name] = ((cx or CX)[c], y)
        y += max(theight(n) for n in row) + gap
    return pos, y - gap + 3


def draw_tbl(s, name, x, y, underline_pk=False, kind='plain', TW=TW):
    h = theight(name)
    s.o.append(f'<rect x="{f(x)}" y="{f(y)}" width="{TW}" height="{f(h)}" rx=".8" fill="#fff" stroke="{TEAL if kind == "key" else LN}" stroke-width=".32"/>')
    s.o.append(f'<rect x="{f(x)}" y="{f(y)}" width="{TW}" height="{HDR}" rx=".8" fill="{T2 if kind == "key" else T1}" stroke="{TEAL if kind == "key" else LN}" stroke-width=".32"/>')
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
    pos, H = layout(gap=12.0)
    s = Svg(H)
    for name, (x, y) in pos.items():
        draw_tbl(s, name, x, y, kind='key' if name in ('PATIENT_PROFILES', 'USERS') else 'plain')
    N = lambda n: s.n[n]
    top = lambda n: N(n)[1]
    bot = lambda n: N(n)[1] + N(n)[3]
    ub = max(bot('USERS'), bot('AUTH_TOKENS'), bot('PATIENT_PROFILES'))
    yA = top('USERS') + 9
    rel(s, [(55, yA), (46, yA)], 'one', 'zmany')
    rel(s, [(95, yA), (104, yA)], 'one', 'zone')
    # PATIENT_PROFILES owns the record: one bus under it
    pb = bot('PATIENT_PROFILES')
    y1b = ub + 6
    s.line(124, pb, 124, y1b)
    s.crow((124, pb), (124, y1b), 'one')
    s.line(26, y1b, 124, y1b)
    for x, t, n in ((26, 'owns', 'HEALTH_ENTRIES'), (75, 'uploads', 'DOCUMENTS')):
        s.edge([(x, y1b), (x, top(n))], arrow='none'); s.crow((x, top(n)), (x, y1b), 'zmany')
        s.label(x + 1.4, y1b - 1.9, t, size=1.9, anchor='start')
    s.edge([(124, y1b), (124, top('VISIT_PREPS'))], arrow='none'); s.crow((124, top('VISIT_PREPS')), (124, y1b), 'zmany')
    s.label(125.4, y1b - 1.9, 'prepares', size=1.9, anchor='start')
    # far children: RECORD_SHARES, then the supporting tables below the record
    ysh = top('RECORD_SHARES') + 8
    s.edge([(124, y1b), (148, y1b), (148, ysh), (144, ysh)], arrow='none'); s.crow((144, ysh), (148, ysh), 'zmany')
    s.label(146.5, y1b - 1.9, 'creates', size=1.9, anchor='end')
    dbot = max(bot('SYMPTOM_REPORTS'), bot('SHARE_DOCUMENTS'), bot('SHARE_ACCESS_EVENTS'))
    yb2 = dbot + 4.5
    ysy = top('SYMPTOM_REPORTS') + 8
    s.edge([(148, ysh), (148, yb2), (2.4, yb2), (2.4, ysy), (6, ysy)], arrow='none'); s.crow((6, ysy), (2.4, ysy), 'zmany')
    for x, t, n in ((75, 'logs', 'AI_INTERACTIONS'), (124, 'caches', 'CONTENT_TRANSLATIONS')):
        s.edge([(x, yb2), (x, top(n))], arrow='none'); s.crow((x, top(n)), (x, yb2), 'zmany')
        s.label(x + 1.4, yb2 - 1.9, t, size=1.9, anchor='start')
    s.label(4, yb2 - 1.9, 'records', size=1.9, anchor='start')
    # USERS -> NOTIFICATIONS (supporting) along the left edge
    yn = dbot + 7.8
    s.edge([(58, ub - 0.0 if False else bot('USERS')), (58, bot('USERS') + 3), (0.8, bot('USERS') + 3), (0.8, yn), (26, yn), (26, top('NOTIFICATIONS'))], arrow='none')
    s.crow((58, bot('USERS')), (58, bot('USERS') + 3), 'one')
    s.crow((26, top('NOTIFICATIONS')), (26, yn), 'zmany')
    s.label(3.4, bot('USERS') + 1.6, 'receives', size=1.9, anchor='start')
    # record
    y1 = top('DOCUMENTS') + 8
    rel(s, [(55, y1), (46, y1)], 'zone', 'zmany')
    eb, fy = bot('HEALTH_ENTRIES'), top('DOCUMENT_FACTS')
    rel(s, [(26, eb), (26, fy)], 'zmany', 'zone')
    s.label(27.4, (eb + fy) / 2, 'confirmed into', size=1.9, anchor='start')
    y2 = top('DOCUMENTS') + 15
    ymid = fy + 9
    rel(s, [(55, y2), (50.5, y2), (50.5, ymid), (46, ymid)], 'one', 'zmany')
    db = bot('DOCUMENTS')
    rel(s, [(75, db), (75, top('DOCUMENT_LINKS'))], 'one', 'zmany')
    s.label(76.4, (db + top('DOCUMENT_LINKS')) / 2, 'linked by', size=1.9, anchor='start')
    # sharing
    vb, sy = bot('VISIT_PREPS'), top('RECORD_SHARES')
    rel(s, [(124, vb), (124, sy)], 'zone', 'zmany')
    s.label(125.4, (vb + sy) / 2, 'based on', size=1.9, anchor='start')
    sb, ey = bot('RECORD_SHARES'), top('SHARE_ACCESS_EVENTS')
    rel(s, [(124, sb), (124, ey)], 'one', 'zmany')
    s.label(125.4, (sb + ey) / 2, 'records', size=1.9, anchor='start')
    ysd = top('SHARE_DOCUMENTS')
    rel(s, [(95, y1), (99.5, y1), (99.5, ysd + 8), (95, ysd + 8)], 'one', 'zmany')
    ys1 = top('RECORD_SHARES') + 17
    rel(s, [(104, ys1), (101.5, ys1), (101.5, ysd + 4.5), (95, ysd + 4.5)], 'one', 'zmany')
    note = '<div class="note">PK primary key, FK foreign key, UK unique. Line ends: two bars = exactly one; circle and bar = zero or one; circle and crow\'s foot = zero or many. Data types are listed in docs/reference/database-erd.md. Scope: the patient-owned record tables. Each table lists its keys and main columns; audit-only references (documents.uploaded_by, documents.reviewed_by, document_facts.reviewed_by, document_facts.patient_id) and the older care-centre tables are not drawn.</div>'
    page = fig_html(s, 215) + cap('4.7', 'Entity-relationship diagram of the database') + note
    add('7-erd', 'Figure 4.7', 'Entity-relationship diagram of the database', [page], [s])


SROWS = [['USERS'], ['PATIENT_PROFILES', 'AUTH_TOKENS'], ['DOCUMENTS'], ['DOCUMENT_FACTS', 'DOCUMENT_LINKS'],
         ['HEALTH_ENTRIES'], ['SYMPTOM_REPORTS'], ['VISIT_PREPS'], ['RECORD_SHARES'], ['SHARE_DOCUMENTS', 'SHARE_ACCESS_EVENTS'],
         ['AI_INTERACTIONS', 'CONTENT_TRANSLATIONS'], ['NOTIFICATIONS']]
SFK = [('AUTH_TOKENS', 'user_id', 'USERS'), ('NOTIFICATIONS', 'recipient_user_id', 'USERS'), ('PATIENT_PROFILES', 'user_id', 'USERS'),
       ('AI_INTERACTIONS', 'patient_id', 'PATIENT_PROFILES'), ('CONTENT_TRANSLATIONS', 'patient_id', 'PATIENT_PROFILES'),
       ('SYMPTOM_REPORTS', 'patient_id', 'PATIENT_PROFILES'), ('HEALTH_ENTRIES', 'patient_id', 'PATIENT_PROFILES'),
       ('DOCUMENTS', 'patient_id', 'PATIENT_PROFILES'), ('VISIT_PREPS', 'patient_id', 'PATIENT_PROFILES'),
       ('RECORD_SHARES', 'patient_id', 'PATIENT_PROFILES'), ('HEALTH_ENTRIES', 'source_document_id', 'DOCUMENTS'),
       ('HEALTH_ENTRIES', 'source_fact_id', 'DOCUMENT_FACTS'), ('DOCUMENT_FACTS', 'document_id', 'DOCUMENTS'),
       ('DOCUMENT_LINKS', 'document_id', 'DOCUMENTS'), ('SHARE_DOCUMENTS', 'document_id', 'DOCUMENTS'),
       ('SHARE_DOCUMENTS', 'share_id', 'RECORD_SHARES'), ('RECORD_SHARES', 'prep_id', 'VISIT_PREPS'),
       ('SHARE_ACCESS_EVENTS', 'share_id', 'RECORD_SHARES')]


def d13b():
    FS, CH, PITCH, TOP = 1.75, 5.0, 19.0, 9.0
    n_in = {}
    for c, col, p in SFK:
        n_in[p] = n_in.get(p, 0) + 1
    H = TOP + PITCH * (len(SROWS) - 1) + 3.6 + CH + 12
    s = Svg(H)
    geo = {}
    for r, row in enumerate(SROWS):
        x = 6.0
        y = TOP + r * PITCH
        for name in row:
            cells = {}
            cx = x
            for i, (col, fl) in enumerate(TABLES[name]):
                w = max(len(col) * 0.88 + 2.0 + (2.0 if fl == 'UK' else 0), 5.5)
                if i == 0:
                    w = max(w, 8.0)
                cells[col] = (cx, w, fl)
                cx += w
            geo[name] = dict(row=r, y=y, cells=cells, x0=x, x1=cx)
            x = cx + 4
    for name, g in geo.items():
        y = g['y']
        for col, (cx, w, fl) in g['cells'].items():
            fill = T2 if 'PK' in fl else ('#eceff0' if fl == 'FK' else '#fff')
            s.o.append(f'<rect x="{f(cx)}" y="{f(y)}" width="{f(w)}" height="{CH}" fill="{fill}" stroke="{LN}" stroke-width=".26"/>')
            st = f'font-size:{FS}px;' + ('text-decoration:underline;' if 'PK' in fl else '')
            s.o.append(f'<text x="{f(cx + w / 2)}" y="{f(y + CH / 2 + FS * 0.34)}" text-anchor="middle" fill="{INK}" style="{st}">{esc(col)}</text>')
            if fl == 'UK':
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
        s.label(g['x0'], g['y'] - 2.9, name, size=1.9, bold=True, anchor='start')
    # legend
    ly = H - 8
    s.o.append(f'<rect x="3" y="{f(ly)}" width="9" height="4" fill="{T2}" stroke="{LN}" stroke-width=".26"/>')
    s.text(13.5, ly + 2, 'Primary key (underlined)', size=1.8, anchor='start')
    s.o.append(f'<rect x="50" y="{f(ly)}" width="9" height="4" fill="#eceff0" stroke="{LN}" stroke-width=".26"/>')
    s.text(60.5, ly + 2, 'Foreign key (dot = start of the arrow)', size=1.8, anchor='start')
    s.text(3, ly + 6.6, 'Arrows point to the primary key they reference. UQ = unique. A key cell that is both primary and foreign is tinted and underlined.', size=1.8, anchor='start', italic=True, fill=MUT)
    note = '<div class="note">DOCUMENT_LINKS.target_id points to a record, a symptom or an appointment, chosen by link_type. Types are listed in docs/reference/database-erd.md. Scope: the patient-owned record tables. Each table lists its keys and main columns; audit-only references (documents.uploaded_by, documents.reviewed_by, document_facts.reviewed_by, document_facts.patient_id) and the older care-centre tables are not drawn.</div>'
    page = fig_html(s, 220) + cap('4.8', 'Mapping of the entity-relationship diagram') + note
    add('8-erd-mapping-schema', 'Figure 4.8', 'Mapping of the entity-relationship diagram', [page], [s])


if __name__ == '__main__':
    import importlib
    mods = [d01, d04, d05, d07, d03, d06, d12, d13b]   # order: context, use case, sequence, class, activity, state, ERD, ERD mapping
    for m in mods:
        m()
    os.makedirs(OUT, exist_ok=True)
    for file, n, title, pages in DIAGRAMS:
        with open(os.path.join(OUT, file + '.html'), 'w', encoding='utf8') as fh:
            fh.write(page_html(f'{title} - Marjea', pages))
    rows = ''.join(f'<tr><td>{n}</td><td><a href="{file}.html">{esc(title)}</a></td><td>{len(pages)}</td></tr>' for file, n, title, pages in DIAGRAMS)
    with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf8') as fh:
        fh.write('<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Marjea diagrams</title>'
                 '<style>body{font:11pt Arial;color:#25312f;max-width:170mm;margin:12mm auto;padding:0 6mm}h1{color:#0f6b5f;font-size:16pt}'
                 'table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #dde5e2;padding:2mm;text-align:left}a{color:#0f6b5f}</style>'
                 '<h1>Marjea diagrams</h1><p>Each file is portrait A4 with a 150 mm wide text block (30 mm side margins, 25 mm top and bottom). '
                 'Open it in Chrome and print to PDF: A4, margins none, background graphics on.</p>'
                 f'<table><tr><th>Figure</th><th>Diagram</th><th>A4 pages</th></tr>{rows}</table></html>')
    print('\n'.join(WARN) or 'no text overflow warnings')
    print(len(DIAGRAMS), 'diagrams ->', os.path.abspath(OUT))
