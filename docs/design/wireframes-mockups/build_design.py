"""Marjea wireframes + mockups (EN / AR) as editable PPTX built from vector shapes.
Hi-fi colours come from docs/../DESIGN.md / frontend/src/styles/theme.css tokens.
Run: python build_design.py  ->  Marjea_Design_Wireframes_Mockups_{EN,AR}.pptx
"""
import os, random
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import qn
from lxml import etree

HERE = os.path.dirname(os.path.abspath(__file__))
LOGO = os.path.join(HERE, '..', '..', '..', 'frontend', 'public', 'logo-mark.png')
SW, SH = 13.333, 8.333          # 16:10 slides
FW, FH = 1440, 900              # design frame (px)
FONT = 'Segoe UI'

# ---- tokens (theme.css) -------------------------------------------------
LIGHT = dict(canvas='F7F9F8', surface='FFFFFF', muted='EFF4F2', line='E1E8E6', strong='728585', ink='182B36', sub='56666F',
             primary='137C72', onprimary='FFFFFF', tint='BFE9DF', hero='0F6B60', pillbg='E6F4F1', warnbg='FBEFD6', warn='7A4B00',
             okbg='E3F3E8', ok='1C6A3C', danger='A42318', scrim='B9C8C5', field='F2F6F5')
DARK = dict(canvas='101B22', surface='182830', muted='131F26', line='2B3D43', strong='6C8486', ink='F0F5F3', sub='A8B7B8',
            primary='59C3B2', onprimary='0A1A1E', tint='203F3A', hero='0F6B60', pillbg='203F3A', warnbg='3A3120', warn='F2C978',
            okbg='1F3A2B', ok='8FDCAB', danger='FFAAA1', scrim='0A1217', field='131F26')
W_STROKE, W_TEXT, W_SUB, W_FILL, W_DARK = '9AA5A3', '3A4442', '7B8583', 'FFFFFF', 'D3D9D8'
def rgb(h): return RGBColor.from_string(h)


class Frame:
    """Draws one screen (design px) into a slide, as wireframe ('wire') or mockup ('hi')."""
    def __init__(self, prs_slide, ox, oy, width, mode, theme, rtl):
        self.s, self.ox, self.oy, self.k = prs_slide, ox, oy, width / FW
        self.mode, self.rtl = mode, rtl
        self.T = DARK if theme == 'dark' else LIGHT
        self.marks = []

    def fx(self, x, w): return FW - x - w if self.rtl else x
    def E(self, v): return Inches(v * self.k)
    def pos(self, x, y, w, h): return (Inches(self.ox + self.fx(x, w) * self.k), Inches(self.oy + y * self.k), self.E(w), self.E(h))

    # fill/line per role -------------------------------------------------
    def style(self, role):
        T, hi = self.T, self.mode == 'hi'
        table = {  # role: (hi fill, hi line, wire fill, wire line)
            'canvas': (T['canvas'], None, 'FFFFFF', W_STROKE),
            'card': (T['surface'], T['line'], W_FILL, W_STROKE),
            'sidebar': (T['surface'], T['line'], W_FILL, W_STROKE),
            'hero': (T['hero'], None, W_DARK, W_STROKE),
            'field': (T['field'], T['line'], W_FILL, W_STROKE),
            'primary': (T['primary'], None, 'BDC5C4', W_STROKE),
            'quiet': (T['surface'], T['line'], W_FILL, W_STROKE),
            'danger': (T['warnbg'], T['danger'], W_FILL, W_STROKE),
            'pill': (T['pillbg'], None, W_FILL, W_STROKE),
            'warn': (T['warnbg'], None, 'F1F3F3', W_STROKE),
            'ok': (T['okbg'], None, 'F1F3F3', W_STROKE),
            'tint': (T['tint'], None, 'ECEFEF', W_STROKE),
            'navon': (T['primary'], None, 'BDC5C4', W_STROKE),
            'icon': (T['pillbg'], None, 'E4E8E7', None),
            'modal': (T['surface'], T['line'], W_FILL, W_STROKE),
            'scrim': (T['scrim'], None, 'E8EBEB', None),
            'dark': (T['ink'], None, '4A5452', None),
            'white': ('FFFFFF', None, 'FFFFFF', W_STROKE),
            'muted': (T['muted'], T['line'], 'F4F6F6', W_STROKE),
        }
        f_hi, l_hi, f_w, l_w = table[role]
        return (f_hi, l_hi) if hi else (f_w, l_w)

    def rect(self, x, y, w, h, role='card', r=16, dash=False, name=None):
        f, l = self.style(role)
        shp = self.s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE if r else MSO_SHAPE.RECTANGLE, *self.pos(x, y, w, h))
        shp.shadow.inherit = False
        if r: shp.adjustments[0] = min(0.5, r / min(w, h))
        shp.fill.solid(); shp.fill.fore_color.rgb = rgb(f)
        if l:
            shp.line.color.rgb = rgb(l); shp.line.width = Pt(max(0.5, 1.2 * self.k * 72 / 2.6 * 0.5 + 0.4))
            if dash:
                d = etree.SubElement(shp.line._get_or_add_ln(), qn('a:prstDash')); d.set('val', 'dash')
        else:
            shp.line.fill.background()
        if name: shp.name = name
        return shp

    def circle(self, x, y, d, role='icon'):
        f, l = self.style(role)
        o = self.s.shapes.add_shape(MSO_SHAPE.OVAL, *self.pos(x, y, d, d)); o.shadow.inherit = False
        o.fill.solid(); o.fill.fore_color.rgb = rgb(f)
        if l: o.line.color.rgb = rgb(l); o.line.width = Pt(0.75)
        else: o.line.fill.background()
        return o

    def line(self, x1, y1, x2, y2, color=None, w=1.0):
        from pptx.enum.shapes import MSO_CONNECTOR
        xa, xb = (FW - x1, FW - x2) if self.rtl else (x1, x2)
        c = self.s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(self.ox + xa * self.k), Inches(self.oy + y1 * self.k),
                                        Inches(self.ox + xb * self.k), Inches(self.oy + y2 * self.k))
        c.line.color.rgb = rgb(color or (self.T['line'] if self.mode == 'hi' else W_STROKE)); c.line.width = Pt(w)
        return c

    def txt(self, x, y, w, h, text, size=15, bold=False, role='ink', align='start', anchor='top', lh=1.15, ltr=False):
        T = self.T
        cmap = {'ink': T['ink'], 'sub': T['sub'], 'primary': T['primary'], 'onprimary': T['onprimary'], 'warn': T['warn'],
                'ok': T['ok'], 'danger': T['danger'], 'white': 'FFFFFF', 'mint': 'C9E8E2'}
        color = cmap[role] if self.mode == 'hi' else (W_SUB if role == 'sub' else W_TEXT)
        bx = self.s.shapes.add_textbox(*self.pos(x, y, w, h))
        tf = bx.text_frame; tf.word_wrap = True
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        tf.vertical_anchor = {'top': MSO_ANCHOR.TOP, 'middle': MSO_ANCHOR.MIDDLE}[anchor]
        lines = text if isinstance(text, list) else [text]
        for i, ln in enumerate(lines):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            p.alignment = {'start': PP_ALIGN.RIGHT if self.rtl else PP_ALIGN.LEFT, 'center': PP_ALIGN.CENTER,
                           'end': PP_ALIGN.LEFT if self.rtl else PP_ALIGN.RIGHT}[align]
            if self.rtl and not ltr: p._p.get_or_add_pPr().set('rtl', '1')
            elif self.rtl: p._p.get_or_add_pPr().set('rtl', '0')
            p.line_spacing = lh
            r = p.add_run(); r.text = ln
            f = r.font; f.size = Pt(size * self.k * 72); f.bold = bold; f.name = FONT; f.color.rgb = rgb(color)
            rPr = r._r.get_or_add_rPr(); rPr.set('lang', 'ar-SA' if self.rtl and not ltr else 'en-US')
            if not ltr: etree.SubElement(rPr, qn('a:cs')).set('typeface', FONT)
        return bx

    def placeholder(self, x, y, w, h, label=''):
        """Image placeholder: box with a cross (wireframe) or teal hero art (mockup)."""
        if self.mode == 'hi':
            self.rect(x, y, w, h, 'hero', r=28)
            self.circle(x + w - h * 0.75 - 30, y + 30, h * 0.75, 'tint').fill.fore_color.rgb = rgb('137C72')
            self.circle(x + 40, y + h - h * 0.42 - 30, h * 0.42, 'tint').fill.fore_color.rgb = rgb('0B5D55')
            return
        self.rect(x, y, w, h, 'white', r=6)
        self.line(x, y, x + w, y + h); self.line(x, y + h, x + w, y)
        if label: self.txt(x, y + h / 2 - 12, w, 24, label, 14, role='sub', align='center')

    def mark(self, n, x, y):
        if self.mode != 'wire': return
        c = self.s.shapes.add_shape(MSO_SHAPE.OVAL, *self.pos(x, y, 30, 30)); c.shadow.inherit = False
        c.fill.solid(); c.fill.fore_color.rgb = rgb('D9480F'); c.line.color.rgb = rgb('FFFFFF'); c.line.width = Pt(1)
        tf = c.text_frame; tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER
        r = p.add_run(); r.text = str(n); r.font.size = Pt(15 * self.k * 72); r.font.bold = True; r.font.name = FONT
        r.font.color.rgb = rgb('FFFFFF')

    def logo(self, x, y, d):
        if self.mode == 'hi':
            self.s.shapes.add_picture(LOGO, *self.pos(x, y, d, d))
        else:
            self.rect(x, y, d, d, 'white', r=8)
            self.txt(x, y, d, d, 'M', d * 0.5, True, 'sub', 'center', 'middle')

    def button(self, x, y, w, text, kind='primary', h=44):
        self.rect(x, y, w, h, kind, r=999)
        self.txt(x, y, w, h, text, 15, True, 'onprimary' if kind == 'primary' else ('danger' if kind == 'danger' else 'ink'), 'center', 'middle')

    def pill(self, x, y, w, text, kind='pill', h=30, size=13):
        self.rect(x, y, w, h, kind, r=999)
        role = {'pill': 'primary', 'warn': 'warn', 'ok': 'ok'}.get(kind, 'ink')
        self.txt(x, y, w, h, text, size, True, role, 'center', 'middle')

    def field(self, x, y, w, h, text='', size=14, ltr=False):
        self.rect(x, y, w, h, 'field', r=14)
        if text: self.txt(x + 16, y, w - 32, h, text, size, False, 'sub', 'start', 'middle', ltr=ltr)

    def qr(self, x, y, d):
        n, m = 25, d / 25
        rnd = random.Random(7)
        def mod(i, j): self.rect(x + i * m, y + j * m, m + 0.6, m + 0.6, 'dark', r=0)
        for (a, b) in ((0, 0), (n - 7, 0), (0, n - 7)):
            for i in range(7):
                for j in range(7):
                    if i in (0, 6) or j in (0, 6) or (2 <= i <= 4 and 2 <= j <= 4): mod(a + i, b + j)
        for i in range(n):
            for j in range(n):
                if (i < 8 and j < 8) or (i >= n - 8 and j < 8) or (i < 8 and j >= n - 8): continue
                if rnd.random() < 0.46: mod(i, j)


