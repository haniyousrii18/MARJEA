"""Builds the Marjea graduation presentation (EN + AR) with python-pptx.
Run:  python build_deck.py   ->  Marjea_Presentation_EN.pptx / _AR.pptx
Animations (fade / staged builds) and transitions are injected as raw OOXML.
"""
import os, copy
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, MSO_SHAPE_TYPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import qn
from lxml import etree
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SCREENS = os.path.join(HERE, '..', '..', 'design', 'screens')
LOGO = os.path.join(HERE, '..', '..', '..', 'frontend', 'public', 'logo-mark.png')
ASSETS = os.path.join(HERE, 'assets')
os.makedirs(ASSETS, exist_ok=True)

W, H = 13.333, 7.5
FONT = 'Segoe UI'
C = dict(deep='073B38', teal='0F6B60', accent='2BB5A0', mint='E6F4F1', mint2='C9E8E2',
         ink='14302D', muted='5B7370', white='FFFFFF', amber='F6E7C8', amberink='7A4B0C',
         line='D5E3E0', bg='F7FAF9')
rgb = lambda k: RGBColor.from_string(C.get(k, k))


# ---------------------------------------------------------------- screenshots
def shot(lang, num, name, box, tag, cover=None, w=1700):
    """Crop a supplied screenshot (box in original 2880x1800 px) and cache as JPEG."""
    folder, suf = ('English', 'EN') if lang == 'en' else ('Arabic', 'AR')
    out = os.path.join(ASSETS, f'{tag}_{suf}.jpg')
    src = os.path.join(SCREENS, folder, f'{num} {name} - {suf} ({"dark" if num in ("02","05","10","16","22") else "light"}).png')
    im = Image.open(src).convert('RGB')
    if cover:  # blank out the share-link field (contains a dev token)
        from PIL import ImageDraw
        ImageDraw.Draw(im).rectangle(cover, fill=(255, 255, 255))
    im = im.crop(box)
    im = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
    im.save(out, quality=88)
    return out, im.width / im.height


def shots(lang):
    ar = lang == 'ar'
    side = (30, 0, 2355, 1800) if ar else (525, 0, 2850, 1800)   # drop the sidebar
    d = {}
    d['home'] = shot(lang, '06', 'Home', side, 'home')
    d['timeline'] = shot(lang, '10', 'Timeline', side, 'timeline')
    d['prep'] = shot(lang, '15', 'Visit preparation', side, 'prep')
    d['clin'] = shot(lang, '23', 'Clinician view', (640, 150, 2240, 1380), 'clin')
    d['review'] = shot(lang, '13', 'Review suggestions', (860, 270, 1995, 1030), 'review')
    d['assist'] = shot(lang, '16', 'Assistant', (545, 200, 2805, 1000), 'assist')
    if ar:
        d['qr'] = shot(lang, '19', 'Share QR', (660, 412, 2190, 1390), 'qr', cover=(700, 1070, 1500, 1190))
    else:
        d['qr'] = shot(lang, '19', 'Share QR', (660, 380, 2190, 1420), 'qr', cover=(1350, 1045, 2150, 1165))
    return d


