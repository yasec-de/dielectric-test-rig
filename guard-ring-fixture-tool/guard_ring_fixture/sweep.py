"""Guard-width sweep behind the error model in src/gen.js and the table on the page (sim/sweep.json)."""
import json

from .sim import solve


def sweep(out='sweep.json'):
    res = []
    for t in (5, 10, 15):
        for er in (1.0, 3.6):
            for border, gh in ((0.5, 0.5), (9.0, 1.0)):
                ref = solve(t, w=6 * t, border=border, gh=gh, er_s=er)
                for k in (0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4):
                    w = k * t
                    if w - border < 1: continue
                    c = solve(t, w=w, border=border, gh=gh, er_s=er)
                    res.append(dict(t=t, er=er, border=border, k=k, w=w, dev=(c / ref - 1) * 100))
                    print(t, er, border, k, '%.3f' % res[-1]['dev'], flush=True)
    with open(out, 'w') as fh:
        json.dump(res, fh)
    return res


if __name__ == '__main__':
    sweep()