# ---- app chrome -----------------------------------------------------------
def chrome(F, t, active, search=True):
    F.rect(0, 0, FW, FH, 'canvas', r=0)
    F.rect(24, 24, 260, 852, 'sidebar', r=24)
    F.logo(44, 42, 42)
    F.txt(96, 46, 150, 36, t('Marjea', 'مرجع'), 22, True, 'primary', anchor='middle')
    nav = [t('Home', 'الرئيسية'), t('My health profile', 'ملفي الصحي'), t('Timeline', 'الخط الزمني'), t('My documents', 'مستنداتي'),
           t('Visits & preparation', 'الزيارات والتحضير'), t('Assistant', 'المساعد'), t('Sharing & access history', 'المشاركة وسجل الوصول')]
    for i, n in enumerate(nav):
        y = 120 + i * 56
        if i == active: F.rect(38, y, 232, 46, 'navon', r=16)
        F.rect(52, y + 11, 24, 24, 'icon', r=7)
        F.txt(90, y, 170, 46, n, 14.5, i == active, 'onprimary' if i == active else 'ink', anchor='middle')
    F.line(40, 690, 268, 690)
    for i, n in enumerate((t('Notifications', 'الإشعارات'), t('Settings', 'الإعدادات'), t('Sign out', 'تسجيل الخروج'))):
        F.rect(52, 712 + i * 52 + 10, 24, 24, 'icon', r=7)
        F.txt(90, 712 + i * 52, 170, 44, n, 14.5, False, 'ink', anchor='middle')
    F.rect(308, 24, 1108, 64, 'sidebar', r=20)
    if search:
        F.field(420, 34, 520, 44, t('Type a word, such as pressure or insulin', 'اكتب كلمة، مثل: ضغط أو أنسولين'), 13.5)
    for i in range(3): F.circle(1020 + i * 50, 38, 36, 'icon')
    F.rect(1180, 34, 220, 44, 'pill', r=999)
    F.txt(1232, 34, 160, 44, t('Mohammed Al-Mansoor', 'محمد المنصور'), 13, True, 'ink', anchor='middle')
    F.circle(1186, 38, 36, 'primary')


def page_title(F, t, title, sub=None, y=116):
    F.txt(330, y, 700, 44, title, 30, True, 'ink', anchor='middle')
    if sub: F.txt(330, y + 46, 760, 28, sub, 15, False, 'sub')


# ---- screens (each returns notes: list of (mark_n, EN, AR)) -------------------
def s_landing(F, t):
    F.rect(0, 0, FW, FH, 'canvas', r=0)
    F.rect(40, 24, 1360, 68, 'card', r=24)
    F.logo(62, 36, 44); F.txt(116, 36, 160, 44, t('Marjea', 'مرجع'), 22, True, 'primary', anchor='middle')
    F.txt(560, 36, 130, 44, t('Workflow', 'مسار العمل'), 14.5, False, 'ink', 'center', 'middle')
    for i in range(2): F.circle(1010 + i * 48, 40, 36, 'icon')
    F.button(1110, 36, 120, t('Sign in', 'تسجيل الدخول'), 'quiet', 44)
    F.button(1246, 36, 134, t('Create account', 'إنشاء حساب'), 'primary', 44)
    F.txt(80, 190, 640, 150, t('Your whole medical history in one reference', 'تاريخك الصحي كاملًا في مرجع واحد'), 46, True, 'ink', lh=1.1)
    F.txt(80, 360, 600, 90, t('Keep your record, prepare for your visit, and share only what you approve.', 'احفظ سجلك، وجهّز لزيارتك، وشارك ما توافق عليه فقط.'), 18, False, 'sub')
    F.button(80, 480, 190, t('Create account', 'إنشاء حساب'), 'primary', 52)
    F.button(286, 480, 150, t('Sign in', 'تسجيل الدخول'), 'quiet', 52)
    F.placeholder(760, 150, 600, 420, t('Hero illustration', 'رسم توضيحي'))
    steps = [t('Record', 'سجّل'), t('Upload', 'ارفع'), t('Review', 'راجع'), t('Prepare', 'جهّز'), t('Share', 'شارك')]
    F.txt(80, 640, 600, 30, t('The five-step journey', 'الرحلة في خمس خطوات'), 18, True, 'primary')
    for i, s_ in enumerate(steps):
        F.rect(80 + i * 266, 690, 246, 150, 'card', r=20)
        F.circle(100 + i * 266, 710, 38, 'primary' if F.mode == 'hi' else 'icon')
        F.txt(100 + i * 266, 710, 38, 38, str(i + 1), 16, True, 'onprimary', 'center', 'middle')
        F.txt(100 + i * 266, 764, 200, 30, s_, 17, True, 'ink')
    F.mark(1, 1090, 0); F.mark(2, 40, 190); F.mark(3, 740, 140); F.mark(4, 60, 686)
    return [(1, 'Sign in / create account stay in the top bar on every public page', 'تسجيل الدخول وإنشاء الحساب في الشريط العلوي لكل صفحة عامة'),
            (2, 'One sentence says what Marjea is, with two clear actions', 'جملة واحدة تعرّف مرجع، مع إجراءين واضحين'),
            (3, 'Hero image: the record illustration (light and dark sets)', 'صورة الواجهة: رسم السجل (نسختان فاتحة وداكنة)'),
            (4, 'Five-step journey explains the flow before sign-up', 'رحلة الخطوات الخمس تشرح المسار قبل التسجيل')]


