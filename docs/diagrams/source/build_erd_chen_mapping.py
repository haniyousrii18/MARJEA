"""Marjea ERD in Chen notation, its relational mapping, and the combined diagrams PDF.
Same entities, attributes and relationships as the database (migrations 001 to 009, active patient-owned model).
Drawn in the style of the other diagrams: grey boxes, thin dark lines, Helvetica/Arial, straight right-angled connectors.

Run: python build_erd_chen_mapping.py  ->  ../exports/
  12-erd-chen.{png,pdf}            ERD, Chen notation
  13-erd-mapping-schema.{png,pdf}  tables with FK -> PK arrows
  13-erd-mapping.pdf               the ERD mapping: the two drawings above, one page each
  all-diagrams.pdf                 diagrams 1 to 12 (crow's-foot ERD) kept as they are, then the ERD mapping pages
Needs matplotlib and pymupdf.
"""
import math, os
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Ellipse, Polygon, Rectangle, FancyArrowPatch

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'exports')
plt.rcParams['font.family'] = ['Arial', 'DejaVu Sans']
INK, EDGE, FILL = '#333333', '#666666', '#F5F5F5'      # same greys as the other exported diagrams
LW = 1.6

# ---------------------------------------------------------------- model
# Entity: (attributes, key attributes). FKs are not attributes in Chen notation: the relationships carry them.
ENTITIES = {
    'USERS': (['id', 'email', 'password_hash', 'email_verified_at', 'password_changed_at', 'name_changed_at'], ['id']),
    'AUTH_TOKENS': (['id', 'purpose', 'token_hash', 'expires_at', 'used_at'], ['id']),
    'NOTIFICATIONS': (['id', 'event_type', 'category', 'params', 'related_id', 'dedupe_key', 'read_at', 'dismissed_at'], ['id']),
    'PATIENT_PROFILES': (['id', 'ai_assistant_consent_at'], ['id']),
    'AI_INTERACTIONS': (['id', 'kind', 'outcome'], ['id']),
    'CONTENT_TRANSLATIONS': (['source_hash', 'target_lang', 'translated_text'], ['source_hash', 'target_lang']),  # weak
    'HEALTH_ENTRIES': (['id', 'kind', 'title', 'source', 'review_status', 'deleted_at', 'event_date', 'refill_date'], ['id']),
    'SYMPTOM_REPORTS': (['id', 'symptom_description', 'severity', 'onset_date', 'captured_via', 'deleted_at'], ['id']),
    'DOCUMENTS': (['id', 'file_name', 'storage_path', 'doc_type', 'deleted_at'], ['id']),
    'DOCUMENT_FACTS': (['id', 'patient_decision', 'value'], ['id']),
    'DOCUMENT_LINKS': (['link_type', 'target_id', 'created_at'], ['link_type', 'target_id']),  # weak
    'VISIT_PREPS': (['id', 'visit_date', 'status', 'content'], ['id']),
    'RECORD_SHARES': (['id', 'token_hash', 'snapshot', 'expires_at', 'revoked_at'], ['id']),
    'SHARE_ACCESS_EVENTS': (['id', 'event', 'occurred_at'], ['id']),
}
WEAK = {'CONTENT_TRANSLATIONS', 'DOCUMENT_LINKS'}

# ---------------------------------------------------------------- 1. Chen ERD
EW, EH = 270, 62            # entity box
AW, AH = 190, 48            # attribute ellipse (minimum width)
DW, DH = 160, 84            # relationship diamond

# entity centre and attribute angles (degrees, 0 = right, 90 = down), radius x, radius y
POS = {
    'USERS':                ((1650, 330), ([170, 200, 230, 270, 310, 340], 310, 190)),
    'NOTIFICATIONS':        ((480, 330), ([105, 133, 160, 187, 214, 244, 281, 318], 320, 215)),
    'AUTH_TOKENS':          ((2750, 330), ([-130, -90, -50, -10, 30], 290, 185)),
    'PATIENT_PROFILES':     ((1650, 980), ([215, 325], 280, 150)),
    'AI_INTERACTIONS':      ((560, 980), ([130, 180, 230], 300, 160)),
    'CONTENT_TRANSLATIONS': ((2750, 980), ([-50, 0, 50], 310, 160)),
    'SYMPTOM_REPORTS':      ((420, 1780), ([-135, 100, 140, 180, -160, 55], 290, 190)),
    'HEALTH_ENTRIES':       ((1100, 1780), ([-150, -120, 180, 150, 120, 60, -60, 30], 300, 190)),
    'DOCUMENTS':            ((1650, 1780), ([-140, -60, -10, 20, 50], 300, 190)),
    'VISIT_PREPS':          ((2250, 1780), ([-140, -60, 130, 60], 250, 190)),
    'RECORD_SHARES':        ((2900, 1780), ([-140, -40, -10, 20, 50], 320, 190)),
    'DOCUMENT_FACTS':       ((1100, 2480), ([180, 130, 60], 300, 170)),
    'DOCUMENT_LINKS':       ((2050, 2480), ([-50, 10, 70], 300, 170)),
    'SHARE_ACCESS_EVENTS':  ((2980, 2480), ([180, 90, 0], 300, 170)),
}