# ---------------------------------------------------------------- builder
class Deck:
    def __init__(self, lang):
        self.lang, self.rtl = lang, lang == 'ar'
        self.prs = Presentation()
        self.prs.slide_width, self.prs.slide_height = Inches(W), Inches(H)
        self.blank = self.prs.slide_layouts[6]
        self.n = 0
        self.S = shots(lang)

    t = property(lambda self: (lambda en, ar: en if self.lang == 'en' else ar))

    def X(self, x, w):                       # mirror a box for RTL
        return W - x - w if self.rtl else x

    # -- primitives ---------------------------------------------------------
    def new(self, bg='white', notes='', section=False):
        s = self.prs.slides.add_slide(self.blank)
        self.n += 1
        s.background.fill.solid(); s.background.fill.fore_color.rgb = rgb(bg)
        s._groups, s._loops, s._mode, s._section = [], [], 'click', section
        s._trans = 'reveal' if section else 'fade'
        s.notes_slide.notes_text_frame.text = notes
        return s

    def _runs(self, p, text, size, color, bold, italic=False):
        r = p.add_run(); r.text = text
        f = r.font; f.size = Pt(size); f.bold = bold; f.italic = italic
        f.name = FONT; f.color.rgb = rgb(color)
        rPr = r._r.get_or_add_rPr()
        rPr.set('lang', 'ar-SA' if self.rtl else 'en-US')
        cs = etree.SubElement(rPr, qn('a:cs')); cs.set('typeface', FONT)
        return r

    def fill_tf(self, tf, paras, size=16, color='ink', bold=False, align='start', space=6, line=1.05):
        """paras: list of str | (str, dict(size,color,bold,space,align))."""
        tf.word_wrap = True
        for i, item in enumerate(paras):
            txt, o = (item, {}) if isinstance(item, str) else item
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            al = o.get('align', align)
            p.alignment = {'start': PP_ALIGN.RIGHT if self.rtl else PP_ALIGN.LEFT,
                           'center': PP_ALIGN.CENTER,
                           'end': PP_ALIGN.LEFT if self.rtl else PP_ALIGN.RIGHT}[al]
            if self.rtl:
                p._p.get_or_add_pPr().set('rtl', '1')
            p.space_after = Pt(o.get('space', space)); p.line_spacing = line
            self._runs(p, txt, o.get('size', size), o.get('color', color), o.get('bold', bold), o.get('italic', False))

    def text(self, s, x, y, w, h, paras, mirror=True, anchor='top', **kw):
        bx = s.shapes.add_textbox(Inches(self.X(x, w) if mirror else x), Inches(y), Inches(w), Inches(h))
        tf = bx.text_frame
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        tf.vertical_anchor = {'top': MSO_ANCHOR.TOP, 'middle': MSO_ANCHOR.MIDDLE, 'bottom': MSO_ANCHOR.BOTTOM}[anchor]
        self.fill_tf(tf, [paras] if isinstance(paras, (str, tuple)) else paras, **kw)
        return bx

    def box(self, s, x, y, w, h, fill='mint', line=None, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.08,
            paras=None, pad=0.22, anchor='top', mirror=True, dash=False, **kw):
        sh = s.shapes.add_shape(shape, Inches(self.X(x, w) if mirror else x), Inches(y), Inches(w), Inches(h))
        sh.shadow.inherit = False
        if fill is None: sh.fill.background()
        else: sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill)
        if line:
            sh.line.color.rgb = rgb(line); sh.line.width = Pt(1.25)
            if dash:
                ln = sh.line._get_or_add_ln(); d = etree.SubElement(ln, qn('a:prstDash')); d.set('val', 'dash')
        else: sh.line.fill.background()
        if shape == MSO_SHAPE.ROUNDED_RECTANGLE: sh.adjustments[0] = radius
        tf = sh.text_frame
        tf.margin_left = tf.margin_right = Inches(pad); tf.margin_top = tf.margin_bottom = Inches(pad * 0.8)
        tf.vertical_anchor = {'top': MSO_ANCHOR.TOP, 'middle': MSO_ANCHOR.MIDDLE}[anchor]
        if paras: self.fill_tf(tf, paras if isinstance(paras, list) else [paras], **kw)
        return sh

    def pic(self, s, key, x, y, w, border='line'):
        path, ratio = self.S[key]
        h = w / ratio
        p = s.shapes.add_picture(path, Inches(self.X(x, w)), Inches(y), Inches(w), Inches(h))
        p.auto_shape_type = MSO_SHAPE.ROUNDED_RECTANGLE
        av = p._element.spPr.find(qn('a:prstGeom')).find(qn('a:avLst'))
        if av is None: av = etree.SubElement(p._element.spPr.find(qn('a:prstGeom')), qn('a:avLst'))
        gd = etree.SubElement(av, qn('a:gd')); gd.set('name', 'adj'); gd.set('fmla', 'val 3500')
        p.line.color.rgb = rgb(border); p.line.width = Pt(1.5)
        p.h_in = h
        return p

    def arrow(self, s, x, y, w=0.34, h=0.34, color='accent'):
        a = s.shapes.add_shape(MSO_SHAPE.CHEVRON, Inches(self.X(x, w)), Inches(y), Inches(w), Inches(h))
        a.shadow.inherit = False; a.fill.solid(); a.fill.fore_color.rgb = rgb(color); a.line.fill.background()
        if self.rtl: a._element.spPr.find(qn('a:xfrm')).set('flipH', '1')
        return a

    def title(self, s, txt, x=0.7, w=11.9, color='ink', size=34, y=0.5, sub=None):
        self.text(s, x, y, w, 0.8, txt, size=size, bold=True, color=color)
        if sub:
            self.text(s, x, y + 0.72, w, 0.4, sub, size=16, color='muted')

    def footer(self, s, dark=False, x=0.7):
        col = 'mint2' if dark else 'muted'
        self.text(s, x, 7.02, 4, 0.3, self.t('Marjea · Graduation Project 2026/2027', 'مرجع · مشروع التخرج ٢٠٢٦ / ٢٠٢٧'), size=10, color=col)
        self.text(s, 12.1, 7.02, 0.6, 0.3, str(self.n) if not self.rtl else ''.join('٠١٢٣٤٥٦٧٨٩'[int(c)] for c in str(self.n)),
                  size=10, color=col, align='end')

    def panel(self, s, num, name, blurb):
        """Dark section panel (acts as the section divider)."""
        pw = 4.1
        pbg = self.box(s, 0, 0, pw, H, fill='deep', shape=MSO_SHAPE.RECTANGLE, mirror=True); pbg.name = 'PanelBG'
        n = f'0{num}' if not self.rtl else '٠١٢٣٤٥٦٧٨٩'[num]
        g = [pbg, self.text(s, 0.6, 1.5, 3.2, 1.3, n, size=72, bold=True, color='accent'),
             self.text(s, 0.6, 2.85, 3.3, 1.5, name, size=34, bold=True, color='white'),
             self.text(s, 0.6, 4.45, 3.0, 1.4, blurb, size=16, color='mint2')]
        # section progress dots
        for i in range(5):
            d = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(self.X(0.6 + i * 0.36, 0.2)), Inches(6.55), Inches(0.2), Inches(0.2))
            d.shadow.inherit = False; d.fill.solid(); d.fill.fore_color.rgb = rgb('accent' if i == num - 1 else '2A5A56')
            d.line.fill.background()
        return g

    # -- animation ----------------------------------------------------------
    def anim(self, s, *shapes, kind=None, stagger=0.12, delay=0.0):
        grp = []
        for i, sh in enumerate(shapes):
            k = kind
            if k is None:
                if sh.shape_type == MSO_SHAPE_TYPE.PICTURE: k = 'zoom'
                elif sh.name.startswith('PanelBG'): k = 'wipe'
                elif sh.name.startswith(('Chevron', 'Orb', 'Halo', 'Network')): k = 'fade'
                else: k = 'float'
            grp.append((sh.shape_id, k, int((delay + i * stagger) * 1000)))
        s._groups.append(grp)

    def drift(self, s, shape, dx, dy, dur=7.0):
        s._loops.append((shape.shape_id, dx, dy, int(dur * 1000)))

    def finish(self, s, mode='click'):
        sld = s._element
        if s._trans == 'reveal':
            xml = ('<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" '
                   'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">'
                   '<mc:Choice xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" Requires="p14">'
                   '<p:transition spd="slow" p14:dur="1100"><p14:reveal thruBlk="0"/></p:transition></mc:Choice>'
                   '<mc:Fallback><p:transition spd="slow"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>')
        else:
            xml = ('<p:transition xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" spd="slow"><p:fade/></p:transition>')
        sld.append(etree.fromstring(xml))
        if s._groups or s._loops:
            sld.append(etree.fromstring(self._timing(s._groups, s._loops, mode)))

    def _timing(self, groups, loops, mode):
        P = 'http://schemas.openxmlformats.org/presentationml/2006/main'
        ids = iter(range(3, 5000))
        rtl = self.rtl

        def tgt(spid): return f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl>'

        def anim_b(spid, attr, a, b, dur):
            return (f'<p:anim calcmode="lin" valueType="num"><p:cBhvr><p:cTn id="{next(ids)}" dur="{dur}" fill="hold"/>{tgt(spid)}'
                    f'<p:attrNameLst><p:attrName>{attr}</p:attrName></p:attrNameLst></p:cBhvr><p:tavLst>'
                    f'<p:tav tm="0"><p:val><p:strVal val="{a}"/></p:val></p:tav>'
                    f'<p:tav tm="100000"><p:val><p:strVal val="{b}"/></p:val></p:tav></p:tavLst></p:anim>')

        def fade_b(spid, dur, filt='fade'):
            return (f'<p:animEffect transition="in" filter="{filt}"><p:cBhvr><p:cTn id="{next(ids)}" dur="{dur}"/>{tgt(spid)}</p:cBhvr></p:animEffect>')

        def effect(spid, kind, node, delay):
            cid = next(ids)
            sid = next(ids)
            vis = (f'<p:set><p:cBhvr><p:cTn id="{sid}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>{tgt(spid)}'
                   f'<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>')
            if kind == 'float':
                pid, sub, body = 42, 0, fade_b(spid, 800) + anim_b(spid, 'ppt_y', '#ppt_y+0.05', '#ppt_y', 800)
            elif kind == 'slidex':
                pid, sub, body = 2, (8 if rtl else 2), fade_b(spid, 900) + anim_b(spid, 'ppt_x', ('#ppt_x-0.09' if rtl else '#ppt_x+0.09'), '#ppt_x', 900)
            elif kind == 'zoom':
                pid, sub, body = 53, 16, fade_b(spid, 800) + anim_b(spid, 'ppt_w', '#ppt_w*0.88', '#ppt_w', 800) + anim_b(spid, 'ppt_h', '#ppt_h*0.88', '#ppt_h', 800)
            elif kind == 'wipe':
                pid, sub, body = 22, (2 if rtl else 8), fade_b(spid, 800, 'wipe(right)' if rtl else 'wipe(left)')
            else:
                pid, sub, body = 10, 0, fade_b(spid, 700)
            return (f'<p:par><p:cTn id="{cid}" presetID="{pid}" presetClass="entr" presetSubtype="{sub}" fill="hold" nodeType="{node}">'
                    f'<p:stCondLst><p:cond delay="{delay}"/></p:stCondLst><p:childTnLst>{vis}{body}</p:childTnLst></p:cTn></p:par>')

        def loop(spid, dx, dy, dur):
            if rtl: dx = -dx
            return (f'<p:par><p:cTn id="{next(ids)}" presetID="0" presetClass="path" presetSubtype="0" accel="50000" decel="50000" fill="hold" nodeType="withEffect">'
                    f'<p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
                    f'<p:animMotion origin="layout" path="M 0 0 L {dx} {dy} E" pathEditMode="relative" rAng="0" ptsTypes="AA">'
                    f'<p:cBhvr><p:cTn id="{next(ids)}" dur="{dur}" repeatCount="indefinite" autoRev="1" fill="hold"/>{tgt(spid)}'
                    f'<p:attrNameLst><p:attrName>ppt_x</p:attrName><p:attrName>ppt_y</p:attrName></p:attrNameLst></p:cBhvr>'
                    f'</p:animMotion></p:childTnLst></p:cTn></p:par>')

        body = ''
        if mode == 'click':
            for g in groups:
                o, i = next(ids), next(ids)
                effs = ''.join(effect(sp, k, 'clickEffect' if n == 0 else 'withEffect', dl) for n, (sp, k, dl) in enumerate(g))
                body += (f'<p:par><p:cTn id="{o}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst>'
                         f'<p:par><p:cTn id="{i}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>{effs}'
                         f'</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>')
        else:
            o = next(ids); inner = ''; t = 0
            for gi, g in enumerate(groups):
                i = next(ids)
                effs = ''.join(effect(sp, k, 'afterEffect' if n == 0 else 'withEffect', dl) for n, (sp, k, dl) in enumerate(g))
                if gi == 0: effs += ''.join(loop(*l) for l in loops)
                inner += (f'<p:par><p:cTn id="{i}" fill="hold"><p:stCondLst><p:cond delay="{t}"/></p:stCondLst><p:childTnLst>{effs}'
                          f'</p:childTnLst></p:cTn></p:par>')
                t += max([dl for _, _, dl in g] + [0]) + 520
            body = (f'<p:par><p:cTn id="{o}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/>'
                    f'<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>{inner}</p:childTnLst></p:cTn></p:par>')
        return (f'<p:timing xmlns:p="{P}"><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
                f'<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>{body}</p:childTnLst></p:cTn>'
                f'<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
                f'<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'
                f'</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>')

    # -- visual helpers -----------------------------------------------------
    def alpha(self, sh, opacity, line=False):
        el = sh.line._get_or_add_ln() if line else sh._element.spPr
        sf = el.find(qn('a:solidFill'))
        a = etree.SubElement(sf[0], qn('a:alpha')); a.set('val', str(int(opacity * 1000)))

    def shadow(self, sh, blur=0.35, dist=0.12, op=40):
        spPr = sh._element.spPr
        for e in spPr.findall(qn('a:effectLst')): spPr.remove(e)
        x = etree.fromstring(f'<a:effectLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:outerShdw blurRad="{int(blur*914400)}" '
                             f'dist="{int(dist*914400)}" dir="5400000" algn="t" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="{op*1000}"/></a:srgbClr></a:outerShdw></a:effectLst>')
        spPr.append(x)

    def grad(self, sh, c1, c2, angle=45):
        sh.fill.gradient(); sh.fill.gradient_angle = angle
        st = sh.fill.gradient_stops
        st[0].color.rgb = rgb(c1); st[1].color.rgb = rgb(c2)

    def oval(self, s, x, y, d_, fill='accent', op=100, line=None, lop=100, lw=1.5, mirror=True, name='Orb'):
        o = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(self.X(x, d_) if mirror else x), Inches(y), Inches(d_), Inches(d_))
        o.shadow.inherit = False; o.name = name
        if fill:
            o.fill.solid(); o.fill.fore_color.rgb = rgb(fill); self.alpha(o, op)
        else:
            o.fill.background()
        if line:
            o.line.color.rgb = rgb(line); o.line.width = Pt(lw); self.alpha(o, lop, line=True)
        else:
            o.line.fill.background()
        return o

    def network(self, s, pts, links, name='Network'):
        """Soft constellation (echoes the product's background). pts in inches (LTR)."""
        from pptx.enum.shapes import MSO_CONNECTOR
        g = s.shapes.add_group_shape(); g.name = name
        for a, b in links:
            (x1, y1), (x2, y2) = pts[a], pts[b]
            c = g.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(self.X(x1, 0)), Inches(y1), Inches(self.X(x2, 0)), Inches(y2))
            c.line.color.rgb = rgb('accent'); c.line.width = Pt(1); self.alpha(c, 30, line=True)
        for (x, y) in pts:
            o = g.shapes.add_shape(MSO_SHAPE.OVAL, Inches(self.X(x, 0.14)), Inches(y - 0.07), Inches(0.14), Inches(0.14))
            o.shadow.inherit = False; o.fill.solid(); o.fill.fore_color.rgb = rgb('accent'); self.alpha(o, 55); o.line.fill.background()
        return g

    # -- composite pieces ---------------------------------------------------
    def flow(self, s, steps, x, y, w, h, gap=0.5, num=True, size=15, fill='mint', col='ink', pad=0.16):
        """Horizontal flow of boxes with chevrons. Returns animation groups."""
        n = len(steps)
        bw = (w - gap * (n - 1)) / n
        groups = []
        for i, st in enumerate(steps):
            bx = x + i * (bw + gap)
            head, body = (st if isinstance(st, tuple) else (st, None))
            paras = [(head, dict(bold=True, size=size + 1, color='teal', space=3))]
            if body: paras.append((body, dict(size=size - 1, color=col)))
            b = self.box(s, bx, y, bw, h, fill=fill, paras=paras, pad=pad, anchor='middle', align='center')
            grp = [b]
            if i > 0:
                grp.insert(0, self.arrow(s, bx - gap + (gap - 0.28) / 2, y + h / 2 - 0.17, 0.28, 0.34))
            groups.append(grp)
        return groups

    def stat(self, s, x, y, w, big, label, color='teal'):
        a = self.text(s, x, y, w, 0.8, big, size=40, bold=True, color=color)
        b = self.text(s, x, y + 0.75, w, 0.6, label, size=13, color='muted')
        return a, b


