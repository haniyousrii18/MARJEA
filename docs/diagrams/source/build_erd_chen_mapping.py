"""Marjea ERD in Chen notation and its relational mapping (schema diagram with FK -> PK arrows).
Same entities, attributes and relationships as 12-erd.png / 13-erd-mapping.pdf (migrations 001 to 008, active model).
Run: python build_erd_chen_mapping.py  ->  ../exports/12-erd-chen.{png,pdf} and ../exports/13-erd-mapping-schema.{png,pdf}
Needs matplotlib.
"""
import math, os
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Ellipse, Polygon, Rectangle, FancyArrowPatch

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'exports')
plt.rcParams['font.family'] = ['Segoe UI', 'DejaVu Sans']
INK = '#1F2A30'

# ---------------------------------------------------------------- shared model
# Entity: (attributes, key attributes). FKs are not attributes in Chen notation: the relationships carry them.
ENTITIES = {
    'USERS': (['id', 'email', 'password_hash', 'email_verified_at', 'password_changed_at', 'name_changed_at'], ['id']),
    'AUTH_TOKENS': (['id', 'purpose', 'token_hash', 'expires_at', 'used_at'], ['id']),
    'PATIENT_PROFILES': (['id', 'ai_assistant_consent_at'], ['id']),
    'AI_INTERACTIONS': (['id', 'kind', 'outcome'], ['id']),
    'CONTENT_TRANSLATIONS': (['source_hash', 'target_lang', 'translated_text'], ['source_hash', 'target_lang']),  # weak
    'HEALTH_ENTRIES': (['id', 'kind', 'title', 'source', 'review_status', 'deleted_at'], ['id']),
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
AW, AH = 196, 50            # attribute ellipse
DW, DH = 150, 84            # relationship diamond

# entity centre, attribute fan (start angle, end angle, radius x, radius y); angles in degrees, 0 = right, 90 = down
POS = {
    'USERS':                ((1650, 260), (160, 380, 300, 175)),
    'AUTH_TOKENS':          ((2750, 260), (205, 395, 290, 175)),
    'PATIENT_PROFILES':     ((1650, 900), (215, 325, 270, 140)),
    'AI_INTERACTIONS':      ((560, 900), (130, 230, 290, 165)),
    'CONTENT_TRANSLATIONS': ((2750, 900), (-55, 55, 300, 165)),
    'SYMPTOM_REPORTS':      ((420, 1660), ([60, 105, 150, 195, 235, 275], 300, 190)),
    'HEALTH_ENTRIES':       ((1110, 1660), ([110, 138, 166, 194, 222, 252], 330, 240)),
    'DOCUMENTS':            ((1760, 1660), ([-75, -50, -25, 0, 24], 330, 230)),
    'VISIT_PREPS':          ((2400, 1660), ([-80, -35, 55, 115], 250, 175)),
    'RECORD_SHARES':        ((3060, 1660), ([-120, -75, -35, 5, 45], 280, 185)),
    'DOCUMENT_FACTS':       ((1300, 2380), (40, 140, 270, 160)),
    'DOCUMENT_LINKS':       ((2050, 2380), (40, 140, 270, 160)),
    'SHARE_ACCESS_EVENTS':  ((3060, 2380), (40, 140, 270, 160)),
}
# (name, entity A, end A, entity B, end B, identifying, diamond centre or None for midpoint)
# ends: 'one' (exactly one), 'zone' (zero or one), 'many' (zero or many)
RELS = [
    ('has profile', 'USERS', 'one', 'PATIENT_PROFILES', 'zone', False, None),
    ('issues', 'USERS', 'one', 'AUTH_TOKENS', 'many', False, None),
    ('logs', 'PATIENT_PROFILES', 'one', 'AI_INTERACTIONS', 'many', False, None),
    ('caches', 'PATIENT_PROFILES', 'one', 'CONTENT_TRANSLATIONS', 'many', True, None),
    ('records', 'PATIENT_PROFILES', 'one', 'SYMPTOM_REPORTS', 'many', False, None),
    ('owns', 'PATIENT_PROFILES', 'one', 'HEALTH_ENTRIES', 'many', False, None),
    ('uploads', 'PATIENT_PROFILES', 'one', 'DOCUMENTS', 'many', False, None),
    ('prepares', 'PATIENT_PROFILES', 'one', 'VISIT_PREPS', 'many', False, None),
    ('creates', 'PATIENT_PROFILES', 'one', 'RECORD_SHARES', 'many', False, None),
    ('source of', 'DOCUMENTS', 'zone', 'HEALTH_ENTRIES', 'many', False, None),
    ('based on', 'VISIT_PREPS', 'zone', 'RECORD_SHARES', 'many', False, None),
    ('suggests', 'DOCUMENTS', 'one', 'DOCUMENT_FACTS', 'many', False, None),
    ('confirmed into', 'DOCUMENT_FACTS', 'zone', 'HEALTH_ENTRIES', 'many', False, None),
    ('linked by', 'DOCUMENTS', 'one', 'DOCUMENT_LINKS', 'many', True, None),
    ('grants', 'RECORD_SHARES', 'many', 'DOCUMENTS', 'many', False, (2450, 2250)),
    ('logs access', 'RECORD_SHARES', 'one', 'SHARE_ACCESS_EVENTS', 'many', False, None),
]
GREEN, GREEN_E, ORANGE, ORANGE_E, BLUE, BLUE_E = '#7FE3A3', '#2E8B57', '#F5876B', '#C0533A', '#5B9BE6', '#2F69B5'


def border_point(c, toward, w, h):
    """Point where the segment c -> toward leaves a w x h box centred on c."""
    dx, dy = toward[0] - c[0], toward[1] - c[1]
    s = min((w / 2) / abs(dx) if dx else 1e9, (h / 2) / abs(dy) if dy else 1e9)
    return c[0] + dx * s, c[1] + dy * s


def diamond_point(c, toward):
    dx, dy = toward[0] - c[0], toward[1] - c[1]
    s = 1 / (abs(dx) / (DW / 2) + abs(dy) / (DH / 2))
    return c[0] + dx * s, c[1] + dy * s


def end_mark(ax, p, toward, kind):
    """Crow's-foot end at p (on the entity border), the line leaving towards `toward`."""
    ux, uy = toward[0] - p[0], toward[1] - p[1]
    n = math.hypot(ux, uy); ux, uy = ux / n, uy / n
    px, py = -uy, ux
    at = lambda d, o=0: (p[0] + ux * d + px * o, p[1] + uy * d + py * o)
    kw = dict(color=INK, lw=1.6, zorder=3)
    if kind == 'many':
        for o in (-13, 0, 13):
            ax.plot([at(0, o)[0], at(20)[0]], [at(0, o)[1], at(20)[1]], **kw)
        circle(ax, at(30), 7)
    else:
        ax.plot([at(12, -11)[0], at(12, 11)[0]], [at(12, -11)[1], at(12, 11)[1]], **kw)
        if kind == 'one':
            ax.plot([at(22, -11)[0], at(22, 11)[0]], [at(22, -11)[1], at(22, 11)[1]], **kw)
        else:
            circle(ax, at(28), 7)


def circle(ax, c, r):
    ax.add_patch(Ellipse(c, 2 * r, 2 * r, facecolor='white', edgecolor=INK, lw=1.5, zorder=4))


def chen():
    W, H = 3450, 2700
    fig = plt.figure(figsize=(W / 100, H / 100), dpi=100)
    ax = fig.add_axes([0, 0, 1, 1]); ax.set_xlim(0, W); ax.set_ylim(H, 0); ax.axis('off')
    ax.add_patch(Rectangle((0, 0), W, H, color='white', zorder=-5))
    ax.text(60, 70, 'Marjea — Entity Relationship Diagram (Chen notation)', fontsize=30, weight='bold', color=INK, va='center')
    ax.text(60, 120, 'Active patient-owned model, migrations 001 to 008. Synthetic data only.', fontsize=17, color='#56666F', va='center')

    # attributes
    for e, ((cx, cy), fan) in POS.items():
        attrs, keys = ENTITIES[e]
        n = len(attrs)
        if isinstance(fan[0], list):          # explicit angles
            angles, rx, ry = fan
        else:                                 # evenly spread between two angles
            a0, a1, rx, ry = fan
            angles = [a0 + (a1 - a0) * (i / (n - 1) if n > 1 else 0.5) for i in range(n)]
        for a, deg in zip(attrs, angles):
            ang = math.radians(deg)
            x, y = cx + rx * math.cos(ang), cy + ry * math.sin(ang)
            sx, sy = border_point((cx, cy), (x, y), EW, EH)
            ax.plot([sx, x], [sy, y], color=INK, lw=1.3, zorder=1)
            ax.add_patch(Ellipse((x, y), max(AW, len(a) * 8.2 + 44), AH, facecolor=ORANGE, edgecolor=ORANGE_E, lw=1.5, zorder=2))
            t = ax.text(x, y, a, ha='center', va='center', fontsize=13.5, color=INK, zorder=3)
            if a in keys:   # key: solid underline; partial key of a weak entity: dashed underline
                wpx = len(a) * 7.4
                ax.plot([x - wpx / 2, x + wpx / 2], [y + 11, y + 11], color=INK, lw=1.4, zorder=3,
                        linestyle=(0, (4, 3)) if e in WEAK else '-')

    # relationships
    for name, a, ea, b, eb, ident, dpos in RELS:
        ca, cb = POS[a][0], POS[b][0]
        d = dpos or ((ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2)
        for c, end in ((ca, ea), (cb, eb)):
            p = border_point(c, d, EW, EH)
            q = diamond_point(d, c)
            ax.plot([p[0], q[0]], [p[1], q[1]], color=INK, lw=1.6, zorder=1)
            end_mark(ax, p, d, end)
        pts = [(d[0], d[1] - DH / 2), (d[0] + DW / 2, d[1]), (d[0], d[1] + DH / 2), (d[0] - DW / 2, d[1])]
        ax.add_patch(Polygon(pts, facecolor=BLUE, edgecolor=BLUE_E, lw=1.6, zorder=2))
        if ident:
            k = 0.78
            ax.add_patch(Polygon([(d[0] + (x - d[0]) * k, d[1] + (y - d[1]) * k) for x, y in pts], fill=False, edgecolor=BLUE_E, lw=1.4, zorder=3))
        ax.text(d[0], d[1], name, ha='center', va='center', fontsize=13, color='white', weight='bold', zorder=4)

    # entities
    for e, ((cx, cy), _) in POS.items():
        ax.add_patch(Rectangle((cx - EW / 2, cy - EH / 2), EW, EH, facecolor=GREEN, edgecolor=GREEN_E, lw=1.8, zorder=5))
        if e in WEAK:
            ax.add_patch(Rectangle((cx - EW / 2 + 6, cy - EH / 2 + 6), EW - 12, EH - 12, fill=False, edgecolor=GREEN_E, lw=1.4, zorder=6))
        ax.text(cx, cy, e, ha='center', va='center', fontsize=14, weight='bold', color=INK, zorder=7)

    legend(ax, 60, 2470)
    for ext in ('png', 'pdf'):
        fig.savefig(os.path.join(OUT, f'12-erd-chen.{ext}'), dpi=100 if ext == 'png' else 72)
    plt.close(fig)


def legend(ax, x, y):
    ax.add_patch(Rectangle((x, y), 1020, 190, facecolor='#F7F9F8', edgecolor='#C9D3D1', lw=1.2, zorder=0))
    ax.text(x + 20, y + 28, 'Legend', fontsize=15, weight='bold', color=INK, va='center')
    ax.add_patch(Rectangle((x + 20, y + 55), 120, 40, facecolor=GREEN, edgecolor=GREEN_E, lw=1.5))
    ax.text(x + 150, y + 75, 'Entity (double border = weak entity)', fontsize=12.5, va='center', color=INK)
    ax.add_patch(Ellipse((x + 80, y + 135), 120, 38, facecolor=ORANGE, edgecolor=ORANGE_E, lw=1.5))
    ax.text(x + 150, y + 135, 'Attribute (underlined = key, dashed = partial key)', fontsize=12.5, va='center', color=INK)
    d = (x + 600, y + 75)
    ax.add_patch(Polygon([(d[0], d[1] - 22), (d[0] + 40, d[1]), (d[0], d[1] + 22), (d[0] - 40, d[1])], facecolor=BLUE, edgecolor=BLUE_E, lw=1.5))
    ax.text(x + 655, y + 75, 'Relationship (double = identifying)', fontsize=12.5, va='center', color=INK)
    ax.text(x + 560, y + 135, '┼┼  exactly one     ┼○  zero or one     >○  zero or many', fontsize=13, va='center', color=INK)


# ---------------------------------------------------------------- 2. relational mapping (schema diagram)
# table: [(column, is_pk)], in order; FKs: (table, column, referenced table)
TABLES = [
    ('USERS', ['id*', 'email', 'password_hash', 'email_verified_at', 'password_changed_at', 'name_changed_at']),
    ('AUTH_TOKENS', ['id*', 'user_id', 'purpose', 'token_hash', 'expires_at', 'used_at']),
    ('PATIENT_PROFILES', ['id*', 'user_id', 'ai_assistant_consent_at']),
    ('AI_INTERACTIONS', ['id*', 'patient_id', 'kind', 'outcome']),
    ('CONTENT_TRANSLATIONS', ['patient_id*', 'source_hash*', 'target_lang*', 'translated_text']),
    ('SYMPTOM_REPORTS', ['id*', 'patient_id', 'symptom_description', 'severity', 'onset_date', 'captured_via', 'deleted_at']),
    ('HEALTH_ENTRIES', ['id*', 'patient_id', 'kind', 'title', 'source', 'review_status', 'source_document_id', 'source_fact_id', 'deleted_at']),
    ('DOCUMENTS', ['id*', 'patient_id', 'file_name', 'storage_path', 'doc_type', 'deleted_at']),
    ('DOCUMENT_FACTS', ['id*', 'document_id', 'patient_decision', 'value']),
    ('DOCUMENT_LINKS', ['document_id*', 'link_type*', 'target_id*', 'created_at']),
    ('VISIT_PREPS', ['id*', 'patient_id', 'visit_date', 'status', 'content']),
    ('RECORD_SHARES', ['id*', 'patient_id', 'prep_id', 'token_hash', 'snapshot', 'expires_at', 'revoked_at']),
    ('SHARE_DOCUMENTS', ['share_id*', 'document_id*']),
    ('SHARE_ACCESS_EVENTS', ['id*', 'share_id', 'event', 'occurred_at']),
]
FKS = [
    ('AUTH_TOKENS', 'user_id', 'USERS'), ('PATIENT_PROFILES', 'user_id', 'USERS'),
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
    CH, CW_CHAR, PAD, STEP = 34, 8.6, 14, 9      # cell height, px per char, cell padding, arrow track spacing
    X0, TOP, LABEL = 70, 150, 30
    # gap under each table: room for its outgoing and incoming arrow tracks
    out_n = {t: sum(1 for f in FKS if f[0] == t) for t, _ in TABLES}
    in_n = {t: sum(1 for f in FKS if f[2] == t) for t, _ in TABLES}
    geo, y = {}, TOP
    for t, cols in TABLES:
        x, cells = X0, {}
        for c in cols:
            name = c.rstrip('*')
            w = max(len(name) * CW_CHAR + 2 * PAD, 70 if c.endswith('*') else 0)   # room for several arrowheads
            cells[name] = (x, w, c.endswith('*'))
            x += w
        geo[t] = (y + LABEL, cells, x)
        y += LABEL + CH + 26 + (out_n[t] + in_n[t]) * STEP + 22
    lane_x0 = max(g[2] for g in geo.values()) + 50
    W, H = lane_x0 + len(FKS) * 16 + 60, y + 40

    fig = plt.figure(figsize=(W / 100, H / 100), dpi=100)
    ax = fig.add_axes([0, 0, 1, 1]); ax.set_xlim(0, W); ax.set_ylim(H, 0); ax.axis('off')
    ax.add_patch(Rectangle((0, 0), W, H, color='white', zorder=-5))
    ax.text(X0, 55, 'Marjea — Mapping the ER schema into a relational database schema', fontsize=21, weight='bold', color=INK, va='center')
    ax.text(X0, 95, 'Primary keys are underlined. Each arrow goes from a foreign key to the primary key it references.', fontsize=13, color='#56666F', va='center')

    for t, cols in TABLES:
        ty, cells, _ = geo[t]
        ax.text(X0, ty - 14, t, fontsize=14, weight='bold', color=INK, va='center')
        for name, (x, w, pk) in cells.items():
            ax.add_patch(Rectangle((x, ty), w, CH, facecolor='#EEF1F0', edgecolor='#3A4442', lw=1.3, zorder=2))
            ax.text(x + w / 2, ty + CH / 2, name, ha='center', va='center', fontsize=12.5, color=INK, zorder=3)
            if pk:
                tw = len(name) * 7.3
                ax.plot([x + w / 2 - tw / 2, x + w / 2 + tw / 2], [ty + CH / 2 + 10, ty + CH / 2 + 10], color=INK, lw=1.2, zorder=3)

    # route: FK cell bottom -> down to its track -> right to its lane -> up/down to the target's track -> left -> up into the PK cell
    used_out = {t: 0 for t, _ in TABLES}
    used_in = {t: 0 for t, _ in TABLES}
    in_slot = {t: 0 for t, _ in TABLES}
    order = sorted(range(len(FKS)), key=lambda i: -abs(geo[FKS[i][0]][0] - geo[FKS[i][2]][0]))   # longest spans outermost
    lane_of = {i: lane_x0 + (len(FKS) - 1 - r) * 16 for r, i in enumerate(order)}
    for i, (t, col, ref) in enumerate(FKS):
        sy, scells, _ = geo[t]
        ry, rcells, _ = geo[ref]
        sx, sw, _ = scells[col]
        px, pw, _ = rcells['id']
        used_out[t] += 1
        y1 = sy + CH + 10 + (used_out[t] - 1) * STEP
        used_in[ref] += 1
        y2 = ry + CH + 10 + (out_n[ref] + used_in[ref] - 1) * STEP
        n_in = in_n[ref]
        in_slot[ref] += 1
        gap = min(10, (pw - 16) / max(n_in - 1, 1))
        tx = px + pw / 2 - (n_in - 1) * gap / 2 + (in_slot[ref] - 1) * gap   # spread arrowheads along the PK cell
        fx = sx + sw / 2
        lx = lane_of[i]
        pts = [(fx, sy + CH), (fx, y1), (lx, y1), (lx, y2), (tx, y2)]
        ax.plot([p[0] for p in pts], [p[1] for p in pts], color=INK, lw=1.3, zorder=1)
        ax.add_patch(FancyArrowPatch((tx, y2), (tx, ry + CH), arrowstyle='-|>', mutation_scale=13, color=INK, lw=1.3, zorder=4,
                                     shrinkA=0, shrinkB=0))

    for ext in ('png', 'pdf'):
        fig.savefig(os.path.join(OUT, f'13-erd-mapping-schema.{ext}'), dpi=110 if ext == 'png' else 72)
    plt.close(fig)


if __name__ == '__main__':
    chen()
    mapping()
    print('written to', os.path.normpath(OUT))