def T(e, dx=0): return (POS[e][0][0] + dx, POS[e][0][1] - EH / 2)
def B(e, dx=0): return (POS[e][0][0] + dx, POS[e][0][1] + EH / 2)
def L(e): return (POS[e][0][0] - EW / 2, POS[e][0][1])
def R(e): return (POS[e][0][0] + EW / 2, POS[e][0][1])


# (name, entity A, end at A, entity B, end at B, identifying, path from A's border to B's border, diamond centre on the path)
# ends: 'one' (exactly one), 'zone' (zero or one), 'many' (zero or many)
RELS = [
    ('has profile', 'USERS', 'one', 'PATIENT_PROFILES', 'zone', False, [B('USERS'), T('PATIENT_PROFILES')], (1650, 655)),
    ('receives', 'USERS', 'one', 'NOTIFICATIONS', 'many', False, [L('USERS'), R('NOTIFICATIONS')], (1000, 330)),
    ('issues', 'USERS', 'one', 'AUTH_TOKENS', 'many', False, [R('USERS'), L('AUTH_TOKENS')], (2200, 330)),
    ('logs', 'PATIENT_PROFILES', 'one', 'AI_INTERACTIONS', 'many', False, [L('PATIENT_PROFILES'), R('AI_INTERACTIONS')], (1100, 980)),
    ('caches', 'PATIENT_PROFILES', 'one', 'CONTENT_TRANSLATIONS', 'many', True, [R('PATIENT_PROFILES'), L('CONTENT_TRANSLATIONS')], (2200, 980)),
    ('records', 'PATIENT_PROFILES', 'one', 'SYMPTOM_REPORTS', 'many', False,
     [B('PATIENT_PROFILES', -120), (1530, 1250), (420, 1250), T('SYMPTOM_REPORTS')], (420, 1530)),
    ('owns', 'PATIENT_PROFILES', 'one', 'HEALTH_ENTRIES', 'many', False,
     [B('PATIENT_PROFILES', -60), (1590, 1320), (1100, 1320), T('HEALTH_ENTRIES')], (1100, 1530)),
    ('uploads', 'PATIENT_PROFILES', 'one', 'DOCUMENTS', 'many', False, [B('PATIENT_PROFILES'), T('DOCUMENTS')], (1650, 1530)),
    ('prepares', 'PATIENT_PROFILES', 'one', 'VISIT_PREPS', 'many', False,
     [B('PATIENT_PROFILES', 60), (1710, 1320), (2250, 1320), T('VISIT_PREPS')], (2250, 1530)),
    ('creates', 'PATIENT_PROFILES', 'one', 'RECORD_SHARES', 'many', False,
     [B('PATIENT_PROFILES', 120), (1770, 1250), (2900, 1250), T('RECORD_SHARES')], (2900, 1530)),
    ('source of', 'DOCUMENTS', 'zone', 'HEALTH_ENTRIES', 'many', False, [L('DOCUMENTS'), R('HEALTH_ENTRIES')], (1375, 1780)),
    ('based on', 'VISIT_PREPS', 'zone', 'RECORD_SHARES', 'many', False, [R('VISIT_PREPS'), L('RECORD_SHARES')], (2575, 1780)),
    ('confirmed\ninto', 'DOCUMENT_FACTS', 'zone', 'HEALTH_ENTRIES', 'many', False, [T('DOCUMENT_FACTS'), B('HEALTH_ENTRIES')], (1100, 2130)),
    ('suggests', 'DOCUMENTS', 'one', 'DOCUMENT_FACTS', 'many', False,
     [B('DOCUMENTS', -70), (1580, 2480), R('DOCUMENT_FACTS')], (1400, 2480)),
    ('linked by', 'DOCUMENTS', 'one', 'DOCUMENT_LINKS', 'many', True,
     [B('DOCUMENTS'), (1650, 2480), L('DOCUMENT_LINKS')], (1790, 2480)),
    ('grants', 'RECORD_SHARES', 'many', 'DOCUMENTS', 'many', False,
     [B('RECORD_SHARES', -80), (2820, 2180), (1720, 2180), B('DOCUMENTS', 70)], (2270, 2180)),
    ('logs access', 'RECORD_SHARES', 'one', 'SHARE_ACCESS_EVENTS', 'many', False, [B('RECORD_SHARES', 80), T('SHARE_ACCESS_EVENTS')], (2980, 2130)),
]


