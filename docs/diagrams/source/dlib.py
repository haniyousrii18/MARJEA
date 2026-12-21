"""Small SVG toolkit for the Naseej diagrams: millimetre units, A4-portrait book page, site colours used sparingly."""
import html
import math
import re

INK = '#25312f'
LN = '#46544f'
TEAL = '#0f6b5f'
T1 = '#f1f8f6'      # lightest site tint
T2 = '#dff0eb'      # key element tint
G1 = '#f6f8f8'
MUT = '#5f6d69'
TFILL = '#fdf0cf'    # target scope fill
TSTK = '#8a5a00'     # target scope outline
CW = 0.52           # average character width as a share of the font size (Arial)

KIND = {
    'plain': ('#ffffff', LN),
    'soft': (G1, LN),
    'tint': (T1, TEAL),
    'key': (T2, TEAL),
}


def esc(s):
    return html.escape(str(s), quote=False)


def f(n):
    return ('%.2f' % n).rstrip('0').rstrip('.')


class Svg:
    def __init__(self, h, w=150):
        self.w, self.h = w, h
        self.o = []
        self.n = {}
        self.warn = []

    # ---------------------------------------------------------------- text
    def text(self, x, y, t, size=2.4, bold=False, anchor='middle', fill=INK, italic=False, halo=False, lh=1.2, mid=True):
        lines = str(t).split('\n')
        k = len(lines)
        y0 = y - (k - 1) * size * lh / 2 + size * 0.34 if mid else y + size * 0.8
        st = f'font-size:{f(size)}px;'
        if bold:
            st += 'font-weight:700;'
        if italic:
            st += 'font-style:italic;'
        if halo:
            st += 'paint-order:stroke;stroke:#fff;stroke-width:.9px;stroke-linejoin:round;'
        parts = []
        for i, ln in enumerate(lines):
            parts.append(f'<tspan x="{f(x)}"' + (f' dy="{f(size * lh)}"' if i else '') + f'>{esc(ln)}</tspan>')
        self.o.append(f'<text x="{f(x)}" y="{f(y0)}" text-anchor="{anchor}" fill="{fill}" style="{st}">{"".join(parts)}</text>')

    def label(self, x, y, t, size=2.2, anchor='middle', fill=INK, bold=False, italic=False):
        self.text(x, y, t, size=size, anchor=anchor, fill=fill, halo=True, bold=bold, italic=italic)

    def _check(self, id, t, size, bold, avail):
        if not t:
            return
        mx = max(len(l) for l in str(t).split('\n'))
        need = mx * size * CW * (1.08 if bold else 1)
        if need > avail:
            self.warn.append(f'{id}: text {need:.1f}mm > {avail:.1f}mm ({str(t)[:30]!r})')

    def tag(self, x, y):
        """Small TARGET tab whose left edge is at x and whose top is y."""
        self.o.append(f'<rect x="{f(x)}" y="{f(y)}" width="12.8" height="3.9" rx=".8" fill="{TSTK}"/>')
        self.o.append(f'<text x="{f(x + 6.4)}" y="{f(y + 2.8)}" text-anchor="middle" fill="#fff" style="font-size:2.5px;font-weight:700">TARGET</text>')

    # ---------------------------------------------------------------- shapes
    def box(self, id, x, y, w, h, t='', kind='plain', size=2.4, bold=False, r=1.3, dash=False, shape='rect', sw=0.32, tcolor=INK):
        fill, stroke = KIND[kind]
        d = ''
        if shape == 'rect':
            self.o.append(f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" rx="{f(r)}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>')
            avail = w - 2
        elif shape == 'term':
            self.o.append(f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" rx="{f(h / 2)}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>')
            avail = w - 3
        elif shape == 'ellipse':
            self.o.append(f'<ellipse cx="{f(x + w / 2)}" cy="{f(y + h / 2)}" rx="{f(w / 2)}" ry="{f(h / 2)}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>')
            avail = w * 0.78
        elif shape == 'diamond':
            self.o.append(f'<polygon points="{f(x + w / 2)},{f(y)} {f(x + w)},{f(y + h / 2)} {f(x + w / 2)},{f(y + h)} {f(x)},{f(y + h / 2)}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>')
            avail = w * 0.6
        else:
            raise ValueError(shape)
        self.n[id] = (x, y, w, h, shape)
        if t:
            self.text(x + w / 2, y + h / 2, t, size=size, bold=bold, fill=tcolor)
            self._check(id, t, size, bold, avail)

    # ---------------------------------------------------------------- anchors and edges
    def A(self, spec):
        if isinstance(spec, tuple):
            return spec
        id, rest = spec.split('.', 1)
        side, _, t = rest.partition('@')
        t = float(t) if t else 0.5
        x, y, w, h, shape = self.n[id]
        if shape in ('diamond', 'ellipse'):
            t = 0.5
        return {'l': (x, y + h * t), 'r': (x + w, y + h * t), 't': (x + w * t, y), 'b': (x + w * t, y + h)}[side]

    def edge(self, pts, arrow='end', dash=False, color=LN, w=0.28, head='ah'):
        p = [self.A(q) for q in pts]
        d = 'M' + ' L'.join(f'{f(a)},{f(b)}' for a, b in p)
        mk = ''
        if arrow in ('end', 'both'):
            mk += f' marker-end="url(#{head})"'
        if arrow in ('start', 'both'):
            mk += f' marker-start="url(#{head})"'
        da = ' stroke-dasharray="1.6 1.1"' if dash else ''
        self.o.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w}" stroke-linejoin="round"{da}{mk}/>')
        return p

    def badge(self, x, y, n):
        self.o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="1.75" fill="#fff" stroke="{TEAL}" stroke-width=".26"/>')
        self.text(x, y, str(n), size=2.1, bold=True, fill=TEAL)

    def line(self, x1, y1, x2, y2, color=LN, w=0.28, dash=False):
        da = ' stroke-dasharray="1.6 1.1"' if dash else ''
        self.o.append(f'<line x1="{f(x1)}" y1="{f(y1)}" x2="{f(x2)}" y2="{f(y2)}" stroke="{color}" stroke-width="{w}"{da}/>')

    def circle(self, x, y, r, fill=INK, stroke=INK, w=0.3):
        self.o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="{fill}" stroke="{stroke}" stroke-width="{w}"/>')

    def crow(self, p, toward, kind):
        """Crow's-foot end at p (on the table border) for a line leaving towards `toward`. kinds: one, zone, many, zmany."""
        ux, uy = toward[0] - p[0], toward[1] - p[1]
        n = math.hypot(ux, uy) or 1
        ux, uy = ux / n, uy / n
        px, py = -uy, ux

        def at(d, o=0):
            return (p[0] + ux * d + px * o, p[1] + uy * d + py * o)

        def seg(a, b):
            self.line(a[0], a[1], b[0], b[1], w=0.28)

        if kind in ('many', 'zmany'):
            for o in (-1.5, 0, 1.5):
                seg(at(0, o), at(2.4))
            if kind == 'zmany':
                c = at(3.6)
                self.circle(c[0], c[1], 0.85, fill='#fff', stroke=LN, w=0.28)
        else:
            seg(at(1.6, -1.4), at(1.6, 1.4))
            if kind == 'one':
                seg(at(2.8, -1.4), at(2.8, 1.4))
            else:
                c = at(3.8)
                self.circle(c[0], c[1], 0.85, fill='#fff', stroke=LN, w=0.28)

    # ---------------------------------------------------------------- output
    def svg(self):
        defs = (
            '<defs>'
            f'<marker id="ah" viewBox="0 0 10 10" refX="9.2" refY="5" markerWidth="2.5" markerHeight="2.5" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="{LN}"/></marker>'
            f'<marker id="ao" viewBox="0 0 10 10" refX="9.2" refY="5" markerWidth="2.5" markerHeight="2.5" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0.5,1 L9.5,5 L0.5,9" fill="none" stroke="{LN}" stroke-width="1.3"/></marker>'
            '</defs>'
        )
        body = ''.join(self.o)
        lo = getattr(self, 'minfont', 2.0)   # nothing is drawn smaller than this (mm in the drawing units)
        body = re.sub(r'font-size:([\d.]+)px', lambda m: 'font-size:' + f(max(float(m.group(1)), lo)) + 'px', body)
        return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {f(self.w)} {f(self.h)}" data-h="{f(self.h)}" font-family="Arial, Helvetica, sans-serif">{defs}{body}</svg>'


# ------------------------------------------------------------------ page
CSS = """
@page { size: A4 portrait; margin: 0; }
* { box-sizing: border-box; }
html { background: #e7ecea; }
body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #25312f; }
.page { width: 210mm; height: 297mm; margin: 8mm auto; background: #fff; position: relative; padding: 25mm 30mm; overflow: hidden; box-shadow: 0 1px 8px rgba(20, 40, 36, .18); page-break-after: always; break-after: page; }
.page::before { content: ''; position: absolute; inset: 25mm 30mm; border: .2mm dashed #cdd8d5; pointer-events: none; }
.fig { width: 150mm; text-align: center; }
.fig svg { display: block; margin: 0 auto; max-width: 150mm; }
.cap { width: 150mm; margin-top: 4mm; font: italic 10pt/1.3 "Times New Roman", Times, serif; text-align: center; color: #1b1b1b; }
.tbl { width: 150mm; margin-top: 5mm; border-collapse: collapse; font-size: 7.6pt; line-height: 1.25; }
.tbl th { text-align: left; font-weight: 700; color: #0f6b5f; border-bottom: .3mm solid #0f6b5f; padding: 1mm 1.2mm; }
.tbl td { padding: .9mm 1.2mm; border-bottom: .15mm solid #d9e2df; vertical-align: top; }
.tbl td:first-child, .tbl th:first-child { width: 7mm; text-align: center; }
.tbl td:nth-child(2), .tbl td:nth-child(3) { width: 33mm; }
.note { width: 150mm; margin-top: 3mm; font-size: 7.6pt; color: #5f6d69; line-height: 1.3; }
@media print { html { background: #fff; } .page { margin: 0; box-shadow: none; } .page::before { display: none; } }
"""


def fig_html(svg, maxh=222.0):
    """Wrap one SVG so it never exceeds the 150 mm text width or maxh mm of height."""
    w, h = 150.0, float(svg.h)
    if h > maxh:
        w = 150.0 * maxh / h
    out = svg.svg().replace('<svg ', f'<svg width="{f(w)}mm" height="{f(h * w / 150.0)}mm" ', 1)
    return f'<div class="fig">{out}</div>'


def page_html(title, pages):
    """pages: list of html strings (each already a full .page content)."""
    body = ''.join(f'<section class="page">{p}</section>' for p in pages)
    return f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{esc(title)}</title><style>{CSS}</style></head><body>{body}</body></html>'


def collisions(svg):
    """List free-standing labels (halo text) that touch a line, a shape outline or another label."""
    import math
    num = r'-?[\d.]+'
    segs = []

    def ring(pts):
        segs.extend(zip(pts, pts[1:] + pts[:1]))

    for m in re.finditer(r'<path d="M([^a-zA-Z"]+(?:L[^a-zA-Z"]+)*)"', svg):
        pts = [(float(a), float(b)) for a, b in re.findall(rf'({num}),({num})', m.group(1))]
        segs.extend(zip(pts, pts[1:]))
    for m in re.finditer(rf'<line x1="({num})" y1="({num})" x2="({num})" y2="({num})"', svg):
        a, b, c, d = map(float, m.groups())
        segs.append(((a, b), (c, d)))
    for m in re.finditer(rf'<rect x="({num})" y="({num})" width="({num})" height="({num})"', svg):
        x, y, w, h = map(float, m.groups())
        ring([(x, y), (x + w, y), (x + w, y + h), (x, y + h)])
    for m in re.finditer(rf'<ellipse cx="({num})" cy="({num})" rx="({num})" ry="({num})"', svg):
        cx, cy, rx, ry = map(float, m.groups())
        ring([(cx + rx * math.cos(t * math.pi / 12), cy + ry * math.sin(t * math.pi / 12)) for t in range(24)])
    for m in re.finditer(r'<polygon points="([^"]+)"', svg):
        ring([tuple(map(float, p.split(','))) for p in m.group(1).split()])
    labels = []
    for m in re.finditer(r'<text x="([\d.-]+)" y="([\d.-]+)" text-anchor="(\w+)"[^>]*?style="font-size:([\d.]+)px;[^"]*stroke:#fff[^"]*">(.*?)</text>', svg):
        x, y, anc, size, body = m.groups()
        x, y, size = float(x), float(y), float(size)
        lines = re.findall(r'<tspan[^>]*>(.*?)</tspan>', body)
        w = max(len(l) for l in lines) * size * 0.5
        h = len(lines) * size * 1.2
        x0 = x - w / 2 if anc == 'middle' else x if anc == 'start' else x - w
        labels.append((x0, y - size * 0.8, x0 + w, y - size * 0.8 + h, lines[0]))

    def hit(bb, a, b):
        x0, y0, x1, y1 = bb
        lo, hi = 0.0, 1.0
        dx, dy = b[0] - a[0], b[1] - a[1]
        for p, q in ((-dx, a[0] - x0), (dx, x1 - a[0]), (-dy, a[1] - y0), (dy, y1 - a[1])):
            if p == 0:
                if q < 0:
                    return False
            else:
                t = q / p
                if p < 0:
                    lo = max(lo, t)
                else:
                    hi = min(hi, t)
        return lo <= hi

    out = []
    for i, (x0, y0, x1, y1, t) in enumerate(labels):
        bb = (x0 + .15, y0 + .5, x1 - .15, y1 - .3)
        bad = [(a, b) for a, b in segs if hit(bb, a, b)]
        if bad:
            out.append(f'label touches a line: {t!r} {bb} {bad[0]}')
        for (a0, b0, a1, b1, u) in labels[i + 1:]:
            if x0 < a1 and a0 < x1 and y0 < b1 and b0 < y1:
                out.append(f'labels overlap: {t!r} / {u!r}')
    return out
