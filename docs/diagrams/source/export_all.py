"""Export every diagram in ../html to PDF and PNG (needs Google Chrome and PyMuPDF).

    python docs/diagrams/source/export_all.py

One page per figure; each page has the size chosen in build_html.py (see html/index.html).
Writes exports/pdf/<name>.pdf, exports/png/<name>.png and exports/all-diagrams.pdf.
Run build_html.py first. Set CHROME to the browser path if it is not the default one.
"""
import glob
import os
import pathlib
import shutil
import subprocess

import pymupdf

CHROME = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML, OUT = os.path.join(ROOT, 'html'), os.path.join(ROOT, 'exports')
for sub in ('pdf', 'png', 'book'):
    shutil.rmtree(os.path.join(OUT, sub), ignore_errors=True)
    os.makedirs(os.path.join(OUT, sub))

names = sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(HTML, '[0-9]*.html')))
book = pymupdf.open()
for n in names:
    pdf = os.path.join(OUT, 'pdf', n + '.pdf')
    url = pathlib.Path(os.path.join(HTML, n + '.html')).as_uri()
    subprocess.run([CHROME, '--headless', '--disable-gpu', '--no-pdf-header-footer', '--print-to-pdf=' + pdf, url],
                   capture_output=True, timeout=180, check=True)
    d = pymupdf.open(pdf)
    assert len(d) == 1, f'{n} is {len(d)} pages'
    page = d[0]
    page.get_pixmap(dpi=600).save(os.path.join(OUT, 'png', n + '.png'))   # 4961 x 7016 px on A4: sharp when zoomed or printed
    # drawing only (no caption or note), cropped to its ink, for pasting into Word where the caption is a Word field
    cap = page.search_for('Figure ')
    clip = pymupdf.Rect(0, 0, page.rect.width, cap[0].y0 - 4) if cap else page.rect
    pm = page.get_pixmap(dpi=400, clip=clip)
    import PIL.Image as I, PIL.ImageChops as C
    im = I.frombytes('RGB', (pm.width, pm.height), pm.samples)
    bb = C.invert(im.convert('L')).getbbox()
    im.crop((max(bb[0] - 20, 0), max(bb[1] - 20, 0), min(bb[2] + 20, im.width), min(bb[3] + 20, im.height))).save(os.path.join(OUT, 'book', n + '.png'))
    book.insert_pdf(d)
    print(n, f'{page.rect.width / 72 * 25.4:.0f} x {page.rect.height / 72 * 25.4:.0f} mm')
book.save(os.path.join(OUT, 'all-diagrams.pdf'))
print('all-diagrams.pdf', len(book), 'pages')