def end_mark(ax, p, toward, kind):
    """Crow's-foot end at p (on the entity border), the line leaving towards `toward`."""
    ux, uy = toward[0] - p[0], toward[1] - p[1]
    n = math.hypot(ux, uy); ux, uy = ux / n, uy / n
    px, py = -uy, ux
    at = lambda d, o=0: (p[0] + ux * d + px * o, p[1] + uy * d + py * o)
    seg = lambda a, b: ax.plot([a[0], b[0]], [a[1], b[1]], color=INK, lw=LW, zorder=3, solid_capstyle='butt')
    if kind == 'many':
        for o in (-13, 0, 13):
            seg(at(0, o), at(20))
        circle(ax, at(30), 7)
    else:
        seg(at(12, -11), at(12, 11))
        if kind == 'one':
            seg(at(22, -11), at(22, 11))
        else:
            circle(ax, at(30), 7)


def circle(ax, c, r):
    ax.add_patch(Ellipse(c, 2 * r, 2 * r, facecolor='white', edgecolor=INK, lw=1.4, zorder=4))


def on_path(d, path):
    return any(min(a[0], b[0]) - 0.5 <= d[0] <= max(a[0], b[0]) + 0.5 and min(a[1], b[1]) - 0.5 <= d[1] <= max(a[1], b[1]) + 0.5
               and (a[0] == b[0] or a[1] == b[1]) for a, b in zip(path, path[1:]))


def chen():
    W, H = 3450, 3060
    fig = plt.figure(figsize=(W / 100, H / 100), dpi=100)
    ax = fig.add_axes([0, 0, 1, 1]); ax.set_xlim(0, W); ax.set_ylim(H, 0); ax.axis('off')
    ax.add_patch(Rectangle((0, 0), W, H, color='white', zorder=-5))

    for e, ((cx, cy), (angles, rx, ry)) in POS.items():               # attributes
        attrs, keys = ENTITIES[e]
        assert len(angles) == len(attrs), e
        for a, deg in zip(attrs, angles):
            ang = math.radians(deg)
            x, y = cx + rx * math.cos(ang), cy + ry * math.sin(ang)
            dx, dy = x - cx, y - cy
            s = min((EW / 2) / abs(dx) if dx else 1e9, (EH / 2) / abs(dy) if dy else 1e9)
            ax.plot([cx + dx * s, x], [cy + dy * s, y], color=EDGE, lw=1.2, zorder=1)
            ax.add_patch(Ellipse((x, y), max(AW, len(a) * 8.4 + 46), AH, facecolor='white', edgecolor=EDGE, lw=1.4, zorder=2))
            ax.text(x, y, a, ha='center', va='center', fontsize=13, color=INK, zorder=3)
            if a in keys:   # key: solid underline; partial key of a weak entity: dashed underline
                wpx = len(a) * 7.3
                ax.plot([x - wpx / 2, x + wpx / 2], [y + 11, y + 11], color=INK, lw=1.3, zorder=3,
                        linestyle=(0, (4, 3)) if e in WEAK else '-')

    for name, a, ea, b, eb, ident, path, d in RELS:                  # relationships: right-angled paths
        assert all(p[0] == q[0] or p[1] == q[1] for p, q in zip(path, path[1:])), f'{name}: path is not right-angled'
        assert on_path(d, path), f'{name}: diamond is not on its path'
        ax.plot([p[0] for p in path], [p[1] for p in path], color=INK, lw=LW, zorder=1, solid_joinstyle='miter')
        end_mark(ax, path[0], path[1], ea)
        end_mark(ax, path[-1], path[-2], eb)
        pts = [(d[0], d[1] - DH / 2), (d[0] + DW / 2, d[1]), (d[0], d[1] + DH / 2), (d[0] - DW / 2, d[1])]
        ax.add_patch(Polygon(pts, facecolor=FILL, edgecolor=EDGE, lw=1.6, zorder=2))
        if ident:
            k = 0.8
            ax.add_patch(Polygon([(d[0] + (x - d[0]) * k, d[1] + (y - d[1]) * k) for x, y in pts], fill=False, edgecolor=EDGE, lw=1.4, zorder=3))
        ax.text(d[0], d[1], name, ha='center', va='center', fontsize=12.5, color=INK, weight='bold', zorder=4, linespacing=1.0)

    for e, ((cx, cy), _) in POS.items():                              # entities
        ax.add_patch(Rectangle((cx - EW / 2, cy - EH / 2), EW, EH, facecolor=FILL, edgecolor=EDGE, lw=1.8, zorder=5))
        if e in WEAK:
            ax.add_patch(Rectangle((cx - EW / 2 + 6, cy - EH / 2 + 6), EW - 12, EH - 12, fill=False, edgecolor=EDGE, lw=1.4, zorder=6))
        ax.text(cx, cy, e, ha='center', va='center', fontsize=14, weight='bold', color=INK, zorder=7)

    legend(ax, 60, 2720)
    for ext in ('png', 'pdf'):
        fig.savefig(os.path.join(OUT, f'12-erd-chen.{ext}'), dpi=100 if ext == 'png' else 72)
    plt.close(fig)