def s_home(F, t):
    chrome(F, t, 0)
    F.txt(330, 108, 700, 56, t('Hello Mohammed', 'أهلًا محمد'), 32, True, 'ink', anchor='middle')
    F.rect(330, 172, 1066, 230, 'hero', r=28)
    F.pill(362, 192, 150, t('Upcoming care', 'الرعاية القادمة'), 'tint', 30)
    F.rect(362, 240, 88, 88, 'tint' if F.mode == 'hi' else 'white', r=20)
    F.txt(362, 252, 88, 40, '6', 30, True, 'white' if F.mode == 'hi' else 'ink', 'center')
    F.txt(362, 292, 88, 26, t('Dec', 'ديسمبر'), 14, False, 'white' if F.mode == 'hi' else 'ink', 'center')
    F.txt(472, 246, 600, 44, t('Heart follow-up visit', 'زيارة متابعة القلب'), 30, True, 'white' if F.mode == 'hi' else 'ink', anchor='middle')
    F.txt(472, 298, 600, 28, t('6 Dec 2026  ·  In 5 days', '٦ ديسمبر ٢٠٢٦  ·  بعد ٥ أيام'), 15, False, 'mint' if F.mode == 'hi' else 'sub')
    F.rect(362, 340, 240, 46, 'white', r=999)
    F.txt(362, 340, 240, 46, t('Prepare for this visit', 'جهّز لهذه الزيارة'), 15, True, 'primary' if F.mode == 'hi' else 'ink', 'center', 'middle')
    tiles = [(t('Visit summary', 'ملخص الزيارة'), t('Choose from timeline', 'اختر من الخط الزمني')),
             (t('Ask the assistant', 'اسأل المساعد'), t('Search your record', 'ابحث في سجلك')),
             (t('Record a symptom', 'سجّل عَرَضًا'), t('Type it or say it', 'اكتبه أو انطقه')),
             (t('Add a document', 'أضف مستندًا'), t('Lab result, scan', 'نتيجة تحليل أو أشعة'))]
    for i, (a, b) in enumerate(tiles):
        x = 330 + i * 272
        F.rect(x, 424, 258, 108, 'card', r=20)
        F.rect(x + 18, 456, 46, 46, 'icon', r=12)
        F.txt(x + 78, 452, 170, 28, a, 15.5, True, 'ink'); F.txt(x + 78, 482, 170, 40, b, 13, False, 'sub')
    F.rect(330, 552, 700, 230, 'card', r=20)
    F.txt(354, 570, 400, 30, t('Blood pressure', 'ضغط الدم'), 17, True, 'ink')
    F.txt(354, 624, 300, 70, '138/88', 54, True, 'ink', anchor='middle')
    F.txt(354, 700, 640, 50, t('One reading so far. The trend appears after two.', 'قراءة واحدة حتى الآن. يظهر الاتجاه بعد قراءتين.'), 14, False, 'sub')
    F.rect(1052, 552, 344, 230, 'warn', r=20)
    F.txt(1076, 570, 300, 30, t('Waiting for you', 'في انتظارك'), 17, True, 'warn')
    F.txt(1076, 614, 300, 70, t('Suggestions waiting for you. Nothing enters your record unless you confirm it.', 'اقتراحات تنتظر مراجعتك. لا يدخل سجلك شيء إلا إذا أكدته.'), 13.5, False, 'warn')
    F.txt(1076, 710, 300, 50, t('Active share links: 1', 'روابط المشاركة النشطة: ١'), 13.5, True, 'warn')
    F.mark(1, 340, 150); F.mark(2, 640, 346); F.mark(3, 310, 410); F.mark(4, 1040, 540)
    return [(1, 'Greeting, then the next visit first', 'التحية ثم الزيارة القادمة أولًا'),
            (2, 'One filled primary action on the page', 'إجراء رئيسي واحد مملوء في الصفحة'),
            (3, 'Four shortcuts to the common tasks', 'أربعة اختصارات للمهام الشائعة'),
            (4, '"Waiting for you": suggestions and active shares; nothing joins the record unconfirmed', '«في انتظارك»: اقتراحات وروابط نشطة؛ لا شيء يدخل السجل دون تأكيد')]


def s_symptom(F, t):
    chrome(F, t, 1)
    page_title(F, t, t('Record a symptom', 'تسجيل عَرَض'), t('Type it or dictate it. Saved only when you save.', 'اكتبه أو أمله صوتيًا. لا يُحفظ إلا عندما تحفظه.'))
    F.rect(330, 214, 760, 600, 'card', r=24)
    F.txt(360, 238, 600, 24, t('What are you feeling?', 'ماذا تشعر؟'), 14.5, True, 'ink')
    F.field(360, 268, 620, 96); F.circle(996, 286, 48, 'primary' if F.mode == 'hi' else 'icon')
    for i, (a, b) in enumerate(((t('Started', 'بدأ في'), t('3 days ago', 'منذ ٣ أيام')), (t('Duration', 'المدة'), t('Hours', 'ساعات')))):
        F.txt(360 + i * 340, 392, 300, 24, a, 14.5, True, 'ink'); F.field(360 + i * 340, 420, 300, 48, b)
    F.txt(360, 494, 300, 24, t('Frequency', 'التكرار'), 14.5, True, 'ink')
    for i, v in enumerate((t('Once', 'مرة'), t('Sometimes', 'أحيانًا'), t('Often', 'كثيرًا'), t('Constant', 'مستمر'))):
        F.rect(360 + i * 156, 522, 144, 44, 'primary' if i == 1 else 'quiet', r=999)
        F.txt(360 + i * 156, 522, 144, 44, v, 14, True, 'onprimary' if i == 1 else 'ink', 'center', 'middle')
    F.txt(360, 592, 300, 24, t('Severity (1 to 10)', 'الشدة (١ إلى ١٠)'), 14.5, True, 'ink')
    for i in range(10):
        F.rect(360 + i * 62, 620, 54, 44, 'primary' if i == 4 else 'quiet', r=14)
        F.txt(360 + i * 62, 620, 54, 44, ('١٠' if i == 9 else '٠١٢٣٤٥٦٧٨٩'[i + 1]) if F.rtl else str(i + 1), 14, True,
              'onprimary' if i == 4 else 'ink', 'center', 'middle')
    F.button(360, 726, 150, t('Save symptom', 'حفظ العَرَض'), 'primary', 50)
    F.button(526, 726, 120, t('Cancel', 'إلغاء'), 'quiet', 50)
    F.rect(1112, 214, 284, 230, 'tint', r=24)
    F.txt(1134, 234, 240, 30, t('Before you save', 'قبل الحفظ'), 16, True, 'primary')
    F.txt(1134, 276, 244, 150, t('Dictation fills the field. Check numbers, dates and doses before saving.', 'الإملاء الصوتي يملأ الحقل. راجع الأرقام والتواريخ والجرعات قبل الحفظ.'), 13.5, False, 'ink')
    F.mark(1, 340, 232); F.mark(2, 1030, 268); F.mark(3, 340, 586); F.mark(4, 340, 720)
    return [(1, 'Free-text description first; short labelled fields below', 'وصف حر أولًا، وحقول قصيرة معنونة تحته'),
            (2, 'Voice dictation fills an editable field; typing is always a full alternative', 'الإملاء يملأ حقلًا قابلًا للتعديل؛ والكتابة بديل كامل دائمًا'),
            (3, 'Segmented controls for frequency and severity (1 to 10)', 'أزرار مقسّمة للتكرار والشدة (١ إلى ١٠)'),
            (4, 'One primary action; nothing is saved until the patient saves', 'إجراء رئيسي واحد؛ ولا شيء يُحفظ حتى يحفظ المريض')]


