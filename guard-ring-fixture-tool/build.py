#!/usr/bin/env python3
"""Assemble the single-file app: src/top.html + src/tail.html, with src/gen.js inlined at /*GEN*/."""
from pathlib import Path
here = Path(__file__).parent
page = (here / 'src/top.html').read_text() + (here / 'src/tail.html').read_text()
assert '/*GEN*/' in page
(here / 'index.html').write_text(page.replace('/*GEN*/', (here / 'src/gen.js').read_text()))
print('wrote index.html')