def legend(ax, x, y):
    ax.add_patch(Rectangle((x, y), 980, 300, facecolor='white', edgecolor=EDGE, lw=1.2, zorder=0))
    ax.text(x + 20, y + 30, 'Legend', fontsize=15, weight='bold', color=INK, va='center')
    ax.add_patch(Rectangle((x + 20, y + 58), 120, 38, facecolor=FILL, edgecolor=EDGE, lw=1.5))
    ax.text(x + 160, y + 77, 'Entity (double border = weak entity)', fontsize=13, va='center', color=INK)
    ax.add_patch(Ellipse((x + 80, y + 130), 120, 36, facecolor='white', edgecolor=EDGE, lw=1.4))
    ax.text(x + 160, y + 130, 'Attribute (underlined = key, dashed = partial key)', fontsize=13, va='center', color=INK)
    d = (x + 80, y + 186)
    ax.add_patch(Polygon([(d[0], d[1] - 22), (d[0] + 45, d[1]), (d[0], d[1] + 22), (d[0] - 45, d[1])], facecolor=FILL, edgecolor=EDGE, lw=1.5))
    ax.text(x + 160, y + 186, 'Relationship (double border = identifying)', fontsize=13, va='center', color=INK)
    for i, (kind, label) in enumerate((('one', 'exactly one'), ('zone', 'zero or one'), ('many', 'zero or many'))):
        x0 = x + 30 + i * 320
        ax.plot([x0, x0 + 70], [y + 252, y + 252], color=INK, lw=LW)
        end_mark(ax, (x0, y + 252), (x0 + 70, y + 252), kind)
        ax.text(x0 + 85, y + 252, label, fontsize=13, va='center', color=INK)