def s_timeline(F, t):
    chrome(F, t, 2)
    page_title(F, t, t('Timeline', 'الخط الزمني'), t('Built automatically from your records and documents. It cannot be edited.', 'يُبنى تلقائيًا من سجلك ومستنداتك. لا يمكن تعديله.'))
    F.button(1010, 124, 110, t('Filter', 'تصفية'), 'quiet', 44); F.button(1136, 124, 260, t('Prepare for a visit', 'جهّز لزيارة'), 'primary', 44)
    chips = [t('All', 'الكل'), t('Condition', 'حالة'), t('Medicine', 'دواء'), t('Allergy', 'حساسية'), t('Procedure', 'إجراء'), t('Result', 'نتيجة'), t('Symptom', 'عَرَض'), t('Visit', 'زيارة'), t('Document', 'مستند')]
    x = 330
    for i, c in enumerate(chips):
        w = 36 + len(c) * 9
        F.rect(x, 214, w, 38, 'primary' if i == 0 else 'quiet', r=999)
        F.txt(x, 214, w, 38, c, 13.5, True, 'onprimary' if i == 0 else 'ink', 'center', 'middle'); x += w + 8
    F.txt(330, 274, 300, 30, t('December 2026', 'ديسمبر ٢٠٢٦'), 17, True, 'primary')
    F.line(364, 330, 364, 860, F.T['primary'] if F.mode == 'hi' else W_STROKE, 2)
    ev = [(t('6 Dec 2026 · Visit', '٦ ديسمبر ٢٠٢٦ · زيارة'), t('Heart follow-up visit', 'زيارة متابعة القلب'), t('Follow-up two weeks after starting the medicine.', 'متابعة بعد أسبوعين من بدء الدواء.')),
          (t('1 Dec 2026 · Allergy', '١ ديسمبر ٢٠٢٦ · حساسية'), t('Penicillin', 'بنسلين'), t('Severe rash and shortness of breath.', 'طفح جلدي شديد وضيق في التنفس.')),
          (t('1 Dec 2026 · Allergy', '١ ديسمبر ٢٠٢٦ · حساسية'), t('Pollen', 'غبار الطلع'), t('Mild sneezing and runny nose in spring.', 'عطاس وسيلان خفيف في الربيع.'))]
    for i, (a, b, c) in enumerate(ev):
        y = 316 + i * 170
        F.circle(342, y + 20, 44, 'primary' if F.mode == 'hi' else 'icon')
        F.rect(410, y, 640, 152, 'card', r=20)
        F.txt(436, y + 16, 580, 22, a, 13, False, 'sub'); F.txt(436, y + 44, 580, 30, b, 19, True, 'ink')
        F.txt(436, y + 80, 580, 40, c, 14, False, 'sub'); F.txt(436, y + 120, 300, 22, t('Reported by you  ·  Show source', 'سجّلتَه أنت  ·  عرض المصدر'), 13, True, 'primary')
    F.rect(1072, 314, 324, 190, 'card', r=20, dash=True)
    F.txt(1092, 330, 284, 150, t('Choose an event to see its source, date and notes.', 'اختر حدثًا لترى مصدره وتاريخه وملاحظاته.'), 14.5, False, 'sub', 'center', 'middle')
    F.mark(1, 310, 208); F.mark(2, 344, 292); F.mark(3, 1050, 300)
    return [(1, 'Filter chips by kind: state shown with a word, never colour alone', 'مرشحات حسب النوع؛ والحالة بكلمة وليس باللون وحده'),
            (2, 'Grouped by month along a rail, newest first; read-only', 'مجمَّع بالشهر على محور، الأحدث أولًا؛ للقراءة فقط'),
            (3, 'Side panel (from 1200px) opens source, date and notes of the chosen event', 'لوحة جانبية (من ١٢٠٠ بكسل) تعرض مصدر الحدث وتاريخه وملاحظاته')]


def s_documents(F, t):
    chrome(F, t, 3)
    page_title(F, t, t('My documents', 'مستنداتي'), t('The original is always kept.', 'الأصل يُحفظ دائمًا.'))
    F.button(1130, 124, 266, t('+ Add a document', '+ إضافة مستند'), 'primary', 46)
    F.field(330, 214, 420, 46, t('Search by title or provider', 'ابحث بالعنوان أو الجهة'))
    for i, f_ in enumerate((t('All', 'الكل'), t('Lab results', 'تحاليل'), t('Prescriptions', 'وصفات'), t('Scans', 'أشعة'))):
        F.rect(770 + i * 128, 218, 116, 38, 'primary' if i == 0 else 'quiet', r=999)
        F.txt(770 + i * 128, 218, 116, 38, f_, 13.5, True, 'onprimary' if i == 0 else 'ink', 'center', 'middle')
    F.txt(330, 290, 400, 28, t('November 2026', 'نوفمبر ٢٠٢٦'), 16, True, 'primary')
    rows = [(t('Blood lab test report', 'تقرير تحليل دم'), t('Lab result · Uploaded by me', 'نتيجة تحليل · رفعتُه أنا')),
            (t('Amlodipine prescription', 'وصفة أملوديبين'), t('Prescription · Uploaded by me', 'وصفة · رفعتُه أنا')),
            (t('Chest imaging report', 'تقرير أشعة الصدر'), t('Scan · Modern Radiology Center', 'أشعة · مركز الأشعة الحديث'))]
    for i, (a, b) in enumerate(rows):
        y = 332 + i * 140
        F.rect(330, y, 1066, 120, 'card', r=20)
        F.rect(356, y + 30, 60, 60, 'icon', r=16)
        F.txt(440, y + 26, 460, 30, a, 18, True, 'ink'); F.txt(440, y + 64, 460, 26, b, 14, False, 'sub')
        F.button(900, y + 34, 160, t('Open original', 'فتح الأصل'), 'quiet', 46)
        F.txt(1080, y + 34, 130, 46, t('Edit details', 'تعديل'), 14, True, 'ink', 'center', 'middle')
        F.txt(1220, y + 34, 130, 46, t('Delete', 'حذف'), 14, True, 'danger', 'center', 'middle')
    F.mark(1, 1380, 112); F.mark(2, 310, 206); F.mark(3, 310, 322); F.mark(4, 1210, 306)
    return [(1, 'One primary action: add a document (file or photo)', 'إجراء رئيسي واحد: إضافة مستند (ملف أو صورة)'),
            (2, 'Search and type filters', 'بحث ومرشحات حسب النوع'),
            (3, 'Rows grouped by month; each shows type and who uploaded it', 'صفوف مجمَّعة بالشهر؛ يظهر نوع المستند ومن رفعه'),
            (4, 'Original always downloadable; delete moves to a trash with restore', 'الأصل متاح دائمًا؛ والحذف ينقل إلى سلة يمكن الاسترجاع منها')]


