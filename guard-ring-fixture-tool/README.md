# Guard-ring capacitor fixture generator

Web tool that generates two KiCad 7 boards (guarded LO measuring electrode, HI counter electrode)
for three-terminal permittivity measurements, with a live preview and design checks.

## Files
- `index.html` – the complete app in one file. Open it in a browser; no server or build needed.
- `src/top.html` – page markup and styles (header, preview, readouts, geometry, connector, explanation).
- `src/tail.html` – page script: form, validation, illustrations, preview (pan/zoom), downloads.
- `src/gen.js` – geometry, design checks, guard-width error model, KiCad `.kicad_pcb`/`.kicad_pro`
  writer and zip writer. Also works as a Node module: `const G = require('./src/gen.js')`.
- `build.py` – rebuilds `index.html` from `src/` (`python3 build.py`).
- `tools/validate_kicad.py` – loads generated boards with KiCad's `pcbnew` Python module, fills the
  zones and writes a DRC report (`python3 tools/validate_kicad.py LO.kicad_pcb HI.kicad_pcb`; needs KiCad 7+).
- `sim/guard_sim.py` – axisymmetric finite-volume field solver of the fixture (needs numpy, scipy, pyamg).
- `sim/sweep.py`, `sim/sweep.json` – the guard-width sweep behind the error model and the table on the page.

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
- The Download button uses the Claude artifact download feature. Opened as a plain local file it is
  unavailable; use the Copy buttons, or generate the files with Node as above.
- Colours: Witch Hazel by Thea Flowers (Apache-2.0), including its KiCad board theme.
- Connector footprint: Amphenol RF 132289 drawing rev B, "Recommended PCB layout".