# ---------------------------------------------------------------- 2. relational mapping (schema diagram)
TABLES = [   # '*' marks a primary-key column
    ('USERS', ['id*', 'email', 'password_hash', 'email_verified_at', 'password_changed_at', 'name_changed_at']),
    ('AUTH_TOKENS', ['id*', 'user_id', 'purpose', 'token_hash', 'expires_at', 'used_at']),
    ('NOTIFICATIONS', ['id*', 'recipient_user_id', 'event_type', 'category', 'params', 'related_id', 'dedupe_key', 'read_at', 'dismissed_at']),
    ('PATIENT_PROFILES', ['id*', 'user_id', 'ai_assistant_consent_at']),
    ('AI_INTERACTIONS', ['id*', 'patient_id', 'kind', 'outcome']),
    ('CONTENT_TRANSLATIONS', ['patient_id*', 'source_hash*', 'target_lang*', 'translated_text']),
    ('SYMPTOM_REPORTS', ['id*', 'patient_id', 'symptom_description', 'severity', 'onset_date', 'captured_via', 'deleted_at']),
    ('HEALTH_ENTRIES', ['id*', 'patient_id', 'kind', 'title', 'source', 'review_status', 'event_date', 'refill_date', 'source_document_id', 'source_fact_id', 'deleted_at']),
    ('DOCUMENTS', ['id*', 'patient_id', 'file_name', 'storage_path', 'doc_type', 'deleted_at']),
    ('DOCUMENT_FACTS', ['id*', 'document_id', 'patient_decision', 'value']),
    ('DOCUMENT_LINKS', ['document_id*', 'link_type*', 'target_id*', 'created_at']),
    ('VISIT_PREPS', ['id*', 'patient_id', 'visit_date', 'status', 'content']),
    ('RECORD_SHARES', ['id*', 'patient_id', 'prep_id', 'token_hash', 'snapshot', 'expires_at', 'revoked_at']),
    ('SHARE_DOCUMENTS', ['share_id*', 'document_id*']),
    ('SHARE_ACCESS_EVENTS', ['id*', 'share_id', 'event', 'occurred_at']),
]
FKS = [   # (table, column, referenced table): every FK references the referenced table's id
    ('AUTH_TOKENS', 'user_id', 'USERS'), ('PATIENT_PROFILES', 'user_id', 'USERS'), ('NOTIFICATIONS', 'recipient_user_id', 'USERS'),
    ('AI_INTERACTIONS', 'patient_id', 'PATIENT_PROFILES'), ('CONTENT_TRANSLATIONS', 'patient_id', 'PATIENT_PROFILES'),
    ('SYMPTOM_REPORTS', 'patient_id', 'PATIENT_PROFILES'), ('HEALTH_ENTRIES', 'patient_id', 'PATIENT_PROFILES'),
    ('HEALTH_ENTRIES', 'source_document_id', 'DOCUMENTS'), ('HEALTH_ENTRIES', 'source_fact_id', 'DOCUMENT_FACTS'),
    ('DOCUMENTS', 'patient_id', 'PATIENT_PROFILES'), ('DOCUMENT_FACTS', 'document_id', 'DOCUMENTS'),
    ('DOCUMENT_LINKS', 'document_id', 'DOCUMENTS'), ('VISIT_PREPS', 'patient_id', 'PATIENT_PROFILES'),
    ('RECORD_SHARES', 'patient_id', 'PATIENT_PROFILES'), ('RECORD_SHARES', 'prep_id', 'VISIT_PREPS'),
    ('SHARE_DOCUMENTS', 'share_id', 'RECORD_SHARES'), ('SHARE_DOCUMENTS', 'document_id', 'DOCUMENTS'),
    ('SHARE_ACCESS_EVENTS', 'share_id', 'RECORD_SHARES'),
]