def s_review(F, t):
    chrome(F, t, 3)
    F.rect(0, 0, FW, FH, 'scrim', r=0)
    F.rect(380, 90, 680, 740, 'modal', r=28)
    F.txt(414, 118, 560, 34, t('Suggestions from this document', 'اقتراحات من هذا المستند'), 22, True, 'ink')
    F.txt(414, 156, 560, 24, t('Blood lab test report', 'تقرير تحليل دم'), 14.5, False, 'sub')
    F.rect(414, 200, 612, 86, 'warn', r=16)
    F.txt(434, 212, 572, 64, t('A machine reading can be wrong. None of it is in your record unless you confirm it, and the original stays exactly as it is.',
                               'القراءة الآلية قد تخطئ. لا يدخل سجلك منها شيء إلا إذا أكدته، ويبقى المستند الأصلي كما هو.'), 13.5, False, 'warn')
    cards = [(t('LDL cholesterol', 'الكوليسترول الضار'), '162 mg/dL'), (t('Vitamin D', 'فيتامين د'), '18 ng/mL')]
    for i, (a, b) in enumerate(cards):
        y = 312 + i * 250
        F.rect(414, y, 612, 232, 'card', r=20, dash=True)
        F.pill(436, y + 18, 250, t('Machine reading, not confirmed', 'قراءة آلية، غير مؤكدة'), 'warn', 30, 12.5)
        F.pill(700, y + 18, 120, t('Measurement', 'قياس'), 'pill', 30, 12.5)
        F.txt(436, y + 64, 560, 30, a, 20, True, 'ink'); F.txt(436, y + 100, 560, 30, b, 18, False, 'ink')
        F.txt(436, y + 136, 560, 24, t('Page 1 · "' + a + ' ' + b + '"', 'صفحة ١'), 13, False, 'sub')
        F.button(436, y + 172, 210, t('Add to my record', 'أضف إلى سجلي'), 'primary', 46)
        F.txt(666, y + 172, 140, 46, t('Dismiss', 'تجاهل'), 14.5, True, 'ink', 'center', 'middle')
    F.mark(1, 396, 196); F.mark(2, 396, 332); F.mark(3, 418, 480)
    return [(1, 'Warning first: a machine reading can be wrong; the original is untouched', 'التحذير أولًا: القراءة الآلية قد تخطئ، والأصل لا يتغير'),
            (2, 'Dashed card + "not confirmed" label for every AI suggestion, with page and passage', 'بطاقة منقّطة وتسمية «غير مؤكدة» لكل اقتراح آلي، مع الصفحة والمقطع'),
            (3, 'Confirm or dismiss each suggestion once; confirming creates an entry with its source document', 'تأكيد أو تجاهل كل اقتراح مرة واحدة؛ والتأكيد ينشئ إدخالًا بمستنده المصدر')]


def s_visit(F, t):
    chrome(F, t, 4)
    F.txt(330, 108, 300, 26, t('‹  My summaries', '›  ملخصاتي'), 14.5, False, 'sub')
    F.txt(330, 138, 600, 48, t('Visit summary', 'ملخص الزيارة'), 32, True, 'ink', anchor='middle')
    F.txt(330, 188, 600, 26, t('For the visit on 6 Dec 2026', 'لزيارة ٦ ديسمبر ٢٠٢٦'), 15, False, 'sub')
    F.txt(790, 136, 330, 46, t('Preview what the doctor will see', 'معاينة ما سيراه الطبيب'), 14.5, True, 'ink', 'center', 'middle')
    F.button(1136, 134, 260, t('Share with a doctor', 'شارك مع طبيب'), 'primary', 48)
    F.rect(330, 236, 1066, 66, 'ok', r=16)
    F.txt(354, 244, 1020, 50, t('You approved this summary. Any change turns it back into a draft. It only shows what you recorded and where it came from. It is not a diagnosis or medical advice.',
                                'اعتمدتَ هذا الملخص. أي تعديل يعيده مسودة. يعرض فقط ما سجلته ومصدره، وليس تشخيصًا أو نصيحة طبية.'), 13.5, False, 'ok', anchor='middle')
    F.rect(330, 322, 1066, 170, 'card', r=24)
    F.txt(358, 338, 500, 28, t('Reason for the visit', 'سبب الزيارة'), 18, True, 'ink')
    F.field(358, 376, 1010, 92, t('Blood pressure follow-up and the recurrent headache', 'متابعة ضغط الدم والصداع المتكرر'), 14.5)
    F.rect(330, 512, 1066, 130, 'card', r=24)
    F.txt(358, 528, 500, 28, t('Overview', 'نظرة عامة'), 18, True, 'ink')
    F.txt(358, 556, 700, 22, t('A short paragraph in your own words. Optional.', 'فقرة قصيرة بكلماتك. اختيارية.'), 13.5, False, 'sub')
    F.field(358, 586, 1010, 40)
    secs = [(t('Allergies', 'الحساسيات'), '2'), (t('Medicines', 'الأدوية'), '2'), (t('Health conditions', 'الحالات الصحية'), '1')]
    for i, (a, b) in enumerate(secs):
        F.rect(330 + i * 360, 662, 346, 70, 'card', r=18)
        F.txt(354 + i * 360, 662, 250, 70, a, 15.5, True, 'ink', anchor='middle'); F.pill(620 + i * 360, 683, 40, b, 'pill', 28)
    F.rect(330, 780, 1066, 82, 'sidebar', r=24)
    F.button(354, 797, 170, t('Save changes', 'حفظ التغييرات'), 'quiet', 48); F.button(540, 797, 200, t('Approve summary', 'اعتماد الملخص'), 'primary', 48)
    F.txt(764, 797, 250, 48, t('Start over from my record', 'ابدأ من جديد من سجلي'), 14, True, 'ink', anchor='middle')
    F.mark(1, 1112, 100); F.mark(2, 310, 232); F.mark(3, 310, 318); F.mark(4, 310, 774)
    return [(1, 'Preview exactly what the doctor will see, then share', 'معاينة ما سيراه الطبيب تمامًا ثم المشاركة'),
            (2, 'Status notice: approved; any edit returns it to draft; not medical advice', 'تنبيه الحالة: معتمد؛ أي تعديل يعيده مسودة؛ وليس نصيحة طبية'),
            (3, 'Items come from the record with sources; the patient can remove them, add questions, not rewrite', 'العناصر من السجل مع مصادرها؛ يمكن حذفها وإضافة أسئلة دون إعادة كتابتها'),
            (4, 'Approval needs an explicit action; save and start-over sit with it', 'الاعتماد يحتاج إجراءً صريحًا؛ والحفظ والبدء من جديد بجانبه')]


def s_assistant(F, t):
    chrome(F, t, 5)
    page_title(F, t, t('Assistant', 'المساعد'), t('Helps you organize and find things in your record. It is not a doctor: it does not diagnose or advise treatment.',
                                                  'يساعدك على تنظيم سجلك والعثور على ما فيه. ليس طبيبًا: لا يشخّص ولا ينصح بعلاج.'))
    F.rect(330, 214, 1066, 74, 'warn', r=18)
    F.txt(356, 220, 1020, 62, [t('The AI assistant is not connected on this server', 'المساعد الذكي غير متصل بهذا الخادم'),
                               t('No AI provider has been configured. Search and guided symptom recording work without it.', 'لم يُضبط مزوّد ذكاء اصطناعي. يعمل البحث وتسجيل الأعراض الموجَّه بدونه.')], 14, False, 'warn', anchor='middle')
    for i, tb in enumerate((t('Ask', 'اسأل'), t('Record a symptom', 'سجّل عَرَضًا'), t('Search my record', 'ابحث في سجلي'))):
        F.rect(330 + i * 356, 308, 342, 46, 'primary' if i == 0 else 'quiet', r=999)
        F.txt(330 + i * 356, 308, 342, 46, tb, 14.5, True, 'onprimary' if i == 0 else 'ink', 'center', 'middle')
    F.rect(330, 374, 740, 490, 'card', r=24)
    F.rect(354, 394, 692, 64, 'tint', r=18)
    F.txt(374, 394, 652, 64, t('Answers use only your record and show where they came from. Nothing is saved without your approval.', 'الإجابات من سجلك فقط وتُظهر مصدرها. لا يُحفظ شيء دون موافقتك.'), 13.5, False, 'ink', 'center', 'middle')
    F.circle(354, 480, 48, 'primary' if F.mode == 'hi' else 'icon')
    F.rect(414, 478, 560, 92, 'muted', r=20)
    F.txt(436, 486, 520, 80, [t('Assistant', 'المساعد'), t('Ask me about your record, or tell me what you feel so I can note it.', 'اسألني عن سجلك، أو أخبرني بما تشعر به لأدوّنه.')], 14.5, False, 'ink')
    F.field(354, 760, 560, 80, t('Type your question…', 'اكتب سؤالك…')); F.button(930, 776, 116, t('Send', 'إرسال'), 'quiet', 48)
    F.rect(1092, 374, 304, 170, 'card', r=24)
    F.txt(1116, 392, 260, 30, t('Sources', 'المصادر'), 17, True, 'ink')
    F.txt(1116, 432, 260, 100, t('The record entries each answer rests on appear here, numbered as in the conversation.', 'تظهر هنا عناصر السجل التي تستند إليها كل إجابة، بأرقامها في المحادثة.'), 13.5, False, 'sub')
    F.mark(1, 310, 206); F.mark(2, 310, 366); F.mark(3, 1076, 366)
    return [(1, 'Honest state: shows "not connected" instead of simulating answers', 'حالة صادقة: تعرض «غير متصل» بدل محاكاة الإجابات'),
            (2, 'Three modes; two work without any AI provider', 'ثلاث أوضاع؛ اثنان منها يعملان دون أي مزوّد ذكاء اصطناعي'),
            (3, 'Sources panel lists the citations behind every answer', 'لوحة المصادر تعرض الاستشهادات خلف كل إجابة')]


