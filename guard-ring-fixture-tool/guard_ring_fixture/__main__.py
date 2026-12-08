"""Command line: serve the app locally (default), or run the field solver."""
import argparse
import json
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from . import __version__, index_html

SIM_HINT = ('The field solver needs numpy, scipy and pyamg (the "sim" extra). In a checkout run '
            '"uv run --extra sim guard-ring-fixture ..."; with uvx add "--with numpy --with scipy --with pyamg".')


def serve(host: str, port: int, browser: bool) -> None:
    page = index_html()

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path.split('?', 1)[0] not in ('/', '/index.html'):
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(page)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(page)

        def log_message(self, fmt, *args):
            pass

    httpd = ThreadingHTTPServer((host, port), Handler)
    url = f'http://{"localhost" if host in ("127.0.0.1", "::1", "localhost") else host}:{httpd.server_address[1]}/'
    print(f'Guard-ring fixture generator running at {url}  (Ctrl+C to stop)', flush=True)
    if browser:
        threading.Timer(0.3, webbrowser.open, (url,)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print()
    finally:
        httpd.server_close()


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog='guard-ring-fixture', description='Guard-ring capacitor fixture generator.')
    ap.add_argument('--version', action='version', version=f'%(prog)s {__version__}')
    sub = ap.add_subparsers(dest='cmd')

    sp = sub.add_parser('serve', help='serve the web app on localhost and open it in a browser (default)')
    sp.add_argument('--host', default='127.0.0.1', help='address to listen on (default 127.0.0.1)')
    sp.add_argument('--port', type=int, default=8000, help='port (default 8000; 0 picks a free one)')
    sp.add_argument('--no-browser', action='store_true', help='do not open a browser')

    sub.add_parser('html', help='write the single-file app to stdout (save it as a .html file and open it)')

    sm = sub.add_parser('sim', help='axisymmetric field simulation: HI-to-LO capacitance in pF (needs the "sim" extra)')
    sm.add_argument('t', type=float, help='sample thickness, mm')
    sm.add_argument('--re', type=float, default=25.0, help='LO electrode radius, mm (default 25)')
    sm.add_argument('--g', type=float, default=0.5, help='guard gap, mm (default 0.5)')
    sm.add_argument('--w', type=float, default=30.0, help='guard ring width, mm (default 30)')
    sm.add_argument('--border', type=float, default=0.5, help='HI guard border width, mm (default 0.5)')
    sm.add_argument('--gh', type=float, default=0.5, help='gap to the HI guard border, mm (default 0.5)')
    sm.add_argument('--tb', type=float, default=1.5, help='board thickness, mm (default 1.5)')
    sm.add_argument('--h', type=float, default=0.125, help='mesh step, mm (default 0.125)')
    sm.add_argument('--er', type=float, default=1.0, help='sample relative permittivity (default 1)')

    sw = sub.add_parser('sweep', help='rerun the guard-width sweep behind the error model (slow; needs the "sim" extra)')
    sw.add_argument('-o', '--out', default='sweep.json', help='output file (default sweep.json)')

    a = ap.parse_args(argv)
    if a.cmd in (None, 'serve'):
        serve(getattr(a, 'host', '127.0.0.1'), getattr(a, 'port', 8000), not getattr(a, 'no_browser', False))
    elif a.cmd == 'html':
        sys.stdout.buffer.write(index_html())
    else:
        try:
            if a.cmd == 'sim':
                from .sim import solve
                print(json.dumps(solve(a.t, re=a.re, g=a.g, w=a.w, border=a.border, gh=a.gh, tb=a.tb, h=a.h, er_s=a.er)))
            else:
                from .sweep import sweep
                sweep(a.out)
        except ModuleNotFoundError as e:
            if e.name and e.name.split('.')[0] in ('numpy', 'scipy', 'pyamg'):
                print(SIM_HINT, file=sys.stderr)
                return 1
            raise
    return 0


if __name__ == '__main__':
    sys.exit(main())