def mapping():
    CH, CW_CHAR, PAD, STEP, LANE = 36, 8.8, 17, 13, 22   # cell height, px per char, cell padding, track spacing, lane spacing
    X0, TOP, LABEL = 40, 40, 30
    out_n = {t: sum(1 for f in FKS if f[0] == t) for t, _ in TABLES}
    in_n = {t: sum(1 for f in FKS if f[2] == t) for t, _ in TABLES}
    geo, y = {}, TOP
    for t, cols in TABLES:
        x, cells = X0, {}
        for c in cols:
            name = c.rstrip('*')
            w = max(len(name) * CW_CHAR + 2 * PAD, 90 if c.endswith('*') else 0)   # room for several arrowheads
            cells[name] = (x, w, c.endswith('*'))
            x += w
        geo[t] = (y + LABEL, cells, x)
        y += LABEL + CH + 16 + (out_n[t] + in_n[t]) * STEP + 24     # gap under each table holds its arrow tracks
    lane_x0 = max(g[2] for g in geo.values()) + 60
    W, H = lane_x0 + len(FKS) * LANE + 40, y + 10

    fig = plt.figure(figsize=(W / 100, H / 100), dpi=100)
    ax = fig.add_axes([0, 0, 1, 1]); ax.set_xlim(0, W); ax.set_ylim(H, 0); ax.axis('off')
    ax.add_patch(Rectangle((0, 0), W, H, color='white', zorder=-5))

    for t, cols in TABLES:
        ty, cells, _ = geo[t]
        ax.text(X0, ty - 13, t, fontsize=14, weight='bold', color=INK, va='center')
        for name, (x, w, pk) in cells.items():
            ax.add_patch(Rectangle((x, ty), w, CH, facecolor=FILL, edgecolor=EDGE, lw=1.4, zorder=2))
            ax.text(x + w / 2, ty + CH / 2, name, ha='center', va='center', fontsize=13, color=INK, zorder=3)
            if pk:
                tw = len(name) * 7.4
                ax.plot([x + w / 2 - tw / 2, x + w / 2 + tw / 2], [ty + CH / 2 + 10, ty + CH / 2 + 10], color=INK, lw=1.3, zorder=3)

    # route: FK cell bottom -> down to its track -> right to its own lane -> to the target's track -> left -> up into the PK cell
    used_out = {t: 0 for t, _ in TABLES}
    used_in = {t: 0 for t, _ in TABLES}
    order = sorted(range(len(FKS)), key=lambda i: -abs(geo[FKS[i][0]][0] - geo[FKS[i][2]][0]))   # longest spans outermost
    lane_of = {i: lane_x0 + (len(FKS) - 1 - r) * LANE for r, i in enumerate(order)}
    for i, (t, col, ref) in enumerate(FKS):
        sy, scells, _ = geo[t]
        ry, rcells, _ = geo[ref]
        sx, sw, _ = scells[col]
        px, pw, _ = rcells['id']
        used_out[t] += 1
        y1 = sy + CH + 12 + (used_out[t] - 1) * STEP
        used_in[ref] += 1
        y2 = ry + CH + 12 + (out_n[ref] + used_in[ref] - 1) * STEP
        n_in = in_n[ref]
        gap = min(12, (pw - 20) / max(n_in - 1, 1))
        tx = px + pw / 2 - (n_in - 1) * gap / 2 + (used_in[ref] - 1) * gap   # spread arrowheads along the PK cell
        fx = sx + sw / 2
        lx = lane_of[i]
        pts = [(fx, sy + CH), (fx, y1), (lx, y1), (lx, y2), (tx, y2)]
        ax.plot([p[0] for p in pts], [p[1] for p in pts], color=INK, lw=LW, zorder=1, solid_joinstyle='miter')
        ax.add_patch(Ellipse((fx, sy + CH), 7, 7, color=INK, zorder=4))          # dot marks the FK end
        ax.add_patch(FancyArrowPatch((tx, y2), (tx, ry + CH), arrowstyle='-|>', mutation_scale=18, color=INK, lw=LW, zorder=4,
                                     shrinkA=0, shrinkB=0))

    for ext in ('png', 'pdf'):
        fig.savefig(os.path.join(OUT, f'13-erd-mapping-schema.{ext}'), dpi=110 if ext == 'png' else 72)
    plt.close(fig)



# ---------------------------------------------------------------- 3. mapping PDF and combined PDF
A4_LAND, A4_PORT = (841.89, 595.28), (595.28, 841.89)


def drawing_page(doc, title, pdf, size):
    """One page in the style of all-diagrams.pdf: bold title, a rule under it, the vector drawing below."""
    import pymupdf
    W, H = size
    p = doc.new_page(width=W, height=H)
    p.insert_text((36, 49), title, fontname='hebo', fontsize=14)
    p.draw_line((36, 58), (W - 36, 58), color=(0, 0, 0), width=0.8)
    p.show_pdf_page(pymupdf.Rect(36, 70, W - 36, H - 30), pymupdf.open(pdf), 0)   # vector, sharp when zoomed


def mapping_pdf():
    """13-erd-mapping.pdf: the two mapping drawings only (no text, no tables)."""
    import pymupdf
    doc = pymupdf.open()
    drawing_page(doc, '13. ERD mapping: entity relationship diagram, Chen notation', os.path.join(OUT, '12-erd-chen.pdf'), A4_LAND)
    drawing_page(doc, '13. ERD mapping: relational database schema', os.path.join(OUT, '13-erd-mapping-schema.pdf'), A4_PORT)
    doc.set_metadata({'title': 'ERD mapping - Marjea', 'author': 'Marjea'})
    doc.save(os.path.join(OUT, '13-erd-mapping.pdf'), garbage=4, deflate=True)


def all_diagrams():
    """Diagrams 1 to 12 (the crow's-foot ERD included) stay as they are; the ERD mapping pages after them are replaced."""
    import pymupdf
    path = os.path.join(OUT, 'all-diagrams.pdf')
    old = pymupdf.open(path)
    last = next(i for i, p in enumerate(old) if p.get_text().startswith('12.'))
    new = pymupdf.open()
    new.insert_pdf(old, to_page=last)
    new.insert_pdf(pymupdf.open(os.path.join(OUT, '13-erd-mapping.pdf')))
    old.close()
    new.save(path, garbage=4, deflate=True)
    return new.page_count


if __name__ == '__main__':
    chen()
    mapping()
    mapping_pdf()
    print('all-diagrams.pdf pages:', all_diagrams())
    print('written to', os.path.normpath(OUT))