def s_share(F, t):
    chrome(F, t, 6)
    F.rect(0, 0, FW, FH, 'scrim', r=0)
    F.rect(260, 190, 920, 520, 'modal', r=28)
    F.txt(296, 214, 600, 36, t('Share with a doctor', 'شارك مع طبيب'), 24, True, 'ink')
    F.line(260, 270, 1180, 270)
    F.rect(296, 296, 340, 380, 'white', r=24)
    F.qr(332, 330, 268)
    F.txt(672, 300, 470, 50, t('Ask the doctor to scan the code with their phone camera.', 'اطلب من الطبيب مسح الرمز بكاميرا هاتفه.'), 16, False, 'ink')
    F.pill(672, 366, 300, t('Ends 2 Dec 2026, 18:43', 'ينتهي ٢ ديسمبر ٢٠٢٦، ٦:٤٣ م'), 'pill', 34, 13)
    F.rect(672, 420, 470, 84, 'warn', r=16)
    F.txt(692, 424, 432, 76, t('This code is shown only once. If you close it, revoke the link and create a new code.', 'يظهر هذا الرمز مرة واحدة فقط. إن أغلقته فألغِ الرابط وأنشئ رمزًا جديدًا.'), 13.5, False, 'warn', anchor='middle')
    F.txt(672, 522, 400, 24, t('Or send the link', 'أو أرسل الرابط'), 14, True, 'ink')
    F.field(672, 550, 470, 46, 'https://…/#/share/••••••••', ltr=True)
    F.button(672, 616, 90, t('Copy', 'نسخ'), 'quiet', 46); F.button(776, 616, 190, t('Print or save as PDF', 'طباعة أو حفظ PDF'), 'quiet', 46)
    F.button(980, 616, 162, t('Revoke now', 'ألغِ الآن'), 'danger', 46)
    F.mark(1, 278, 290); F.mark(2, 1150, 360); F.mark(3, 650, 412); F.mark(4, 650, 610)
    return [(1, 'QR of an unguessable link; the token is stored only as a hash', 'رمز QR لرابط يصعب تخمينه؛ ويُخزَّن الرمز كتجزئة فقط'),
            (2, 'Expiry time visible at once; sharing is temporary', 'وقت الانتهاء ظاهر فورًا؛ والمشاركة مؤقتة'),
            (3, 'Warning: shown once; to share again, revoke and create a new one', 'تنبيه: يظهر مرة واحدة؛ وللمشاركة مجددًا يُلغى ويُنشأ جديد'),
            (4, 'Copy, print, or revoke immediately', 'نسخ أو طباعة أو إلغاء فوري')]


def s_clinician(F, t):
    F.rect(0, 0, FW, FH, 'canvas', r=0)
    F.rect(0, 0, FW, 76, 'sidebar', r=0)
    F.logo(24, 16, 44); F.txt(78, 16, 160, 44, t('Marjea', 'مرجع'), 20, True, 'primary', anchor='middle')
    F.pill(1150, 22, 140, t('Read only', 'للقراءة فقط'), 'quiet', 34); F.pill(1304, 22, 90, t('العربية', 'English'), 'quiet', 34)
    F.txt(300, 112, 600, 46, t('A summary shared by the patient', 'ملخص شاركه المريض'), 32, True, 'ink', anchor='middle')
    F.txt(300, 160, 600, 26, t('Available until 2 Dec 2026, 18:43', 'متاح حتى ٢ ديسمبر ٢٠٢٦، ٦:٤٣ م'), 14, False, 'sub')
    F.button(940, 118, 200, t('Print or save as PDF', 'طباعة أو PDF'), 'quiet', 44)
    F.rect(300, 212, 840, 112, 'tint', r=22)
    F.txt(330, 232, 140, 22, t('Patient', 'المريض'), 13, False, 'sub'); F.txt(330, 258, 380, 40, t('Mohammed Al-Mansoor', 'محمد المنصور'), 24, True, 'ink')
    F.txt(780, 232, 160, 22, t('Date of birth', 'تاريخ الميلاد'), 13, False, 'sub'); F.txt(780, 258, 160, 30, t('14 Jun 1988', '١٤ يونيو ١٩٨٨'), 17, True, 'ink')
    F.txt(960, 232, 160, 22, t('Visit date', 'تاريخ الزيارة'), 13, False, 'sub'); F.txt(960, 258, 160, 30, t('6 Dec 2026', '٦ ديسمبر ٢٠٢٦'), 17, True, 'ink')
    for i, (a, n) in enumerate(((t('Allergies', 'الحساسيات'), '2'), (t('Medicines', 'الأدوية'), '2'), (t('Conditions', 'الحالات'), '1'), (t('Symptoms', 'الأعراض'), '3'))):
        F.rect(300 + i * 204, 346, 192, 42, 'warn' if i == 0 else 'quiet', r=999)
        F.txt(300 + i * 204, 346, 192, 42, f'{a}  {n}', 13.5, True, 'warn' if i == 0 else 'ink', 'center', 'middle')
    F.rect(300, 408, 840, 150, 'warn', r=20)
    F.txt(326, 422, 400, 26, t('Allergies', 'الحساسيات'), 17, True, 'warn')
    F.txt(326, 456, 700, 26, t('Penicillin: severe rash and shortness of breath', 'بنسلين: طفح جلدي شديد وضيق في التنفس'), 14.5, False, 'warn')
    F.txt(326, 492, 700, 26, t('Pollen: mild sneezing in spring', 'غبار الطلع: عطاس خفيف في الربيع'), 14.5, False, 'warn')
    F.rect(300, 574, 840, 96, 'tint', r=20)
    F.txt(326, 590, 400, 24, t('Reason for the visit', 'سبب الزيارة'), 14.5, True, 'ink')
    F.txt(326, 622, 780, 30, t('Blood pressure follow-up and the recurrent headache', 'متابعة ضغط الدم والصداع المتكرر'), 17, False, 'ink')
    F.rect(300, 686, 840, 160, 'card', r=20)
    F.txt(326, 702, 400, 26, t('Medicines', 'الأدوية'), 17, True, 'ink')
    F.txt(326, 738, 560, 26, t('Amlodipine 5 mg, once daily in the morning', 'أملوديبين ٥ ملغ، مرة يوميًا صباحًا'), 14.5, False, 'ink')
    F.txt(326, 776, 560, 26, t('Paracetamol 500 mg, as needed', 'باراسيتامول ٥٠٠ ملغ، عند الحاجة'), 14.5, False, 'ink')
    F.txt(910, 738, 200, 24, t('Source: entered by me', 'المصدر: أدخلتُه أنا'), 12.5, False, 'sub', 'end')
    F.mark(1, 1126, 14); F.mark(2, 280, 206); F.mark(3, 280, 402); F.mark(4, 1126, 740)
    return [(1, 'Always labelled "Read only"; language switch kept; no account or sign-in', 'مكتوب دائمًا «للقراءة فقط»؛ مع تبديل اللغة؛ بلا حساب أو تسجيل دخول'),
            (2, 'Patient identity shown only if the patient chose it', 'هوية المريض تظهر فقط إن اختارها المريض'),
            (3, 'Allergies first, amber; section chips jump to each part', 'الحساسيات أولًا بلون كهرماني؛ وأزرار الأقسام تنتقل إليها'),
            (4, 'Each line shows its source and date; printable', 'كل سطر يعرض مصدره وتاريخه؛ وقابل للطباعة')]


