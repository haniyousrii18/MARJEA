"""Marjea UI/UX screens (EN / AR) as a view-only PDF, a companion to the wireframes and mockups deck.
One cover page, then one 16:10 page per screen from docs/design/screens/, in the deck's colours.
Run: python build_screens_pdf.py  ->  Marjea_UI_UX_Screens_{EN,AR}.pdf   (needs pymupdf and Pillow)
"""
import io, os, re
import pymupdf
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SCREENS = os.path.join(HERE, '..', 'screens')
LOGO = os.path.join(HERE, '..', '..', '..', 'frontend', 'public', 'logo-mark.png')
W, H = 960, 600                     # same page size as the wireframes PDF
COVER, INK, SUB, PRIMARY = '#073A38', '#182B36', '#56666F', '#137C72'

AR_NAMES = {
    'Landing': 'الصفحة الرئيسية العامة', 'Care journey': 'رحلة الرعاية', 'Sign in': 'تسجيل الدخول',
    'Register': 'إنشاء حساب', 'Forgot password': 'نسيت كلمة المرور', 'Home': 'الرئيسية',
    'Health profile': 'الملف الصحي', 'Symptoms': 'الأعراض', 'New symptom': 'تسجيل عَرَض',
    'Timeline': 'الخط الزمني', 'Documents': 'المستندات', 'Upload document': 'رفع مستند',
    'Review suggestions': 'مراجعة الاقتراحات', 'Visits': 'الزيارات', 'Visit preparation': 'تحضير الزيارة',
    'Assistant': 'المساعد', 'Sharing': 'المشاركة', 'New share': 'مشاركة جديدة', 'Share QR': 'رمز QR للمشاركة',
    'Access history': 'سجل الوصول', 'Notifications': 'الإشعارات', 'Settings': 'الإعدادات',
    'Clinician view': 'صفحة الطبيب', 'Revoked link': 'رابط ملغى',
}
THEME = {'light': ('Light theme', 'الوضع الفاتح'), 'dark': ('Dark theme', 'الوضع الداكن')}


def screens(lang):
    folder = os.path.join(SCREENS, 'English' if lang == 'en' else 'Arabic')
    out = []
    for f in sorted(os.listdir(folder)):
        m = re.match(r'(\d+) (.+) - (EN|AR) \((light|dark)\)\.png$', f)
        if m:
            out.append((m.group(1), m.group(2), m.group(4), os.path.join(folder, f)))
    assert len(out) == 24, f'expected 24 {lang} screens, found {len(out)}'
    return out


def jpeg(path, width=1920):
    im = Image.open(path).convert('RGB')
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=88, optimize=True)
    return buf.getvalue()


def html(page, rect, text, size, color, bold=False, rtl=False):
    css = f'* {{font-family: "Segoe UI", sans-serif; font-size: {size}px; color: {color}; margin: 0;' \
          f' font-weight: {"bold" if bold else "normal"}; }}'
    page.insert_htmlbox(pymupdf.Rect(*rect), f'<body dir="{"rtl" if rtl else "ltr"}"><p>{text}</p></body>', css=css)


def build(lang):
    ar = lang == 'ar'
    t = (lambda en, a: a if ar else en)
    doc = pymupdf.open()

    p = doc.new_page(width=W, height=H)                          # cover
    p.draw_rect(p.rect, color=None, fill=tuple(int(COVER[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    x0, x1 = (64, W - 64)
    p.insert_image(pymupdf.Rect(W - 64 - 64, 64, W - 64, 128) if ar else pymupdf.Rect(64, 64, 128, 128), filename=LOGO)
    html(p, (x0, 180, x1, 260), t('UI/UX Screens', 'شاشات واجهة المستخدم'), 52, 'white', True, ar)
    html(p, (x0, 268, x1, 310), t('Marjea: the 24 screens of the patient app and the clinician page',
                                  'مرجع: الشاشات الأربع والعشرون لتطبيق المريض وصفحة الطبيب'), 20, '#BFE9DF', rtl=ar)
    html(p, (x0, 380, x1, 404), t('Captured from the running prototype at 1440 × 900 · light and dark themes',
                                  'مُلتقطة من النموذج الأولي العامل بمقاس 1440 × 900 · الوضع الفاتح والداكن'), 13, 'white', True, ar)
    html(p, (x0, 406, x1, 430), t('Companion to the Wireframes &amp; Mockups deck. Synthetic demonstration data only.',
                                  'مرافق لملف الإطارات السلكية والنماذج. بيانات تجريبية مصطنعة فقط.'), 11, '#D7E6E3', rtl=ar)

    for num, name, theme, path in screens(lang):                 # one page per screen
        p = doc.new_page(width=W, height=H)
        title = f'{int(num)}. ' + (AR_NAMES[name] if ar else name)
        tag = THEME[theme][1 if ar else 0]
        html(p, (40, 18, W - 40, 50), f'{title} <span style="font-size:13px; color:{PRIMARY}">· {tag}</span>', 22, INK, True, ar)
        img = pymupdf.Rect(80, 60, W - 80, 60 + (W - 160) * 900 / 1440)
        p.draw_rect(img + (-1, -1, 1, 1), color=(0.88, 0.91, 0.9), width=1)
        p.insert_image(img, stream=jpeg(path))
        html(p, (40, H - 26, W - 40, H - 8), t(f'Marjea · UI/UX screens · {int(num)} / 24', f'مرجع · شاشات الواجهة · {int(num)} / 24'),
             9, SUB, rtl=ar)

    out = os.path.join(HERE, f'Marjea_UI_UX_Screens_{lang.upper()}.pdf')
    doc.save(out, garbage=4, deflate=True)
    print(out, doc.page_count, 'pages')


if __name__ == '__main__':
    for lang in ('en', 'ar'):
        build(lang)
