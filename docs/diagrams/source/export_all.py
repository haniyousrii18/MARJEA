"""Export every diagram in ../html to PDF and PNG (needs Google Chrome and PyMuPDF).

    python docs/diagrams/source/export_all.py

Writes exports/pdf/<name>.pdf, exports/png/<name>[-pN].png (200 dpi) and exports/all-diagrams.pdf.
Run build_html.py first. Set CHROME to the browser path if it is not the default one.
"""
import glob
import os
import subprocess

import pymupdf

CHROME = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML, OUT = os.path.join(ROOT, 'html'), os.path.join(ROOT, 'exports')
os.makedirs(os.path.join(OUT, 'pdf'), exist_ok=True)
os.makedirs(os.path.join(OUT, 'png'), exist_ok=True)

names = sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(HTML, '[0-9]*.html')))
book = pymupdf.open()
for n in names:
    pdf = os.path.join(OUT, 'pdf', n + '.pdf')
    url = 'file:///' + os.path.join(HTML, n + '.html').replace('\\', '/')
    subprocess.run([CHROME, '--headless', '--disable-gpu', '--no-pdf-header-footer', '--print-to-pdf=' + pdf, url],
                   capture_output=True, timeout=120, check=True)
    d = pymupdf.open(pdf)
    for i, page in enumerate(d):
        suffix = '' if len(d) == 1 else f'-p{i + 1}'
        page.get_pixmap(dpi=200).save(os.path.join(OUT, 'png', f'{n}{suffix}.png'))
    book.insert_pdf(d)
    print(n, len(d), 'page(s)')
book.save(os.path.join(OUT, 'all-diagrams.pdf'))
print('all-diagrams.pdf', len(book), 'pages')