SCREENS = [  # key, EN title, AR title, fn, theme
    ('landing', 'Landing page', 'الصفحة الرئيسية للموقع', s_landing, 'light'),
    ('home', 'Home', 'الشاشة الرئيسية', s_home, 'light'),
    ('symptom', 'Record a symptom', 'تسجيل عَرَض', s_symptom, 'light'),
    ('timeline', 'Timeline', 'الخط الزمني', s_timeline, 'dark'),
    ('documents', 'My documents', 'مستنداتي', s_documents, 'light'),
    ('review', 'Readings to confirm', 'قراءات بانتظار التأكيد', s_review, 'light'),
    ('visit', 'Visit summary editor', 'محرر ملخص الزيارة', s_visit, 'light'),
    ('assistant', 'Assistant', 'المساعد', s_assistant, 'light'),
    ('share', 'Share by QR code', 'المشاركة برمز QR', s_share, 'light'),
    ('clinician', 'Clinician view', 'عرض الطبيب', s_clinician, 'light'),
]


# ---- slide helpers --------------------------------------------------------------
class Doc:
    def __init__(self, lang):
        self.lang, self.rtl = lang, lang == 'ar'
        self.prs = Presentation(); self.prs.slide_width, self.prs.slide_height = Inches(SW), Inches(SH)
        self.n = 0
    t = property(lambda self: (lambda en, ar: en if self.lang == 'en' else ar))
    def X(self, x, w): return SW - x - w if self.rtl else x
    def slide(self, bg='FFFFFF', notes=''):
        s = self.prs.slides.add_slide(self.prs.slide_layouts[6]); self.n += 1
        s.background.fill.solid(); s.background.fill.fore_color.rgb = rgb(bg)
        if notes: s.notes_slide.notes_text_frame.text = notes
        return s
    def text(self, s, x, y, w, h, paras, size=16, bold=False, color='182B36', align='start', anchor='top', space=4):
        bx = s.shapes.add_textbox(Inches(self.X(x, w)), Inches(y), Inches(w), Inches(h))
        tf = bx.text_frame; tf.word_wrap = True
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        tf.vertical_anchor = {'top': MSO_ANCHOR.TOP, 'middle': MSO_ANCHOR.MIDDLE}[anchor]
        for i, item in enumerate([paras] if isinstance(paras, (str, tuple)) else paras):
            txt, o = (item, {}) if isinstance(item, str) else item
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            p.alignment = {'start': PP_ALIGN.RIGHT if self.rtl else PP_ALIGN.LEFT, 'center': PP_ALIGN.CENTER}[o.get('align', align)]
            if self.rtl and not o.get('ltr'): p._p.get_or_add_pPr().set('rtl', '1')
            elif self.rtl: p._p.get_or_add_pPr().set('rtl', '0')
            p.space_after = Pt(o.get('space', space))
            r = p.add_run(); r.text = txt; f = r.font
            f.size = Pt(o.get('size', size)); f.bold = o.get('bold', bold); f.name = FONT; f.color.rgb = rgb(o.get('color', color))
            rPr = r._r.get_or_add_rPr(); rPr.set('lang', 'en-US' if o.get('ltr') else ('ar-SA' if self.rtl else 'en-US')); etree.SubElement(rPr, qn('a:cs')).set('typeface', FONT)
    def box(self, s, x, y, w, h, fill, line=None, r=0.1, paras=None, pad=0.18, anchor='middle', **kw):
        sh = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(self.X(x, w)), Inches(y), Inches(w), Inches(h))
        sh.shadow.inherit = False; sh.adjustments[0] = r
        sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill)
        if line: sh.line.color.rgb = rgb(line); sh.line.width = Pt(1)
        else: sh.line.fill.background()
        tf = sh.text_frame; tf.margin_left = tf.margin_right = Inches(pad); tf.margin_top = tf.margin_bottom = Inches(pad * .6)
        tf.vertical_anchor = {'top': MSO_ANCHOR.TOP, 'middle': MSO_ANCHOR.MIDDLE}[anchor]; tf.word_wrap = True
        if paras:
            for i, item in enumerate(paras):
                txt, o = (item, {}) if isinstance(item, str) else item
                p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
                p.alignment = {'start': PP_ALIGN.RIGHT if self.rtl else PP_ALIGN.LEFT, 'center': PP_ALIGN.CENTER}[o.get('align', kw.get('align', 'start'))]
                if self.rtl: p._p.get_or_add_pPr().set('rtl', '1')
                p.space_after = Pt(o.get('space', 3))
                r_ = p.add_run(); r_.text = txt; f = r_.font; f.size = Pt(o.get('size', 14)); f.bold = o.get('bold', False); f.name = FONT
                f.color.rgb = rgb(o.get('color', '182B36'))
                rPr = r_._r.get_or_add_rPr(); rPr.set('lang', 'ar-SA' if self.rtl else 'en-US'); etree.SubElement(rPr, qn('a:cs')).set('typeface', FONT)
        return sh
    def arrow(self, s, x, y, w=0.32, h=0.32):
        a = s.shapes.add_shape(MSO_SHAPE.CHEVRON, Inches(self.X(x, w)), Inches(y), Inches(w), Inches(h)); a.shadow.inherit = False
        a.fill.solid(); a.fill.fore_color.rgb = rgb('2BB5A0'); a.line.fill.background()
        if self.rtl: a._element.spPr.find(qn('a:xfrm')).set('flipH', '1')