# ---------------------------------------------------------------- content
def build(lang):
    d = Deck(lang); t = d.t; ar = d.rtl
    digits = (lambda v: str(v)) if not ar else (lambda v: ''.join('٠١٢٣٤٥٦٧٨٩'[int(c)] if c.isdigit() else c for c in str(v)))

    # 1 ── Opening ─────────────────────────────────────────────────────────
    s = d.new('deep', notes=t(
        "Welcome. Our project is Marjea, a bilingual personal health record and visit-preparation web platform. "
        "Say once, at the start: it is an academic prototype that uses synthetic demonstration data only. "
        "Introduce the team and supervisors, then give the roadmap: Introduction, Analysis, Frontend, AI, Backend. "
        "Tip: let the opening animation finish before you start speaking; the screen on the side is the real interface.",
        "نرحّب بالحضور. مشروعنا «مرجع»، منصة ويب ثنائية اللغة للسجل الصحي الشخصي وتحضير الزيارات الطبية. "
        "نذكر في البداية أنه نموذج أكاديمي أولي يستخدم بيانات تجريبية فقط. نعرّف بفريق العمل والمشرفين، ثم نعرض خارطة العرض: "
        "المقدمة، التحليل، الواجهة الأمامية، الذكاء الاصطناعي، الخادم. "
        "نصيحة: نترك حركة الافتتاح تكتمل قبل أن نبدأ الكلام؛ والشاشة على الجانب هي الواجهة الفعلية."))
    s._trans = 'fade'
    bg = d.box(s, 0, 0, W, H, fill='deep', shape=MSO_SHAPE.RECTANGLE, mirror=False); bg.name = 'BG'
    d.grad(bg, '04302D', '0F6B60', 35)
    orb1 = d.oval(s, 9.4, -3.2, 6.4, 'accent', 9)
    orb2 = d.oval(s, -3.0, 5.2, 4.6, 'teal', 26)
    pts = [(7.6, 0.5), (8.4, 1.3), (7.7, 2.5), (8.5, 3.7), (7.5, 4.9), (12.9, 0.4), (13.1, 2.6), (12.8, 5.2)]
    net = d.network(s, pts, [(0, 1), (1, 2), (2, 3), (3, 4), (1, 3), (5, 6), (6, 7)])
    halo2 = d.oval(s, 0.3, 0.0, 2.4, None, line='accent', lop=20, name='Halo2')
    halo1 = d.oval(s, 0.55, 0.25, 1.9, None, line='accent', lop=45, name='Halo1')
    lg = s.shapes.add_picture(LOGO, Inches(d.X(0.9, 1.2)), Inches(0.6), Inches(1.2), Inches(1.2)); lg.name = 'Logo'
    badge = d.box(s, 3.2, 0.95, 3.5, 0.5, fill='0B4D48', line='2A6F68', radius=0.5, pad=0.15, anchor='middle', paras=[
        (t('Graduation Project · 2026 / 2027', 'مشروع التخرج · ٢٠٢٦ / ٢٠٢٧'), dict(size=14, bold=True, color='accent', align='center'))])
    ttl = d.text(s, 0.9, 2.55, 6.4, 1.6, t('Marjea', 'مرجع'), size=100 if ar else 92, bold=True, color='white')
    sub = d.text(s, 0.9, 4.2, 6.3, 0.9, t('An AI-Powered Personal Health Record and Visit Preparation Platform',
                                         'منصة سجل صحي شخصي مدعومة بالذكاء الاصطناعي لتحضير الزيارات الطبية'), size=22, color='mint2')
    info = d.text(s, 0.9, 5.15, 6.3, 0.9, [
        (t('The High Institute of Computer Science & Information Systems, Culture and Science City at Oct 6',
           'المعهد العالي لعلوم الحاسب ونظم المعلومات - مدينة الثقافة والعلوم'), dict(size=13, color='mint2', space=4)),
        (t('Supervised by Dr. Farag Mahmoud · Eng. Mohamed Yasser', 'إشراف: د. فرج محمود · م. محمد ياسر'), dict(size=13, color='white', bold=True))])
    home = d.pic(s, 'home', 7.5, 1.25, 5.3, border='accent'); d.shadow(home, 0.5, 0.18, 55); home.name = 'ShotHome'
    team = ['Hani Yousri Mahmoud Mokhtar', 'Mahmoud Ahmed Ramadan', 'Rodina Ramadan Bakry Sayed', 'Mostafa Abdelhakim Mostafa',
            'Mohannad Mohamed Mohamed Tawfiq', 'Marwan Hasan Abdelmoneim Lotfy', 'Abdelrahman Adel Abdo Hassan']
    if ar:
        team = ['هاني يسري محمود مختار', 'محمود أحمد رمضان', 'رودينا رمضان بكري سيد', 'مصطفى عبدالحكيم مصطفى',
                'مهند محمد محمد توفيق', 'مروان حسن عبدالمنعم لطفي', 'عبدالرحمن عادل عبدو حسن']
    chips, row, cx, maxw = [], 0, 0.9, 11.6
    for n in team:
        w_ = len(n) * (0.098 if ar else 0.085) + 0.45
        if cx + w_ > 0.9 + maxw: row += 1; cx = 0.9
        chips.append(d.box(s, cx, 6.2 + row * 0.5, w_, 0.4, fill='0B4D48', line='2A6F68', radius=0.5, pad=0.08, anchor='middle',
                           paras=[(n, dict(size=11, color='white', align='center'))]))
        cx += w_ + 0.15
    d.anim(s, orb1, orb2, net, kind='fade', stagger=0.1)
    d.drift(s, orb1, 0.02, 0.035, 9); d.drift(s, orb2, 0.025, -0.03, 8)
    d.anim(s, halo2, halo1, lg, stagger=0.15)
    d.anim(s, badge); d.anim(s, ttl); d.anim(s, sub); d.anim(s, info)
    d.anim(s, home, kind='slidex')
    d.anim(s, *chips, stagger=0.08)
    d.finish(s, 'auto')

    # 2 ── Introduction A: the problem ───────────────────────────────────────
    s = d.new('white', section=True, notes=t(
        "The problem: a patient's history is spread over paper reports, phone photos, files on several devices and memory. "
        "In a short consultation it is hard to recall every condition, medication and earlier result, and handing over whole files "
        "gives the patient little control over what is seen or for how long. People with long-term conditions, older adults and family "
        "helpers feel this most, because their history is long and repeated at every new visit.",
        "المشكلة: يحتفظ المريض بتاريخه الطبي في تقارير ورقية متفرقة وصور وملفات على أجهزة عدة وفي الذاكرة. "
        "وفي استشارة قصيرة يصعب تذكّر كل حالة ودواء ونتيجة سابقة، كما أن تسليم الملفات كاملة يمنح المريض سيطرة ضعيفة على ما يُعرض وعلى مدة عرضه. "
        "ويتأثر بذلك أكثر أصحاب الأمراض المزمنة وكبار السن ومن يساعدونهم، لأن تاريخهم طويل ويُعاد سرده في كل زيارة."))
    pg = d.panel(s, 1, t('Introduction', 'المقدمة'), t('The problem and why it matters', 'المشكلة وأهميتها'))
    h = d.text(s, 4.8, 0.9, 7.9, 1.2, t('Health information is scattered, and the patient has the weakest tools to keep it',
                                          'المعلومات الصحية متفرقة، والمريض أضعف من يملك أدوات حفظها'), size=28, bold=True)
    cards = [(t('Scattered records', 'سجلات متفرقة'), t('Paper reports, phone photos, files on several devices, and memory.',
                                                       'تقارير ورقية وصور على الهاتف وملفات على أجهزة عدة، والذاكرة.')),
             (t('Short consultations', 'استشارات قصيرة'), t('Hard to recall every condition, medication and earlier result.',
                                                           'يصعب تذكّر كل حالة ودواء ونتيجة سابقة.')),
             (t('Little control', 'سيطرة محدودة'), t('Whole files are handed over, with no say in what is seen or for how long.',
                                                    'تُسلَّم الملفات كاملة دون تحكم فيما يُعرض أو في مدة عرضه.'))]
    cs = []
    for i, (a, b) in enumerate(cards):
        cs.append(d.box(s, 4.8 + i * 2.7, 2.5, 2.5, 3.0, fill='mint', pad=0.2, paras=[
            (str(i + 1) if not ar else digits(i + 1), dict(size=26, bold=True, color='accent', space=4)),
            (a, dict(size=18, bold=True, color='teal', space=6)), (b, dict(size=14))]))
    st = d.box(s, 4.8, 5.85, 7.9, 1.0, fill='amber', pad=0.25, anchor='middle', paras=[
        (t('Who feels it most: people with long-term conditions, older adults, and the family members who help them.',
           'الأكثر تأثرًا: أصحاب الأمراض المزمنة وكبار السن وأفراد الأسرة الذين يساعدونهم.'), dict(size=16, color='amberink'))])
    d.anim(s, *pg); d.anim(s, h); [d.anim(s, c) for c in cs]; d.anim(s, st)
    d.footer(s, x=4.8); d.finish(s, 'auto')

    # 3 ── Introduction B: overview ──────────────────────────────────────────
    s = d.new('bg', notes=t(
        "Marjea (Arabic for 'reference') gives the patient one organized, bilingual health record, helps prepare a short visit summary from it, "
        "and shares only what the patient approves through a temporary QR code. Walk the flow left to right: record, reviewed summary, temporary QR share, "
        "clinician read-only view. Marjea organizes and informs. It does not diagnose, prescribe or change a dose. Close by naming the intended users, "
        "and repeat that this is an academic prototype with synthetic data.",
        "«مرجع» يمنح المريض سجلًا صحيًا واحدًا منظمًا وثنائي اللغة، ويساعده على إعداد ملخص قصير للزيارة منه، ثم يشارك ما يعتمده المريض فقط عبر رمز QR مؤقت. "
        "نشرح المسار: السجل، ثم الملخص المراجَع، ثم المشاركة المؤقتة برمز QR، ثم عرض الطبيب للقراءة فقط. «مرجع» ينظّم ويُعلِم ولا يشخّص ولا يصف دواءً ولا يغيّر جرعة. "
        "نختم بذكر المستفيدين ونؤكد أنه نموذج أكاديمي ببيانات تجريبية."))
    d.title(s, t('Marjea: one record the patient owns', 'مرجع: سجل واحد يملكه المريض'))
    aim = d.text(s, 0.7, 1.45, 11.9, 1.0, t(
        'Aim: help patients arrive at every consultation with a clear, trustworthy, up-to-date history that they own, understand and control, in Arabic or English.',
        'الهدف: أن يصل المريض إلى كل استشارة بتاريخ صحي واضح وموثوق ومحدَّث، يملكه ويفهمه ويتحكم فيه، بالعربية أو الإنجليزية.'),
        size=18, color='muted')
    steps = [(t('Patient record', 'سجل المريض'), t('Conditions, medications, allergies, symptoms, visits, documents', 'الحالات والأدوية والحساسيات والأعراض والزيارات والمستندات')),
             (t('Reviewed summary', 'ملخص مراجَع'), t('Built from the record; the patient edits and approves it', 'يُبنى من السجل ويعدّله المريض ويعتمده')),
             (t('Temporary QR share', 'مشاركة مؤقتة برمز QR'), t('Time-limited and revocable', 'محدودة المدة وقابلة للإلغاء')),
             (t('Clinician view', 'عرض الطبيب'), t('Read-only page, no account needed', 'صفحة للقراءة فقط دون حساب'))]
    fg = d.flow(s, steps, 0.7, 2.75, 11.9, 1.9, gap=0.5, size=15)
    users = [t('Patients with long-term care', 'مرضى الرعاية طويلة الأمد'), t('Family helpers', 'أفراد الأسرة المساعدون'),
             t('Clinicians', 'الأطباء'), t('Arabic-speaking users', 'المستخدمون الناطقون بالعربية')]
    ul = d.text(s, 0.7, 5.05, 4, 0.4, t('Intended users', 'المستفيدون'), size=14, bold=True, color='teal')
    ub = [d.box(s, 0.7 + i * 3.0, 5.45, 2.8, 0.6, fill='white', line='line', radius=0.5, pad=0.1, anchor='middle',
                paras=[(u, dict(size=14, align='center'))]) for i, u in enumerate(users)]
    bd = d.box(s, 0.7, 6.3, 11.9, 0.52, fill='teal', radius=0.5, pad=0.2, anchor='middle', paras=[
        (t('Academic prototype · synthetic demonstration data only · not a substitute for clinical judgment',
           'نموذج أكاديمي أولي · بيانات تجريبية فقط · لا يغني عن حكم الطبيب'), dict(size=14, color='white', bold=True, align='center'))])
    d.anim(s, aim)
    for g in fg: d.anim(s, *g)
    d.anim(s, ul, *ub); d.anim(s, bd)
    d.footer(s); d.finish(s, 'click')

    # 4 ── Analysis A ───────────────────────────────────────────────────────
    s = d.new('white', section=True, notes=t(
        "We reviewed four existing tools: Apple Health, MyChart, Patients Know Best and Fasten OnPrem. They share a pattern: the stronger the record, "
        "the more it depends on a platform or an organization. None of the reviewed material presents the whole path from scattered documents to a short, approved, "
        "Arabic or English summary shared for a limited time. 'Not found' in the reviewed sources does not prove absence. From this we derived the user needs on the right.",
        "راجعنا أربعة أنظمة قائمة: Apple Health وMyChart وPatients Know Best وFasten OnPrem. يجمعها نمط واحد: كلما قوي السجل زاد اعتماده على منصة أو مؤسسة. "
        "ولم تعرض المصادر المراجَعة المسار الكامل من المستندات المتفرقة إلى ملخص قصير معتمد بالعربية أو الإنجليزية يُشارك لمدة محدودة، علمًا بأن عدم ورود ميزة في المصادر لا يثبت غيابها. "
        "ومن ذلك استخلصنا احتياجات المستخدم الموضحة على الجانب."))
    pg = d.panel(s, 2, t('Analysis', 'التحليل'), t('Gaps in existing tools and what patients need', 'فجوات الأدوات القائمة وما يحتاجه المريض'))
    h1 = d.text(s, 4.8, 0.75, 3.7, 0.5, t('Existing tools', 'الأدوات القائمة'), size=22, bold=True, color='teal')
    ex = [('Apple Health', t('Tied to one phone platform', 'مرتبط بمنصة هاتف واحدة')),
          ('MyChart', t('Needs a participating organization', 'يتطلب مؤسسة مشاركة')),
          ('Patients Know Best', t('Built around organizations', 'قائم على المؤسسات')),
          ('Fasten OnPrem', t('Needs self-hosting skills', 'يتطلب مهارة الاستضافة الذاتية'))]
    exb = [d.box(s, 4.8, 1.45 + i * 1.3, 3.7, 1.15, fill='bg', line='line', pad=0.2, anchor='middle',
                 paras=[(a, dict(size=16, bold=True, space=2)), (b, dict(size=14, color='muted'))]) for i, (a, b) in enumerate(ex)]
    h2 = d.text(s, 8.9, 0.75, 3.8, 0.5, t('What patients need', 'ما يحتاجه المريض'), size=22, bold=True, color='teal')
    nd = [t('Everything in one place', 'كل شيء في مكان واحد'), t('Fast search in Arabic or English', 'بحث سريع بالعربية أو الإنجليزية'),
          t('A short summary they can correct', 'ملخص قصير يمكن تصحيحه'), t('Sharing they control, and can take back', 'مشاركة يتحكمون بها ويمكن سحبها'),
          t('The source of every item', 'معرفة مصدر كل معلومة')]
    ndb = [d.box(s, 8.9, 1.45 + i * 1.04, 3.8, 0.9, fill='mint', pad=0.2, anchor='middle',
                 paras=[(f'{digits(i + 1)}  ·  {v}', dict(size=15, color='teal', bold=True))]) for i, v in enumerate(nd)]
    d.anim(s, *pg); d.anim(s, h1, *exb); d.anim(s, h2, *ndb)
    d.footer(s, x=4.8); d.finish(s, 'auto')

    # 5 ── Analysis B: journey + scope + requirements ───────────────────────
    s = d.new('bg', notes=t(
        "The main patient journey: record information, upload documents, review the suggestions read from them, prepare a summary, approve it, and share it by QR. "
        "Scope: the patient side of keeping, preparing and sharing health information. Not in scope: diagnosis, treatment advice, clinician or clinic accounts, hospital-system integration, "
        "and any claim of regulatory compliance. The requirement specification (version 1.2) holds 62 functional requirements: 50 implemented, 4 built but needing an AI provider that has not yet been run, "
        "2 built but needing clinical review of their wording, and 6 not provided (future work).",
        "رحلة المريض الرئيسية: تسجيل المعلومات، رفع المستندات، مراجعة المقترحات المقروءة منها، إعداد الملخص، اعتماده، ثم مشاركته برمز QR. "
        "النطاق: جانب المريض في حفظ المعلومات الصحية وتحضيرها ومشاركتها. وخارج النطاق: التشخيص ونصائح العلاج وحسابات الأطباء والعيادات والتكامل مع أنظمة المستشفيات وأي ادعاء بالامتثال لوائح صحية. "
        "وتضم مواصفات المتطلبات (الإصدار ١٫٢) اثنين وستين متطلبًا وظيفيًا: نُفّذ خمسون، ويحتاج أربعة إلى مزوّد ذكاء اصطناعي لم يُجرَّب بعد، ويحتاج اثنان إلى مراجعة سريرية، وستة غير مقدَّمة وأُجّلت للعمل المستقبلي."))
    d.title(s, t('The patient journey and the scope', 'رحلة المريض والنطاق'))
    js = [t('Record', 'تسجيل'), t('Upload documents', 'رفع المستندات'), t('Review suggestions', 'مراجعة المقترحات'),
          t('Prepare summary', 'تحضير الملخص'), t('Approve', 'اعتماد'), t('Share by QR', 'مشاركة برمز QR')]
    jf = d.flow(s, js, 0.7, 1.55, 11.9, 1.0, gap=0.4, size=14, fill='teal', col='white')
    for g in jf:
        g[-1].text_frame.paragraphs[0].runs[0].font.color.rgb = rgb('white')
    col_w = 3.75
    c1 = d.box(s, 0.7, 3.0, col_w, 3.35, fill='white', line='line', pad=0.25, paras=[
        (t('In scope', 'داخل النطاق'), dict(size=18, bold=True, color='teal', space=8)),
        (t('Patient-side record, preparation and sharing', 'جانب المريض: السجل والتحضير والمشاركة'), dict(size=14, space=7)),
        (t('Responsive Arabic and English web app', 'تطبيق ويب متجاوب بالعربية والإنجليزية'), dict(size=14, space=7)),
        (t('Read-only, printable clinician page', 'صفحة طبيب للقراءة والطباعة فقط'), dict(size=14, space=7)),
        (t('API, database and automated tests', 'واجهة برمجية وقاعدة بيانات واختبارات آلية'), dict(size=14))])
    c2 = d.box(s, 0.7 + col_w + 0.3, 3.0, col_w, 3.35, fill='white', line='line', pad=0.25, paras=[
        (t('Out of scope', 'خارج النطاق'), dict(size=18, bold=True, color='amberink', space=8)),
        (t('No diagnosis, triage or treatment advice', 'لا تشخيص ولا فرز ولا نصائح علاج'), dict(size=14, space=7)),
        (t('No clinician or clinic accounts', 'لا حسابات للأطباء أو العيادات'), dict(size=14, space=7)),
        (t('No hospital-system import or export', 'لا استيراد من أنظمة المستشفيات أو تصدير إليها'), dict(size=14, space=7)),
        (t('No regulatory compliance claimed', 'لا ادعاء بالامتثال لأي لائحة صحية'), dict(size=14))])
    sx = 0.7 + 2 * (col_w + 0.3)
    c3 = d.box(s, sx, 3.0, 12.6 - sx + 0.1, 3.35, fill='mint', pad=0.25, paras=[
        (t('Functional requirements', 'المتطلبات الوظيفية'), dict(size=18, bold=True, color='teal', space=6)),
        (digits(62), dict(size=44, bold=True, color='teal', space=2)),
        (t('50 implemented', f'{digits(50)} منفّذ'), dict(size=14, space=4)),
        (t('4 need an AI provider', f'{digits(4)} تحتاج مزوّد ذكاء اصطناعي'), dict(size=14, space=4)),
        (t('2 need clinical review', f'{digits(2)} تحتاج مراجعة سريرية'), dict(size=14, space=4)),
        (t('6 future work', f'{digits(6)} عمل مستقبلي'), dict(size=14))])
    for g in jf: d.anim(s, *g)
    d.anim(s, c1); d.anim(s, c2); d.anim(s, c3)
    d.footer(s); d.finish(s, 'click')

    # 6 ── Frontend A: bilingual ───────────────────────────────────────────
    s = d.new('white', section=True, notes=t(
        "The interface is bilingual. Arabic is the native experience, with a full right-to-left layout; English is left-to-right, and the English text tree has exactly the same keys as the Arabic one, "
        "checked by a test. Switching language does not reset a form. The same screen is shown in both languages here. The application is mobile first, installable, and has light and dark themes. "
        "Offline, only the interface shell opens and health data is never cached.",
        "الواجهة ثنائية اللغة. العربية هي التجربة الأصلية بتخطيط كامل من اليمين إلى اليسار، والإنجليزية من اليسار إلى اليمين، وشجرة النصوص الإنجليزية تطابق العربية في المفاتيح تمامًا ويتحقق من ذلك اختبار آلي. "
        "تبديل اللغة لا يمسح نموذجًا قيد التعبئة. نعرض هنا الشاشة نفسها بالعربية والإنجليزية. التطبيق مصمم للهاتف أولًا ويمكن تثبيته، وله سمتان فاتحة وداكنة. "
        "وعند انقطاع الاتصال تُفتح واجهة التطبيق فقط ولا تُخزَّن أي بيانات صحية."))
    pg = d.panel(s, 3, t('Frontend', 'الواجهة الأمامية'), t('Bilingual, right-to-left, responsive', 'ثنائية اللغة، من اليمين إلى اليسار، ومتجاوبة'))
    # screenshots: AR deck shows Arabic first (right), EN deck shows English first (left)
    homeA = shots('ar')['home']; homeE = shots('en')['home']
    d.S['home_ar'], d.S['home_en'] = homeA, homeE
    pw = 3.95
    first, second = ('home_en', 'home_ar') if not ar else ('home_ar', 'home_en')
    p1 = d.pic(s, first, 4.8, 0.9, pw); p2 = d.pic(s, second, 4.8 + pw + 0.2, 0.9, pw)
    ph = p1.h_in
    c1 = d.text(s, 4.8, 0.9 + ph + 0.12, pw, 0.4, t('English · left-to-right', 'العربية · من اليمين إلى اليسار'), size=13, color='muted')
    c2 = d.text(s, 4.8 + pw + 0.2, 0.9 + ph + 0.12, pw, 0.4, t('Arabic · right-to-left', 'الإنجليزية · من اليسار إلى اليمين'), size=13, color='muted')
    feats = [t('Arabic-first, full right-to-left', 'عربية أولًا بتخطيط كامل من اليمين إلى اليسار'),
             t('Same text keys in both languages', 'مفاتيح نصوص متطابقة في اللغتين'),
             t('Mobile-first, installable', 'للهاتف أولًا وقابل للتثبيت'),
             t('Light and dark themes', 'سمة فاتحة وسمة داكنة')]
    fb = [d.box(s, 4.8 + (i % 2) * 4.15, 4.95 + (i // 2) * 0.85, 3.95, 0.7, fill='mint', radius=0.5, pad=0.15, anchor='middle',
                paras=[(f, dict(size=14, bold=True, color='teal', align='center'))]) for i, f in enumerate(feats)]
    d.anim(s, *pg); d.anim(s, p1, c1); d.anim(s, p2, c2)
    for b in fb: d.anim(s, b)
    d.footer(s, x=4.8); d.finish(s, 'auto')

    # 7 ── Frontend B: journey screens ──────────────────────────────────────
    s = d.new('bg', notes=t(
        "Three screens from the patient journey. First, the timeline: built automatically from the record, read-only, and each event shows where it came from. "
        "Second, the visit summary: the patient edits and approves it, and an approved summary turns back into a draft if it changes. "
        "Third, the clinician view: read-only, printable, and it needs no account. All data on these screens is synthetic.",
        "ثلاث شاشات من رحلة المريض. الأولى الخط الزمني: يُبنى تلقائيًا من السجل وللقراءة فقط، وكل حدث يبيّن مصدره. "
        "الثانية ملخص الزيارة: يعدّله المريض ويعتمده، وإذا تغيّر بعد الاعتماد عاد إلى مسودة. "
        "الثالثة عرض الطبيب: للقراءة والطباعة فقط ولا يحتاج حسابًا. جميع البيانات في هذه الشاشات تجريبية."))
    d.title(s, t('Key screens along the patient journey', 'أبرز الشاشات في رحلة المريض'))
    items = [('timeline', t('Timeline', 'الخط الزمني'), t('Built from the record; every event shows its source', 'يُبنى من السجل، وكل حدث يعرض مصدره')),
             ('prep', t('Visit summary', 'ملخص الزيارة'), t('The patient edits and approves it before sharing', 'يعدّله المريض ويعتمده قبل المشاركة')),
             ('clin', t('Clinician view', 'عرض الطبيب'), t('Read-only and printable, no account needed', 'للقراءة والطباعة فقط دون حساب'))]
    pw = 3.8
    for i, (k, head, cap) in enumerate(items):
        x = 0.7 + i * (pw + 0.35)
        p = d.pic(s, k, x, 1.6, pw)
        # keep all three at same height: crops share ratio ~1.3
        h_ = d.text(s, x, 1.6 + p.h_in + 0.2, pw, 0.4, f'{digits(i + 1)}  ·  {head}', size=18, bold=True, color='teal')
        c_ = d.text(s, x, 1.6 + p.h_in + 0.62, pw, 0.8, cap, size=14, color='muted')
        d.anim(s, p, h_, c_)
    sb = d.box(s, 0.7, 6.2, 11.9, 0.55, fill='teal', radius=0.5, pad=0.2, anchor='middle', paras=[(t('All screens show synthetic demonstration data only', 'جميع الشاشات تعرض بيانات تجريبية فقط'), dict(size=14, color='white', bold=True, align='center'))])
    d.anim(s, sb)
    d.footer(s); d.finish(s, 'click')

    # 8 ── AI A ─────────────────────────────────────────────────────────────
    s = d.new('white', section=True, notes=t(
        "The AI is an optional helper, not part of the record's authority. It is off until the patient switches it on. "
        "It can search the patient's record and answer with sources, guide symptom capture one question at a time, and suggest facts read from an uploaded document. "
        "It never diagnoses, recommends treatment, changes a dose, or writes to the record; it has no write tools. "
        "Be honest about status: some features need an external AI provider (Anthropic or Gemini). The integration is written but has not yet been run against a live provider. "
        "With no provider configured the assistant says it is not connected, and record search, guided symptom capture, summary drafting and sharing still work.",
        "الذكاء الاصطناعي مساعد اختياري وليس مرجعًا للسجل، ويبقى مغلقًا حتى يفعّله المريض. يمكنه البحث في سجل المريض والإجابة مع ذكر المصادر، وتوجيه تسجيل الأعراض سؤالًا بسؤال، واقتراح معلومات مقروءة من مستند مرفوع. "
        "ولا يشخّص ولا يوصي بعلاج ولا يغيّر جرعة ولا يكتب في السجل، فليست لديه أدوات كتابة. "
        "ونكون صريحين بشأن الحالة: بعض الميزات تحتاج مزوّد ذكاء اصطناعي خارجيًا (Anthropic أو Gemini)، والتكامل مكتوب لكنه لم يُجرَّب بعد على مزوّد فعلي. "
        "وعند عدم ضبط مزوّد يعلن المساعد أنه غير متصل، وتبقى ميزات البحث في السجل وتوجيه الأعراض وصياغة الملخص والمشاركة تعمل."))
    pg = d.panel(s, 4, t('AI', 'الذكاء الاصطناعي'), t('Optional, bounded, reviewed by the patient', 'اختياري، محدود الدور، ويراجعه المريض'))
    can = d.box(s, 4.8, 0.8, 3.85, 3.9, fill='mint', pad=0.25, paras=[
        (t('What it can do', 'ما يستطيع فعله'), dict(size=20, bold=True, color='teal', space=10)),
        (t('Search the patient\'s own record', 'البحث في سجل المريض نفسه'), dict(size=15, space=8)),
        (t('Answer with cited sources', 'الإجابة مع ذكر المصادر'), dict(size=15, space=8)),
        (t('Guide symptom capture step by step', 'توجيه تسجيل الأعراض خطوة بخطوة'), dict(size=15, space=8)),
        (t('Suggest facts read from a document', 'اقتراح معلومات مقروءة من مستند'), dict(size=15))])
    cant = d.box(s, 8.85, 0.8, 3.85, 3.9, fill='amber', pad=0.25, paras=[
        (t('What it never does', 'ما لا يفعله أبدًا'), dict(size=20, bold=True, color='amberink', space=10)),
        (t('Diagnose', 'التشخيص'), dict(size=15, color='amberink', space=8)),
        (t('Recommend treatment', 'التوصية بعلاج'), dict(size=15, color='amberink', space=8)),
        (t('Change a medication dose', 'تغيير جرعة دواء'), dict(size=15, color='amberink', space=8)),
        (t('Write to the record', 'الكتابة في السجل'), dict(size=15, color='amberink'))])
    nb = d.box(s, 4.8, 5.0, 7.9, 1.6, fill='deep', pad=0.28, anchor='middle', paras=[
        (t('Optional and honest about availability', 'اختياري وصريح بشأن توفره'), dict(size=17, bold=True, color='accent', space=5)),
        (t('Off until the patient switches it on. Some features need an external AI provider; with none configured, the assistant says it is not connected and the rest of Marjea keeps working.',
           'مغلق حتى يفعّله المريض. بعض الميزات تحتاج مزوّد ذكاء اصطناعي خارجيًا؛ وعند عدم ضبط مزوّد يعلن المساعد أنه غير متصل وتواصل بقية ميزات مرجع عملها.'),
         dict(size=14, color='white'))])
    d.anim(s, *pg); d.anim(s, can); d.anim(s, cant); d.anim(s, nb)
    d.footer(s, x=4.8); d.finish(s, 'auto')

    # 9 ── AI B: confirmation + grounding ───────────────────────────────────
    s = d.new('bg', notes=t(
        "Document reading: nothing is read until the patient confirms that specific file. The results appear as machine readings, not confirmed, with page and passage. "
        "Each suggestion can be added to the record or dismissed; only a confirmed suggestion becomes a health entry, and it keeps its source document. The original file always stays unchanged. "
        "Assistant answers must cite sources from the record or say 'not recorded'; an answer without a valid citation becomes 'not found'. "
        "Requests about emergencies, diagnosis, treatment or dose changes get fixed answers before any model is called, and an unsafe model reply is replaced by a fixed refusal. "
        "Only a short text summary of the record is sent to a provider, with no name, national ID or contact details. The wording of the safety messages has not yet been reviewed by a clinician. "
        "The screenshot below shows the assistant honestly reporting that no provider is connected.",
        "قراءة المستندات: لا يُقرأ شيء قبل أن يؤكد المريض ذلك الملف تحديدًا. تظهر النتائج «قراءة آلية غير مؤكدة» مع رقم الصفحة والمقطع. "
        "ويمكن إضافة كل اقتراح إلى السجل أو تجاهله، ولا يتحول إلى إدخال صحي إلا بعد تأكيد المريض، ويحتفظ بمستنده المصدر، ويبقى الملف الأصلي كما هو. "
        "وعلى إجابات المساعد أن تذكر مصادر من السجل أو تقول «غير مسجَّل»؛ والإجابة بلا مصدر صالح تصبح «لم يُعثر عليه». "
        "وتُجاب طلبات الطوارئ والتشخيص والعلاج وتغيير الجرعة بردود ثابتة قبل استدعاء أي نموذج، ويُستبدل أي رد غير آمن من النموذج برفض ثابت. "
        "ولا يُرسل إلى المزوّد إلا ملخص نصي قصير من السجل دون اسم أو رقم قومي أو بيانات اتصال. ولم تُراجَع صياغة رسائل السلامة سريريًا بعد. "
        "وتُظهر لقطة الشاشة السفلية المساعد وهو يعلن بصدق أنه غير متصل بمزوّد."))
    d.title(s, t('Suggestions need the patient\'s confirmation', 'المقترحات تحتاج إلى تأكيد المريض'), w=12)
    steps = [t('Patient confirms the file', 'يؤكد المريض الملف'), t('Unconfirmed reading', 'قراءة غير مؤكدة'),
             t('Patient reviews each one', 'يراجع المريض كل مقترح'), t('Add to record or dismiss', 'إضافة إلى السجل أو تجاهل')]
    fg = d.flow(s, steps, 0.7, 1.5, 6.9, 1.15, gap=0.3, size=12, fill='mint', pad=0.07)
    rules = [t('Answers cite the record, or say "not recorded"', 'الإجابات تستند إلى السجل أو تقول «غير مسجَّل»'),
             t('Fixed answers for emergencies, diagnosis, treatment and dose requests, before any model is called', 'ردود ثابتة لطلبات الطوارئ والتشخيص والعلاج والجرعات قبل استدعاء أي نموذج'),
             t('Unsafe model replies are replaced by a fixed refusal', 'أي رد غير آمن من النموذج يُستبدل برفض ثابت'),
             t('Only a short text summary is sent: no name, ID or contact details', 'يُرسل ملخص نصي قصير فقط: دون اسم أو رقم قومي أو بيانات اتصال')]
    rb = [d.box(s, 0.7, 3.0 + i * 0.95, 6.9, 0.82, fill='white', line='line', pad=0.2, anchor='middle',
                paras=[(r, dict(size=14))]) for i, r in enumerate(rules)]
    pa = d.pic(s, 'review', 8.0, 1.5, 4.6)
    ca = d.text(s, 8.0, 1.5 + pa.h_in + 0.08, 4.6, 0.3, t('Machine readings stay unconfirmed until the patient acts', 'القراءات الآلية تبقى غير مؤكدة حتى يتصرف المريض'), size=12, color='muted')
    pb = d.pic(s, 'assist', 8.0, 1.5 + pa.h_in + 0.5, 4.6)
    cb = d.text(s, 8.0, 1.5 + pa.h_in + 0.5 + pb.h_in + 0.08, 4.6, 0.3, t('With no provider, the assistant says it is not connected', 'عند غياب المزوّد يعلن المساعد أنه غير متصل'), size=12, color='muted')
    for g in fg: d.anim(s, *g)
    for b in rb: d.anim(s, b)
    d.anim(s, pa, ca); d.anim(s, pb, cb)
    d.footer(s); d.finish(s, 'click')

    # 10 ── Backend A: architecture ─────────────────────────────────────────
    s = d.new('white', section=True, notes=t(
        "A simple three-tier picture. The React web app talks to a Node.js and Express API. The API stores records in PostgreSQL and files in protected storage outside the public web folder. "
        "An external AI provider is optional and sits behind an interface chosen by configuration. Patient data ownership: every private query is filtered by the signed-in patient's profile, "
        "and a row belonging to another patient answers 404. Uploads are PDF, PNG or JPEG up to 4 MB, checked from the file content, stored under random names and served only through authorized routes. "
        "Safety rules run on the server, not in the browser. Database changes are versioned migrations with rollbacks.",
        "صورة بسيطة من ثلاث طبقات. تطبيق React يتصل بواجهة برمجية مبنية بـ Node.js وExpress. وتحفظ الواجهة السجلات في PostgreSQL والملفات في تخزين محمي خارج المجلد العام للموقع. "
        "ومزوّد الذكاء الاصطناعي الخارجي اختياري ويقع خلف واجهة تُحدَّد بالإعدادات. ملكية بيانات المريض: كل استعلام خاص يُصفّى بملف المريض المسجَّل دخوله، ويُجاب بـ ٤٠٤ عن أي صف يخص مريضًا آخر. "
        "والملفات المقبولة PDF وPNG وJPEG حتى ٤ ميغابايت، يُتحقق من نوعها من محتواها، وتُخزَّن بأسماء عشوائية وتُقدَّم عبر مسارات مصرّح بها فقط. "
        "وتعمل قواعد السلامة على الخادم لا في المتصفح، وتتم تغييرات قاعدة البيانات عبر ترحيلات مؤرشفة قابلة للتراجع."))
    pg = d.panel(s, 5, t('Backend', 'الخادم'), t('API, data, documents and patient ownership', 'الواجهة البرمجية والبيانات والمستندات وملكية المريض'))
    web = d.box(s, 4.8, 0.9, 2.3, 1.45, fill='mint', pad=0.15, anchor='middle', paras=[
        (t('Web app', 'تطبيق الويب'), dict(size=16, bold=True, color='teal', align='center', space=3)), ('React', dict(size=14, align='center'))])
    ar1 = d.arrow(s, 7.2, 1.45, 0.3, 0.34)
    api = d.box(s, 7.6, 0.9, 2.3, 1.45, fill='teal', pad=0.15, anchor='middle', paras=[
        (t('API', 'الواجهة البرمجية'), dict(size=16, bold=True, color='white', align='center', space=3)), ('Node.js + Express', dict(size=14, color='white', align='center'))])
    ar2 = d.arrow(s, 10.0, 1.45, 0.3, 0.34)
    db = d.box(s, 10.4, 0.9, 2.3, 0.65, fill='mint', pad=0.1, anchor='middle', paras=[('PostgreSQL', dict(size=15, bold=True, color='teal', align='center'))])
    fs = d.box(s, 10.4, 1.7, 2.3, 0.65, fill='mint', pad=0.1, anchor='middle', paras=[(t('Protected files', 'ملفات محمية'), dict(size=14, bold=True, color='teal', align='center'))])
    ai = d.box(s, 7.6, 2.75, 2.3, 0.8, fill=None, line='accent', dash=True, pad=0.1, anchor='middle', paras=[
        (t('AI provider (optional)', 'مزوّد ذكاء اصطناعي (اختياري)'), dict(size=13, bold=True, color='teal', align='center'))])
    notes = [(t('Patient data ownership', 'ملكية بيانات المريض'), t('Every private request is scoped to the signed-in patient. Another patient\'s record answers 404.', 'كل طلب خاص مقيَّد بالمريض المسجَّل دخوله، ويُجاب بـ ٤٠٤ عن سجل مريض آخر.')),
             (t('Document handling', 'التعامل مع المستندات'), t('PDF, PNG or JPEG up to 4 MB, type checked from the bytes, random names, served only through authorized routes.', 'PDF أو PNG أو JPEG حتى ٤ ميغابايت، يُتحقق من النوع من المحتوى، بأسماء عشوائية، وتُقدَّم عبر مسارات مصرّح بها فقط.')),
             (t('Rules on the server', 'القواعد على الخادم'), t('Safety rules and AI checks are enforced server-side, never in the browser.', 'قواعد السلامة وفحوص الذكاء الاصطناعي تُطبَّق على الخادم لا في المتصفح.'))]
    nbx = [d.box(s, 4.8 + i * 2.7, 3.95, 2.5, 2.75, fill='bg', line='line', pad=0.2, paras=[
        (a, dict(size=15, bold=True, color='teal', space=6)), (b, dict(size=13))]) for i, (a, b) in enumerate(notes)]
    d.anim(s, *pg); d.anim(s, web); d.anim(s, ar1, api); d.anim(s, ar2, db, fs); d.anim(s, ai)
    for b in nbx: d.anim(s, b)
    d.footer(s, x=4.8); d.finish(s, 'click')

    # 11 ── Backend B: QR sharing ───────────────────────────────────────────
    s = d.new('bg', notes=t(
        "The sharing flow. Only an approved summary can be shared, after a preview and explicit confirmation. The share holds a frozen copy, so later edits never change it. "
        "The link uses a 256-bit random token; only its SHA-256 hash is stored, and the token travels in the URL fragment, which is not sent to the server. "
        "It is shown once as a QR code and a link. The clinician opens a read-only, printable page with no account. Expiry and revocation take effect on the very next request, which answers 410. "
        "The patient sees an access history: each view, document open and denied attempt, with time and device class, never the content. The frozen copy of an ended share is erased one day later. "
        "Public share endpoints are rate-limited.",
        "مسار المشاركة. لا يُشارَك إلا ملخص معتمد، بعد المعاينة والتأكيد الصريح. تحتفظ المشاركة بنسخة مجمَّدة فلا تغيّرها التعديلات اللاحقة. "
        "ويستخدم الرابط رمزًا عشوائيًا من ٢٥٦ بت، ولا يُخزَّن منه إلا تجزئة SHA-256، ويسافر الرمز في جزء الرابط الذي لا يُرسل إلى الخادم. "
        "ويُعرض مرة واحدة برمز QR ورابط. يفتح الطبيب صفحة للقراءة والطباعة فقط دون حساب. وتسري مدة الانتهاء والإلغاء فورًا عند الطلب التالي الذي يُجاب عنه بالرمز ٤١٠. "
        "ويرى المريض سجل الوصول: كل عرض وفتح مستند ومحاولة مرفوضة مع الوقت ونوع الجهاز دون المحتوى. وتُمحى النسخة المجمَّدة بعد يوم من انتهاء المشاركة. وتخضع نقاط المشاركة العامة لحدّ معدّل الطلبات."))
    d.title(s, t('Temporary, revocable QR sharing', 'المشاركة المؤقتة القابلة للإلغاء برمز QR'), w=12)
    st = [(t('Approved summary', 'ملخص معتمد')), (t('Frozen copy', 'نسخة مجمَّدة')),
          (t('Unguessable token', 'رمز يصعب تخمينه'), t('256 random bits; only the hash is stored', '٢٥٦ بت عشوائي؛ تُخزَّن التجزئة فقط')),
          (t('QR code + link', 'رمز QR ورابط'), t('Shown once', 'يظهر مرة واحدة')),
          (t('Read-only page', 'صفحة للقراءة فقط'), t('No clinician account', 'دون حساب للطبيب'))]
    fg = d.flow(s, st, 0.7, 1.4, 11.9, 1.45, gap=0.38, size=14, fill='mint')
    pq = d.pic(s, 'qr', 0.7, 3.3, 4.6)
    cq = d.text(s, 0.7, 3.3 + pq.h_in + 0.08, 4.6, 0.3, t('Share dialog: QR code, expiry time and Revoke now', 'نافذة المشاركة: رمز QR ووقت الانتهاء وزر الإلغاء'), size=12, color='muted')
    sg = [(t('Read-only', 'للقراءة فقط'), t('Approved content only; documents only if granted', 'المحتوى المعتمد فقط؛ والمستندات إن مُنحت')),
          (t('Expiry and revocation', 'الانتهاء والإلغاء'), t('Immediate; the next request answers 410', 'فوريان؛ والطلب التالي يُجاب بالرمز ٤١٠')),
          (t('Access history', 'سجل الوصول'), t('Each view and denied attempt, never the content', 'كل عرض ومحاولة مرفوضة، دون المحتوى')),
          (t('Frozen copy erased', 'محو النسخة المجمَّدة'), t('One day after the share ends', 'بعد يوم من انتهاء المشاركة'))]
    sb = [d.box(s, 6.0 + (i % 2) * 3.45, 3.3 + (i // 2) * 1.75, 3.25, 1.6, fill='white', line='line', pad=0.2, paras=[
        (a, dict(size=15, bold=True, color='teal', space=5)), (b, dict(size=13))]) for i, (a, b) in enumerate(sg)]
    for g in fg: d.anim(s, *g)
    d.anim(s, pq, cq)
    for b in sb: d.anim(s, b)
    d.footer(s); d.finish(s, 'click')

    # 12 ── Conclusion ──────────────────────────────────────────────────────
    s = d.new('deep', notes=t(
        "Summarize in four sentences. Marjea gives the patient one bilingual record they own. The patient prepares and approves a summary and shares it through a temporary, revocable QR code. "
        "AI is optional, bounded and always reviewed by the patient. The system is built with React, Node.js with Express and PostgreSQL, with automated tests for data isolation, sharing and safety rules; "
        "full test results will be reported in the final version of the book. Repeat the prototype caveat, name the next steps, then thank the audience and the supervisors.",
        "نلخّص في أربع جمل. «مرجع» يمنح المريض سجلًا واحدًا ثنائي اللغة يملكه. يحضّر المريض ملخصًا ويعتمده ويشاركه عبر رمز QR مؤقت قابل للإلغاء. "
        "والذكاء الاصطناعي اختياري ومحدود الدور ويراجع المريض مخرجاته دائمًا. بُني النظام بـ React وNode.js مع Express وPostgreSQL، وتغطيه اختبارات آلية لعزل البيانات والمشاركة وقواعد السلامة، "
        "وستُعرض نتائج الاختبار الكاملة في النسخة النهائية من الكتاب. نكرر التنبيه بأنه نموذج أولي، ونذكر الخطوات التالية، ثم نشكر الحضور والمشرفين."))
    d.text(s, 0.9, 0.6, 11, 0.9, t('Key takeaways', 'الخلاصة'), size=36, bold=True, color='white')
    tk = [(t('Patient-owned', 'يملكه المريض'), t('One bilingual record, with a source on every item', 'سجل واحد ثنائي اللغة، لكل معلومة فيه مصدر')),
          (t('Approved, then shared', 'يُعتمد ثم يُشارَك'), t('A temporary, revocable QR copy that is read-only', 'نسخة مؤقتة قابلة للإلغاء للقراءة فقط عبر QR')),
          (t('AI with limits', 'ذكاء اصطناعي بحدود'), t('Optional, cited, never diagnoses, always patient-reviewed', 'اختياري، يذكر المصادر، لا يشخّص، ويراجعه المريض دائمًا')),
          (t('Built and tested', 'مبني ومختبَر'), t('React · Node.js + Express · PostgreSQL, with automated tests for isolation, sharing and safety', 'بُني بـ React وNode.js وExpress وPostgreSQL، مع اختبارات آلية للعزل والمشاركة والسلامة'))]
    tb = [d.box(s, 0.9 + (i % 2) * 5.9, 1.7 + (i // 2) * 2.2, 5.6, 1.95, fill='0B4D48', pad=0.28, anchor='middle', paras=[
        (a, dict(size=20, bold=True, color='accent', space=6)), (b, dict(size=15, color='white'))]) for i, (a, b) in enumerate(tk)]
    cav = d.text(s, 0.9, 6.15, 11.5, 0.8, [
        (t('Academic prototype with synthetic data. It is not a production medical system or a substitute for clinical judgment.',
           'نموذج أكاديمي أولي ببيانات تجريبية؛ وليس نظامًا طبيًا جاهزًا للاستخدام الفعلي ولا يغني عن حكم الطبيب.'), dict(size=14, color='mint2', space=4)),
        (t('Next: live AI-provider testing · clinical review of safety wording · usability study', 'الخطوات التالية: تجربة مزوّد ذكاء اصطناعي فعلي · مراجعة سريرية لصياغة رسائل السلامة · دراسة قابلية الاستخدام'), dict(size=14, color='white', bold=True))])
    for b in tb: d.anim(s, b)
    d.anim(s, cav)
    d.footer(s, dark=True); d.finish(s, 'auto')

    # 13 ── Thank you ───────────────────────────────────────────────────────
    s = d.new('deep', notes=t(
        "Close warmly: thank the professor, the audience and the two supervisors, Dr. Farag Mahmoud and Eng. Mohamed Yasser.",
        "نختم بود: نشكر الدكتور والحضور والمشرفَين د. فرج محمود وم. محمد ياسر."))
    s._trans = 'reveal'
    bg = d.box(s, 0, 0, W, H, fill='deep', shape=MSO_SHAPE.RECTANGLE, mirror=False); bg.name = 'BG'
    d.grad(bg, '0F6B60', '04302D', 315)
    orb1 = d.oval(s, -1.6, -1.8, 3.6, 'accent', 10)
    orb2 = d.oval(s, 10.8, 6.4, 4.0, 'teal', 30)
    cx_, cy_ = 10.2, 3.05                       # logo centre (LTR coordinates)
    halo2 = d.oval(s, cx_ - 2.1, cy_ - 2.1, 4.2, None, line='accent', lop=24, name='Halo2')
    halo1 = d.oval(s, cx_ - 1.5, cy_ - 1.5, 3.0, 'accent', 14, line='accent', lop=50, name='Halo1')
    lg = s.shapes.add_picture(LOGO, Inches(d.X(cx_ - 1.0, 2.0)), Inches(cy_ - 1.0), Inches(2.0), Inches(2.0)); lg.name = 'Logo'
    def chip(x, label, fill, ink):
        return d.box(s, x, 5.75, 1.7, 0.55, fill=fill, radius=0.5, pad=0.1, anchor='middle',
                     paras=[(label, dict(size=15, bold=True, color=ink, align='center'))])
    c1 = chip(7.55, t('Record', 'سجّل'), 'mint', 'teal')
    c2 = chip(9.35, t('Review', 'راجِع'), 'amber', 'amberink')
    c3 = chip(11.15, t('Share', 'شارِك'), 'accent', 'deep')
    ttx = d.text(s, 0.9, 1.7, 6.2, 2.6, [
        (t('Thank you', 'شكرًا'), dict(size=72, bold=True, color='white', space=0)),
        (t('for listening!', 'لحسن استماعكم'), dict(size=40 if not ar else 44, bold=True, color='accent'))], line=1.0)
    sb2 = d.text(s, 0.9, 4.5, 6.0, 1.2, [
        (t('With special thanks to our supervisors', 'مع خالص الشكر لمشرفينا'), dict(size=18, color='mint2', space=4)),
        (t('Dr. Farag Mahmoud · Eng. Mohamed Yasser', 'د. فرج محمود · م. محمد ياسر'), dict(size=20, bold=True, color='white'))])
    sig = d.text(s, 0.9, 6.0, 6.0, 0.9, [
        (t('Team Marjea', 'فريق مرجع'), dict(size=20, bold=True, color='white', space=3)),
        (t('Graduation Project · 2026 / 2027', 'مشروع التخرج · ٢٠٢٦ / ٢٠٢٧'), dict(size=14, color='mint2'))])
    spots = [(0.6, 0.6, .16, 'accent'), (5.8, 0.55, .22, 'amber'), (8.2, 0.45, .14, 'mint2'), (12.6, 0.7, .2, 'amber'),
             (12.7, 4.9, .14, 'accent'), (6.4, 7.05, .16, 'mint2'), (1.3, 7.0, .2, 'accent'), (12.6, 3.5, .12, 'white')]
    conf = [d.oval(s, x, y, r_, c_, 85) for x, y, r_, c_ in spots]
    for i, o in enumerate(conf):
        d.drift(s, o, [0.008, -0.01, 0.012, -0.008][i % 4], [0.02, 0.018, -0.02, -0.015][i % 4], 4 + (i % 5))
    for o, (dx, dy, du) in zip((orb1, orb2, c1, c2, c3), ((0.015, 0.02, 9), (-0.015, -0.02, 8), (0.0, -0.02, 4), (0.0, 0.02, 5), (0.0, -0.02, 6))):
        d.drift(s, o, dx, dy, du)
    d.anim(s, orb1, orb2, kind='fade')
    d.anim(s, halo2, halo1, lg, stagger=0.15)
    d.anim(s, ttx); d.anim(s, sb2); d.anim(s, sig)
    d.anim(s, c1, c2, c3, stagger=0.25)
    d.finish(s, 'auto')

    return d.prs


if __name__ == '__main__':
    for lang in ('en', 'ar'):
        out = os.path.join(HERE, f'Marjea_Presentation_{lang.upper()}.pptx')
        build(lang).save(out)
        print('saved', out)
