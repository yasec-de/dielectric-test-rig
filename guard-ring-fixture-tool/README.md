# Guard-ring capacitor fixture generator

Web tool that generates two KiCad 7 boards (guarded LO measuring electrode, HI counter electrode)
for three-terminal permittivity measurements, with a live preview and design checks.

## Running it with uv
The tool is a Python package (`pyproject.toml`) with no runtime dependencies. From this directory:
```sh
uv run guard-ring-fixture            # serves the app on http://localhost:8000/ and opens a browser
uv run guard-ring-fixture serve --port 0 --no-browser   # pick a free port, no browser
uv run guard-ring-fixture html > fixture.html            # write the single-file app
```
Without a checkout, `uvx` runs it straight from git:
```sh
uvx --from 'git+https://github.com/yasec-de/dielectric-test-rig#subdirectory=guard-ring-fixture-tool' guard-ring-fixture
```
The field solver needs the `sim` extra (numpy, scipy, pyamg):
```sh
uv run --extra sim guard-ring-fixture sim 5              # HI-to-LO capacitance in pF for a 5 mm air sample
uv run --extra sim guard-ring-fixture sweep -o sim/sweep.json   # rerun the guard-width sweep (slow)
```
With `uvx`, add `--with numpy --with scipy --with pyamg` instead.

## Files
- `index.html` – the complete app in one file. Open it in a browser; no server or build needed.
- `pyproject.toml`, `guard_ring_fixture/` – the Python package: `guard-ring-fixture` command, local server for the app.
- `src/top.html` – page markup and styles (header, preview, readouts, geometry, connector, explanation).
- `src/tail.html` – page script: form, validation, illustrations, preview (pan/zoom), downloads.
- `src/gen.js` – geometry, design checks, guard-width error model, KiCad `.kicad_pcb`/`.kicad_pro`
  writer and zip writer. Also works as a Node module: `const G = require('./src/gen.js')`.
- `build.py` – rebuilds `index.html` from `src/` (`python3 build.py`).
- `tools/validate_kicad.py` – loads generated boards with KiCad's `pcbnew` Python module, fills the
  zones and writes a DRC report (`python3 tools/validate_kicad.py LO.kicad_pcb HI.kicad_pcb`; needs KiCad 7+).
  Run it with KiCad's own Python: `pcbnew` is not on PyPI, so it is not part of the package.
- `guard_ring_fixture/sim.py` – axisymmetric finite-volume field solver of the fixture (needs numpy, scipy, pyamg).
- `guard_ring_fixture/sweep.py`, `sim/sweep.json` – the guard-width sweep behind the error model and the table on the page.

## Generating boards from the command line
```js
const G = require('./src/gen.js'), fs = require('fs');
const p = { ...G.DEF, a: 50, L: 120 };          // override any default
console.log(G.check(p));                         // errors and warnings
fs.writeFileSync('LO.kicad_pcb', G.buildPcb(p, 'LO'));
fs.writeFileSync('HI.kicad_pcb', G.buildPcb(p, 'HI'));
fs.writeFileSync('fixture.zip', G.bundle(p));    // both boards, project files and README
```

## Notes
- The Download button uses the Claude artifact download feature when published in Claude, and a normal
  browser download everywhere else (local server or plain file).
- Colours: Witch Hazel by Thea Flowers (Apache-2.0), including its KiCad board theme.
- Connector footprint: Amphenol RF 132289 drawing rev B, "Recommended PCB layout".