def build(lang):
    D = Doc(lang); t = D.t; ar = D.rtl
    dg = (lambda v: str(v)) if not ar else (lambda v: ''.join('٠١٢٣٤٥٦٧٨٩'[int(c)] if c.isdigit() else c for c in str(v)))

    # 1 cover
    s = D.slide('073B38', notes=t('Design documentation for the Marjea screens: user flow, design system, then a wireframe and a mockup for each of the ten main screens.',
                                  'وثيقة تصميم شاشات مرجع: مسار المستخدم، نظام التصميم، ثم wireframe و mockup لكل شاشة من الشاشات الرئيسية العشر.'))
    s.shapes.add_picture(LOGO, Inches(D.X(0.9, 1.1)), Inches(0.9), Inches(1.1), Inches(1.1))
    D.text(s, 0.9, 2.5, 10.5, 1.2, t('Wireframes & Mockups', 'Wireframes و Mockups'), 54, True, 'FFFFFF')
    D.text(s, 0.9, 3.8, 10.5, 1.0, t('Marjea: screen design for the patient app and the clinician page', 'مرجع: تصميم شاشات تطبيق المريض وصفحة الطبيب'), 24, False, 'C9E8E2')
    D.text(s, 0.9, 5.2, 10.5, 1.6, [
        (t('Ten main screens · Arabic (RTL) and English (LTR) · light and dark themes', 'عشر شاشات رئيسية · عربي (RTL) وإنجليزي (LTR) · سمة فاتحة وداكنة'), dict(size=16, color='FFFFFF', bold=True, space=8)),
        (t('Prepared on 2 Dec 2026 from the documented design system (DESIGN.md, theme.css). Synthetic demonstration data only.',
           'أُعدّت في ٢ ديسمبر ٢٠٢٦ على أساس نظام التصميم الموثّق (DESIGN.md و theme.css). بيانات تجريبية فقط.'), dict(size=14, color='C9E8E2'))])

    # 2 user flow
    s = D.slide('F7FAF9', notes=t('The patient journey and how the screens connect. The clinician page is reached only through the QR link.',
                                  'رحلة المريض وكيف ترتبط الشاشات. صفحة الطبيب لا تُفتح إلا عبر رابط QR.'))
    D.text(s, 0.7, 0.45, 11.9, 0.7, t('User flow', 'مسار المستخدم'), 34, True)
    flow = [t('Landing', 'الصفحة الرئيسية'), t('Sign in', 'تسجيل الدخول'), t('Home', 'الرئيسية')]
    for i, f_ in enumerate(flow):
        D.box(s, 0.7 + i * 2.6, 1.5, 2.2, 0.9, 'E6F4F1', paras=[(f_, dict(size=16, bold=True, color='0F6B60', align='center'))])
        if i < 2: D.arrow(s, 0.7 + i * 2.6 + 2.28, 1.79)
    D.text(s, 0.7, 2.75, 12, 0.4, t('From Home the patient chooses a task:', 'من الرئيسية يختار المريض مهمة:'), 16, True, '0F6B60')
    branches = [(t('Record a symptom', 'تسجيل عَرَض'), t('→ Timeline', '← الخط الزمني')), (t('Add a document', 'إضافة مستند'), t('→ Readings to confirm → Record', '← قراءات للتأكيد ← السجل')),
                (t('Ask the assistant', 'اسأل المساعد'), t('→ Cited answer or "not recorded"', '← إجابة موثّقة أو «غير مسجَّل»')), (t('Prepare for a visit', 'التحضير لزيارة'), t('→ Visit summary → Approve', '← ملخص الزيارة ← اعتماد'))]
    for i, (a, b) in enumerate(branches):
        D.box(s, 0.7 + i * 3.05, 3.25, 2.85, 1.3, 'FFFFFF', line='D5E3E0', paras=[(a, dict(size=15, bold=True, color='182B36', space=4)), (b, dict(size=13, color='56666F'))])
    D.text(s, 0.7, 4.9, 12, 0.4, t('Then, to share with a clinician:', 'ثم للمشاركة مع الطبيب:'), 16, True, '0F6B60')
    fl2 = [t('Approved summary', 'ملخص معتمد'), t('Share by QR (expiry, revoke)', 'مشاركة برمز QR (انتهاء، إلغاء)'), t('Clinician read-only page', 'صفحة الطبيب للقراءة فقط'), t('Access history', 'سجل الوصول')]
    for i, f_ in enumerate(fl2):
        D.box(s, 0.7 + i * 3.05, 5.35, 2.5, 1.0, 'E6F4F1', paras=[(f_, dict(size=14, bold=True, color='0F6B60', align='center'))])
        if i < 3: D.arrow(s, 0.7 + i * 3.05 + 2.58, 5.69, 0.3, 0.3)
    D.text(s, 0.7, 6.8, 12, 0.6, t('Rules that shape every screen: the patient decides · nothing is saved or shared without confirmation · AI output is a suggestion until confirmed · "not recorded" never reads as "absent".',
                                   'قواعد تحكم كل الشاشات: المريض هو من يقرر · لا شيء يُحفظ أو يُشارَك دون تأكيد · مخرجات الذكاء الاصطناعي اقتراح حتى يؤكدها المريض · «غير مسجَّل» لا تعني «غير موجود».'), 14, False, '56666F')

    # 3 design system
    s = D.slide('FFFFFF', notes=t('The tokens come from the documented design system.', 'القيم من نظام التصميم الموثّق.'))
    D.text(s, 0.7, 0.45, 11.9, 0.7, t('Design system', 'نظام التصميم'), 34, True)
    cols = [('137C72', t('Primary', 'الأساسي')), ('59C3B2', t('Primary (dark)', 'الأساسي (داكن)')), ('F7F9F8', t('Canvas', 'الخلفية')),
            ('182B36', t('Text', 'النص')), ('BFE9DF', t('Selection', 'التحديد')), ('7A4B00', t('Needs review', 'يحتاج مراجعة')),
            ('1C6A3C', t('Confirmed', 'مؤكَّد')), ('A42318', t('Revoke', 'إلغاء'))]
    for i, (c, n) in enumerate(cols):
        x = 0.7 + (i % 4) * 3.05; y = 1.4 + (i // 4) * 1.5
        D.box(s, x, y, 2.85, 0.9, c, line='D5E3E0', r=0.15)
        D.text(s, x, y + 0.98, 2.85, 0.3, [(n, dict(size=13, color='56666F', space=0)), ('#' + c, dict(size=12, color='56666F', ltr=True))], 13, False, '56666F')
    D.text(s, 0.7, 4.6, 6, 0.4, t('Type', 'الخطوط'), 18, True, '0F6B60')
    D.text(s, 0.7, 5.05, 6.0, 1.9, [(t('Arabic: Cairo (headings), IBM Plex Sans Arabic (body)', 'العربية: Cairo (العناوين)، IBM Plex Sans Arabic (النص)'), dict(size=14)),
                                    (t('English: Sora (headings), Plus Jakarta Sans (body)', 'الإنجليزية: Sora (العناوين)، Plus Jakarta Sans (النص)'), dict(size=14)),
                                    (t('Wordmark: El Messiri · body 15px, page title 28 to 30px', 'الشعار: El Messiri · النص ١٥ بكسل، عنوان الصفحة ٢٨ إلى ٣٠ بكسل'), dict(size=14))])
    D.text(s, 7.0, 4.6, 6, 0.4, t('Shape and behaviour', 'الشكل والسلوك'), 18, True, '0F6B60')
    D.text(s, 7.0, 5.05, 5.6, 1.9, [(t('Capsule buttons, 44px touch targets, cards radius 24px', 'أزرار كبسولية، أهداف لمس ٤٤ بكسل، بطاقات بزوايا ٢٤ بكسل'), dict(size=14)),
                                    (t('One filled primary action per page', 'إجراء رئيسي واحد مملوء في كل صفحة'), dict(size=14)),
                                    (t('State is never shown by colour alone: always a word or glyph', 'الحالة لا تُعرض باللون وحده: دائمًا كلمة أو رمز'), dict(size=14)),
                                    (t('Logical CSS properties mirror the layout for Arabic (RTL)', 'خصائص CSS المنطقية تعكس التخطيط للعربية (RTL)'), dict(size=14))])

    # 4+ wireframe + mockup per screen
    for key, en, arn, fn, theme in SCREENS:
        title = t(en, arn)
        # wireframe
        s = D.slide('FFFFFF', notes=t(f'Wireframe: {en}. Low fidelity, structure and content only.', f'Wireframe: {arn}. دقة منخفضة: البنية والمحتوى فقط.'))
        D.text(s, 0.5, 0.3, 9.6, 0.5, [(f'Wireframe · {title}' if not ar else f'Wireframe · {title}', {})], 22, True)
        D.box(s, 0.45, 0.95, 9.7, 6.08, 'FFFFFF', line='9AA5A3', r=0.01)
        F = Frame(s, D.X(0.5, 9.6), 1.0, 9.6, 'wire', 'light', ar)
        notes = fn(F, t)
        D.text(s, 10.45, 1.0, 2.4, 0.4, t('Layout notes', 'ملاحظات التخطيط'), 15, True, '0F6B60')
        D.text(s, 10.45, 1.45, 2.4, 5.6, [(f'{dg(n)}  {tx_}', dict(size=11.5, space=9)) for n, en_, ar_ in notes for tx_ in [t(en_, ar_)]], 11.5, False, '3A4442')
        # mockup
        s = D.slide('EAF0EE', notes=t(f'Mockup: {en}. High fidelity with the design tokens.', f'Mockup: {arn}. دقة عالية بقيم نظام التصميم.'))
        D.text(s, 0.65, 0.2, 12, 0.4, f'Mockup · {title}' + (f'  ({t("dark theme", "سمة داكنة")})' if theme == 'dark' else ''), 16, True, '0F6B60')
        F = Frame(s, (SW - 12.0) / 2, 0.68, 12.0, 'hi', theme, ar)
        fn(F, t)
    return D.prs


if __name__ == '__main__':
    for lang in ('en', 'ar'):
        out = os.path.join(HERE, f'Marjea_Design_Wireframes_Mockups_{lang.upper()}.pptx')
        build(lang).save(out); print('saved', out)
