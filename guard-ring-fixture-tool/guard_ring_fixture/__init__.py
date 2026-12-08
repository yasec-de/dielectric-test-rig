"""Guard-ring capacitor fixture generator: the web app, a local server for it, and the field solver."""
from importlib.metadata import PackageNotFoundError, version
from importlib.resources import files
from pathlib import Path

try:
    __version__ = version('guard-ring-fixture')
except PackageNotFoundError:  # running from a source checkout without installing
    __version__ = '0+unknown'


def index_html() -> bytes:
    """The single-file app. Installed wheels carry it inside the package; source checkouts have it next to the package."""
    res = files(__package__) / 'index.html'
    if res.is_file():
        return res.read_bytes()
    return (Path(__file__).resolve().parent.parent / 'index.html').read_bytes()
